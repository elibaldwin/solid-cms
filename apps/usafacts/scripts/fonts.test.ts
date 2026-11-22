import { expect, test } from "bun:test";
import { fontFaceCss, fontFiles, fontResponse, preloadFonts } from "../src/design/fonts";

test("BASE-4: the 14 files of the live site's faces, and none asked for when they aren't here", () => {
  expect(fontFiles).toHaveLength(14);
  expect(fontFaceCss(() => false)).toBe("");
  expect(preloadFonts(() => false)).toEqual([]);
  const woff2Only = fontFaceCss((file) => file.endsWith(".woff2"));
  expect(woff2Only.match(/@font-face/g)).toHaveLength(8);
  expect(woff2Only).not.toContain(".woff\"");
  expect(fontFaceCss((file) => file.includes("aeonikmono"))).toBe(
    '@font-face{font-family:"Aeonik Mono";font-style:normal;font-weight:400;font-display:swap;src:url("/fonts/aeonik-mono/aeonikmono-regular.woff2") format("woff2")}' +
      '@font-face{font-family:"Aeonik Mono";font-style:normal;font-weight:600;font-display:swap;src:url("/fonts/aeonik-mono/aeonikmono-semibold.woff2") format("woff2")}',
  );
});

test("BASE-4: /fonts serves only the faces' own files", async () => {
  expect(await fontResponse("/media/a.woff2")).toBeUndefined();
  expect(await fontResponse("/fonts/aeonik/other.woff2")).toBeUndefined();
  expect(await fontResponse("/fonts/../cms.config.ts")).toBeUndefined();
});
