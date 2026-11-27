import { expect, test } from "bun:test";
import { Glob } from "bun";
import { join, resolve } from "node:path";
import { MOTION_SCRIPT } from "../src/components/modal/motion";

const src = resolve(import.meta.dir, "../src");

test("SHARE-3, SHARE-4: every dialog is drawn in the one frame, which the motion, the scroll lock and the closing polyfill know", async () => {
  const written: string[] = [];
  for await (const path of new Glob("**/*.tsx").scan(src)) {
    if (path === "components/modal/Dialog.tsx") continue;
    if (/<dialog[\s>]/.test(await Bun.file(join(src, path)).text())) written.push(path);
  }
  expect(written).toEqual([]);
  const motion = await Bun.file(join(src, "components/modal/motion.css")).text();
  expect(motion).toContain("html:has(.uf-dialog[open]");
  expect(motion).not.toMatch(/\.uf-modal, \.uf-video-float|\.uf-video-lightbox, \.uf-search-dialog/);
  expect(MOTION_SCRIPT).toContain('var SURFACES = ".uf-dialog";');
});
