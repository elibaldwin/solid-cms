// FID-2: what the browser says about a page, on either side: each block's box and ground, each run of text with its
// type and color, each image, icon and frame's box. `collect` runs in the page, so it uses nothing from outside itself.

export type Box = [x: number, y: number, w: number, h: number];

export interface CollectedBlock {
  id: string;
  /** The component's name, where the page says it (here, in the measurement mode). */
  name: string | null;
  /** The index of the block it sits in. */
  parent: number | null;
  part: string | null;
  box: Box;
  ground: { bg: string; border: string; radius: string; shadow: string };
  flow: { display: string; direction: string; columns: number; gap: string };
  /** Measured by an inner box the component names (data-fid-box), as its live block carries its attributes there. */
  inner?: true;
  /** The box and ground of its one child, where it has one: live's component inside Builder's wrapper (DECISIONS 0166). */
  only?: { box: Box; ground: { bg: string; border: string; radius: string; shadow: string } };
}

export interface CollectedRun {
  text: string;
  box: Box;
  block: number | null;
  part: string | null;
  family: string;
  size: number;
  weight: number;
  lh: number;
  ls: number;
  case: string;
  style: string;
  color: string;
  deco: string;
  /** How its glyphs are smoothed (-webkit-font-smoothing): unsmoothed text looks heavier at the same weight. */
  smooth: string;
  /** What of it shows, where a parent that hides its overflow cuts it; absent when all of it shows. */
  visible?: Box;
  /** Which item of a list (options.items) it is in, counted in page order, so lists that differ can pair by place. */
  item?: number;
  /** Inside stored rich text (this site's side): where an owner's decision on rich text applies (FID-11). */
  rich?: boolean;
}

/** FID-18: an element inside a block or part that draws a ground, a border or a clipping corner. */
export interface CollectedLook {
  /** Its words, or its nearest worded ancestor's, marked: what pairs it with the other side's, in its owner. */
  key: string;
  box: Box;
  block: number | null;
  part: string | null;
  bg: string;
  /** Each side's border, top, right, bottom, left: "1px rgb(…)" or "none". */
  border: [string, string, string, string];
  radius: string;
  /** What shows behind it: its ancestors' grounds composited, over the page's white. */
  behind: string;
  /** A block's root or the element its scored ground is read from: a partner for pairing, never listed alone. */
  root?: true;
}

export interface CollectedImage {
  /** img, svg, iframe, video, canvas, field (an input, a select or a text area), stand-in (the mark drawn for a missing image), or held (a chart's box held). */
  kind: string;
  box: Box;
  block: number | null;
  part: string | null;
  /** A field's ground. */
  ground?: { bg: string; border: string; radius: string };
  /** What of it shows, where a parent that hides its overflow cuts it (MATCH-9's spills); absent when all of it shows. */
  visible?: Box;
  /** The list item it is in, as a run's: which card of a list it belongs to. */
  item?: number;
}

export interface Collected {
  /** FID-9: the states opened on this page at this width, and FID-15: the live controls that open something. */
  states?: import("./opened").StateResult[];
  /** ANIM-5: the steps' motion. */
  steps?: import("./motion").StepRead[];
  controls?: ReturnType<typeof import("./opened").listControls>;
  /** FID-14: what the page's controls do under the pointer and with focus, at 1280. */
  interactions?: import("./interact").ControlChange[];
  /** Appendix B's header on scroll: its top after scrolling down, and after scrolling back up. */
  headerScroll?: { down: number; up: number } | null;
  /** MATCH-9, at 390: how far the page is wider than the screen, and the outermost element past its edge. */
  sideways?: import("./sideways").Sideways;
  url: string;
  width: number;
  height: number;
  blocks: CollectedBlock[];
  parts: { name: string; box: Box }[];
  runs: CollectedRun[];
  images: CollectedImage[];
  looks?: CollectedLook[];
}

