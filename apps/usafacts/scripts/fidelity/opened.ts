import type { Page } from "@playwright/test";
import { join } from "node:path";
import { collect, type Box, type Collected, type CollectOptions } from "./collect";
import { slug } from "./record";
import { captureMotion, classifyMotion, type MotionRead } from "./motion";

/** Where the shot of a state, as it stands open, is kept. */
export const stateShotOf = (pagesDir: string, path: string, side: string, width: number, state: string) => join(pagesDir, slug(path), `${side}-${width}.state-${state.replace("/", "--")}.jpg`);

// FID-9: what a reader sees only after acting. Each state is opened the way the live site opens it, on both sides, on
// two sample pages that have it (appendix B), and collected as a part of its own, `state:<name>`. FID-15: the live
// controls that say they open or switch something, and which state covers each.

/** A control: what it matches, and the text or label it carries (a regular expression's source), where that is needed. */
export interface Opener {
  css: string;
  text?: string;
}

export interface OpenedState {
  name: string;
  /** What appendix B calls it. */
  about: string;
  how: "click" | "hover";
  widths: readonly number[];
  live: Opener;
  here: Opener;
  pages: readonly string[];
  /** Not opened while a page is recorded: what it fetches isn't measured (a video's player, a list a service fills). */
  unrecorded?: true;
  /** One level in (FID-9's nested states): a control inside the opened surface. */
  nested?: { name: string; live: Opener; here: Opener };
}

const BOTH = [1280, 390] as const;
const WIDE = [1280] as const;
const PHONE = [390] as const;
const anyDetails = (css: string) => `${css} > summary`;

