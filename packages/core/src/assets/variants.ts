/** What a resized copy of an image is asked for by. Everything here is plain data and runs anywhere, the browser included. */

/** The widths a variant may have. A fixed list, so a URL can't ask for an unbounded number of files. */
export const IMAGE_WIDTHS: readonly number[] = [320, 480, 640, 768, 1024, 1280, 1600, 2000];
/** The smallest served width at least as wide as the one wanted, or the widest there is. */
/** The sizes stored for an image when it is (BLOB-3): what `imageSource` asks for it uncropped. */
export const storedWidths = (own: number, widths: readonly number[] = IMAGE_WIDTHS): number[] => {
  const below = widths.filter((width) => width <= own);
  const above = below.at(-1) === own ? undefined : widths.find((width) => width > own);
  return above === undefined ? below : [...below, above];
};
export const servedWidth = (wanted: number): number => IMAGE_WIDTHS.find((width) => width >= wanted) ?? IMAGE_WIDTHS.at(-1)!;
/** The crops a variant may have, as width:height. */
export const IMAGE_RATIOS: readonly string[] = ["1:1", "5:4", "4:3", "3:2", "16:9", "2:1", "21:9", "4:5", "3:4", "2:3", "9:16"];
export const IMAGE_FORMATS = ["webp", "avif", "jpeg", "png"] as const;
export type ImageFormat = (typeof IMAGE_FORMATS)[number];
/** Image types stored compressed with loss: at their own size, the stored file is what is sent (PIX-2). */
export const LOSSY = ["image/jpeg", "image/webp", "image/avif"];
/** Image types the transformer resizes. Others (SVG, GIF) are served as they are. */
export const RESIZABLE = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/tiff"];

export interface Focal {
  x: number;
  y: number;
}

export interface Variant {
  width: number;
  /** "16:9". Without one the image keeps its own proportions. */
  ratio?: string;
  format: ImageFormat;
}

export const ratioOf = (ratio: string): number => {
  const [w, h] = ratio.split(":").map(Number);
  return w! / h!;
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
/** A focal point as whole percentages, which is as fine as a crop can tell apart. */
export const focalPercent = (focal: Partial<Focal> | undefined): { x: number; y: number } => ({
  x: Math.round(clamp(focal?.x ?? 0.5, 0, 1) * 100),
  y: Math.round(clamp(focal?.y ?? 0.5, 0, 1) * 100),
});

/**
 * The largest rectangle of the wanted proportions that fits in the source, placed so the focal point is as near
 * its center as the edges allow. In source pixels.
 */
export function cropRect(source: { width: number; height: number }, ratio: number, focal: Focal = { x: 0.5, y: 0.5 }): { left: number; top: number; width: number; height: number } {
  const width = Math.min(source.width, Math.round(source.height * ratio));
  const height = Math.min(source.height, Math.round(width / ratio));
  const left = Math.round(clamp(focal.x * source.width - width / 2, 0, source.width - width));
  const top = Math.round(clamp(focal.y * source.height - height / 2, 0, source.height - height));
  return { left, top, width, height };
}

/** The query string that asks the media route for a variant: `w=640&ar=16x9&f=50-30&fm=webp`. */
export function variantQuery(variant: Variant, focal?: Partial<Focal>): string {
  const parts = [`w=${variant.width}`];
  if (variant.ratio) {
    const at = focalPercent(focal);
    parts.push(`ar=${variant.ratio.replace(":", "x")}`, `f=${at.x}-${at.y}`);
  }
  parts.push(`fm=${variant.format}`);
  return parts.join("&");
}

/** Reads a variant back from a query string. Anything outside the allowed widths, crops and formats is refused. */
export function parseVariant(
  params: URLSearchParams,
  allowed: { widths?: readonly number[]; ratios?: readonly string[] } = {},
): { ok: true; variant: Variant } | { ok: false; error: string } {
  const widths = allowed.widths ?? IMAGE_WIDTHS;
  const ratios = allowed.ratios ?? IMAGE_RATIOS;
  const width = Number(params.get("w"));
  if (!widths.includes(width)) return { ok: false, error: `w must be one of ${widths.join(", ")}` };
  const format = (params.get("fm") ?? "webp") as ImageFormat;
  if (!IMAGE_FORMATS.includes(format)) return { ok: false, error: `fm must be one of ${IMAGE_FORMATS.join(", ")}` };
  const asked = params.get("ar");
  if (asked === null) return { ok: true, variant: { width, format } };
  const ratio = asked.replace("x", ":");
  if (!ratios.includes(ratio)) return { ok: false, error: `ar must be one of ${ratios.map((item) => item.replace(":", "x")).join(", ")}` };
  return { ok: true, variant: { width, ratio, format } };
}

export interface ImageSource {
  src: string;
  srcset?: string;
  width?: number;
  height?: number;
}

/**
 * What an `<img>` needs to show an asset responsively: a `src`, a `srcset` of the allowed widths up to the image's
 * own and then the image at its own width (PIX-1), which is the stored file where it was stored with loss and isn't
 * cropped (PIX-2), and the width and height that reserve its space. An asset that
 * can't be resized gets its own URL and size.
 */
export function imageSource(
  asset: { url: string; width?: number; height?: number; mime?: string; focalX?: number; focalY?: number; storageKey?: string; route?: string; sizes?: { base: string; widths: readonly number[] } },
  options: { ratio?: string; format?: ImageFormat; widths?: readonly number[] } = {},
): ImageSource {
  const resizable = Boolean(asset.storageKey && asset.width && asset.height && RESIZABLE.includes(asset.mime ?? ""));
  if (!resizable) return { src: asset.url, width: asset.width, height: asset.height };
  const own = { width: asset.width!, height: asset.height! };
  const frame = options.ratio ? cropRect(own, ratioOf(options.ratio)) : own;
  const allowed = options.widths ?? IMAGE_WIDTHS;
  const focal = { x: asset.focalX, y: asset.focalY };
  const format = options.format ?? "webp";
  // BLOB-3: a size stored when the image was is read from the store; any other is made by the server, once.
  const url = (width: number) =>
    !options.ratio && format === "webp" && asset.sizes?.widths.includes(width) ? `${asset.sizes.base}/${width}.webp` : `${asset.route ?? asset.url}?${variantQuery({ width, ratio: options.ratio, format }, focal)}`;
  const sized = (width: number) => ({ width, height: Math.round((width * frame.height) / frame.width) });
  // Never wider than the pixels there are.
  const sizes = allowed.filter((width) => width <= frame.width).map((width) => ({ url: url(width), ...sized(width) }));
  // PIX-1: an image whose width isn't an allowed one is offered at its own width too, as its largest size. The route
  // serves only allowed widths and never enlarges, so it is asked for at the next one up and comes back as it is.
  const whole = Math.floor(frame.width);
  const above = allowed.find((width) => width > frame.width);
  if (above !== undefined && !sizes.some((size) => size.width === whole)) sizes.push({ url: url(above), width: whole, height: Math.floor(frame.height) });
  // PIX-2: at its own size and uncropped, a file stored with loss is sent as stored, by its plain address.
  if (!options.ratio && LOSSY.includes(asset.mime ?? "") && sizes.at(-1)!.width === whole) sizes.at(-1)!.url = asset.url;
  const largest = sizes.at(-1)!;
  return { src: largest.url, srcset: sizes.map((size) => `${size.url} ${size.width}w`).join(", "), width: largest.width, height: largest.height };
}