export interface CollectOptions {
  /** The attribute that carries a block's id, and the one that carries its component's name (here only). */
  idAttribute: string;
  nameAttribute: string | null;
  /** The shell's parts: by an attribute that names them (here), or by selectors (there). */
  partAttribute: string | null;
  partSelectors: Record<string, string>;
  /** Elements whose content isn't measured: a consent banner, the tools' own marks. */
  ignore: string;
  /** The items of a list whose entries differ by decision (SEARCH-5): each run says which one, in page order, it is in. */
  items?: string;
  /** What this site draws where a card's image is missing (its mark): collected as a stand-in, which a picture never pairs with. */
  standIns?: string;
  /** A chart's box this site holds while its chart loads or once it couldn't be drawn (CLOAD-1, CLOAD-3): collected as held. */
  heldCharts?: string;
}

/**
 * Runs in the page: whether nothing is part way through a change that ends, a crossfade or a slide, so a page that
 * moves on a timer (the rotating headline) is read between its steps on both sides. Endless motion doesn't count.
 */
export function settled(): boolean {
  return !document.getAnimations().some((animation) => {
    const iterations = animation.effect?.getTiming().iterations ?? 1;
    return animation.playState === "running" && Number.isFinite(iterations);
  });
}

export function collect(options: CollectOptions): Collected {
  const round = (value: number) => Math.round(value * 10) / 10;
  const boxOf = (rect: DOMRect): Box => [round(rect.left + scrollX), round(rect.top + scrollY), round(rect.width), round(rect.height)];
  // The part of a drawing its clipping parents let show: an absolute one escapes a parent that doesn't place it.
  /** `inside`: the rect is the element's own content (text), which its own overflow cuts too. */
  const visibleOf = (element: Element, rect: DOMRect, inside = false): { visible?: Box } => {
    let [left, top, right, bottom] = [rect.left, rect.top, rect.right, rect.bottom];
    const own = getComputedStyle(element);
    if (inside && (own.overflowX !== "visible" || own.overflowY !== "visible")) {
      const clip = element.getBoundingClientRect();
      [left, top, right, bottom] = [Math.max(left, clip.left), Math.max(top, clip.top), Math.min(right, clip.right), Math.min(bottom, clip.bottom)];
    }
    let absolute = getComputedStyle(element).position === "absolute";
    for (let at = element.parentElement; at && at !== document.body; at = at.parentElement) {
      const style = getComputedStyle(at);
      // An absolute drawing is cut from its containing block (the first positioned parent) outward.
      const placesIt = absolute && style.position !== "static";
      if ((style.overflowX !== "visible" || style.overflowY !== "visible") && (!absolute || placesIt)) {
        const clip = at.getBoundingClientRect();
        [left, top, right, bottom] = [Math.max(left, clip.left), Math.max(top, clip.top), Math.min(right, clip.right), Math.min(bottom, clip.bottom)];
      }
      if (placesIt) absolute = style.position === "absolute";
      // An absolute parent takes what it holds with it: from there up, only its containing block cuts.
      else if (!absolute && style.position === "absolute") absolute = true;
    }
    if (left === rect.left && top === rect.top && right === rect.right && bottom === rect.bottom) return {};
    return { visible: [round(left + scrollX), round(top + scrollY), round(Math.max(0, right - left)), round(Math.max(0, bottom - top))] };
  };
  const itemList = options.items ? [...document.querySelectorAll(options.items)] : [];
  const itemOf = (element: Element): number | undefined => {
    if (!options.items) return undefined;
    const item = element.closest(options.items);
    return item ? itemList.indexOf(item) : undefined;
  };
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  const colors = new Map<string, string>();
  /** A color as its resolved value, alpha included, however it is written. */
  const color = (value: string) => {
    const known = colors.get(value);
    if (known !== undefined) return known;
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = "#000";
    context.fillStyle = value;
    context.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
    const out = a === 0 ? "transparent" : a === 255 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${Math.round((a! / 255) * 100) / 100})`;
    colors.set(value, out);
    return out;
  };
  const ignored = options.ignore ? new Set(document.querySelectorAll(options.ignore)) : new Set<Element>();
  const isIgnored = (element: Element) => {
    for (let at: Element | null = element; at; at = at.parentElement) if (ignored.has(at)) return true;
    return false;
  };
  const clippedCache = new Map<Element, boolean>();
  /** Hidden for the eye and kept for a screen reader: clipped away, or in a box a pixel wide with its overflow hidden. */
  const clipped = (element: Element | null): boolean => {
    if (!element || element === document.body) return false;
    const cached = clippedCache.get(element);
    if (cached !== undefined) return cached;
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    const own =
      /rect\(0(px)?,? 0(px)?,? 0(px)?,? 0(px)?\)/.test(style.clip) ||
      /inset\(50%/.test(style.clipPath) ||
      (style.overflow !== "visible" && (rect.width <= 1 || rect.height <= 1));
    const found = own || clipped(element.parentElement);
    clippedCache.set(element, found);
    return found;
  };
  const shown = (element: Element) => element.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !clipped(element);

  // Parts of the shell.
  const partOf = new Map<Element, string>();
  if (options.partAttribute) for (const element of document.querySelectorAll(`[${options.partAttribute}]`)) partOf.set(element, element.getAttribute(options.partAttribute)!);
  for (const [name, selector] of Object.entries(options.partSelectors)) for (const element of document.querySelectorAll(selector)) if (!partOf.has(element)) partOf.set(element, name);
  const parts: Collected["parts"] = [];
  for (const [element, name] of partOf) if (shown(element) && !isIgnored(element)) parts.push({ name, box: boxOf(element.getBoundingClientRect()) });
  const partCache = new Map<Element, string | null>();
  const partAt = (element: Element | null): string | null => {
    if (!element) return null;
    const cached = partCache.get(element);
    if (cached !== undefined) return cached;
    const own = partOf.get(element);
    const found = own ?? partAt(element.parentElement);
    partCache.set(element, found);
    return found;
  };

  // Blocks: the outermost element with each id, where it shows.
  const blocks: CollectedBlock[] = [];
  const blockIndex = new Map<Element, number>();
  const blockCache = new Map<Element, number | null>();
  const blockAt = (element: Element | null): number | null => {
    if (!element) return null;
    const cached = blockCache.get(element);
    if (cached !== undefined) return cached;
    const own = blockIndex.get(element);
    const found = own ?? blockAt(element.parentElement);
    blockCache.set(element, found);
    return found;
  };
  const transparent = (value: string) => color(value) === "transparent";
  /** The nearest text decoration on the text's element or an inline ancestor of it. */
  const decorationOf = (from: Element) => {
    for (let at: Element | null = from; at && at !== document.body; at = at.parentElement) {
      const style = getComputedStyle(at);
      if (style.textDecorationLine !== "none") return style.textDecorationLine;
      if (!style.display.startsWith("inline")) break;
    }
    return "none";
  };
  /** Where a block's ground is drawn: its root, or the one child that fills it. */
  const groundOf = (root: Element) => {
    const rootBox = root.getBoundingClientRect();
    let at: Element = root;
    for (;;) {
      const style = getComputedStyle(at);
      if (!transparent(style.backgroundColor) || parseFloat(style.borderTopWidth) > 0 || style.boxShadow !== "none") return at;
      const children = [...at.children].filter((child) => shown(child));
      if (children.length !== 1) return root;
      const box = children[0]!.getBoundingClientRect();
      if (Math.abs(box.width - rootBox.width) > 2 || Math.abs(box.height - rootBox.height) > 2) return root;
      at = children[0]!;
    }
  };
  /** The element that lays out a block's children: down through single children to the first with several. */
  const flowOf = (root: Element) => {
    let at: Element = root;
    for (let depth = 0; depth < 8; depth++) {
      const children = [...at.children].filter((child) => shown(child));
      if (children.length !== 1) break;
      at = children[0]!;
    }
    return at;
  };
  for (const element of document.querySelectorAll(`[${options.idAttribute}]`)) {
    if (!shown(element) || isIgnored(element)) continue;
    const id = element.getAttribute(options.idAttribute)!;
    let outer = element.parentElement?.closest(`[${options.idAttribute}]`);
    while (outer && outer.getAttribute(options.idAttribute) !== id) outer = outer.parentElement?.closest(`[${options.idAttribute}]`) ?? null;
    if (outer) continue;
    // A block whose live counterpart carries its attributes on an inner box (a grid item inside a full-width band)
    // names its own: that box is the block's box, ground and flow.
    const boxed = [...element.querySelectorAll("[data-fid-box]")].find((inner) => inner.closest(`[${options.idAttribute}]`) === element) ?? element;
    const rect = boxed.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) continue;
    const ground = getComputedStyle(groundOf(boxed));
    const flow = getComputedStyle(flowOf(boxed));
    const groundIn = (style: CSSStyleDeclaration) => ({
      bg: color(style.backgroundColor),
      border: parseFloat(style.borderTopWidth) > 0 && style.borderTopStyle !== "none" ? `${style.borderTopWidth} ${style.borderTopStyle} ${color(style.borderTopColor)}` : "none",
      radius: style.borderTopLeftRadius,
      shadow: style.boxShadow === "none" ? "none" : "shadow",
    });
    const children = [...boxed.children].filter((child) => !["STYLE", "SCRIPT", "TEMPLATE"].includes(child.tagName) && shown(child));
    const onlyRect = children.length === 1 ? children[0]!.getBoundingClientRect() : null;
    blockIndex.set(element, blocks.length);
    blocks.push({
      ...(boxed !== element ? { inner: true } : {}),
      id,
      name: options.nameAttribute ? element.getAttribute(options.nameAttribute) : null,
      parent: null,
      part: null,
      box: boxOf(rect),
      ground: {
        bg: color(ground.backgroundColor),
        border: parseFloat(ground.borderTopWidth) > 0 && ground.borderTopStyle !== "none" ? `${ground.borderTopWidth} ${ground.borderTopStyle} ${color(ground.borderTopColor)}` : "none",
        radius: ground.borderTopLeftRadius,
        shadow: ground.boxShadow === "none" ? "none" : "shadow",
      },
      ...(onlyRect && onlyRect.width >= 1 && onlyRect.height >= 1 ? { only: { box: boxOf(onlyRect), ground: groundIn(getComputedStyle(groundOf(children[0]!))) } } : {}),
      flow: {
        display: flow.display,
        direction: flow.flexDirection,
        columns: flow.display.includes("grid") ? flow.gridTemplateColumns.split(" ").filter(Boolean).length : 0,
        gap: flow.columnGap === "normal" ? "0px" : flow.columnGap,
      },
    });
  }
  for (const [element, index] of blockIndex) {
    blocks[index]!.parent = blockAt(element.parentElement);
    blocks[index]!.part = partAt(element);
  }

  // FID-18: what draws inside a block or part, beyond its root's ground (scored above): a ground, a border, or a
  // rounded corner that clips what is in it.
  const scored = new Set<Element>();
  for (const element of blockIndex.keys()) {
    const boxed = [...element.querySelectorAll("[data-fid-box]")].find((inner) => inner.closest(`[${options.idAttribute}]`) === element) ?? element;
    for (let at: Element | null = groundOf(boxed); at && at !== element.parentElement; at = at.parentElement) scored.add(at);
  }
  // Its words as drawn: a script's, a style's or a template's text isn't (a banner holding its page's JSON-LD).
  const wordsOf = (element: Element) => {
    let words = "";
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node && words.length < 80; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (!parent || parent.closest("script, style, noscript, template, select, option") || !parent.checkVisibility()) continue;
      words += (node.textContent ?? "").replace(/\s+/g, "");
    }
    return words.slice(0, 80);
  };
  const rgbaOf = (value: string) => {
    if (value === "transparent") return [0, 0, 0, 0];
    const parts = value.match(/[\d.]+/g)!.map(Number);
    return [parts[0]!, parts[1]!, parts[2]!, parts[3] ?? 1];
  };
  /** One color over another, as the eye sees it. */
  const over = (top: number[], under: number[]) => {
    const alpha = top[3]! + under[3]! * (1 - top[3]!);
    if (alpha === 0) return [0, 0, 0, 0];
    return [0, 1, 2].map((i) => (top[i]! * top[3]! + under[i]! * under[3]! * (1 - top[3]!)) / alpha).concat(alpha);
  };
  const behindCache = new Map<Element, number[]>();
  const behindOf = (element: Element): number[] => {
    const parent = element.parentElement;
    if (!parent) return [255, 255, 255, 1];
    const cached = behindCache.get(parent);
    if (cached) return cached;
    const seen = over(rgbaOf(color(getComputedStyle(parent).backgroundColor)), behindOf(parent));
    behindCache.set(parent, seen);
    return seen;
  };
  const written = (value: number[]) => (value[3]! >= 0.995 ? `rgb(${value.slice(0, 3).map(Math.round).join(", ")})` : `rgba(${value.slice(0, 3).map(Math.round).join(", ")}, ${Math.round(value[3]! * 100) / 100})`);
  const looks: CollectedLook[] = [];
  for (const element of document.querySelectorAll("body *")) {
    if (element.closest("svg, script, style, noscript, template, iframe, input, select, textarea")) continue;
    const block = blockAt(element);
    const part = partAt(element);
    if (block === null && part === null) continue;
    const style = getComputedStyle(element);
    if (style.display === "contents" || style.display === "none") continue;
    const sidesOf = (from: CSSStyleDeclaration) =>
      (["top", "right", "bottom", "left"] as const).map((side) => {
        const width = parseFloat(from.getPropertyValue(`border-${side}-width`));
        const kind = from.getPropertyValue(`border-${side}-style`);
        const tint = color(from.getPropertyValue(`border-${side}-color`));
        return width > 0 && kind !== "none" && kind !== "hidden" && tint !== "transparent" ? `${round(width)}px ${tint}` : "none";
      }) as CollectedLook["border"];
    const sides = sidesOf(style);
    // A rule drawn by a ::before or ::after (a hairline under a section) is its host's, where the host draws none there.
    for (const pseudo of ["::before", "::after"]) {
      const drawn = getComputedStyle(element, pseudo);
      if (drawn.content === "none" || drawn.content === "normal" || drawn.display === "none") continue;
      sidesOf(drawn).forEach((side, at) => {
        if (side !== "none" && sides[at] === "none") sides[at] = side;
      });
    }
    // A ground a picture covers isn't seen (a tile's picture holder, grey until the picture loads).
    const covered = (() => {
      const box = element.getBoundingClientRect();
      return [...element.querySelectorAll("img, picture, video")].some((media) => {
        const inner = media.getBoundingClientRect();
        return inner.width * inner.height >= box.width * box.height * 0.95 && inner.left <= box.left + 1 && inner.top <= box.top + 1;
      });
    })();
    // Nor one a child of the same box paints over with its own (a highlight's stored tint under its theme's).
    const overpainted = [...element.children].some((child) => {
      const box = child.getBoundingClientRect(), own = element.getBoundingClientRect();
      return Math.abs(box.width - own.width) <= 1 && Math.abs(box.height - own.height) <= 1 && Math.abs(box.left - own.left) <= 1 && Math.abs(box.top - own.top) <= 1 && rgbaOf(color(getComputedStyle(child).backgroundColor))[3]! >= 0.99;
    });
    const bg = covered || overpainted ? "transparent" : color(style.backgroundColor);
    const rounded = parseFloat(style.borderTopLeftRadius) > 0 || parseFloat(style.borderBottomRightRadius) > 0;
    const draws = bg !== "transparent" || sides.some((side) => side !== "none") || (rounded && style.overflow !== "visible");
    if (!draws || isIgnored(element) || !shown(element)) continue;
    const rect = element.getBoundingClientRect();
    if (rect.width < 4 || rect.height < 4) continue;
    let key = wordsOf(element);
    if (!key) {
      let at = element.parentElement;
      while (at && !wordsOf(at) && at !== document.body) at = at.parentElement;
      key = `in:${at ? wordsOf(at) : ""}`;
    }
    // Over a picture, what is behind is the picture: the ground is compared as written (a count over a tile's image).
    const overPicture = (() => {
      const parent = element.parentElement;
      if (!parent) return false;
      const [x, y] = [rect.left + rect.width / 2, rect.top + rect.height / 2];
      return [...parent.querySelectorAll("img, picture, video")].some((media) => {
        if (element.contains(media)) return false;
        const box = media.getBoundingClientRect();
        return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
      });
    })();
    looks.push({ key, box: boxOf(rect), block, part, bg, border: sides, radius: style.borderTopLeftRadius, behind: overPicture ? "picture" : written(behindOf(element)), ...(scored.has(element) ? { root: true as const } : {}) });
  }

  // Runs of text: neighbouring text in one line box's container, one style and one block, is one run.
  const normalHeights = new Map<string, number>();
  const probe = document.createElement("span");
  probe.textContent = "Hg";
  probe.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap;line-height:normal;";
  document.body.append(probe);
  const lineHeight = (style: CSSStyleDeclaration) => {
    if (style.lineHeight !== "normal") return round(parseFloat(style.lineHeight));
    const key = `${style.fontFamily}|${style.fontSize}|${style.fontWeight}`;
    let height = normalHeights.get(key);
    if (height === undefined) {
      probe.style.fontFamily = style.fontFamily;
      probe.style.fontSize = style.fontSize;
      probe.style.fontWeight = style.fontWeight;
      height = round(probe.getBoundingClientRect().height);
      normalHeights.set(key, height);
    }
    return height;
  };
  const family = (value: string) =>
    value
      .split(",")[0]!
      .replace(/["']/g, "")
      .trim()
      .toLowerCase()
      .replace(/^_+/, "")
      .replace(/_[0-9a-f]{6}$/, "")
      .replace(/_?fallback$/, "");
  const containerOf = (element: Element) => {
    let at: Element = element;
    while (at.parentElement && getComputedStyle(at).display === "inline") at = at.parentElement;
    return at;
  };
  const runs: CollectedRun[] = [];
  let last: { key: string; container: Element; run: CollectedRun; rect: DOMRect } | undefined;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const skip = "script,style,noscript,template,svg,iframe,textarea,select,option";
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const raw = node.textContent ?? "";
    if (!raw.trim()) continue;
    const element = node.parentElement;
    if (!element || element.closest(skip) || element === probe || !shown(element) || isIgnored(element)) continue;
    range.selectNodeContents(node);
    const rect = range.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) continue;
    const style = getComputedStyle(element);
    const run: CollectedRun = {
      text: raw,
      box: boxOf(rect),
      block: blockAt(element),
      part: partAt(element),
      family: family(style.fontFamily),
      size: round(parseFloat(style.fontSize)),
      weight: Number(style.fontWeight),
      lh: lineHeight(style),
      ls: style.letterSpacing === "normal" ? 0 : round(parseFloat(style.letterSpacing)),
      case: style.textTransform,
      style: style.fontStyle,
      color: color(style.color),
      // The decoration the text is drawn with: a link's underline reaches the spans inside it, which don't say so.
      deco: decorationOf(element),
      smooth: style.getPropertyValue("-webkit-font-smoothing") || "auto",
      ...(element.closest(".cms-rich-text, .uf-rich-text") ? { rich: true } : {}),
      ...(itemOf(element) !== undefined ? { item: itemOf(element)! } : {}),
      ...visibleOf(element, rect, true),
    };
    const container = containerOf(element);
    const key = [run.block, run.part, run.item, run.family, run.size, run.weight, run.lh, run.ls, run.case, run.style, run.color, run.deco, run.smooth].join("|");
    if (last && last.key === key && last.container === container) {
      last.run.text += raw;
      const merged = last.rect;
      const left = Math.min(merged.left, rect.left);
      const top = Math.min(merged.top, rect.top);
      const right = Math.max(merged.right, rect.right);
      const bottom = Math.max(merged.bottom, rect.bottom);
      last.rect = new DOMRect(left, top, right - left, bottom - top);
      last.run.box = boxOf(last.rect);
      const seen = visibleOf(element, last.rect, true).visible;
      if (seen) last.run.visible = seen;
      else delete last.run.visible;
      continue;
    }
    runs.push(run);
    last = { key, container, run, rect };
  }
  probe.remove();
  for (const run of runs) run.text = run.text.replace(/\s+/g, " ").trim();

  const images: CollectedImage[] = [];
  for (const element of document.querySelectorAll("img, svg, iframe, video, canvas")) {
    if (element.tagName.toLowerCase() === "svg" && element.parentElement?.closest("svg")) continue;
    if (!shown(element) || isIgnored(element)) continue;
    const rect = element.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) continue;
    images.push({ kind: element.tagName.toLowerCase(), box: boxOf(rect), block: blockAt(element), part: partAt(element), ...visibleOf(element, rect), ...(itemOf(element) !== undefined ? { item: itemOf(element)! } : {}) });
  }
  for (const element of options.standIns ? document.querySelectorAll(options.standIns) : []) {
    if (!shown(element)) continue;
    const rect = element.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) continue;
    images.push({ kind: "stand-in", box: boxOf(rect), block: blockAt(element), part: partAt(element), ...visibleOf(element, rect), ...(itemOf(element) !== undefined ? { item: itemOf(element)! } : {}) });
  }
  for (const element of options.heldCharts ? document.querySelectorAll(options.heldCharts) : []) {
    if (!shown(element) || isIgnored(element)) continue;
    const rect = element.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) continue;
    images.push({ kind: "held", box: boxOf(rect), block: blockAt(element), part: partAt(element), ...visibleOf(element, rect) });
  }
  // Form fields: each one's box and ground, and its placeholder or value as a run of text in the field's own style.
  for (const element of document.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input, select, textarea")) {
    if (element instanceof HTMLInputElement && ["hidden", "submit", "button", "reset", "image", "checkbox", "radio"].includes(element.type)) continue;
    if (!shown(element) || isIgnored(element)) continue;
    const rect = element.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) continue;
    const style = getComputedStyle(element);
    const block = blockAt(element);
    const part = partAt(element);
    images.push({
      kind: "field",
      box: boxOf(rect),
      block,
      part,
      ground: {
        bg: color(style.backgroundColor),
        border: parseFloat(style.borderTopWidth) > 0 && style.borderTopStyle !== "none" ? `${style.borderTopWidth} ${style.borderTopStyle} ${color(style.borderTopColor)}` : "none",
        radius: style.borderTopLeftRadius,
      },
    });
    const text = (element instanceof HTMLSelectElement ? element.selectedOptions[0]?.textContent : element.value || element.getAttribute("placeholder")) ?? "";
    if (!text.trim()) continue;
    const shown_ = !(element instanceof HTMLSelectElement) && !element.value ? getComputedStyle(element, "::placeholder") : style;
    runs.push({
      text: text.replace(/\s+/g, " ").trim(),
      box: boxOf(rect),
      block,
      part,
      family: family(style.fontFamily),
      size: round(parseFloat(style.fontSize)),
      weight: Number(style.fontWeight),
      lh: lineHeight(style),
      ls: style.letterSpacing === "normal" ? 0 : round(parseFloat(style.letterSpacing)),
      case: style.textTransform,
      style: style.fontStyle,
      color: color(shown_.color),
      deco: style.textDecorationLine,
      smooth: style.getPropertyValue("-webkit-font-smoothing") || "auto",
    });
  }
  return { url: location.href, width: innerWidth, height: document.documentElement.scrollHeight, blocks, parts, runs, images, looks };
}