export const STATES: readonly OpenedState[] = [
  { name: "header-more", about: 'Header "More"', how: "hover", widths: WIDE, live: { css: "header button[aria-expanded]", text: "^More$" }, here: { css: anyDetails("header .uf-nav-more") }, pages: ["/explainers/what-is-a-visa/visa-category/a-1","/articles/debt-ceiling-definition"] },
  { name: "header-menu", about: "Header menu", how: "click", widths: PHONE, live: { css: "header button[aria-label='Menu']" }, here: { css: "header .uf-menu-button" }, pages: ["/explainers/what-is-a-visa/visa-category/a-1","/articles/debt-ceiling-definition"] },
  { name: "header-subscribe", about: "Header subscribe", how: "click", widths: WIDE, live: { css: "header button[aria-haspopup='dialog']", text: "^Subscribe$" }, here: { css: "header .uf-subscribe" }, pages: ["/explainers/what-is-a-visa/visa-category/a-1","/articles/debt-ceiling-definition"] },
  { name: "header-search", about: "Header search", how: "click", widths: BOTH, live: { css: "header button[aria-label='Search']" }, here: { css: "header .uf-search" }, pages: ["/explainers/what-is-a-visa/visa-category/a-1","/articles/debt-ceiling-definition"] },
  {
    name: "title-picker",
    about: "Title picker",
    how: "click",
    widths: BOTH,
    live: { css: "h1 [role='button'][aria-haspopup='dialog']" },
    here: { css: "main h1 [aria-haspopup='dialog']" },
    pages: ["/explainers/what-is-a-visa/visa-category/a-1","/answers/what-percentage-of-public-school-funding-comes-from-the-federal-government/state/connecticut"],
    // The live group headers are spans with a chevron, not buttons.
    nested: { name: "group", live: { css: "span[class*='hover:cursor-pointer']:has(> svg)" }, here: { css: "details > summary" } },
  },
  { name: "picker-card", about: "Picker card", how: "click", widths: BOTH, live: { css: "button[aria-haspopup='dialog']", text: "^Find new" }, here: { css: "main .uf-picker-card-open" }, pages: ["/answers/what-is-the-income-of-a-us-household/county/suffolk-city-va","/answers/what-is-the-income-of-a-us-household/county/williamsburg-city-va"] },
  { name: "sources-methodology", about: "Sources: methodology", how: "click", widths: BOTH, live: { css: "button[aria-haspopup='dialog']", text: "^Methodology for this page" }, here: { css: "main button.uf-sources-disclosure", text: "^Methodology for this page" }, pages: ["/answers/how-many-people-live-in-subsidized-housing/county/carlton-county-mn","/explainers/what-does-the-us-government-do/agency/us-department-of-education"] },
  { name: "sources-ai", about: 'Sources: "Our approach to AI"', how: "click", widths: BOTH, live: { css: "button[aria-haspopup='dialog']", text: "^Our approach to AI" }, here: { css: "main button.uf-sources-disclosure", text: "^Our approach to AI" }, pages: ["/explainers/what-is-a-visa/visa-category/a-1","/answers/what-percentage-of-public-school-funding-comes-from-the-federal-government/state/connecticut"] },
  { name: "agencies-see-all", about: 'Sources: agencies "See all"', how: "click", widths: BOTH, live: { css: "button:not([aria-expanded])", text: "^See all$" }, here: { css: "main summary", text: "^See all$" }, pages: ["/articles/ask-an-analyst/the-clock-on-congressional-sessions-analyst-notes","/just-the-facts/do-you-qualify/cash"] },
  { name: "jump-to", about: 'Guide "Jump to"', how: "click", widths: BOTH, live: { css: "button[aria-haspopup='menu']", text: "^Jump to$" }, here: { css: "main :is(.uf-jump, .uf-jump-to) > summary" }, pages: ["/guides/border-security","/articles/agency-spending"] },
  { name: "annotation", about: "Rich text annotation", how: "click", widths: BOTH, live: { css: "span[role='button'][aria-haspopup='dialog']:not(h1 *)" }, here: { css: "main label.cms-annotation" }, pages: ["/articles/are-fewer-kids-playing-sports","/articles/ask-an-analyst/the-clock-on-congressional-sessions-analyst-notes"] },
  {
    name: "chart-sources",
    about: "Chart sources",
    how: "click",
    widths: BOTH,
    live: { css: "button[aria-label='open sources panel']" },
    here: { css: "main button.uf-sources" },
    pages: ["/answers/what-percentage-of-public-school-funding-comes-from-the-federal-government/state/connecticut","/articles/how-many-americans-have-been-impeached"],
    nested: { name: "agency", live: { css: "button[aria-expanded]" }, here: { css: "details > summary" } },
  },
  { name: "chart-downloads", about: "Chart downloads", how: "click", widths: BOTH, live: { css: "button[aria-label='download']" }, here: { css: anyDetails("main .uf-chart-download") }, pages: ["/answers/what-percentage-of-public-school-funding-comes-from-the-federal-government/state/connecticut","/articles/how-many-americans-have-been-impeached"] },
  { name: "chart-described", about: '"This chart described"', how: "click", widths: BOTH, live: { css: "button[aria-expanded]", text: "^This chart described$" }, here: { css: "main button.uf-chart-described" }, pages: ["/answers/what-is-the-income-of-a-us-household/county/suffolk-city-va","/articles/ask-an-analyst/bls-revisions"] },
  { name: "table-see-all", about: 'Table: "See all (N)"', how: "click", widths: BOTH, live: { css: "button[aria-expanded]", text: "^See all \\(\\d+\\)$" }, here: { css: "main label.uf-table-more" }, pages: ["/answers/where-do-foreign-students-attend-school/country/united-states","/explainers/what-are-the-constitutional-amendments/amendment/10"] },
  { name: "table-row", about: "Table: a row", how: "click", widths: BOTH, live: { css: "tr[aria-expanded]" }, here: { css: "main .uf-table-row:has(.uf-table-details)" }, pages: ["/answers/how-much-do-households-spend-on-rent/metro-area/seattle-wa","/explainers/what-are-the-constitutional-amendments/amendment/10"] },
  { name: "newsletter-collapsed", about: "Collapsed newsletter", how: "click", widths: BOTH, live: { css: "button[aria-haspopup='dialog']:not(header *)", text: "^(Subscribe|Get |Want more|Continue your)" }, here: { css: "main .uf-nl-trigger" }, pages: ["/explainers/what-is-a-visa/visa-category/a-1","/answers/how-many-people-have-a-disability/county/houston-county-al"] },
  { name: "trust-module", about: "Trust module", how: "click", widths: BOTH, live: { css: "button[aria-expanded='false']:not([aria-haspopup])", text: "^(Government data|Rigorous|Nonpartisan)" }, here: { css: "main .uf-trust details:not([open]) > summary" }, pages: ["/press-partners"] },
  { name: "collapsible", about: "Collapsible section", how: "click", widths: BOTH, live: { css: "button[aria-expanded][aria-controls]:not([aria-haspopup]):not([aria-label]):not(header *)", text: "^(?!This chart described$|See all \\(\\d+\\)$).+" }, here: { css: anyDetails("main .uf-collapsible") }, pages: ["/just-the-facts/do-you-qualify/cash","/crash-course/election-integrity","/just-the-facts/do-you-qualify/education"] },
  { name: "accordion", about: "Accordion list", how: "click", widths: BOTH, live: { css: "details > summary" }, here: { css: anyDetails("main details.uf-dropdown") }, pages: ["/answers/how-many-people-have-a-disability/county/houston-county-al","/articles/how-much-do-you-pay-in-gas-taxes"] },
  { name: "brand-articles", unrecorded: true, about: 'Brand articles "See all"', how: "click", widths: BOTH, live: { css: "button[aria-haspopup='dialog']", text: "^Read more$" }, here: { css: "main .uf-index-all" }, pages: ["/government-and-policy","/ai-and-tech"] },
  { name: "asset-list", about: "Asset list", how: "click", widths: BOTH, live: { css: "button[aria-haspopup='menu']", text: "^(?!Jump to$|Select a location$).+" }, here: { css: anyDetails("main .uf-asset-menu") }, pages: ["/class-materials"] },
  { name: "how-we-can-help", about: '"How we can help"', how: "click", widths: BOTH, live: { css: "button[aria-haspopup='dialog']", text: "^Find the data" }, here: { css: "main .uf-help [aria-haspopup='dialog']" }, pages: ["/press-partners"] },
  { name: "related-by-place", about: "Related by place", how: "click", widths: BOTH, live: { css: "button[aria-haspopup='menu']", text: "^Select a location$" }, here: { css: "main .uf-geo-related [aria-haspopup]" }, pages: ["/signup/data-we-depend-on","/data-we-depend-on"] },
  { name: "more-topics", about: 'Related pages index "More topics"', how: "click", widths: WIDE, live: { css: "button[aria-haspopup='dialog']", text: "^More topics$" }, here: { css: "main :is(button, summary)", text: "^More topics$" }, pages: ["/economy"] },
  { name: "video-lightbox", unrecorded: true, about: "Video lightbox", how: "click", widths: BOTH, live: { css: "button[aria-label='play video']" }, here: { css: "main .uf-video-start" }, pages: ["/answers/how-many-people-live-in-subsidized-housing/county/carlton-county-mn","/articles/how-does-marriage-vary-by-state"] },
  { name: "video-cta", unrecorded: true, about: "Video call to action", how: "click", widths: BOTH, live: { css: "button[aria-haspopup='dialog']", text: "^Watch video" }, here: { css: "main .uf-video-cta-open" }, pages: ["/answers/who-does-the-us-trade-with/country/united-states"] },
];

