import type { Page } from "@playwright/test";

// FID-14: what a link, button, summary or field does under the pointer and with keyboard focus, on both sides, at 1280,
// with transitions switched off. A change is a property that moved from rest, on the control itself or on what it holds
// (an icon, an underline), with the value it moved to.

export interface ControlChange {
  /** The block (by id) or shell part the control sits in. */
  owner: string;
  /** This site's component name for the block, where the page says it. */
  component: string | null;
  tag: string;
  text: string;
  hover: string[];
  focus: string[];
}

export interface InteractOptions {
  idAttribute: string;
  nameAttribute: string | null;
  partAttribute: string | null;
  partSelectors: Record<string, string>;
  ignore: string;
}

const NO_MOTION = "*, *::before, *::after { transition: none !important; animation: none !important; }";

/** Marks one control of each kind in each block or part, skipping one whose resting styles match one already marked. */
function markControls(options: InteractOptions): { index: number; owner: string; component: string | null; tag: string; text: string; inHeader: boolean }[] {
  const partOf = (element: Element): string | null => {
    if (options.partAttribute) {
      const part = element.closest(`[${options.partAttribute}]`);
      if (part) return part.getAttribute(options.partAttribute);
    }
    for (const [name, selector] of Object.entries(options.partSelectors)) if (element.closest(selector)) return name;
    return null;
  };
  const resting = (element: Element) => {
    const style = getComputedStyle(element);
    return [style.color, style.backgroundColor, style.fontWeight, style.textDecorationLine, style.borderTopWidth, style.borderTopColor, style.borderRadius, style.fontSize].join("|");
  };
  const seen = new Map<string, Set<string>>();
  const out: { index: number; owner: string; component: string | null; tag: string; text: string; inHeader: boolean }[] = [];
  [...document.querySelectorAll("a[href], button, summary, input:not([type='hidden']), select, textarea, [role='button']")].forEach((element, index) => {
    if (options.ignore && element.closest(options.ignore)) return;
    const rect = element.getBoundingClientRect();
    if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || rect.width < 2 || rect.height < 2) return;
    if (element.closest("dialog:not([open]), [popover]:not(:popover-open)")) return;
    // A control inside the label that names it is read as that label: the words a split trigger shows and its whole
    // box, as one control (a title picker's phrase, whose button is its chevron).
    const label = (element as HTMLButtonElement).labels?.[0];
    const reader = label && label.contains(element) ? label : element;
    const part = partOf(element);
    const block = element.closest(`[${options.idAttribute}]`);
    const owner = part ? `p:${part}` : block ? `b:${block.getAttribute(options.idAttribute)}` : "page";
    const component = part ? null : options.nameAttribute && block ? block.getAttribute(options.nameAttribute) : null;
    const tag = element.tagName.toLowerCase();
    const kind = `${owner}|${tag === "a" ? "a" : tag === "summary" || tag === "button" || element.getAttribute("role") === "button" ? "button" : "field"}`;
    const styles = seen.get(kind) ?? seen.set(kind, new Set()).get(kind)!;
    const key = resting(reader);
    if (styles.has(key)) return;
    styles.add(key);
    element.setAttribute("data-fid-ctl", String(index));
    reader.setAttribute("data-fid-read", String(index));
    const text = ((reader !== element ? (reader as HTMLElement).innerText : "") || element.getAttribute("aria-label") || (element as HTMLElement).innerText || element.getAttribute("placeholder") || "").replace(/\s+/g, " ").trim().slice(0, 60);
    out.push({ index, owner, component, tag, text, inHeader: element.closest("header") !== null });
  });
  return out;
}

const PROPS = ["color", "backgroundColor", "borderTopColor", "borderBottomColor", "textDecorationLine", "textDecorationColor", "outlineStyle", "outlineWidth", "outlineOffset", "outlineColor", "boxShadow", "opacity", "transform", "fill", "stroke"] as const;

/** The control's styles and those of what it holds, as the values each property has, by where it is. */
function readStyles(args: { index: number; props: readonly string[] }): Record<string, string[]> {
  const root = document.querySelector(`[data-fid-read="${args.index}"]`) ?? document.querySelector(`[data-fid-ctl="${args.index}"]`);
  if (!root) return {};
  const out: Record<string, string[]> = {};
  // An icon drawn through a <use> (ICON-2's sprite) is read as its symbol's shapes, each painted as the browser paints
  // it: its own fill or stroke, currentColor being the use's color, or else what the use passes down.
  const probe = document.createElement("span");
  const asColor = (value: string) => {
    probe.style.color = "";
    probe.style.color = value;
    document.body.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  };
  const shapesOf = (use: Element): (Element | Record<string, string>)[] => {
    const symbol = document.getElementById((use.getAttribute("href") ?? "").slice(1));
    const shapes = symbol ? [...symbol.querySelectorAll("path, circle, rect, ellipse, line, polyline, polygon")] : [];
    if (shapes.length === 0) return [use];
    const style = getComputedStyle(use) as unknown as Record<string, string>;
    return shapes.map((shape) => {
      const painted = (prop: "fill" | "stroke") => {
        const own = shape.getAttribute(prop) ?? (shape as SVGElement).style?.[prop];
        if (!own) return style[prop] ?? "";
        if (own.toLowerCase() === "currentcolor") return style.color ?? "";
        return own === "none" ? "none" : asColor(own);
      };
      return new Proxy(style, { get: (target, key: string) => (key === "fill" || key === "stroke" ? painted(key) : target[key]) });
    });
  };
  const nodes = [root, ...[...root.querySelectorAll("*")].flatMap((node) => (node.tagName.toLowerCase() === "use" ? shapesOf(node) : [node])).slice(0, 16)];
  nodes.forEach((node, at) => {
    const style = (node instanceof Element ? getComputedStyle(node) : node) as unknown as Record<string, string>;
    for (const prop of args.props) {
      if ((prop === "borderTopColor" && style.borderTopWidth === "0px") || (prop === "borderBottomColor" && style.borderBottomWidth === "0px")) continue;
      if (prop === "textDecorationColor" && style.textDecorationLine === "none") continue;
      if (prop.startsWith("outline") && prop !== "outlineStyle" && style.outlineStyle === "none") continue;
      const where = at === 0 ? "self" : "inside";
      (out[`${where} ${prop}`] ??= []).push(style[prop] ?? "");
    }
  });
  return out;
}

