// BASE-4: `bun run fonts` fetches the live site's faces from its static host into .data/fonts, which git ignores. They
// are licensed: never copy them anywhere tracked. A file already there isn't fetched again.
import { mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { FONT_HOST, FONTS_DIR, fontFiles } from "../../src/design/fonts";

/** woff2 and woff files start with their format's signature; an error page doesn't. */
const isFont = (bytes: Uint8Array, file: string) => new TextDecoder().decode(bytes.slice(0, 4)) === (file.endsWith(".woff2") ? "wOF2" : "wOFF");

let fetched = 0;
let failed = 0;
for (const file of fontFiles) {
  const target = join(FONTS_DIR, file);
  if (await Bun.file(target).exists()) continue;
  const response = await fetch(FONT_HOST + file);
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (!response.ok || !isFont(bytes, file)) {
    console.error(`Couldn't fetch ${file}: ${response.ok ? "what came back isn't a font" : `the host answered ${response.status}`}.`);
    failed++;
    continue;
  }
  await mkdir(dirname(target), { recursive: true });
  await Bun.write(target, bytes);
  fetched++;
}
console.log(`Fonts in ${FONTS_DIR}: ${fetched} fetched, ${fontFiles.length - fetched - failed} already there${failed > 0 ? `, ${failed} couldn't be fetched` : ""}.`);
process.exit(failed > 0 ? 1 : 0);