/** Live controls that open something no state measures, each with the reason (FID-9's list of what is left out). */
export const LEFT_OUT: readonly { name: string; live: Opener; reason: string }[] = [
  { name: "related tabs", live: { css: "[role='tab']" }, reason: "Related by place's tabs switch between lists the search service fills (REL-1); the list it opens is measured as related-by-place." },
  { name: "the AI chat", live: { css: "button", text: "^Ask" }, reason: "The chat service isn't called." },
];

export interface StateResult {
  name: string;
  opened: boolean;
  /** Why a state didn't open: its control isn't on the page at this width, or nothing showed. */
  why?: string;
  /** The opened surface against the screen, and the screen's width and height. */
  screen?: Box;
  view?: [number, number];
  /** What lies behind the surface: a scrim's color and filter, or "none" where the page shows through. */
  behind?: { color: string; filter: string };
  /** Where its control stood on the screen when it was pressed. */
  control?: Box;
  /** ANIM-4: the surface's motion as it opened and as Escape closed it, as each side declares it. */
  motion?: { open: MotionRead[]; close?: MotionRead[] };
  /** Requests the opening asked for that the recording lacks (FID-9: a page is retaken only for these), and what they were. */
  refused: number;
  refusedUrls?: string[];
}

/** Marks the first shown control that matches, so the browser's own pointer and keys can act on it. */
function markOpener(args: { opener: Opener; within: string | null }): boolean {
  const scope = args.within ? document.querySelector(args.within) : document;
  if (!scope) return false;
  const pattern = args.opener.text ? new RegExp(args.opener.text) : null;
  for (const element of scope.querySelectorAll(args.opener.css)) {
    const rect = element.getBoundingClientRect();
    if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || rect.width < 2 || rect.height < 2) continue;
    const label = (element.getAttribute("aria-label") || (element as HTMLElement).innerText || "").replace(/\s+/g, " ").trim();
    if (pattern && !pattern.test(label)) continue;
    element.setAttribute("data-fid-opener", "");
    return true;
  }
  return false;
}

