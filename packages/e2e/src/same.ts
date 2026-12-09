import type { Frame, Page } from "@playwright/test";
import { expect } from "./fixtures";

/** What a page draws, as SAME-3 compares the page editor's preview with the page on its own. */
export interface Drawn {
  /** The body's text, white space collapsed. */
  text: string;
  /** The addresses of the images that loaded, sorted: a path on this origin, else the whole address. */
  images: string[];
  /** How many images didn't load. */
  broken: number;
  /** How many of the site's fallback marks are drawn. */
  marks: number;
  /**
   * How many of each thing the site names are drawn: its charts drawn, waiting and failed, say (CLOAD-7). The links a
   * reader can see are always counted, so a fold open in one and closed in the other differs (SAME-4).
   */
  counts: Record<string, number>;
}

export interface DrawnDifference {
  kind: "text" | "image missing" | "image extra" | "broken" | "marks" | "count";
  detail: string;
}

/**
 * What the preview adds that is the editor's and not the page's: outlines and overlays, the marks on regions, the
 * placeholders for an empty slot or an unknown component, and the drop line. Left out of what is compared.
 */
export const EDITOR_OWN = "[data-cms-overlay], [data-cms-mark], [data-cms-region-edit], [data-cms-drop], [data-cms-placeholder], [data-cms-unknown]";

/** Reads what a document draws, once every image in it has loaded or failed (lazy ones are asked for at once). */
export async function readDrawn(target: Page | Frame, marks?: string, root = "body", counts: Readonly<Record<string, string>> = {}): Promise<Drawn> {
  return target.evaluate(
    async ({ own, marks, root, counts }) => {
      const within = document.querySelector(root) ?? document.body;
      const images = [...within.querySelectorAll("img")];
      for (const image of images) if (image.loading === "lazy") image.loading = "eager";
      await Promise.all(
        images.map((image) =>
          image.complete
            ? undefined
            : new Promise<void>((done) => {
                image.addEventListener("load", () => done(), { once: true });
                image.addEventListener("error", () => done(), { once: true });
                setTimeout(done, 10_000);
              }),
        ),
      );
      const editors = [...document.querySelectorAll(own)];
      const isOwn = (element: Element) => editors.some((each) => each.contains(element));
      const address = (src: string) => {
        const url = new URL(src, location.href);
        return url.origin === location.origin ? url.pathname + url.search : url.href;
      };
      const shown = images.filter((image) => image.getAttribute("src") && !isOwn(image));
      const copy = within.cloneNode(true) as HTMLElement;
      for (const element of copy.querySelectorAll(`${own}, script, style, template, noscript`)) element.remove();
      return {
        text: (copy.textContent ?? "").replace(/\s+/g, " ").trim(),
        images: shown
          .filter((image) => image.naturalWidth > 0)
          .map((image) => address(image.getAttribute("src")!))
          .sort(),
        broken: shown.filter((image) => image.naturalWidth === 0).length,
        marks: marks ? [...within.querySelectorAll(marks)].filter((element) => !isOwn(element)).length : 0,
        counts: {
          "links shown": [...within.querySelectorAll("a[href]")].filter((element) => !isOwn(element) && element.checkVisibility()).length,
          ...Object.fromEntries(Object.entries(counts).map(([name, selector]) => [name, [...within.querySelectorAll(selector)].filter((element) => !isOwn(element)).length])),
        },
      };
    },
    { own: EDITOR_OWN, marks, root, counts },
  );
}

/** Where the preview differs from the page: the text around the first place they part, and each image and count. */
export function compareDrawn(page: Drawn, preview: Drawn): DrawnDifference[] {
  const found: DrawnDifference[] = [];
  // The server and the browser lay out the spaces between elements differently, which draws nothing different.
  const [pageText, previewText] = [page.text.replace(/\s/g, ""), preview.text.replace(/\s/g, "")];
  if (pageText !== previewText) {
    let at = 0;
    while (at < pageText.length && pageText[at] === previewText[at]) at++;
    const around = (text: string) => JSON.stringify(text.slice(Math.max(0, at - 40), at + 60));
    found.push({ kind: "text", detail: `at ${at} (spaces aside): the page has ${around(pageText)}, the preview ${around(previewText)}` });
  }
  const left = [...preview.images];
  for (const image of page.images) {
    const index = left.indexOf(image);
    if (index >= 0) left.splice(index, 1);
    else found.push({ kind: "image missing", detail: image });
  }
  for (const image of left) found.push({ kind: "image extra", detail: image });
  if (page.broken !== preview.broken) found.push({ kind: "broken", detail: `${page.broken} on the page, ${preview.broken} in the preview` });
  if (page.marks !== preview.marks) found.push({ kind: "marks", detail: `${page.marks} on the page, ${preview.marks} in the preview` });
  for (const name of new Set([...Object.keys(page.counts), ...Object.keys(preview.counts)])) {
    const [here, there] = [page.counts[name] ?? 0, preview.counts[name] ?? 0];
    if (here !== there) found.push({ kind: "count", detail: `${name}: ${here} on the page, ${there} in the preview` });
  }
  return found;
}

/**
 * Opens a page in the page editor and on its own (its published address, as wide as the preview draws it), and
 * compares what the two draw (SAME-3). `root` is what is compared: the body where the preview draws the site's layout
 * around the page, else the element the page's blocks are drawn in. `counts` names what else is counted on both sides,
 * and `settle` runs on each before it is read: bringing each chart into view and waiting until it has drawn (CLOAD-7).
 */
export async function previewAgainstPage(
  page: Page,
  options: { id: string; path: string; marks?: string; root?: string; counts?: Readonly<Record<string, string>>; settle?: (target: Page | Frame) => Promise<void> },
): Promise<{ differences: DrawnDifference[]; preview: Drawn; page: Drawn }> {
  await page.goto(`/admin/pages/${options.id}`);
  const preview = page.locator('iframe[title="Preview"]');
  await expect(preview).toBeAttached();
  // The preview is ready once it has drawn the page and nothing more is on its way.
  const frame = (await (await preview.elementHandle())!.contentFrame())!;
  await expect.poll(() => frame.evaluate(() => document.body.querySelectorAll("*:not(script, style)").length), { timeout: 20_000 }).toBeGreaterThan(0);
  await page.waitForLoadState("networkidle");
  await options.settle?.(frame);
  const drawnHere = await readDrawn(frame, options.marks, options.root, options.counts);
  const width = await preview.evaluate((element) => element.clientWidth);
  const site = await page.context().newPage();
  try {
    await site.setViewportSize({ width, height: page.viewportSize()?.height ?? 900 });
    await site.goto(options.path, { waitUntil: "networkidle" });
    await options.settle?.(site);
    const drawn = await readDrawn(site, options.marks, options.root, options.counts);
    return { differences: compareDrawn(drawn, drawnHere), preview: drawnHere, page: drawn };
  } finally {
    await site.close();
  }
}
