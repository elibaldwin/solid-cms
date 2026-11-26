import type { CmsUser } from "../schema/config";
import { ASSET_TYPE } from "../schema/fields";
import type { Cms } from "../server";
import { quote, tableName } from "../schema/names";
import { isStorageKey, type AssetStorage } from "./storage";
import type { ImageTransformer } from "./transform";
import { IMAGE_RATIOS, IMAGE_WIDTHS, RESIZABLE, focalPercent, parseVariant, ratioOf, type Variant } from "./variants";

export interface UploadFile {
  name: string;
  data: Uint8Array;
}

/** Thrown when an upload is refused: too large, empty, or not a kind of file the library accepts. */
export class UploadError extends Error {
  override readonly name = "UploadError";
}

/** Files accepted besides the images the transformer can read, by extension. What a file is called decides nothing else. */
export const UPLOAD_TYPES: Readonly<Record<string, string>> = {
  pdf: "application/pdf",
  csv: "text/csv",
  mp4: "video/mp4",
  webm: "video/webm",
  mp3: "audio/mpeg",
  woff2: "font/woff2",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

/** Kinds only ever saved, never opened in the browser or drawn in a page (FILES-5): served as an attachment. */
const DOWNLOAD_ONLY: ReadonlySet<string> = new Set([UPLOAD_TYPES.docx!]);
/** A Word document is a zip archive, so it starts with a zip's local file header. */
const ZIP_SIGNATURE = [0x50, 0x4b, 0x03, 0x04];

const IMAGE_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/gif": "gif",
  "image/tiff": "tiff",
  "image/svg+xml": "svg",
};
const FORMAT_MIMES: Record<string, string> = { webp: "image/webp", avif: "image/avif", jpeg: "image/jpeg", png: "image/png" };
/** What an editor may change about an asset. Its file, type and size are facts about the upload. */
const EDITABLE = ["alt", "credit", "license", "folder", "focalX", "focalY", "filename"] as const;
const VARIANTS = "_v";

export interface AssetLibrary {
  /**
   * Stores a file and creates its asset entry, published at once: an asset has no draft worth previewing, and a page
   * can't be published while it points at an unpublished one. With `user`, that user's right to create assets is checked.
   */
  upload(file: UploadFile, options?: { id?: string; folder?: string; alt?: string; user?: CmsUser | null }): Promise<string>;
  /** Changes an asset's descriptive fields (alt text, credit, license, folder, focal point) and publishes the change. */
  update(id: string, values: Record<string, unknown>, options?: { user?: CmsUser | null }): Promise<void>;
  /** Deletes the entry, its file and its resized copies. Refused, with where it is used, while anything references it. */
  remove(id: string, options?: { user?: CmsUser | null }): Promise<void>;
  /** The folders assets have been filed under. */
  folders(): Promise<string[]>;
  /**
   * Answers a GET under the storage's base URL: a stored file, or with `?w=` a resized copy, made on first request
   * and kept. An SVG with `?color=` (a hex color, without its #) has its `currentColor` drawn in that color, as it
   * would be inline. Null when the URL is not under the base URL, so a host can try it before its own routes.
   */
  serve(request: Request): Promise<Response | null>;
}

const slug = (name: string) =>
  name
    .normalize("NFKD")
    // The accents that normalizing split off their letters.
    .replace(/\p{M}+/gu, "")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .toLowerCase();