/** What shows now, so what opens can be told from what was there. */
function noteShown() {
  const isShown = (element: Element) => {
    const rect = element.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0 || !element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    // Laid out but folded away: clipped to nothing by a container that hides its overflow (a row's details, closed).
    // A fixed element escapes its containers' clipping; the page's own scroll lock (on body or html) isn't a fold.
    if (getComputedStyle(element).position === "fixed") return true;
    let ancestor = element.parentElement;
    for (let depth = 0; ancestor && ancestor !== document.body && ancestor !== document.documentElement && depth < 8; depth++, ancestor = ancestor.parentElement) {
      const style = getComputedStyle(ancestor);
      if (style.position === "fixed") break;
      if (style.overflow === "visible") continue;
      const box = ancestor.getBoundingClientRect();
      if (Math.min(rect.bottom, box.bottom) - Math.max(rect.top, box.top) < 1 || Math.min(rect.right, box.right) - Math.max(rect.left, box.left) < 1) return false;
    }
    return true;
  };
  const shown = new WeakSet<Element>();
  for (const element of document.querySelectorAll("body *")) if (isShown(element)) shown.add(element);
  (window as unknown as { fidShown: WeakSet<Element> }).fidShown = shown;
}

/**
 * The opened surface: of what shows now and didn't before, the outermost elements that hold something (a scrim holds
 * nothing), and their nearest common container. Marked, measured against the screen, with what lies behind it.
 */
