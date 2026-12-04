// REDIR-6: "bun run redirects:find --why <reason>" in apps/usafacts. Takes LINK-4's list (the paths links lead to that
// are neither a page nor a redirect here, from the last load's report) and the sweep's links that don't answer, asks
// usafacts.org where each path leads, headers only, and proposes lines for redirects.csv. Each path is asked once: the
// answers are kept in .data/redirects/answers.json, and a later run asks only what is new. It never edits
// redirects.csv: the proposal is read first (.data/redirects/proposal.md). It asks every path on its list, however
// many: headers only, a few a second.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { Progress } from "@cms/e2e/progress";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { openReadOnly, publicPageTypes, table } from "../stored";

export const LIVE_ORIGIN = "https://usafacts.org";
const GAP_MS = 400;
const HOPS = 5;

export interface Wanted {
  path: string;
  links: number;
}
export interface Answer {
  path: string;
  /** The first answer's status. */
  status: number;
  /** Each redirect's location, in order, as far as it stays on the site. */
  chain: string[];
  /** Where it ends: a path on the site with its status, another site's address, or why it couldn't be asked. */
  end: { path: string; status: number } | { elsewhere: string } | { error: string };
  at: string;
}
export interface Proposal {
  /** A redirect that ends at a page here: a line for redirects.csv. */
  lines: (Wanted & { to: string })[];
  /** A redirect to another site, listed with its end; added only when read and accepted. */
  elsewhere: (Wanted & { to: string })[];
  /** A redirect to a path this build doesn't have either, listed with its end. */
  missingHere: (Wanted & { to: string })[];
  /** A path the live site serves itself (a page the export lacks): no redirect. */
  livePages: Wanted[];
  /** A path the live site doesn't have: no redirect. */
  notFound: (Wanted & { status: number })[];
  /** Anything else: an error, or a status that is neither. */
  other: (Wanted & { why: string })[];
}