export function createAssetLibrary(options: {
  cms: Cms;
  storage: AssetStorage;
  transformer: ImageTransformer;
  /** The largest upload accepted, in bytes. 25 MB unless set. */
  maxBytes?: number;
  widths?: readonly number[];
  ratios?: readonly string[];
}): AssetLibrary {
  const { cms, storage, transformer } = options;
  const maxBytes = options.maxBytes ?? 25 * 1024 * 1024;
  const widths = options.widths ?? IMAGE_WIDTHS;
  const ratios = options.ratios ?? IMAGE_RATIOS;
  const acting = (user: CmsUser | null | undefined) => (user === undefined ? cms : cms.as(user));
  const making = new Map<string, Promise<Uint8Array | null>>();

  const headers = (mime: string): Record<string, string> => {
    const base: Record<string, string> = {
      "content-type": mime,
      // A key is never reused, and a variant's URL names everything that shapes it.
      "cache-control": "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
    };
    // An SVG is a document that can hold script. Served sandboxed, it can be shown but can't act as this site.
    if (mime === "image/svg+xml") base["content-security-policy"] = "sandbox; default-src 'none'; style-src 'unsafe-inline'";
    if (DOWNLOAD_ONLY.has(mime)) {
      base["content-disposition"] = "attachment";
      base["content-security-policy"] = "sandbox; default-src 'none'";
    }
    return base;
  };
  const answer = (data: Uint8Array, mime: string) => new Response(data as ConstructorParameters<typeof Response>[0], { headers: { ...headers(mime), "content-length": String(data.byteLength) } });
  const refuse = (status: number, message: string) => new Response(message, { status, headers: { "content-type": "text/plain; charset=utf-8" } });

  async function makeVariant(key: string, variant: Variant): Promise<{ data: Uint8Array; mime: string } | null> {
    const found = await cms.find(ASSET_TYPE, { where: { storageKey: key }, select: { mime: true, width: true, focalX: true, focalY: true }, limit: 1 });
    const asset = found[0] as { mime?: string; width?: number; focalX?: number; focalY?: number } | undefined;
    if (!asset || !RESIZABLE.includes(asset.mime ?? "")) return null;
    // The crop follows the asset's focal point as it is now, not whatever the URL says.
    const focal = focalPercent({ x: asset.focalX, y: asset.focalY });
    const name = [variant.width, ...(variant.ratio ? [variant.ratio.replace(":", "x"), `f${focal.x}-${focal.y}`] : [])].join("-");
    const cached = `${VARIANTS}/${key}/${name}.${variant.format}`;
    const mime = FORMAT_MIMES[variant.format]!;
    const kept = await storage.get(cached);
    if (kept) return { data: kept, mime };
    // Two requests for the same new variant share one resize.
    let pending = making.get(cached);
    if (!pending) {
      pending = (async () => {
        const original = await storage.get(key);
        if (!original) return null;
        const data = await transformer.transform(original, {
          width: variant.width,
          ratio: variant.ratio ? ratioOf(variant.ratio) : undefined,
          focal: { x: focal.x / 100, y: focal.y / 100 },
          format: variant.format,
        });
        await storage.put(cached, data);
        return data;
      })().finally(() => making.delete(cached));
      making.set(cached, pending);
    }
    const data = await pending;
    return data ? { data, mime } : null;
  }

  return {
    async upload(file, uploadOptions = {}) {
      if (file.data.byteLength === 0) throw new UploadError("The file is empty.");
      if (file.data.byteLength > maxBytes) throw new UploadError(`The file is larger than ${Math.floor(maxBytes / (1024 * 1024))} MB.`);
      const id = uploadOptions.id ?? crypto.randomUUID();
      if (!/^[A-Za-z0-9][A-Za-z0-9-]*$/.test(id)) throw new UploadError(`"${id}" can't be an asset id.`);

      // What the bytes are decides the type. The name and the browser's claim don't.
      const image = await transformer.info(file.data);
      const dot = file.name.lastIndexOf(".");
      const named = dot > 0 ? file.name.slice(dot + 1).toLowerCase() : "";
      const extension = image ? IMAGE_EXTENSIONS[image.mime] : named in UPLOAD_TYPES ? named : undefined;
      const mime = image ? image.mime : UPLOAD_TYPES[named];
      if (!extension || !mime) throw new UploadError(`${named ? `.${named} files` : "Files of this kind"} can't be uploaded. Images, PDF, CSV, MP4, WebM, MP3, WOFF2 and Word documents can.`);
      if (extension === "docx" && !ZIP_SIGNATURE.every((byte, at) => file.data[at] === byte)) throw new UploadError("This file isn't a Word document.");

      const key = `${id}/${slug(dot > 0 ? file.name.slice(0, dot) : file.name) || "file"}.${extension}`;
      await storage.put(key, file.data);
      try {
        await acting(uploadOptions.user).create(
          ASSET_TYPE,
          {
            url: storage.url(key),
            mime,
            filename: file.name.slice(0, 200),
            size: file.data.byteLength,
            storageKey: key,
            ...(image ? { width: image.width, height: image.height } : {}),
            ...(uploadOptions.folder ? { folder: uploadOptions.folder } : {}),
            ...(uploadOptions.alt ? { alt: uploadOptions.alt } : {}),
          },
          { id },
        );
        await cms.publish(id);
      } catch (error) {
        await storage.deleteAll(id);
        throw error;
      }
      return id;
    },

    async update(id, values, updateOptions = {}) {
      const api = acting(updateOptions.user);
      const entry = await api.get(id);
      if (!entry || entry.type !== ASSET_TYPE) throw new Error(`No asset "${id}".`);
      const next: Record<string, unknown> = { ...entry.data };
      for (const name of EDITABLE) {
        if (!(name in values)) continue;
        const value = values[name];
        if (value === undefined || value === null || value === "") delete next[name];
        else next[name] = name === "focalX" || name === "focalY" ? Math.min(1, Math.max(0, Number(value))) : value;
      }
      await api.save(id, next);
      await cms.publish(id);
    },

    async remove(id, removeOptions = {}) {
      const api = acting(removeOptions.user);
      const entry = await api.get(id);
      if (!entry || entry.type !== ASSET_TYPE) throw new Error(`No asset "${id}".`);
      await api.delete(id);
      const key = entry.data.storageKey;
      if (typeof key !== "string" || !isStorageKey(key)) return;
      const folder = key.split("/")[0]!;
      await storage.deleteAll(folder);
      await storage.deleteAll(`${VARIANTS}/${folder}`);
    },

    async folders() {
      const { rows } = await cms.db.query<{ folder: string }>(`select distinct folder from ${quote(tableName(ASSET_TYPE))} where folder is not null and folder <> '' order by folder`);
      return rows.map((row) => row.folder);
    },

    async serve(request) {
      const url = new URL(request.url);
      if (!url.pathname.startsWith(`${storage.baseUrl}/`)) return null;
      if (request.method !== "GET" && request.method !== "HEAD") return refuse(405, "Method not allowed");
      let key: string;
      try {
        key = decodeURIComponent(url.pathname.slice(storage.baseUrl.length + 1));
      } catch {
        return refuse(404, "Not found");
      }
      if (!isStorageKey(key) || key.startsWith(`${VARIANTS}/`)) return refuse(404, "Not found");

      if (!url.searchParams.has("w")) {
        const data = await storage.get(key);
        const extension = key.slice(key.lastIndexOf(".") + 1);
        const mime = Object.entries(IMAGE_EXTENSIONS).find(([, known]) => known === extension)?.[0] ?? UPLOAD_TYPES[extension];
        if (!data || !mime) return refuse(404, "Not found");
        const color = url.searchParams.get("color");
        if (color === null) return answer(data, mime);
        if (mime !== "image/svg+xml" || !/^(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(color)) return refuse(400, "Only an SVG takes a color, as 3 or 6 hex digits.");
        return answer(new TextEncoder().encode(new TextDecoder().decode(data).replace(/currentColor/gi, `#${color}`)), mime);
      }
      const parsed = parseVariant(url.searchParams, { widths, ratios });
      if (!parsed.ok) return refuse(400, parsed.error);
      const made = await makeVariant(key, parsed.variant);
      return made ? answer(made.data, made.mime) : refuse(404, "Not found");
    },
  };
}

export { fileStorage, isStorageKey, type AssetStorage } from "./storage";
export { sharpTransformer, type ImageInfo, type ImageTransformer, type TransformSpec } from "./transform";