function markSurface(args: { within: string | null }): { screen: Box; view: [number, number]; behind: { color: string; filter: string } } | null {
  const before = (window as unknown as { fidShown: WeakSet<Element> }).fidShown;
  const scope = (args.within && document.querySelector(args.within)) || document.body;
  const isShown = (element: Element) => {
    const rect = element.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0 || !element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    // Laid out but folded away: clipped to nothing by a container that hides its overflow (a row's details, closed).
    // A fixed element escapes its containers' clipping; the page's own scroll lock (on body or html) isn't a fold.
    if (getComputedStyle(element).position === "fixed") return true;
    let ancestor = element.parentElement;
    for (let depth = 0; ancestor && ancestor !== document.body && ancestor !== document.documentElement && depth < 8; depth++, ancestor = ancestor.parentElement) {
      const style = getComputedStyle(ancestor);
      if (style.position === "fixed") break;
      if (style.overflow === "visible") continue;
      const box = ancestor.getBoundingClientRect();
      if (Math.min(rect.bottom, box.bottom) - Math.max(rect.top, box.top) < 1 || Math.min(rect.right, box.right) - Math.max(rect.left, box.left) < 1) return false;
    }
    return true;
  };
  const holds = (element: Element) => ((element as HTMLElement).innerText ?? "").trim().length > 0 || element.querySelector("img, svg, canvas, iframe, video, input, textarea, select") !== null;
  const fresh: Element[] = [];
  for (const element of scope.querySelectorAll("*")) {
    if (before.has(element) || !isShown(element) || element.closest("[data-fid-opener]:is(button, label, a, summary, [role=button])")) continue;
    if (element.parentElement && !before.has(element.parentElement) && isShown(element.parentElement) && element.parentElement !== scope && scope.contains(element.parentElement)) continue;
    if (holds(element)) fresh.push(element);
  }
  if (!fresh.length) return null;
  // What a press opens shows where the reader is; a lazy image or chart that loads further down the page meanwhile
  // isn't part of it, and would widen the surface to the page.
  const near = fresh.filter((element) => {
    const rect = element.getBoundingClientRect();
    return rect.top < innerHeight * 1.25 && rect.bottom > -innerHeight * 0.25;
  });
  if (near.length) fresh.splice(0, fresh.length, ...near);
  let surface: Element = fresh[0]!;
  for (const other of fresh.slice(1)) while (!surface.contains(other) && surface.parentElement) surface = surface.parentElement;
  surface.setAttribute("data-fid-surface", "");
  const rect = surface.getBoundingClientRect();
  const screen: Box = [rect.left, rect.top, rect.width, rect.height].map((value) => Math.round(value * 10) / 10) as Box;
  const points = [
    [4, 4],
    [innerWidth - 4, innerHeight - 4],
    [4, innerHeight - 4],
    [innerWidth - 4, 4],
  ].filter(([x, y]) => x! < rect.left || x! > rect.right || y! < rect.top || y! > rect.bottom);
  let behind = { color: "covers the screen", filter: "none" };
  if (points.length) {
    const [x, y] = points[0]!;
    const hit = document.elementFromPoint(x!, y!);
    const dialog = surface.closest("dialog");
    // A modal dialog answers for its backdrop too: the point is the backdrop only when it lies outside the dialog's box.
    const box = dialog?.getBoundingClientRect();
    const covers = box ? box.width >= innerWidth - 1 && box.height >= innerHeight - 1 : false;
    const onBackdrop = box ? covers || x! < box.left || x! > box.right || y! < box.top || y! > box.bottom : false;
    // An open popover's backdrop takes no pointer, so the point hits the page under it: it answers for it all the same.
    const popover = surface.closest("[popover]");
    const popoverBackdrop = popover?.matches(":popover-open") ? getComputedStyle(popover, "::backdrop") : undefined;
    if (dialog && dialog.matches(":modal") && hit && onBackdrop && (hit === dialog || dialog.contains(hit))) {
      const style = getComputedStyle(dialog, "::backdrop");
      behind = { color: style.backgroundColor, filter: style.backdropFilter };
    } else if (popoverBackdrop && (popoverBackdrop.backgroundColor !== "rgba(0, 0, 0, 0)" || popoverBackdrop.backdropFilter !== "none")) {
      behind = { color: popoverBackdrop.backgroundColor, filter: popoverBackdrop.backdropFilter };
    } else {
      behind = { color: "none", filter: "none" };
      for (let at = hit; at && at !== document.documentElement; at = at.parentElement) {
        const style = getComputedStyle(at);
        const box = at.getBoundingClientRect();
        const covers = box.width >= innerWidth - 1 && box.height >= innerHeight - 1 && (style.position === "fixed" || style.position === "absolute");
        if (covers && (style.backgroundColor !== "rgba(0, 0, 0, 0)" || style.backdropFilter !== "none")) {
          behind = { color: style.backgroundColor, filter: style.backdropFilter };
          break;
        }
      }
    }
  }
  return { screen, view: [innerWidth, innerHeight], behind };
}

