// DUR-2, DUR-3: "bun scripts/import/video-lengths.ts --why <reason> [--sample N]". The length of each YouTube video a
// FeaturedVideo or VideoBanner block names (the components the live site draws a length on), read once from the video's
// watch page with no key and no cookies (the owner, 2026-11-26: "a one-off read without api key is fine with me"). Each
// answer is kept in .data/video-lengths/answers.json, so a later run asks only for videos it hasn't seen; each run is
// written in record.log. One request at a time, a pause apart. A consent or "unusual traffic" page stops the run.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { openReadOnly } from "../stored";
import { LENGTHS_FILE, youtubeId, type LengthAnswer } from "./video-length";

const app = resolve(import.meta.dir, "../..");
const GAP_MS = 1500;
/** The components the live site draws a video's length on, and the prop that names the video. */
export const LENGTH_COMPONENTS: Readonly<Record<string, { video: string; length: string }>> = {
  FeaturedVideo: { video: "youtubeUrlOrId", length: "duration" },
  VideoBanner: { video: "videoUrl", length: "videoDuration" },
};

/** The distinct videos those components name in the published content where a block stores no length, with how many blocks. */
async function wanted(): Promise<Map<string, number>> {
  const db = openReadOnly();
  const found = new Map<string, number>();
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) return value.forEach(walk);
    if (!value || typeof value !== "object") return;
    const record = value as Record<string, unknown>;
    const names = typeof record.type === "string" ? LENGTH_COMPONENTS[record.type] : undefined;
    const props = record.props as Record<string, unknown> | undefined;
    const stored = names && props && typeof props[names.length] === "string" && (props[names.length] as string).trim() !== "";
    const id = names && props && !stored ? youtubeId(props[names.video]) : undefined;
    if (id) found.set(id, (found.get(id) ?? 0) + 1);
    for (const nested of Object.values(record)) if (nested && typeof nested === "object") walk(nested);
  };
  try {
    const { rows: tables } = await db.query<{ t: string }>("select table_name as t from information_schema.columns where table_name like 'cms_t_%' and column_name = 'blocks' order by 1");
    for (const { t } of tables) {
      const { rows } = await db.query<{ blocks: unknown }>(`select blocks from "${t}" where stage = 'published' and (blocks::text like '%"FeaturedVideo"%' or blocks::text like '%"VideoBanner"%')`);
      for (const { blocks } of rows) walk(blocks);
    }
  } finally {
    await db.close();
  }
  return found;
}

/** What a watch page says of the video's length: its duration meta, or the player's lengthSeconds. */
export function lengthFromPage(html: string): number | undefined {
  const iso = /<meta itemprop="duration" content="PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?"/.exec(html);
  if (iso && (iso[1] || iso[2] || iso[3])) return Number(iso[1] ?? 0) * 3600 + Number(iso[2] ?? 0) * 60 + Number(iso[3] ?? 0);
  const seconds = /"lengthSeconds":"(\d+)"/.exec(html);
  return seconds ? Number(seconds[1]) : undefined;
}

/** A page YouTube answers instead of the video's: asking for consent, or turning away automated requests. */
export const turnedAway = (url: string, html: string) => /consent\.youtube\.com|google\.com\/sorry/.test(url) || /unusual traffic|Before you continue to YouTube/i.test(html);

const readJson = <T>(path: string, fallback: T): T => (existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as T) : fallback);

if (import.meta.main) {
  const { values: args } = parseArgs({ options: { sample: { type: "string" }, why: { type: "string" } } });
  mkdirSync(resolve(LENGTHS_FILE, ".."), { recursive: true });
  const answers = readJson<Record<string, LengthAnswer>>(LENGTHS_FILE, {});
  const videos = await wanted();
  const open = [...videos.keys()].filter((id) => !answers[id]).sort();
  const chosen = args.sample ? open.slice(0, Number(args.sample)) : open;
  console.log(`FeaturedVideo and VideoBanner blocks with no length of their own name ${videos.size} YouTube videos; ${Object.keys(answers).length} were asked for before, ${chosen.length} to ask for now.`);
  let stopped: string | undefined;
  if (chosen.length > 0) {
    if (!args.why) {
      console.error('Say why with --why "<reason>", which goes in record.log.');
      process.exit(1);
    }
    const log = join(app, ".data/fidelity/record.log");
    appendFileSync(log, `${new Date().toISOString()} video-lengths: www.youtube.com asked for ${chosen.length} watch pages${args.sample ? ` (a sample of ${args.sample})` : ""}: ${args.why}\n`);
    let asked = 0;
    for (const id of chosen) {
      const answer: LengthAnswer = { id, status: null, at: new Date().toISOString() };
      try {
        const response = await fetch(`https://www.youtube.com/watch?v=${id}`, { redirect: "manual", headers: { "user-agent": "Mozilla/5.0 (compatible; cms-video-lengths)", "accept-language": "en-US" } });
        answer.status = response.status;
        const location = response.headers.get("location") ?? "";
        const html = response.status === 200 ? await response.text() : (await response.body?.cancel(), "");
        if (turnedAway(location, html)) {
          stopped = `YouTube answered ${location ? `a redirect to ${location.slice(0, 60)}` : "a consent or unusual-traffic page"} for ${id}`;
          break;
        }
        const seconds = response.status === 200 ? lengthFromPage(html) : undefined;
        if (seconds !== undefined) answer.seconds = seconds;
      } catch (error) {
        answer.error = error instanceof Error ? error.message : String(error);
      }
      answers[id] = answer;
      asked++;
      writeFileSync(LENGTHS_FILE, `${JSON.stringify(answers, null, 1)}\n`);
      console.log(`  ${asked} of ${chosen.length}: ${id} ${answer.status ?? answer.error} ${answer.seconds ?? "no length"}`);
      await Bun.sleep(GAP_MS);
    }
    const now = chosen.map((id) => answers[id]).filter((answer): answer is LengthAnswer => answer !== undefined);
    appendFileSync(log, `  ${now.length} asked, ${now.filter((answer) => answer.seconds !== undefined).length} gave a length${stopped ? `; stopped: ${stopped}` : ""}\n`);
  }
  const all = Object.values(answers);
  // DUR-4: asked, answered, and the blocks a length will be filled for.
  const lengths = all.filter((answer) => answer.seconds !== undefined);
  const blocks = [...videos].filter(([id]) => answers[id]?.seconds !== undefined).reduce((sum, [, count]) => sum + count, 0);
  console.log(`Videos: ${videos.size} named, ${all.filter((answer) => videos.has(answer.id)).length} asked, ${lengths.filter((answer) => videos.has(answer.id)).length} with a length, for ${blocks} blocks. ${stopped ? `Stopped: ${stopped}.` : ""}`);
  if (stopped) process.exit(2);
}