/** What moved from rest: each property, where it is, and the values it moved to. */
export function changes(rest: Record<string, string[]>, after: Record<string, string[]>): string[] {
  const out = new Set<string>();
  for (const [key, values] of Object.entries(after)) {
    const before = rest[key] ?? [];
    values.forEach((value, at) => {
      if (before[at] !== value) out.add(`${key} → ${value}`);
    });
  }
  return [...out].sort();
}

/** The name a shell control's shots are kept under. */
export const controlShotName = (owner: string, text: string, stage: "rest" | "hover" | "focus") => `ctl-${owner.slice(2)}-${text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || "control"}-${stage}`;

/**
 * Reads each control at rest, under the pointer and with focus. With `shot`, a shell part's controls are also shot in
 * each of the three, for the sheet's side-by-side.
 */
export async function measureInteractions(page: Page, options: InteractOptions, shot?: (name: string, image: Buffer) => Promise<void>): Promise<ControlChange[]> {
  const style = await page.addStyleTag({ content: NO_MOTION });
  const out: ControlChange[] = [];
  try {
    await page.evaluate(() => scrollTo(0, 0));
    const controls = await page.evaluate(markControls, options);
    for (const control of controls) {
      const box = await page.evaluate(({ index, inHeader }) => {
        const element = (document.querySelector(`[data-fid-read="${index}"]`) ?? document.querySelector(`[data-fid-ctl="${index}"]`)) as HTMLElement | null;
        if (!element) return null;
        // The page scrolls to the control, and nothing inside it does: scrollIntoView would also scroll a carousel's
        // track to a later slide, and leave it there for the controls measured after.
        if (inHeader) scrollTo(0, 0);
        else scrollTo(scrollX, scrollY + element.getBoundingClientRect().top - innerHeight / 2 + element.getBoundingClientRect().height / 2);
        const rect = element.getBoundingClientRect();
        const x = rect.left + rect.width / 2;
        const y = rect.top + rect.height / 2;
        // A control a reader can't reach where it stands (a carousel's slide beside the screen, or clipped by its
        // track) isn't read: which slide shows depends on what was pressed before it, so it would flip between runs.
        const hit = x >= 0 && x < innerWidth && y >= 0 && y < innerHeight ? document.elementFromPoint(x, y) : null;
        if (!hit || !(hit === element || element.contains(hit) || hit.contains(element))) return null;
        return { x, y, w: rect.width, h: rect.height };
      }, control);
      if (!box) continue;
      const snap = shot && control.owner.startsWith("p:") ? async (stage: "rest" | "hover" | "focus") => {
        const clip = { x: Math.max(0, box.x - box.w / 2 - 12), y: Math.max(0, box.y - box.h / 2 - 12), width: box.w + 24, height: box.h + 24 };
        await shot(controlShotName(control.owner, control.text, stage), await page.screenshot({ type: "jpeg", quality: 80, clip })).catch(() => {});
      } : async () => {};
      await page.mouse.move(1, 1);
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur?.());
      const rest = await page.evaluate(readStyles, { index: control.index, props: PROPS });
      await snap("rest");
      await page.mouse.move(box.x, box.y);
      const hovered = await page.evaluate(readStyles, { index: control.index, props: PROPS });
      await snap("hover");
      await page.mouse.move(1, 1);
      await page.keyboard.press("Shift");
      await page.evaluate((index) => (document.querySelector(`[data-fid-ctl="${index}"]`) as HTMLElement | null)?.focus({ preventScroll: true }), control.index);
      const focused = await page.evaluate(readStyles, { index: control.index, props: PROPS });
      await snap("focus");
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur?.());
      out.push({ owner: control.owner, component: control.component, tag: control.tag, text: control.text, hover: changes(rest, hovered), focus: changes(rest, focused) });
    }
  } finally {
    await page.evaluate(() => {
      for (const element of document.querySelectorAll("[data-fid-ctl]")) element.removeAttribute("data-fid-ctl");
      for (const element of document.querySelectorAll("[data-fid-read]")) element.removeAttribute("data-fid-read");
    });
    await style.evaluate((element) => (element as Element).remove()).catch(() => {});
    await page.evaluate(() => scrollTo(0, 0));
  }
  return out;
}