/** Playwright's reason a press failed, in a few words. */
function plainReason(error: string): string {
  // Playwright colours its log for a terminal; the escapes go.
  const text = error.replace(new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, "g"), "");
  if (/intercepts pointer events/.test(text)) return "something else covers it";
  if (/not visible/.test(text)) return "it isn't visible";
  if (/not stable/.test(text)) return "it keeps moving";
  if (/disabled/.test(text)) return "it's disabled";
  if (/detached/.test(text)) return "it left the page";
  if (/Timeout/.test(text)) return "it didn't take the press in 3 s";
  return text.split("\n")[0]!.slice(0, 80);
}

function clearMarks() {
  for (const element of document.querySelectorAll("[data-fid-opener], [data-fid-surface], [data-fid-outer]")) for (const name of ["data-fid-opener", "data-fid-surface", "data-fid-outer"]) element.removeAttribute(name);
}

const settleMotion = (page: Page) =>
  page
    .waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== "running" || animation.effect?.getComputedTiming().iterations === Infinity), undefined, { timeout: 3000 })
    .catch(() => {});

/** The items of one part, out of a collection of the whole page. */
function onlyPart(collected: Collected, name: string): Pick<Collected, "runs" | "images" | "parts"> {
  return { runs: collected.runs.filter((run) => run.part === name), images: collected.images.filter((image) => image.part === name), parts: collected.parts.filter((part) => part.name === name) };
}

/** Opens each state the page has at this width, collects it as its part and adds it to `into`, then loads the page again. */
export async function measureStates(page: Page, options: { path: string; side: "live" | "here"; width: number; collectOptions: CollectOptions; into: Collected; reload: () => Promise<void>; refusedSince: () => number; refusedList?: () => readonly string[]; states?: readonly OpenedState[]; shot?: (state: string) => Promise<void> }): Promise<StateResult[]> {
  const results: StateResult[] = [];
  for (const state of options.states ?? STATES) {
    if (!state.pages.includes(options.path) || !state.widths.includes(options.width)) continue;
    const opener = options.side === "live" ? state.live : state.here;
    const refusedBefore = options.refusedSince();
    const opened = await openOne(page, state.name, state.how, opener, null, options);
    const { clicked: _clicked, ...result } = opened;
    const asked = options.refusedSince() - refusedBefore;
    results.push({ name: state.name, ...result, refused: asked, ...(asked && options.refusedList ? { refusedUrls: [...new Set(options.refusedList().slice(refusedBefore))] } : {}) });
    const stateResult = results.at(-1)!;
    if (opened.opened && state.nested) {
      const inner = options.side === "live" ? state.nested.live : state.nested.here;
      const nested = await openOne(page, `${state.name}/${state.nested.name}`, "click", inner, "[data-fid-outer]", options);
      const { clicked: _nestedClicked, ...nestedResult } = nested;
      results.push({ name: `${state.name}/${state.nested.name}`, ...nestedResult, refused: 0 });
    }
    // ANIM-4: what closing it with Escape sets moving, read before the page is loaded again.
    if (opened.opened && state.how === "click" && stateResult.motion) {
      await page.keyboard.press("Escape").catch(() => {});
      // Where Escape sets nothing moving (focus outside a surface that listens for it), its own close button is pressed.
      const moving = await page.evaluate(captureMotion).catch(() => 0);
      // It is looked for from the surface's fixed container, which holds the close where the surface is only its list.
      const marked = moving
        ? false
        : await page
            .evaluate(() => {
              let box = document.querySelector("[data-fid-outer]");
              while (box && box.parentElement && getComputedStyle(box).position !== "fixed" && box.tagName !== "DIALOG") box = box.parentElement;
              const close = box?.querySelector(":is(button, [role='button']):is([aria-label*='close' i], :has([aria-label*='close' i]))");
              close?.setAttribute("data-fid-close", "");
              return Boolean(close);
            })
            .catch(() => false);
      if (marked) {
        await page.locator("[data-fid-close]").first().click({ timeout: 2000 }).catch(() => {});
        await page.evaluate(captureMotion).catch(() => 0);
      }
      stateResult.motion.close = await page.evaluate(classifyMotion, { selector: "[data-fid-outer]", closing: true }).catch(() => []);
    }
    await page.evaluate(clearMarks).catch(() => {});
    await page.mouse.move(0, 0).catch(() => {});
    // Closing isn't measured, and a section unfolded in place doesn't close: the next state starts from a fresh load.
    if (opened.opened || opened.clicked) await options.reload();
  }
  return results;
}

