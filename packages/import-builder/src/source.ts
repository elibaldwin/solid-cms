import { existsSync, statSync } from "node:fs";
import { readdir } from "node:fs/promises";
import { join, relative } from "node:path";

/** A Builder export, read where it lies: an extracted directory or the zip archive itself. Paths are relative to its root. */
export interface ExportSource {
  readonly location: string;
  files(): Promise<string[]>;
  has(path: string): Promise<boolean>;
  text(path: string): Promise<string>;
  bytes(path: string): Promise<Uint8Array>;
  /** The lines of a file, decompressed when it ends in .gz. One line at a time: memory stays bounded whatever the file's size. */
  lines(path: string): AsyncGenerator<string>;
}

export class MissingExportError extends Error {
  override readonly name = "MissingExportError";
}

async function* splitLines(stream: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    pending += decoder.decode(value, { stream: true });
    let at = pending.indexOf("\n");
    while (at >= 0) {
      const line = pending.slice(0, at);
      if (line.trim()) yield line;
      pending = pending.slice(at + 1);
      at = pending.indexOf("\n");
    }
  }
  if (pending.trim()) yield pending;
}

const decoded = (stream: ReadableStream<Uint8Array>, path: string): ReadableStream<Uint8Array> =>
  path.endsWith(".gz") ? stream.pipeThrough(new DecompressionStream("gzip") as unknown as ReadableWritablePair<Uint8Array, Uint8Array>) : stream;

async function walk(dir: string): Promise<string[]> {
  const found: string[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...(await walk(path)));
    else found.push(path);
  }
  return found;
}

function directorySource(dir: string): ExportSource {
  return {
    location: dir,
    files: async () => (await walk(dir)).map((path) => relative(dir, path)).sort(),
    has: async (path) => existsSync(join(dir, path)),
    text: (path) => Bun.file(join(dir, path)).text(),
    bytes: async (path) => new Uint8Array(await Bun.file(join(dir, path)).arrayBuffer()),
    lines: (path) => splitLines(decoded(Bun.file(join(dir, path)).stream(), path)),
  };
}

function zipSource(zip: string): ExportSource {
  let listing: Promise<string[]> | undefined;
  const entries = () =>
    (listing ??= (async () => {
      const child = Bun.spawn(["unzip", "-Z1", zip], { stdout: "pipe", stderr: "pipe" });
      const out = await new Response(child.stdout).text();
      if ((await child.exited) !== 0) throw new MissingExportError(`${zip} is not a readable zip archive.`);
      return out.split("\n").filter((line) => line && !line.endsWith("/"));
    })());
  // The archive holds one folder named after the export; paths are given relative to it.
  const prefix = async () => {
    const manifest = (await entries()).find((entry) => entry === "manifest.json" || entry.endsWith("/manifest.json") && entry.split("/").length === 2);
    return manifest ? manifest.slice(0, manifest.length - "manifest.json".length) : "";
  };
  const read = async (path: string) => Bun.spawn(["unzip", "-p", zip, (await prefix()) + path], { stdout: "pipe", stderr: "ignore" }).stdout;
  return {
    location: zip,
    files: async () => {
      const root = await prefix();
      return (await entries()).filter((entry) => entry.startsWith(root)).map((entry) => entry.slice(root.length)).sort();
    },
    has: async (path) => (await entries()).includes((await prefix()) + path),
    text: async (path) => new Response(await read(path)).text(),
    bytes: async (path) => new Uint8Array(await new Response(await read(path)).arrayBuffer()),
    async *lines(path) {
      yield* splitLines(decoded(await read(path), path));
    },
  };
}

/** Opens an export, or says plainly that it isn't there: the archives are kept out of the repository, so a checkout may not have them. */
export function openExport(location: string): ExportSource {
  if (!existsSync(location)) throw new MissingExportError(`No Builder export at ${location}. The export archives aren't in the repository: put them in its root, or pass the path of one.`);
  return statSync(location).isDirectory() ? directorySource(location) : zipSource(location);
}
