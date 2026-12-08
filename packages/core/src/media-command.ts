import { readdir, readFile } from "node:fs/promises";
import { extname, join, relative } from "node:path";
import { createAssetLibrary, openStorage, sharpTransformer, SIZES_META, usesBlobStorage } from "./assets/library";
import type { AssetStorage } from "./assets/storage";
import { IMAGE_WIDTHS, RESIZABLE } from "./assets/variants";
import type { Db } from "./db/types";
import { writeMeta } from "./migrate/runner";
import type { CmsConfig } from "./schema/config";
import { ASSET_TYPE } from "./schema/fields";
import { createCms } from "./server";

type Log = (line: string) => void;
const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

/**
 * BLOB-3: "cms media sizes" stores the sizes of every image already held, as an upload now does. With --sample <n> it
 * does the first n and says what all would take. When every image has them, pages link them in the store.
 */
export async function mediaSizesCommand(db: Db, config: CmsConfig, media: { dir: string; storage?: AssetStorage }, args: readonly string[], log: Log = console.log): Promise<number> {
  const at = args.indexOf("--sample");
  const sample = at >= 0 ? Number(args[at + 1]) : undefined;
  if (sample !== undefined && !(Number.isInteger(sample) && sample > 0)) {
    log('Give --sample a number of images, as in "cms media sizes --sample 20".');
    return 1;
  }
  const cms = createCms({ config, db });
  const storage = media.storage ?? (await openStorage("media", { dir: media.dir }));
  const library = createAssetLibrary({ cms, storage, transformer: sharpTransformer() });
  const all = (await cms.find(ASSET_TYPE, { stage: "draft", select: { storageKey: true, width: true, mime: true } })) as { storageKey?: string; width?: number; mime?: string }[];
  const images = all.filter((asset) => asset.storageKey && asset.width && RESIZABLE.includes(asset.mime ?? ""));
  const doing = sample === undefined ? images : images.slice(0, sample);
  log(`${images.length} images${sample === undefined ? "" : `; storing the sizes of the first ${doing.length}`}.`);
  const started = Date.now();
  let made = 0;
  let kept = 0;
  const failed: string[] = [];
  for (const [index, asset] of doing.entries()) {
    try {
      const done = await library.storeSizes({ storageKey: asset.storageKey!, width: asset.width!, mime: asset.mime! });
      made += done.made;
      kept += done.kept;
    } catch (error) {
      failed.push(asset.storageKey!);
      log(`Couldn't store the sizes of ${asset.storageKey}: ${error instanceof Error ? error.message : String(error)}`);
    }
    if ((index + 1) % 50 === 0) log(`${index + 1} of ${doing.length} images, ${seconds(Date.now() - started)}.`);
  }
  const took = Date.now() - started;
  log(`Made ${made} sizes and found ${kept} already stored, for ${doing.length} images in ${seconds(took)}.`);
  if (sample !== undefined) {
    if (doing.length > 0) log(`At that rate all ${images.length} would take about ${seconds((took / doing.length) * images.length)}.`);
    return failed.length > 0 ? 1 : 0;
  }
  if (failed.length > 0) {
    log(`${failed.length} images have sizes missing, so pages still ask the server for them. Run it again to try those.`);
    return 1;
  }
  await writeMeta(db, SIZES_META, [...IMAGE_WIDTHS]);
  log("Every image has its sizes stored. Servers started from now on link them in the store.");
  return 0;
}

const TYPES: Record<string, string> = {
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".map": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml",
  ".webmanifest": "application/manifest+json",
};

/**
 * BLOB-2: "cms upload" puts a build's client files in the store CMS_STATIC_URL reads, adding and never deleting, so the
 * pages an earlier build drew still find theirs. A file named by its content is put once; any other is put again.
 */
export async function uploadCommand(args: readonly string[], options: { storage?: AssetStorage; log?: Log } = {}): Promise<number> {
  const log = options.log ?? console.log;
  const at = args.indexOf("--dir");
  const dir = at >= 0 && args[at + 1] ? args[at + 1]! : "dist/client";
  if (!options.storage && !usesBlobStorage()) {
    log("Set CMS_BLOB_CONNECTION_STRING, or CMS_BLOB_ACCOUNT_URL with a managed identity, to say which store to upload to.");
    return 1;
  }
  const storage = options.storage ?? (await openStorage("build", { dir, baseUrl: "" }));
  const files: string[] = [];
  const walk = async (path: string): Promise<void> => {
    for (const entry of await readdir(path, { withFileTypes: true })) {
      if (entry.name.startsWith(".")) continue;
      const inner = join(path, entry.name);
      if (entry.isDirectory()) await walk(inner);
      else files.push(relative(dir, inner).split("\\").join("/"));
    }
  };
  try {
    await walk(dir);
  } catch {
    log(`Couldn't read the build at ${dir}. Run "bun run build" first, or give its folder with --dir.`);
    return 1;
  }
  let added = 0;
  let again = 0;
  let there = 0;
  for (const key of files) {
    const hashed = key.startsWith("assets/");
    if (hashed && (await storage.has(key))) {
      there++;
      continue;
    }
    const type = TYPES[extname(key).toLowerCase()] ?? "application/octet-stream";
    const existed = !hashed && (await storage.has(key));
    await storage.put(key, new Uint8Array(await readFile(join(dir, key))), { contentType: type, cacheControl: hashed ? "public, max-age=31536000, immutable" : "public, max-age=3600" });
    if (existed) again++;
    else added++;
  }
  log(`Added ${added} files, put ${again} again, and left ${there} that were there. Nothing was deleted.`);
  return 0;
}
