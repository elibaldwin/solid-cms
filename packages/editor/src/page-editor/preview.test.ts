import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { expect, test } from "vitest";

const root = join(import.meta.dirname, "..");
const sources = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? sources(join(dir, entry.name)) : /\.tsx?$/.test(entry.name) && !/\.test\./.test(entry.name) ? [join(dir, entry.name)] : []));
const editorFiles = sources(root).filter((file) => !file.endsWith("vite.ts"));
const read = (file: string) => readFileSync(file, "utf8");
const named = (files: string[]) => files.map((file) => relative(root, file)).sort();

test("BARE-2: the preview is put in a frame, greeted and scaled in one place, which the canvas and the diff both draw with", () => {
  expect(named(editorFiles.filter((file) => /<iframe\b/.test(read(file))))).toEqual(["page-editor/preview.tsx"]);
  expect(named(editorFiles.filter((file) => /PREVIEW_READY|PREVIEW_BRIDGE/.test(read(file))))).toEqual(["page-editor/preview.tsx"]);
  expect(named(editorFiles.filter((file) => /\bconnectPreview\(/.test(read(file))))).toEqual(["page-editor/preview.tsx"]);
  for (const user of ["page-editor/PageEditor.tsx", "diff/DiffView.tsx"]) expect(read(join(root, user)), user).toContain("createPreviewFrame(");
});
