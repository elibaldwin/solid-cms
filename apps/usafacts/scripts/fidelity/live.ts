import { chromium } from "@playwright/test";
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fidelitySample } from "../../src/measuring/fidelity-sample";
import type { Collected } from "./collect";
import { measureStates, STATES } from "./opened";
import { hasRecording, LIVE, readMeta, record, recordingDir } from "./record";

// FID-13: records each sample page that has no recording yet, one at a time, asking the live site once. A page that
// has one is recorded again only when it is named with --refresh-live; there is no way to refresh them all.

const RECORD_OPTIONS = { idAttribute: "builder-id", nameAttribute: null, partAttribute: null, partSelectors: {}, ignore: "" };

export const liveRoot = resolve(import.meta.dir, "../../.data/fidelity/live");
const recordLog = resolve(liveRoot, "../record.log");

/**
 * One recorder at a time: two runs that each record what is missing would ask the live site for the same pages. A run
 * that finds another's lock stops, unless that run has ended.
 */
function lock(): () => void {
  const file = join(liveRoot, ".recording.lock");
  mkdirSync(liveRoot, { recursive: true });
  if (existsSync(file)) {
    const pid = Number(readFileSync(file, "utf8"));
    let alive = false;
    try {
      process.kill(pid, 0);
      alive = true;
    } catch {}
    if (alive) throw new Error(`Another run (process ${pid}) is recording live pages. Wait for it to end, so no page is asked for twice.`);
  }
  writeFileSync(file, String(process.pid));
  return () => rmSync(file, { force: true });
}

/** Records what is missing among `paths`, and what is named. Returns the paths it asked the live site for. */
export async function recordMissing(paths: readonly string[], refresh: readonly string[], log: (line: string) => void, reason?: string): Promise<string[]> {
  for (const path of refresh) if (!fidelitySample.some((page) => page.path === path)) throw new Error(`${path} isn't in the fidelity sample (src/measuring/fidelity-sample.ts).`);
  const wanted = fidelitySample.filter((page) => refresh.includes(page.path) || (paths.includes(page.path) && !hasRecording(recordingDir(liveRoot, page.path))));
  if (wanted.length === 0) return [];
  const unlock = lock();
  const browser = await chromium.launch({ headless: true });
  try {
    for (const [index, page] of wanted.entries()) {
      const dir = recordingDir(liveRoot, page.path);
      const why = refresh.includes(page.path) && hasRecording(dir) ? `again (recorded ${(await readMeta(dir)).at})` : "for the first time";
      const line = `usafacts.org ${index + 1} of ${wanted.length}: ${page.path}, ${why}`;
      log(line);
      // FID-13: every page asked of the live site is kept in record.log, with when and why.
      appendFileSync(recordLog, `${new Date().toISOString()} ${line}${reason && refresh.includes(page.path) ? `: ${reason}` : ""}\n`);
      // FID-9: the recorder opens the page's states too, so what they fetch is in the recording. Each closes with Escape
      // rather than a fresh load, so the page is asked for once.
      const meta = await record(browser, LIVE, page.path, dir, async (tab, width) => {
        const into = { runs: [], images: [], parts: [] } as unknown as Collected;
        const close = async () => {
          await tab.keyboard.press("Escape").catch(() => {});
          await tab.mouse.move(0, 0).catch(() => {});
          await tab.waitForTimeout(400);
        };
        await measureStates(tab, { path: page.path, side: "live", width, collectOptions: RECORD_OPTIONS, into, reload: close, refusedSince: () => 0, states: STATES.filter((state) => !state.unrecorded) });
      });
      const result = `  ${meta.status ?? meta.error}, ${meta.requests} requests${meta.heldBack.length ? `, held back: ${meta.heldBack.join(", ")}` : ""}`;
      log(result);
      appendFileSync(recordLog, `${result}\n`);
    }
  } finally {
    await browser.close();
    unlock();
  }
  return wanted.map((page) => page.path);
}

if (import.meta.main) {
  const refresh: string[] = [];
  const args = process.argv.slice(2);
  let reason: string | undefined;
  for (let at = 0; at < args.length; at++) {
    if (args[at] === "--refresh-live") refresh.push(args[++at]!);
    if (args[at] === "--why") reason = args[++at];
  }
  if (refresh.length && !reason) throw new Error("Say why a page is asked for again: --why <reason>.");
  const asked = await recordMissing(fidelitySample.map((page) => page.path), refresh, (line) => console.error(line), reason);
  console.error(`Asked usafacts.org for ${asked.length} page${asked.length === 1 ? "" : "s"}.`);
}