async function openOne(page: Page, name: string, how: "click" | "hover", opener: Opener, within: string | null, options: { width: number; collectOptions: CollectOptions; into: Collected; shot?: (state: string) => Promise<void> }): Promise<Omit<StateResult, "name" | "refused"> & { clicked?: boolean }> {
  const part = `state:${name}`;
  const found = await page.evaluate(markOpener, { opener, within }).catch(() => false);
  if (!found) return { opened: false, why: "no control for it here at this width" };
  const target = page.locator("[data-fid-opener]").last();
  const inHeader = await target.evaluate((element) => element.closest("header") !== null).catch(() => false);
  if (inHeader) await page.evaluate(() => scrollTo(0, 0));
  else {
    await target.evaluate((element) => element.scrollIntoView({ block: "center" })).catch(() => {});
    // A reader's last few pixels of scrolling, which a header that hides on scroll sees on both sides once their pages
    // are listening.
    await page.waitForTimeout(250);
    await page.mouse.wheel(0, 12);
  }
  await page.waitForTimeout(400);
  // What the scroll set moving (a section that fades in as it comes into view) settles before what shows is noted, and
  // what shows has stopped changing.
  await settleMotion(page);
  await page
    .waitForFunction(
      () => {
        const count = [...document.querySelectorAll("body *")].filter((element) => element.checkVisibility({ opacityProperty: true, visibilityProperty: true })).length;
        const state = window as unknown as { fidCount?: number; fidSame?: number };
        state.fidSame = state.fidCount === count ? (state.fidSame ?? 0) + 1 : 0;
        state.fidCount = count;
        return state.fidSame >= 3;
      },
      undefined,
      { timeout: 4000, polling: 150 },
    )
    .catch(() => {});
  await page.evaluate(noteShown);
  let pressedAt: Box | undefined;
  try {
    // Pressed where it stands, as a reader would: Playwright's own press scrolls the control first, and a scroll up
    // brings back a header that hides on scroll.
    const box = await target.boundingBox();
    pressedAt = box ? ([box.x, box.y, box.width, box.height].map((value) => Math.round(value)) as Box) : undefined;
    const onScreen = box && box.width > 0 && box.y >= 0 && box.y + box.height <= (page.viewportSize()?.height ?? 0);
    const covered = onScreen ? await target.evaluate((element, [x, y]) => { const hit = document.elementFromPoint(x!, y!); return !hit || !(element === hit || element.contains(hit)); }, [box!.x + box!.width / 2, box!.y + box!.height / 2]) : true;
    if (onScreen && !covered) {
      if (how === "hover") await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
      else await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);
    } else if (how === "hover") await target.hover({ timeout: 3000 });
    else await target.click({ timeout: 3000 });
  } catch (error) {
    return { opened: false, why: `couldn't ${how} its control: ${plainReason(String(error))}` };
  }
  // ANIM-4: what the press set moving, kept before it settles, and sorted once the surface is known.
  await page.evaluate(captureMotion).catch(() => 0);
  await page.waitForTimeout(how === "hover" ? 600 : 300);
  await settleMotion(page);
  // Images in what just opened load once it shows (lazy in a closed dialog): they are waited for, on both sides.
  await page
    .waitForFunction(() => [...document.querySelectorAll("dialog[open] img, :popover-open img, details[open] img")].every((image) => (image as HTMLImageElement).complete), undefined, { timeout: 4000 })
    .catch(() => {});
  const surface = await page.evaluate(markSurface, { within }).catch(() => null);
  await page.evaluate(() => document.querySelector("[data-fid-opener]")?.removeAttribute("data-fid-opener")).catch(() => {});
  if (!surface) return { opened: false, why: "nothing showed", clicked: true };
  const opening = await page.evaluate(classifyMotion, { selector: "[data-fid-surface]", closing: false }).catch(() => [] as MotionRead[]);
  const collected: Collected = await page.evaluate(collect, { ...options.collectOptions, partAttribute: null, partSelectors: { [part]: "[data-fid-surface]" } });
  const own = onlyPart(collected, part);
  options.into.runs.push(...own.runs);
  options.into.images.push(...own.images);
  options.into.parts.push(...own.parts);
  // The screen as it stands open, for the sheet's side-by-side (MATCH-3): the surface, its place and what lies behind.
  await options.shot?.(name).catch(() => {});
  // A nested state is looked for inside this one, under another mark, so it is collected as its own part.
  if (within === null)
    await page
      .evaluate(() => {
        const element = document.querySelector("[data-fid-surface]");
        element?.removeAttribute("data-fid-surface");
        element?.setAttribute("data-fid-outer", "");
      })
      .catch(() => {});
  return { opened: true, screen: surface.screen, view: surface.view, behind: surface.behind, control: pressedAt, motion: { open: opening } };
}

