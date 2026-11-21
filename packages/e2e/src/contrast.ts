import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";

// A11Y-1 and A11Y-2: text contrast at WCAG AA, 4.5:1 for body text and 3:1 for large text. axe-core decides most
// text. What it can't decide (text over an image, a gradient or a scrim, and a label the color of its own fill, which
// it files as undecided at 1:1) is measured here from the pixels under the text, with the text itself hidden.

/** One piece of text below the ratio it needs. */
export interface ContrastFailure {
  target: string;
  text: string;
  ratio: number;
  required: number;
  measured: "axe" | "pixels";
}

/** What a failure says in a test's output. */
export const describeFailure = (failure: ContrastFailure) =>
  `${failure.target} "${failure.text}" is ${failure.ratio.toFixed(2)}:1, under ${failure.required}:1 (${failure.measured})`;

/** Single glyphs and icons, which aren't read as text. */
const NOT_TEXT = new Set(["shortTextContent", "nonBmp"]);
/** Hides every glyph, so a screenshot shows only what is behind the text. */
const HIDE_TEXT = "*, *::before, *::after { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important; text-decoration-color: transparent !important; caret-color: transparent !important; }";
/**
 * The share of the pixels under a text's line boxes that must reach its ratio. Over a photo the background varies
 * from pixel to pixel; this lets a few specks through, but not a bright patch behind a word.
 */
export const PIXEL_SHARE = 0.95;

interface Measured {
  ratio: number;
  required: number;
}

const ratioOf = (value: unknown) => (typeof value === "number" ? value : Number.parseFloat(String(value ?? "")));

/** Every failure on the page as it is now (or under `include`), from axe-core and from the pixels axe can't judge. */
export async function contrastFailures(page: Page, options: { include?: string } = {}): Promise<ContrastFailure[]> {
  let builder = new AxeBuilder({ page }).withRules(["color-contrast"]);
  if (options.include) builder = builder.include(options.include);
  const { violations, incomplete } = await builder.analyze();
  const failures: ContrastFailure[] = [];
  for (const node of violations.flatMap((rule) => rule.nodes)) {
    const data = (node.any[0]?.data ?? {}) as { contrastRatio?: number; expectedContrastRatio?: string };
    failures.push({ target: node.target.join(" "), text: textOf(node.html), ratio: ratioOf(data.contrastRatio), required: ratioOf(data.expectedContrastRatio), measured: "axe" });
  }
  for (const node of incomplete.flatMap((rule) => rule.nodes)) {
    const key = (node.any[0]?.data as { messageKey?: string } | undefined)?.messageKey ?? "";
    if (NOT_TEXT.has(key)) continue;
    const target = node.target.join(" ");
    const measured = await underText(page.locator(target).first());
    if (measured && measured.ratio < measured.required) failures.push({ target, text: textOf(node.html), ratio: measured.ratio, required: measured.required, measured: "pixels" });
  }
  return failures;
}

const textOf = (html: string) =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);

/**
 * The contrast of an element's text against the pixels under it: the text's color (with its opacity) against what a
 * screenshot shows behind its line boxes once every glyph is hidden. The ratio is the one PIXEL_SHARE of them reach.
 */
