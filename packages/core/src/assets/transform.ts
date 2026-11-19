import type { Focal, ImageFormat } from "./variants";
import { cropRect } from "./variants";

export interface ImageInfo {
  width: number;
  height: number;
  /** The MIME type of what the bytes really are, whatever the upload claimed. */
  mime: string;
}

export interface TransformSpec {
  width: number;
  /** width / height of the crop. Without one the image keeps its proportions. */
  ratio?: number;
  focal?: Focal;
  format: ImageFormat;
  quality?: number;
}

/** Reads and resizes images. `sharpTransformer` is the one that ships; a host can put an image service behind this instead. */
export interface ImageTransformer {
  /** Null for bytes that aren't an image it can read. */
  info(data: Uint8Array): Promise<ImageInfo | null>;
  transform(data: Uint8Array, spec: TransformSpec): Promise<Uint8Array>;
}

const mimes: Record<string, string> = { jpeg: "image/jpeg", jpg: "image/jpeg", png: "image/png", webp: "image/webp", avif: "image/avif", heif: "image/avif", gif: "image/gif", tiff: "image/tiff", svg: "image/svg+xml" };

/** Resizing with sharp (libvips). It is imported on first use, so a host that never touches images doesn't load it. */
export function sharpTransformer(): ImageTransformer {
  const load = async () => (await import("sharp")).default;
  return {
    async info(data) {
      const sharp = await load();
      try {
        const meta = await sharp(data).metadata();
        const mime = mimes[meta.format ?? ""];
        if (!mime || !meta.width || !meta.height) return null;
        // EXIF orientations 5 to 8 are rotated a quarter turn: what is shown is height by width.
        const turned = (meta.orientation ?? 1) >= 5;
        return { width: turned ? meta.height : meta.width, height: turned ? meta.width : meta.height, mime };
      } catch {
        return null;
      }
    },
    async transform(data, spec) {
      const sharp = await load();
      // rotate() with no angle applies the EXIF orientation, so sizes below are of the image as it is seen.
      const upright = await sharp(data).rotate().toBuffer({ resolveWithObject: true });
      let image = sharp(upright.data);
      let frame = { width: upright.info.width, height: upright.info.height };
      if (spec.ratio) {
        const crop = cropRect(frame, spec.ratio, spec.focal);
        image = image.extract(crop);
        frame = crop;
      }
      const width = Math.min(spec.width, frame.width);
      image = image.resize({ width, height: Math.round((width * frame.height) / frame.width), fit: "fill" });
      const quality = spec.quality ?? 78;
      if (spec.format === "webp") image = image.webp({ quality });
      else if (spec.format === "avif") image = image.avif({ quality: Math.round(quality * 0.7) });
      else if (spec.format === "jpeg") image = image.jpeg({ quality, mozjpeg: true });
      else image = image.png();
      return new Uint8Array(await image.toBuffer());
    },
  };
}
