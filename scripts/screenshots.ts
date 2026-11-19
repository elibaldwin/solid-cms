import { existsSync, readdirSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { root } from "./docker";

// REVIEW-1: builds the review gallery for a milestone.
//   bun run screenshots M12
// Every app with a "screenshots" script photographs its screens into docs/gallery/<milestone>/ and lists them
// in a manifest; this turns the manifests into one index.html the owner can page through.
const milestone = process.argv[2];
if (!milestone || !/^[\w.-]+$/.test(milestone)) {
  console.error("Usage: bun run screenshots <milestone>   (for example: bun run screenshots M12)");
  process.exit(1);
}
const dir = join(root, "docs", "gallery", milestone);
await rm(dir, { recursive: true, force: true });
await mkdir(dir, { recursive: true });

const run = (command: string[], cwd: string, env: Record<string, string> = {}) =>
  Bun.spawn(command, { cwd, env: { ...process.env, ...env }, stdin: "inherit", stdout: "inherit", stderr: "inherit" }).exited;

if ((await run(["bun", "scripts/db.ts", "up"], root)) !== 0) process.exit(1);
const apps = readdirSync(join(root, "apps"))
  .map((name) => join(root, "apps", name))
  .filter((app) => existsSync(join(app, "package.json")));
for (const app of apps) {
  const scripts = (JSON.parse(await readFile(join(app, "package.json"), "utf8")) as { scripts?: Record<string, string> }).scripts ?? {};
  if (!scripts.screenshots) continue;
  console.log(`Photographing ${basename(app)}…`);
  if ((await run(["bun", "run", "screenshots"], app, { GALLERY_DIR: dir })) !== 0) {
    console.error(`The screenshots of ${basename(app)} failed.`);
    process.exit(1);
  }
}

interface Manifest {
  app: string;
  shots: { file: string; group: string; title: string; note: string }[];
}
const manifests = await Promise.all(
  readdirSync(dir)
    .filter((file) => file.endsWith(".json"))
    .sort()
    .map(async (file) => JSON.parse(await readFile(join(dir, file), "utf8")) as Manifest),
);
const escape = (text: string) => text.replace(/[&<>"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[character]!);
const sections = manifests
  .map((manifest) => {
    const groups = [...new Set(manifest.shots.map((shot) => shot.group))];
    return `<section><h2>${escape(manifest.app)}</h2>${groups
      .map(
        (group) =>
          `<h3>${escape(group)}</h3><div class="grid">${manifest.shots
            .filter((shot) => shot.group === group)
            .map(
              (shot) =>
                `<figure><a href="${escape(shot.file)}"><img src="${escape(shot.file)}" alt="${escape(`${shot.title}, ${shot.note}`)}" loading="lazy"></a><figcaption><strong>${escape(shot.title)}</strong><span>${escape(shot.note)}</span></figcaption></figure>`,
            )
            .join("")}</div>`,
      )
      .join("")}</section>`;
  })
  .join("");
const total = manifests.reduce((count, manifest) => count + manifest.shots.length, 0);
await writeFile(
  join(dir, "index.html"),
  `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Review gallery · ${escape(milestone)}</title>
<style>
  :root { color-scheme: light dark; font: 14px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif; }
  body { margin: 0 auto; max-width: 1500px; padding: 32px 24px 96px; }
  h1 { font-size: 24px; margin: 0; }
  h2 { font-size: 18px; margin: 48px 0 0; padding-top: 24px; border-top: 1px solid color-mix(in srgb, currentColor 15%, transparent); }
  h3 { font-size: 14px; margin: 24px 0 12px; }
  p { margin: 4px 0 0; opacity: 0.7; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(420px, 1fr)); gap: 20px; }
  figure { margin: 0; }
  img { display: block; width: 100%; height: auto; border: 1px solid color-mix(in srgb, currentColor 15%, transparent); border-radius: 8px; }
  figcaption { display: flex; justify-content: space-between; gap: 12px; margin-top: 6px; }
  figcaption span { opacity: 0.65; }
</style>
<h1>Review gallery · ${escape(milestone)}</h1>
<p>${total} screenshots, taken from the production build on ${new Date().toISOString().slice(0, 10)}. Click one to see it at full size. Regenerate with <code>bun run screenshots ${escape(milestone)}</code>.</p>
${sections}
</html>
`,
);
for (const file of readdirSync(dir).filter((name) => name.endsWith(".json"))) await rm(join(dir, file));
console.log(`Wrote ${total} screenshots and index.html to docs/gallery/${milestone}.`);