export async function underText(element: Locator): Promise<Measured | undefined> {
  if (!(await element.isVisible())) return undefined;
  await element.scrollIntoViewIfNeeded();
  const text = await element.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const rects: [number, number, number, number][] = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.nodeValue?.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) if (rect.width > 0 && rect.height > 0) rects.push([rect.left - box.left, rect.top - box.top, rect.width, rect.height]);
    }
    const style = getComputedStyle(el);
    let opacity = 1;
    for (let at: Element | null = el; at; at = at.parentElement) opacity *= Number(getComputedStyle(at).opacity);
    const size = Number.parseFloat(style.fontSize);
    const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
    return { rects, color: style.color, opacity, required: large ? 3 : 4.5 };
  });
  if (text.rects.length === 0) return undefined;
  const png = await element.screenshot({ animations: "disabled", caret: "hide", scale: "css", style: HIDE_TEXT });
  const ratio = await element.evaluate(
    async (_, { png, rects, color, opacity, share }) => {
      const canvas = new OffscreenCanvas(1, 1);
      const context = canvas.getContext("2d", { willReadFrequently: true })!;
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      const [fr, fg, fb, fa] = context.getImageData(0, 0, 1, 1).data;
      const alpha = (fa! / 255) * opacity;
      const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(png), (char) => char.charCodeAt(0))], { type: "image/png" }));
      const image = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d", { willReadFrequently: true })!;
      image.drawImage(bitmap, 0, 0);
      const pixels = image.getImageData(0, 0, bitmap.width, bitmap.height).data;
      const channel = (value: number) => {
        const c = value / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      };
      const luminance = (r: number, g: number, b: number) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
      const ratios: number[] = [];
      for (const [x, y, width, height] of rects) {
        for (let row = Math.max(0, Math.floor(y)); row < Math.min(bitmap.height, Math.ceil(y + height)); row++) {
          for (let column = Math.max(0, Math.floor(x)); column < Math.min(bitmap.width, Math.ceil(x + width)); column++) {
            const at = (row * bitmap.width + column) * 4;
            const [br, bg, bb] = [pixels[at]!, pixels[at + 1]!, pixels[at + 2]!];
            const text = luminance(fr! * alpha + br * (1 - alpha), fg! * alpha + bg * (1 - alpha), fb! * alpha + bb * (1 - alpha));
            const behind = luminance(br, bg, bb);
            ratios.push((Math.max(text, behind) + 0.05) / (Math.min(text, behind) + 0.05));
          }
        }
      }
      if (ratios.length === 0) return undefined;
      ratios.sort((a, b) => a - b);
      return ratios[Math.floor(ratios.length * (1 - share))];
    },
    { png: png.toString("base64"), rects: text.rects, color: text.color, opacity: text.opacity, share: PIXEL_SHARE },
  );
  return ratio === undefined ? undefined : { ratio, required: text.required };
}

/** What a page's links and buttons are, for forcing their states: everything a pointer or the keyboard acts on. */
export const CONTROLS = 'a[href], button, summary, [role="button"], [role="tab"], input[type="submit"], input[type="button"]';

/**
 * Forces pseudo-classes on every element matching `selector` (Chrome's CSS.forcePseudoState), with transitions off
 * so the forced state's colors apply at once. Returns how many elements, and a function that lifts the state.
 */
export async function forceState(page: Page, selector: string, states: readonly string[]): Promise<{ count: number; release(): Promise<void> }> {
  await page.addStyleTag({ content: "*, *::before, *::after { transition: none !important; animation: none !important; }" });
  const session = await page.context().newCDPSession(page);
  await session.send("DOM.enable");
  await session.send("CSS.enable");
  const { root } = await session.send("DOM.getDocument", { depth: -1 });
  const { nodeIds } = await session.send("DOM.querySelectorAll", { nodeId: root.nodeId, selector });
  for (const nodeId of nodeIds) await session.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: [...states] });
  return {
    count: nodeIds.length,
    async release() {
      for (const nodeId of nodeIds) await session.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: [] }).catch(() => {});
      await session.detach();
    },
  };
}

/** The contrast between two CSS colors, the second opaque: what a label has against its own fill. Runs in the browser. */
export function colorContrast([foreground, background]: readonly [string, string]): number {
  const context = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true })!;
  const rgba = (color: string) => {
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = color;
    context.fillRect(0, 0, 1, 1);
    return [...context.getImageData(0, 0, 1, 1).data];
  };
  const [br, bg, bb] = rgba(background) as [number, number, number, number];
  const [fr, fg, fb, fa] = rgba(foreground) as [number, number, number, number];
  const alpha = fa / 255;
  const channel = (value: number) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const luminance = (r: number, g: number, b: number) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  const text = luminance(fr * alpha + br * (1 - alpha), fg * alpha + bg * (1 - alpha), fb * alpha + bb * (1 - alpha));
  const behind = luminance(br, bg, bb);
  return (Math.max(text, behind) + 0.05) / (Math.min(text, behind) + 0.05);
}