/**
 * FID-15: each shown control on the page that says it opens or switches something, and the state or left-out entry
 * that covers it.
 */
export function listControls(args: { states: { name: string; live: Opener }[]; leftOut: { name: string; live: Opener }[] }): { text: string; tag: string; part: string; covered: string | null }[] {
  const out: { text: string; tag: string; part: string; covered: string | null }[] = [];
  const matches = (element: Element, opener: Opener, label: string) => element.matches(opener.css) && (!opener.text || new RegExp(opener.text).test(label));
  for (const element of document.querySelectorAll("[aria-expanded], [aria-haspopup]:not([aria-haspopup='false']), [role='tab'], summary")) {
    const rect = element.getBoundingClientRect();
    if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || rect.width < 2 || rect.height < 2) continue;
    if (element.closest("[id^='termly'], [class*='termly']")) continue;
    const label = (element.getAttribute("aria-label") || (element as HTMLElement).innerText || "").replace(/\s+/g, " ").trim();
    const covered = [...args.states, ...args.leftOut].find((entry) => matches(element, entry.live, label))?.name ?? null;
    out.push({ text: label.slice(0, 60), tag: element.tagName.toLowerCase(), part: element.closest("header") ? "header" : element.closest("footer") ? "footer" : "main", covered });
  }
  return out;
}

/**
 * Appendix B's "Header on scroll", reported and not scored: where the header's top is after scrolling down 600 px, and
 * after scrolling back up 300.
 */
export async function headerOnScroll(page: Page): Promise<{ down: number; up: number } | null> {
  const top = () => page.evaluate(() => {
    const header = [...document.querySelectorAll("header")].find((each) => each.getBoundingClientRect().height > 0);
    return header ? Math.round(header.getBoundingClientRect().top) : null;
  });
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(150);
  await page.evaluate(() => scrollTo(0, 600));
  await page.waitForTimeout(700);
  const down = await top();
  await page.evaluate(() => scrollTo(0, 300));
  await page.waitForTimeout(700);
  const up = await top();
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(400);
  return down === null || up === null ? null : { down, up };
}
