import { existsSync } from "node:fs";
import { appendFile, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { KINDS, SEVERITIES, type Comment, type Context, type Kind, type Severity } from "./types";

/** Input the store refuses: the API answers it with a 400. */
export class InputError extends Error {}

export interface Store {
  /** The round's directory, qa/round-<n>. */
  dir: string;
  list(): Promise<Comment[]>;
  add(input: unknown): Promise<Comment>;
  edit(id: string, input: unknown): Promise<Comment>;
  remove(id: string): Promise<void>;
  /** The path of one of the round's images. */
  imagePath(name: string): string;
  marks(): Promise<Record<string, boolean>>;
  mark(flow: string, done: boolean): Promise<Record<string, boolean>>;
}

const IMAGE_TYPES: Record<string, { ext: string; magic: (bytes: Uint8Array) => boolean }> = {
  "image/png": { ext: "png", magic: (b) => [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((byte, i) => b[i] === byte) },
  "image/jpeg": { ext: "jpg", magic: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  "image/gif": { ext: "gif", magic: (b) => ascii(b, 0, 6) === "GIF87a" || ascii(b, 0, 6) === "GIF89a" },
  "image/webp": { ext: "webp", magic: (b) => ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP" },
};
const ascii = (bytes: Uint8Array, from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));

const ID = /^[A-Za-z0-9_-]{1,64}$/;
const FLOW = /^[A-Za-z0-9_-][A-Za-z0-9_.-]{0,99}$/;
const IMAGE_NAME = /^[A-Za-z0-9_-]{1,64}-\d{1,3}\.(png|jpg|gif|webp)$/;
const MAX_TEXT = 20_000;
const MAX_IMAGES = 12;
const MAX_CONTEXT = 256 * 1024;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

function check(ok: boolean, message: string): asserts ok {
  if (!ok) throw new InputError(message);
}

const id = (value: unknown, what = "id"): string => {
  check(typeof value === "string" && ID.test(value), `Not a valid ${what}.`);
  return value;
};
const flowId = (value: unknown): string | null => {
  if (value === undefined || value === null || value === "") return null;
  check(typeof value === "string" && FLOW.test(value) && !value.includes(".."), "Not a valid flow id.");
  return value;
};
const kind = (value: unknown): Kind => {
  check(KINDS.includes(value as Kind), `The kind is one of ${KINDS.join(", ")}.`);
  return value as Kind;
};
const severity = (value: unknown): Severity | undefined => {
  if (value === undefined || value === null || value === "") return undefined;
  check(SEVERITIES.includes(value as Severity), `The severity is one of ${SEVERITIES.join(", ")}.`);
  return value as Severity;
};
const text = (value: unknown): string => {
  check(typeof value === "string" && value.length <= MAX_TEXT, "The text is a string of at most 20,000 characters.");
  return value;
};

/** A round's comments, images and flow marks, on disk under dir. */
export function openStore(dir: string, limits: { imageBytes?: number } = {}): Store {
  const file = join(dir, "comments.ndjson");
  const marksFile = join(dir, "flows-done.json");
  const images = join(dir, "images");
  const imageBytes = limits.imageBytes ?? 8 * 1024 * 1024;

  const list = async (): Promise<Comment[]> => {
    if (!existsSync(file)) return [];
    const lines = (await readFile(file, "utf8")).split("\n").filter((line) => line.trim());
    return lines.map((line) => JSON.parse(line) as Comment);
  };
  const rewrite = async (comments: Comment[]) => {
    const temp = `${file}.${process.pid}.${crypto.randomUUID()}.tmp`;
    await writeFile(temp, comments.map((comment) => `${JSON.stringify(comment)}\n`).join(""));
    await rename(temp, file);
  };
  const decodeImages = (value: unknown): { ext: string; bytes: Uint8Array }[] => {
    if (value === undefined) return [];
    check(Array.isArray(value) && value.length <= MAX_IMAGES, `At most ${MAX_IMAGES} images.`);
    return value.map((image: unknown) => {
      check(isObject(image) && typeof image.type === "string" && typeof image.data === "string", "An image is { type, data } with base64 data.");
      const type = IMAGE_TYPES[image.type];
      check(type !== undefined, "Images are png, jpeg, gif or webp.");
      check(/^[A-Za-z0-9+/]*={0,2}$/.test(image.data), "An image's data is base64.");
      check(Math.floor((image.data.length * 3) / 4) <= imageBytes + 2, `An image is too large: the cap is ${imageBytes} bytes.`);
      const bytes = new Uint8Array(Buffer.from(image.data, "base64"));
      check(bytes.length <= imageBytes, `An image is too large: the cap is ${imageBytes} bytes.`);
      check(type.magic(bytes), `The image isn't the ${image.type} it says it is.`);
      return { ext: type.ext, bytes };
    });
  };

  const add = async (input: unknown): Promise<Comment> => {
    check(isObject(input), "A comment is a JSON object.");
    check(isObject(input.context) && JSON.stringify(input.context).length <= MAX_CONTEXT, "A comment's context is an object of at most 256 KB.");
    const decoded = decodeImages(input.images);
    const now = new Date().toISOString();
    const commentId = `${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 8)}`;
    const comment: Comment = {
      id: commentId,
      app: id(input.app, "app name"),
      flow: flowId(input.flow),
      kind: kind(input.kind),
      text: text(input.text),
      images: decoded.map((image, i) => `${commentId}-${i}.${image.ext}`),
      context: input.context as unknown as Context,
      createdAt: now,
      updatedAt: now,
      history: [],
    };
    const level = severity(input.severity);
    if (level) comment.severity = level;
    return serial(async () => {
      await mkdir(dir, { recursive: true });
      if (decoded.length > 0) await mkdir(images, { recursive: true });
      await Promise.all(decoded.map((image, i) => writeFile(join(images, comment.images[i]!), image.bytes)));
      await appendFile(file, `${JSON.stringify(comment)}\n`);
      return comment;
    });
  };

  const edit = async (commentId: string, input: unknown): Promise<Comment> => {
    id(commentId);
    check(isObject(input), "An edit is a JSON object.");
    const change = {
      ...("text" in input ? { text: text(input.text) } : {}),
      ...("kind" in input ? { kind: kind(input.kind) } : {}),
      ...("flow" in input ? { flow: flowId(input.flow) } : {}),
    };
    const level = "severity" in input ? { value: severity(input.severity) } : undefined;
    return serial(async () => {
      const comments = await list();
      const comment = comments.find((each) => each.id === commentId);
      check(comment !== undefined, "No comment has that id.");
      const { text: before, kind: was, severity: wasSeverity, flow } = comment;
      comment.history.push({ at: comment.updatedAt, text: before, kind: was, ...(wasSeverity ? { severity: wasSeverity } : {}), flow });
      Object.assign(comment, change);
      if (level) {
        if (level.value) comment.severity = level.value;
        else delete comment.severity;
      }
      comment.updatedAt = new Date().toISOString();
      await rewrite(comments);
      return comment;
    });
  };

  const remove = async (commentId: string): Promise<void> => {
    id(commentId);
    await serial(async () => {
      const comments = await list();
      const comment = comments.find((each) => each.id === commentId);
      check(comment !== undefined, "No comment has that id.");
      await rewrite(comments.filter((each) => each !== comment));
      await Promise.all(comment.images.filter((name) => IMAGE_NAME.test(name)).map((name) => rm(join(images, name), { force: true })));
    });
  };

  const marks = async (): Promise<Record<string, boolean>> => (existsSync(marksFile) ? (JSON.parse(await readFile(marksFile, "utf8")) as Record<string, boolean>) : {});
  const mark = async (flow: string, done: boolean) => {
    const key = flowId(flow);
    check(key !== null && typeof done === "boolean", "A mark is a flow id and done: true or false.");
    return serial(async () => {
      const next = await marks();
      if (done) next[key] = true;
      else delete next[key];
      await mkdir(dir, { recursive: true });
      const temp = `${marksFile}.${process.pid}.tmp`;
      await writeFile(temp, `${JSON.stringify(next, null, 2)}\n`);
      await rename(temp, marksFile);
      return next;
    });
  };

  const imagePath = (name: string) => {
    check(IMAGE_NAME.test(name), "Not a valid image name.");
    return join(images, name);
  };

  return { dir, list, add, edit, remove, imagePath, marks, mark };
}

// Every write in the process, from any proxy and any round, goes through this one queue.
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.catch(() => undefined);
  return run;
}
