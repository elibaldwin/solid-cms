import { existsSync } from "node:fs";
import { join } from "node:path";

/**
 * The live site's faces, as its globals.css declares them. They are licensed: `bun run fonts` fetches them from the
 * site's static host into .data/fonts, which is never tracked, and the app serves them at /fonts (BASE-4).
 */
export const FONT_HOST = "https://staticweb.usafacts.org/static/fonts/";
export const FONTS_DIR = ".data/fonts";

export interface FontFace {
  family: string;
  weight: number;
  style: "normal" | "italic";
  /** Paths under FONT_HOST, and under FONTS_DIR: woff2 first. */
  files: string[];
}

const aeonik = (weight: number, style: FontFace["style"], name: string): FontFace => ({ family: "Aeonik", weight, style, files: [`aeonik/aeonik-${name}.woff2`, `aeonik/aeonik-${name}.woff`] });

export const fontFaces: FontFace[] = [
  aeonik(400, "normal", "regular"),
  aeonik(400, "italic", "regularitalic"),
  aeonik(500, "normal", "medium"),
  aeonik(500, "italic", "mediumitalic"),
  aeonik(600, "normal", "semibold"),
  aeonik(600, "italic", "semibolditalic"),
  { family: "Aeonik Mono", weight: 400, style: "normal", files: ["aeonik-mono/aeonikmono-regular.woff2"] },
  { family: "Aeonik Mono", weight: 600, style: "normal", files: ["aeonik-mono/aeonikmono-semibold.woff2"] },
];

export const fontFiles = fontFaces.flatMap((face) => face.files);

const fontPath = (file: string) => join(FONTS_DIR, file);

/**
 * The @font-face rules for the files that are on this machine. A face whose files are missing has no rule, so nothing
 * asks for it and the text is set in the family's fallback stack.
 */
export function fontFaceCss(present: (file: string) => boolean = (file) => existsSync(fontPath(file))): string {
  return fontFaces
    .map((face) => {
      const files = face.files.filter(present);
      if (files.length === 0) return "";
      const src = files.map((file) => `url("/fonts/${file}") format("${file.endsWith(".woff2") ? "woff2" : "woff"}")`).join(",");
      return `@font-face{font-family:"${face.family}";font-style:${face.style};font-weight:${face.weight};font-display:swap;src:${src}}`;
    })
    .join("");
}

/** The faces the first screen needs, to preload: the body's regular and medium weights, when they are here. */
export const preloadFonts = (present: (file: string) => boolean = (file) => existsSync(fontPath(file))) =>
  ["aeonik/aeonik-regular.woff2", "aeonik/aeonik-medium.woff2"].filter(present).map((file) => `/fonts/${file}`);

/** A font file's bytes for a request under /fonts, if it is one of the faces and is here. */
export async function fontResponse(pathname: string): Promise<Response | undefined> {
  if (!pathname.startsWith("/fonts/")) return undefined;
  const file = pathname.slice("/fonts/".length);
  if (!fontFiles.includes(file)) return undefined;
  const bytes = Bun.file(fontPath(file));
  if (!(await bytes.exists())) return new Response(null, { status: 404 });
  return new Response(bytes, { headers: { "content-type": file.endsWith(".woff2") ? "font/woff2" : "font/woff", "cache-control": "public, max-age=31536000, immutable" } });
}
