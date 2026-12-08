import type { CmsConfig } from "./schema/config";
import type { Db } from "./db/types";
import { createPurgeQueue } from "./cache/purge";
import { createCms } from "./server";

/**
 * PURGE-3: "cms purge --everything", for when every page must go; a deploy doesn't run it (SHIP-5). Every server on the database drops its cached pages, and one
 * "purge everything" goes to each target, as soon as its rate allows. One that fails stays queued for the servers.
 */
export async function purgeCommand(db: Db, config: CmsConfig, args: readonly string[], options: { log?: (line: string) => void; waitMs?: number; pauseMs?: number } = {}): Promise<number> {
  const log = options.log ?? console.log;
  if (!args.includes("--everything")) {
    log('Use "cms purge --everything" to purge every page.');
    return 1;
  }
  const cms = createCms({ config, db, shareInvalidations: true });
  await cms.listening;
  await cms.purgeEverything();
  if (cms.purges.targets.length === 0) {
    log("Every server dropped its cached pages. No purge target is set, so nothing was sent to a CDN.");
    return 0;
  }
  const problems: string[] = [];
  const queue = createPurgeQueue(db, cms.purges.targets, { report: (message) => void problems.push(message), reportAfterMs: 0 });
  const until = Date.now() + (options.waitMs ?? 120_000);
  let waiting = await queue.everythingWaits();
  while (waiting.length > 0 && problems.length === 0 && Date.now() < until) {
    await queue.drain();
    waiting = await queue.everythingWaits();
    if (waiting.length > 0 && problems.length === 0) await new Promise((done) => setTimeout(done, options.pauseMs ?? 1000));
  }
  const sent = cms.purges.targets.map((target) => target.name).filter((name) => !waiting.includes(name));
  if (sent.length > 0) log(`Purged everything at ${sent.join(" and ")}.`);
  if (waiting.length === 0) return 0;
  for (const problem of problems) log(problem.replace(/ \d+ tags? waits?, and goes? once it answers\.$/, ""));
  log(`Couldn't purge everything at ${waiting.join(" and ")} yet. It stays queued: the site's servers send it when ${waiting.length === 1 ? "it answers" : "they answer"}.`);
  return 1;
}