/** A path as pages are stored: one slash at a time, no closing slash, no query or fragment. */
export const normal = (path: string) => {
  const bare = path.split(/[?#]/)[0]!.replace(/\/{2,}/g, "/");
  return bare.length > 1 ? bare.replace(/\/+$/, "") || "/" : bare || "/";
};

/** Where a path leads on the live site: its headers only, a redirect's chain followed while it stays on the site. */
export async function ask(path: string, fetcher: (url: string) => Promise<{ status: number; location: string | null }>): Promise<Answer> {
  const chain: string[] = [];
  let url = LIVE_ORIGIN + path;
  let first: number | undefined;
  for (let hop = 0; hop <= HOPS; hop++) {
    let answer: { status: number; location: string | null };
    try {
      answer = await fetcher(url);
    } catch (error) {
      return { path, status: first ?? 0, chain, end: { error: error instanceof Error ? error.message : String(error) }, at: new Date().toISOString() };
    }
    first ??= answer.status;
    if (answer.status < 300 || answer.status >= 400 || !answer.location) return { path, status: first, chain, end: { path: new URL(url).pathname, status: answer.status }, at: new Date().toISOString() };
    const next = new URL(answer.location, url);
    if (next.hostname !== "usafacts.org" && next.hostname !== "www.usafacts.org") return { path, status: first, chain, end: { elsewhere: next.href }, at: new Date().toISOString() };
    chain.push(next.pathname + next.search);
    url = next.href;
  }
  return { path, status: first ?? 0, chain, end: { error: `more than ${HOPS} redirects` }, at: new Date().toISOString() };
}

/** REDIR-6's proposal, by what the live site answered: a line only for a redirect that ends at a page here. */
export function propose(wanted: readonly Wanted[], answers: ReadonlyMap<string, Answer>, isPage: (path: string) => boolean): Proposal {
  const out: Proposal = { lines: [], elsewhere: [], missingHere: [], livePages: [], notFound: [], other: [] };
  for (const each of wanted) {
    const answer = answers.get(each.path);
    if (!answer) continue;
    const end = answer.end;
    if ("error" in end) out.other.push({ ...each, why: end.error });
    else if ("elsewhere" in end) out.elsewhere.push({ ...each, to: end.elsewhere });
    // The live site's own closing slash is no redirect: a path that only gains one is the path itself.
    else if (answer.chain.length > 0 && normal(end.path) === normal(each.path)) {
      if (end.status === 200) out.livePages.push(each);
      else if (end.status === 404 || end.status === 410) out.notFound.push({ ...each, status: end.status });
      else out.other.push({ ...each, why: `answers ${end.status}` });
    } else if (answer.chain.length > 0 && end.status === 200) (isPage(normal(end.path)) ? out.lines : out.missingHere).push({ ...each, to: normal(end.path) });
    else if (answer.chain.length > 0) out.other.push({ ...each, why: `redirects to ${end.path}, which answers ${end.status}` });
    else if (end.status === 200) out.livePages.push(each);
    else if (end.status === 404 || end.status === 410) out.notFound.push({ ...each, status: end.status });
    else out.other.push({ ...each, why: `answers ${end.status}` });
  }
  return out;
}

/** LINK-4's list and the sweep's links that don't answer, by path, with how many links lead to each. */
export function wantedPaths(loadReport: unknown, sweep: unknown, registered: ReadonlySet<string>): Wanted[] {
  const counts = new Map<string, number>();
  const add = (path: string, links: number) => {
    if (!path.startsWith("/")) return;
    const at = normal(path);
    if (!registered.has(at)) counts.set(at, (counts.get(at) ?? 0) + links);
  };
  const nowhere = (loadReport as { load?: { links?: { nowhere?: Wanted[] } } } | undefined)?.load?.links?.nowhere ?? [];
  for (const each of nowhere) add(each.path, each.links);
  const notOk = (sweep as { internalLinks?: { notOk?: { link: string; pages: number }[] } } | undefined)?.internalLinks?.notOk ?? [];
  for (const each of notOk) add(each.link, each.pages);
  return [...counts].map(([path, links]) => ({ path, links })).sort((a, b) => b.links - a.links || a.path.localeCompare(b.path));
}

const listed = (title: string, rows: string[], count = rows.length) => (count ? [`## ${title} (${count})`, "", ...rows, ""] : []);

if (import.meta.main) {
  const { values: args } = parseArgs({ options: { why: { type: "string" } } });
  const app = resolve(import.meta.dir, "../..");
  const dir = join(app, ".data/redirects");
  const answersFile = join(dir, "answers.json");
  mkdirSync(dir, { recursive: true });
  const read = (file: string) => (existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as unknown) : undefined);
  const csv = readFileSync(join(app, "redirects.csv"), "utf8");
  const registered = new Set(csv.split(/\r?\n/).slice(1).map((line) => line.split(",")[0]?.trim()).filter((from): from is string => Boolean(from)).map(normal));
  const wanted = wantedPaths(read(join(app, ".import/load-report.json")), read(join(app, ".data/sweep/result.json")), registered);
  const answers = new Map(((read(answersFile) as Answer[] | undefined) ?? []).map((answer) => [answer.path, answer]));
  const fresh = wanted.filter((each) => !answers.has(each.path));
  if (fresh.length > 0) {
    if (!args.why) {
      console.error(`${fresh.length} paths haven't been asked yet: say why with --why "<reason>", which goes in record.log.`);
      process.exit(1);
    }
    const log = join(app, ".data/fidelity/record.log");
    appendFileSync(log, `${new Date().toISOString()} redirects:find: usafacts.org asked where ${fresh.length} paths lead, headers only: ${args.why}\n`);
    const fetcher = async (url: string) => {
      const response = await fetch(url, { method: "HEAD", redirect: "manual", headers: { "user-agent": "cms-redirects-finder" } });
      return { status: response.status, location: response.headers.get("location") };
    };
    const progress = new Progress("redirects:find", fresh.length, { print: console.log });
    for (const [index, each] of fresh.entries()) {
      const answer = await ask(each.path, fetcher);
      progress.tick();
      answers.set(each.path, answer);
      writeFileSync(answersFile, `${JSON.stringify([...answers.values()], null, 1)}\n`);
      console.log(`${index + 1} of ${fresh.length}: ${each.path} ${answer.status}${"path" in answer.end && answer.chain.length ? ` to ${answer.end.path} (${answer.end.status})` : "elsewhere" in answer.end ? ` to ${answer.end.elsewhere}` : ""}`);
      await Bun.sleep(GAP_MS);
    }
    progress.finish();
    appendFileSync(log, `  ${fresh.length} asked, ${[...answers.values()].filter((answer) => fresh.some((each) => each.path === answer.path) && "error" in answer.end).length} couldn't be\n`);
  }
  const db = openReadOnly();
  const pages = new Set<string>();
  try {
    for (const type of publicPageTypes()) for (const row of (await db.query<{ path: string }>(`select path from ${table(type)} where stage = 'published'`)).rows) pages.add(normal(row.path));
  } finally {
    await db.close();
  }
  const proposal = propose(wanted, answers, (path) => pages.has(path) || registered.has(path));
  const links = (rows: Wanted[]) => rows.reduce((sum, each) => sum + each.links, 0);
  writeFileSync(join(dir, "proposal.json"), `${JSON.stringify(proposal, null, 1)}\n`);
  const text = [
    "# Redirects found on the live site (REDIR-6)",
    "",
    `${wanted.length} paths behind ${links(wanted)} links: ${proposal.lines.length} redirect to a page here (lines below, mending ${links(proposal.lines)} links), ${proposal.elsewhere.length} to another site, ${proposal.missingHere.length} to a path this build lacks; the live site serves ${proposal.livePages.length} itself and doesn't have ${proposal.notFound.length}; ${proposal.other.length} otherwise.`,
    "",
    ...listed("Lines for redirects.csv: a redirect that ends at a page here", ["```", ...proposal.lines.map((each) => `${each.path},${each.to}`), "```", "", ...proposal.lines.map((each) => `- ${each.path} → ${each.to}: ${each.links} links`)], proposal.lines.length),
    ...listed("A redirect to another site (added only when read and accepted)", proposal.elsewhere.map((each) => `- ${each.path} → ${each.to}: ${each.links} links`)),
    ...listed("A redirect to a path this build doesn't have", proposal.missingHere.map((each) => `- ${each.path} → ${each.to}: ${each.links} links`)),
    ...listed("Served by the live site itself (a page the export lacks): no redirect", proposal.livePages.map((each) => `- ${each.path}: ${each.links} links`)),
    ...listed("Not on the live site either: no redirect", proposal.notFound.map((each) => `- ${each.path} (${each.status}): ${each.links} links`)),
    ...listed("Otherwise", proposal.other.map((each) => `- ${each.path}: ${each.why}, ${each.links} links`)),
  ].join("\n");
  writeFileSync(join(dir, "proposal.md"), `${text}\n`);
  console.log(text.split("\n").slice(0, 3).join("\n"));
  console.log(`Wrote ${join(dir, "proposal.md")}.`);
}
