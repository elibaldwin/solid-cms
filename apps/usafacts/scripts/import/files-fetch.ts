// FILES-1, FILES-2: "bun run files:fetch --why <reason> [--sample 20]". The Builder files the published content names
// on cdn.builder.io and the export's own download never got (the owner, 2026-11-25: "go ahead and try the sample, and
// if that works then fetch the rest of the missing files"). Each is asked for once, a few a second at most, and kept
// outside git in .data/builder-files, laid out as the assets archive is (assets/download-manifest.json and
// assets/files/), so the import takes it as one more source of library assets (FILES-3). Every answer, status, size
// and type, is kept in answers.json, so a later run asks for nothing again. Each run is written in record.log. Nothing
// else is asked of that host, and nothing in a file is followed.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { Progress } from "@cms/e2e/progress";
import { openReadOnly } from "../stored";

const app = resolve(import.meta.dir, "../..");
export const FILES_DIR = join(app, ".data/builder-files");
const answersFile = join(FILES_DIR, "answers.json");
const manifestFile = join(FILES_DIR, "assets/download-manifest.json");
const GAP_MS = 350;

/** A Builder file's address: an image through the image service, or a file as stored (a chart's CSV). */
export const FILE_ADDRESS = /https:\/\/cdn\.builder\.io\/(?:api\/v1\/(?:image|file)|o)\/assets%2F[0-9a-f]{32}%2F([0-9a-f]{32})[^\s"'<>)\\]*/g;

export interface Answer {
  id: string;
  address: string;
  kind: "image" | "file";
  status: number | null;
  size?: number;
  type?: string;
  file?: string;
  error?: string;
}

const EXTENSIONS: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif", "image/svg+xml": "svg", "image/avif": "avif", "text/csv": "csv", "application/json": "json", "application/pdf": "pdf", "text/plain": "txt" };

/** The file's name as kept: its id and the extension its type says. */
export const fileName = (id: string, type: string | undefined) => `${id}.${EXTENSIONS[(type ?? "").split(";")[0]!.trim().toLowerCase()] ?? "bin"}`;

/** The distinct files the published content names, each with the first address it is stored at. */
async function wanted(): Promise<Map<string, { address: string; kind: "image" | "file" }>> {
  const db = openReadOnly();
  const found = new Map<string, { address: string; kind: "image" | "file" }>();
  try {
    const { rows: tables } = await db.query<{ t: string }>("select tablename as t from pg_tables where tablename like 'cms_t_%' order by 1");
    for (const { t } of tables) {
      const { rows } = await db.query<{ text: string }>(`select row_to_json(x)::text as text from "${t}" x where x.stage = 'published' and row_to_json(x)::text like '%cdn.builder.io%'`);
      for (const { text } of rows) {
        for (const match of text.replaceAll("&amp;", "&").matchAll(FILE_ADDRESS)) {
          const id = match[1]!;
          if (!found.has(id)) found.set(id, { address: match[0], kind: match[0].includes("/api/v1/image/") ? "image" : "file" });
        }
      }
    }
  } finally {
    await db.close();
  }
  return found;
}

const readJson = <T>(path: string, fallback: T): T => (existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as T) : fallback);

if (import.meta.main) {
  const { values: args } = parseArgs({ options: { sample: { type: "string" }, why: { type: "string" } } });
  mkdirSync(join(FILES_DIR, "assets/files"), { recursive: true });
  const answers = readJson<Record<string, Answer>>(answersFile, {});
  const files = await wanted();
  const open = [...files].filter(([id]) => !answers[id]).sort(([a], [b]) => (a < b ? -1 : 1));
  // A sample takes images and data files both, half each where it can.
  const sample = args.sample ? Number(args.sample) : undefined;
  const chosen = sample
    ? [...open.filter(([, each]) => each.kind === "image").slice(0, Math.ceil(sample / 2)), ...open.filter(([, each]) => each.kind === "file").slice(0, Math.floor(sample / 2))].slice(0, sample)
    : open;
  const counts = { images: [...files.values()].filter((each) => each.kind === "image").length, files: [...files.values()].filter((each) => each.kind === "file").length };
  console.log(`The published content names ${files.size} Builder files (${counts.images} images, ${counts.files} data files); ${Object.keys(answers).length} were asked for before, ${chosen.length} to ask for now.`);
  if (chosen.length > 0) {
    if (!args.why) {
      console.error('Say why with --why "<reason>", which goes in record.log.');
      process.exit(1);
    }
    const log = join(app, ".data/fidelity/record.log");
    appendFileSync(log, `${new Date().toISOString()} files:fetch: cdn.builder.io asked for ${chosen.length} files${sample ? ` (a sample of ${sample})` : ""}: ${args.why}\n`);
    const progress = new Progress(sample ? `files:fetch sample of ${sample}` : "files:fetch", chosen.length, { print: console.log });
    const manifest = readJson<Record<string, { file: string | null; status: number | string }>>(manifestFile, {});
    for (const [id, each] of chosen) {
      const answer: Answer = { id, address: each.address, kind: each.kind, status: null };
      try {
        const response = await fetch(each.address, { redirect: "manual", headers: { "user-agent": "cms-files-fetch" } });
        answer.status = response.status;
        const type = response.headers.get("content-type") ?? undefined;
        if (type) answer.type = type;
        if (response.status === 200) {
          const data = new Uint8Array(await response.arrayBuffer());
          answer.size = data.byteLength;
          answer.file = fileName(id, type);
          writeFileSync(join(FILES_DIR, "assets/files", answer.file), data);
        } else await response.body?.cancel();
      } catch (error) {
        answer.error = error instanceof Error ? error.message : String(error);
      }
      answers[id] = answer;
      manifest[each.address] = { file: answer.file ?? null, status: answer.status ?? "error" };
      writeFileSync(answersFile, `${JSON.stringify(answers, null, 1)}\n`);
      writeFileSync(manifestFile, `${JSON.stringify(manifest, null, 1)}\n`);
      progress.tick();
      await Bun.sleep(GAP_MS);
    }
    progress.finish();
    const asked = chosen.map(([id]) => answers[id]!);
    const kept = asked.filter((answer) => answer.status === 200);
    appendFileSync(log, `  ${asked.length} asked, ${kept.length} answered 200, ${asked.length - kept.length} not\n`);
    const byStatus = Object.entries(Map.groupBy(asked, (answer) => String(answer.status ?? answer.error ?? "error"))).map(([status, list]) => `${status}: ${list.length}`);
    console.log(`Asked for ${asked.length}: ${kept.length} still exist and are kept (${kept.filter((a) => a.kind === "image").length} images, ${kept.filter((a) => a.kind === "file").length} data files). Answers: ${byStatus.join(", ")}.`);
  }
  const all = Object.values(answers);
  console.log(`In all: ${all.filter((a) => a.status === 200).length} of ${all.length} asked for are kept, in ${FILES_DIR}.`);
}
