import { existsSync, readdirSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";

// NAV-1: films navigations frame by frame in the full Chromium binary in new headless mode (the real browser's
// compositor, with no window: nothing on screen takes focus), through CDP's screencast, and writes a strip of the
// frames around each one, a JSON record of its frames and the page's own timings, and an index.html of every strip.
//   bun scripts/filmstrip.ts --out docs/gallery/M38/before --label before --mode dev \
//     --news http://localhost:21200 --store http://localhost:21300 --restaurant http://localhost:21400
// Options: --editor <app> (news), --schemes light,dark, --only sites,editor,sweep, --chains news,store,…,
// --frames <dir> (the raw frames),
// --user admin --password admin, --index (only rewrite index.html from the JSON already in --out).
// It drives running servers and starts none. It isn't part of verify or check.

const args = process.argv.slice(2);
if (args.includes("--help")) {
  console.log("bun scripts/filmstrip.ts --out <dir> --label <label> [--mode dev|prod] [--news <url>] [--store <url>] [--restaurant <url>]\n  [--editor news] [--schemes light,dark] [--only sites,editor,sweep] [--chains …] [--steps …] [--frames <dir>] [--index]\nIt runs the full Chromium binary in new headless mode, with no window. --headed opens one window instead, for a one-off\ncheck that headless can't answer: it needs the owner's go-ahead, and is never the default.");
  process.exit(0);
}
const option = (name: string, fallback?: string) => {
  const at = args.indexOf("--" + name);
  const value = at >= 0 ? args[at + 1] : undefined;
  return value ?? fallback;
};
const out = resolve(option("out") ?? fail("--out <dir> is required"));
const label = option("label") ?? fail("--label <label> is required");
const mode = option("mode", "dev")!;
const schemes = option("schemes", "light,dark")!.split(",") as ("light" | "dark")[];
const only = new Set(option("only", "sites,editor,sweep")!.split(","));
const editorApp = option("editor", "news")!;
const chainNames = option("chains")?.split(",");
const stepIds = option("steps")?.split(",");
const user = option("user", "admin")!;
const password = option("password", "admin")!;
const bases: Record<string, string | undefined> = { news: option("news"), store: option("store"), restaurant: option("restaurant") };

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

// ---------------------------------------------------------------------------------------------------------------
// The scenarios. An element is a JS expression evaluated in the page. Steps without "goto" continue where the last
// one ended. "@<id>" in a goto is where that step ended.

type Act =
  | { click: string }
  | { enter: string }
  | { eval: string }
  | { reload: true }
  | { navigate: string };

interface Step {
  id: string;
  app: string;
  title: string;
  /** What kind of navigation it is: "plain link", "filter", "home to detail", "back", "sign in", "reload", … */
  kind: string;
  goto?: string;
  /** Where a step that continues the chain starts, for running it alone (--steps). */
  at?: string;
  /** Run before the step, unrecorded: fill a form, clear cookies. "cookies" clears the context's cookies first. */
  setup?: string;
  clearCookies?: boolean;
  /** Wait until this is truthy before acting. */
  ready?: string;
  /** Unrecorded clicks before the recorded act, each followed by waiting for its "ready". */
  pre?: { click: string; ready?: string }[];
  act: Act;
  /** A full document load, a change inside the document, or a new tab. */
  expect: "document" | "same-document" | "new-tab";
  /** Undo what the step changed, unrecorded. */
  teardown?: string;
}

interface Chain {
  name: string;
  group: "sites" | "editor" | "sweep";
  /** Run once unrecorded first, so caches are warm as they are for a reader who has been browsing. */
  warm: boolean;
  steps: Step[];
}

const first = (selector: string) => "document.querySelector(" + JSON.stringify(selector) + ")";
const byText = (selector: string, text: string) => "[...document.querySelectorAll(" + JSON.stringify(selector) + ")].find((el) => el.textContent.trim() === " + JSON.stringify(text) + " && !el.disabled)";
const fill = (fields: Record<string, string>) =>
  Object.entries(fields)
    .map(([selector, value]) => "(() => { const el = document.querySelector(" + JSON.stringify(selector) + "); el.value = " + JSON.stringify(value) + "; el.dispatchEvent(new Event('input', { bubbles: true })); })();")
    .join("\n");
const signIn = (wrong = false) => fill({ "#cms-username": user, "#cms-password": wrong ? password + "-wrong" : password });
const opposite = { light: "dark", dark: "light" } as const;

function chains(scheme: "light" | "dark"): Chain[] {
  const all: Chain[] = [
    {
      name: "news",
      group: "sites",
      warm: true,
      steps: [
        { id: "news-home-article", app: "news", kind: "home to detail", title: "News: the front page to its lead story", goto: "/", act: { click: first('a[href="/news/saltings-seawall-temporary-repair-finished"]') }, expect: "document" },
        { id: "news-article-tag", at: "/news/saltings-seawall-temporary-repair-finished", app: "news", kind: "plain link", title: "News: a story to one of its tags", act: { click: first('main a[href^="/tags/"]') }, expect: "document" },
        { id: "news-tag-section", at: "/tags/storms", app: "news", kind: "plain link (header)", title: "News: a tag page to a section, from the header", act: { click: first('a[href="/coast"]') }, expect: "document" },
        { id: "news-section-search", at: "/coast", app: "news", kind: "plain link (header)", title: "News: a section to the search page", act: { click: first('a[href="/search"]') }, expect: "document" },
        { id: "news-search-filter", at: "/search", app: "news", kind: "filter (search form, GET)", title: "News: searching for \"seawall\"", setup: fill({ ".ledger-search-form input": "seawall" }), act: { enter: first(".ledger-search-form input") }, expect: "document" },
        { id: "news-back", app: "news", kind: "back", title: "News: Back, to the empty search page", act: { eval: "history.back()" }, expect: "document" },
      ],
    },
    {
      name: "store",
      group: "sites",
      warm: true,
      steps: [
        { id: "store-home-product", app: "store", kind: "home to detail", title: "Store: the home page to a product", goto: "/", act: { click: first('main a[href="/products/ellerbeck-down-booties"]') }, expect: "document" },
        { id: "store-product-collection", at: "/products/ellerbeck-down-booties", app: "store", kind: "plain link (header)", title: "Store: a product to a collection, from the header", act: { click: first('a[href="/collections/shelter"]') }, expect: "document" },
        { id: "store-filter-activity", at: "/collections/shelter", app: "store", kind: "filter", title: "Store: filtering the collection by an activity", act: { click: first('a[href="?activity=hiking"]') }, expect: "document" },
        { id: "store-filter-sort", at: "/collections/shelter?activity=hiking", app: "store", kind: "filter", title: "Store: sorting the collection", act: { click: "[...document.querySelectorAll('a')].find((a) => (a.getAttribute('href') || '').includes('sort=lightest'))" }, expect: "document" },
        { id: "store-collection-product", at: "/collections/shelter?activity=hiking&sort=lightest", app: "store", kind: "list to detail", title: "Store: the collection to its first product", act: { click: first('main a[href^="/products/"]') }, expect: "document" },
        { id: "store-product-journal", at: "/products/larchfold-2-tent", app: "store", kind: "plain link (header)", title: "Store: a product to a journal story", act: { click: first('a[href="/journal/holloway-tinworks"]') }, expect: "document" },
      ],
    },
    {
      name: "restaurant",
      group: "sites",
      warm: true,
      steps: [
        { id: "restaurant-home-location", app: "restaurant", kind: "home to detail", title: "Restaurant: the home page to a location", goto: "/", act: { click: first('main a[href="/locations/wharf"]') }, expect: "document" },
        { id: "restaurant-location-menu", at: "/locations/wharf", app: "restaurant", kind: "plain link", title: "Restaurant: a location to its dinner menu", act: { click: first('main a[href="/menus/wharf-dinner"]') }, expect: "document" },
        { id: "restaurant-menu-filter", at: "/menus/wharf-dinner", app: "restaurant", kind: "filter (in the page)", title: "Restaurant: the menu's dietary filter", act: { click: first(".salt-diet-filter button") }, expect: "same-document" },
        { id: "restaurant-menu-events", at: "/menus/wharf-dinner", app: "restaurant", kind: "plain link (header)", title: "Restaurant: the menu to events, from the header", act: { click: first('a[href="/events"]') }, expect: "document" },
        { id: "restaurant-events-event", at: "/events", app: "restaurant", kind: "list to detail", title: "Restaurant: events to an event", act: { click: first('main a[href="/events/winter-oyster-night"]') }, expect: "document" },
        { id: "restaurant-back", app: "restaurant", kind: "back", title: "Restaurant: Back, to events", act: { eval: "history.back()" }, expect: "document" },
      ],
    },
    {
      name: "editor",
      group: "editor",
      warm: true,
      steps: [
        { id: "editor-sign-in", app: editorApp, kind: "sign in (form post, then the shell)", title: "Editor: signing in", goto: "/admin/login", clearCookies: true, setup: signIn(), act: { click: first('button[type="submit"]') }, expect: "document" },
        { id: "editor-pages-page", app: editorApp, kind: "list to editor (in the app)", title: "Editor: the pages list to a page's editor", ready: first('a[href^="/admin/pages/"]'), act: { click: first('a[href^="/admin/pages/"]') }, expect: "same-document" },
        { id: "editor-page-back", app: editorApp, kind: "back (in the app)", title: "Editor: Back from the page editor to the pages list", ready: first(".cms-canvas, iframe"), act: { eval: "history.back()" }, expect: "same-document" },
        { id: "editor-pages-content", app: editorApp, kind: "nav link (in the app)", title: "Editor: the pages list to a content list", ready: first('a[href^="/admin/content/"]'), act: { click: "[...document.querySelectorAll('a[href^=\"/admin/content/\"]')].find((a) => a.getAttribute('href').split('/').length === 4)" }, expect: "same-document" },
        { id: "editor-content-entry", app: editorApp, kind: "list to entry (in the app)", title: "Editor: a content list to an entry", ready: "document.querySelector('a[href^=\"' + location.pathname + '/\"]')", act: { click: "document.querySelector('a[href^=\"' + location.pathname + '/\"]')" }, expect: "same-document" },
        { id: "editor-reload-entry", app: editorApp, kind: "hard reload", title: "Editor: a hard reload of an entry", ready: first(".cms-form-actions"), act: { reload: true }, expect: "document" },
        { id: "editor-reload-content", app: editorApp, kind: "hard reload", title: "Editor: a hard reload of a content list", goto: "@editor-pages-content", ready: first("table, .cms-table"), act: { reload: true }, expect: "document" },
        { id: "editor-reload-page", app: editorApp, kind: "hard reload", title: "Editor: a hard reload of a page's editor", goto: "@editor-pages-page", ready: first("iframe"), act: { reload: true }, expect: "document" },
        { id: "editor-reload-pages", app: editorApp, kind: "hard reload", title: "Editor: a hard reload of the pages list", goto: "/admin", ready: first('a[href^="/admin/pages/"]'), act: { reload: true }, expect: "document" },
      ],
    },
    {
      name: "sweep",
      group: "sweep",
      warm: false,
      steps: [
        { id: "sweep-sign-in-failed", app: editorApp, kind: "form post, redirect", title: "Sweep: a wrong password (a post, then back to the form)", goto: "/admin/login", clearCookies: true, setup: signIn(true), act: { click: first('button[type="submit"]') }, expect: "document" },
        { id: "sweep-sign-in-fresh", app: editorApp, kind: "sign in, first visit", title: "Sweep: signing in from a browser that never used the editor", goto: "/admin/login", clearCookies: true, setup: "localStorage.clear();\n" + signIn(), act: { click: first('button[type="submit"]') }, expect: "document", teardown: "localStorage.setItem('cms-theme', 'system')" },
        { id: "sweep-publish", app: editorApp, kind: "publish", title: "Sweep: publishing a page from its editor", goto: "/admin/pages/page-home", ready: byText("button", "Publish"), act: { click: byText("button", "Publish") }, expect: "same-document" },
        { id: "sweep-preview", app: editorApp, kind: "preview link (new tab)", title: "Sweep: View draft, which opens the draft in a new tab", goto: "/admin/pages/page-home", ready: byText("button", "View draft"), act: { click: byText("button", "View draft") }, expect: "new-tab" },
        { id: "sweep-create", app: editorApp, kind: "create, then a redirect", title: "Sweep: creating a page, which opens its editor", goto: "/admin", ready: byText("button", "New page"), pre: [{ click: byText("button", "New page"), ready: first("dialog[open] input.cms-input-el") }], setup: "(() => { const select = document.querySelector('dialog[open] select'); if (select) { select.value = select.options[select.options.length - 1].value; select.dispatchEvent(new Event('change', { bubbles: true })); } })();" + fill({ "dialog[open] input.cms-input-el": "Filmstrip " + scheme + " " + Date.now() }), act: { click: byText("dialog[open] button", "Create page") }, expect: "same-document" },
        { id: "sweep-delete", app: editorApp, kind: "delete, then a redirect", title: "Sweep: deleting that page, back to the pages list", ready: first('[aria-label="More actions"]'), pre: [{ click: first('[aria-label="More actions"]'), ready: byText("[role=menuitem]", "Delete page…") }, { click: byText("[role=menuitem]", "Delete page…"), ready: byText("dialog[open] button", "Delete page") }], act: { click: byText("dialog[open] button", "Delete page") }, expect: "same-document" },
        { id: "sweep-404", app: "news", kind: "the 404 page", title: "Sweep: a link to a page that isn't there", goto: "/", act: { eval: "location.href = '/no-such-page'" }, expect: "document" },
        { id: "sweep-typed-url", app: "news", kind: "typed address (no view transition)", title: "Sweep: a typed address, from the front page to a section", goto: "/", act: { navigate: "/coast" }, expect: "document" },
        { id: "sweep-site-reload", app: "news", kind: "hard reload", title: "Sweep: a hard reload of the front page", goto: "/", act: { reload: true }, expect: "document" },
        { id: "sweep-site-chosen-scheme", app: "news", kind: "chosen scheme", title: "Sweep: a reader who chose the other scheme follows a link", goto: "/", setup: "window.cmsColorScheme(" + JSON.stringify(opposite[scheme]) + ")", act: { click: first('a[href="/coast"]') }, expect: "document", teardown: "window.cmsColorScheme('system')" },
        { id: "sweep-store-reload", app: "store", kind: "hard reload", title: "Sweep: a hard reload of a store product", goto: "/products/larchfold-2-tent", act: { reload: true }, expect: "document" },
        { id: "sweep-restaurant-reload", app: "restaurant", kind: "hard reload", title: "Sweep: a hard reload of a restaurant location", goto: "/locations/wharf", act: { reload: true }, expect: "document" },
      ],
    },
  ];
  return all.filter((chain) => only.has(chain.group) && (!chainNames || chainNames.includes(chain.name)) && chain.steps.every((step) => bases[step.app]));
}

// ---------------------------------------------------------------------------------------------------------------
// What every document records about itself, in epoch milliseconds: paints, the view transition, fonts, and on every
// animation frame a summary of what is on screen, kept when it changes.

const probe = String.raw`
(() => {
  if (window.__nav) return;
  const now = () => performance.timeOrigin + performance.now();
  const log = (window.__nav = { url: location.href, start: performance.timeOrigin, events: [], states: [] });
  const add = (name, detail) => log.events.push({ name, at: now(), detail: detail || null });
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) add(entry.entryType === "paint" ? entry.name : entry.entryType, { at: performance.timeOrigin + entry.startTime, element: entry.element ? entry.element.tagName + (entry.element.className ? "." + String(entry.element.className).split(" ")[0] : "") : undefined, url: entry.url || undefined });
    }).observe({ type: "paint", buffered: true });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) add("lcp", { at: performance.timeOrigin + entry.startTime, element: entry.element ? entry.element.tagName : undefined, url: entry.url || undefined });
    }).observe({ type: "largest-contentful-paint", buffered: true });
  } catch (error) {}
  addEventListener("pagereveal", (event) => {
    const vt = event.viewTransition;
    add("pagereveal", { transition: !!vt });
    if (vt) {
      vt.ready.then(() => add("transition-ready"), () => add("transition-skipped"));
      vt.finished.then(() => add("transition-finished"));
    }
  });
  addEventListener("pageswap", (event) => add("pageswap", { transition: !!event.viewTransition }));
  document.addEventListener("DOMContentLoaded", () => add("DOMContentLoaded"));
  addEventListener("load", () => add("load"));
  addEventListener("popstate", () => add("popstate"));
  if (document.fonts) document.fonts.addEventListener("loadingdone", (event) => add("fonts-loaded", { faces: event.fontfaces.map((face) => face.family + " " + face.weight) }));
  document.addEventListener("load", (event) => { const target = event.target; if (target && target.tagName === "IMG") add("image-loaded", { src: target.currentSrc.split("/").pop() }); }, true);
  const inView = (el) => { const box = el.getBoundingClientRect(); return box.bottom > 0 && box.top < innerHeight && box.width > 0; };
  const sample = () => {
    const root = document.documentElement;
    const body = document.body;
    const style = body ? getComputedStyle(body) : null;
    const rootStyle = getComputedStyle(root);
    const bg = style && style.backgroundColor !== "rgba(0, 0, 0, 0)" ? style.backgroundColor : rootStyle.backgroundColor;
    const imgs = [...document.images].filter(inView);
    const cmsRoot = document.getElementById("cms-root");
    const state = {
      sheets: document.styleSheets.length,
      bg,
      scheme: rootStyle.colorScheme,
      theme: root.getAttribute("data-theme") || root.getAttribute("data-scheme") || "",
      skeletons: document.querySelectorAll(".cms-skeleton").length,
      loading: [...document.querySelectorAll(".cms-muted")].filter((el) => /Loading|Searching/.test(el.textContent)).length,
      root: cmsRoot ? cmsRoot.childElementCount : -1,
      text: body ? body.textContent.length : 0,
      images: imgs.length,
      imagesPending: imgs.filter((img) => !img.complete || img.naturalWidth === 0).length,
      fonts: document.fonts ? document.fonts.status : "",
      path: location.pathname + location.search,
    };
    const last = log.states[log.states.length - 1];
    const key = JSON.stringify(state);
    if (!last || last.key !== key) log.states.push({ at: now(), key, state });
  };
  let until = now() + 10000;
  window.__navMark = () => { until = now() + 10000; add("mark"); sample(); };
  const tick = () => { sample(); if (now() < until) requestAnimationFrame(tick); else setTimeout(() => requestAnimationFrame(tick), 250); };
  requestAnimationFrame(tick);
})();
`;

// ---------------------------------------------------------------------------------------------------------------
// A small CDP client over the browser's WebSocket, in flat session mode.

type Params = Record<string, unknown>;
type Message = { id?: number; method?: string; params?: Params; result?: Params; error?: { message: string }; sessionId?: string };

class Cdp {
  private next = 1;
  private pending = new Map<number, { resolve: (value: Params) => void; reject: (error: Error) => void }>();
  private listeners = new Set<(message: Message) => void>();
  private constructor(private socket: WebSocket) {
    socket.addEventListener("message", (event) => {
      const message = JSON.parse(String(event.data)) as Message;
      if (message.id !== undefined) {
        const waiting = this.pending.get(message.id);
        this.pending.delete(message.id);
        if (message.error) waiting?.reject(new Error(message.error.message));
        else waiting?.resolve(message.result ?? {});
      } else for (const listener of this.listeners) listener(message);
    });
  }
  static async connect(url: string): Promise<Cdp> {
    const socket = new WebSocket(url);
    await new Promise<void>((done, failed) => {
      socket.addEventListener("open", () => done());
      socket.addEventListener("error", () => failed(new Error("Can't reach the browser at " + url)));
    });
    return new Cdp(socket);
  }
  send<T = Params>(method: string, params: Params = {}, sessionId?: string): Promise<T> {
    const id = this.next++;
    this.socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    return new Promise<T>((done, failed) => this.pending.set(id, { resolve: (value) => done(value as T), reject: failed }));
  }
  on(listener: (message: Message) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  close() {
    this.socket.close();
  }
}

function chromium(): string {
  if (process.env.CHROMIUM) return process.env.CHROMIUM;
  const cache = join(homedir(), "Library", "Caches", "ms-playwright");
  const builds = existsSync(cache) ? readdirSync(cache).filter((name) => /^chromium-\d+$/.test(name)).sort() : [];
  for (const build of builds.reverse()) {
    for (const candidate of [
      join(cache, build, "chrome-mac-arm64", "Google Chrome for Testing.app", "Contents", "MacOS", "Google Chrome for Testing"),
      join(cache, build, "chrome-mac", "Google Chrome for Testing.app", "Contents", "MacOS", "Google Chrome for Testing"),
      join(cache, build, "chrome-mac", "Chromium.app", "Contents", "MacOS", "Chromium"),
    ])
      if (existsSync(candidate)) return candidate;
  }
  return fail("No Playwright Chromium found under " + cache + ". Set CHROMIUM to a Chromium binary.");
}

async function launch(): Promise<{ cdp: Cdp; stop: () => Promise<void> }> {
  const profile = await mkdtemp(join(tmpdir(), "filmstrip-profile-"));
  const browser = Bun.spawn(
    [
      chromium(),
      "--remote-debugging-port=0",
      "--user-data-dir=" + profile,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding",
      // New headless counts its windows as occluded on macOS, and an occluded page draws nothing.
      "--disable-backgrounding-occluded-windows",
      // At a scale factor of 1, new headless on macOS hands the screencast garbled frames (rows read at the wrong
      // stride) while its screenshots are fine, and so it does at 2 when the screencast scales its frames down. At 2,
      // unscaled, as on a Mac's own display, the frames are right.
      ...(args.includes("--headed") ? [] : ["--headless=new", "--force-device-scale-factor=2"]),
      "--disable-features=Translate,MediaRouter",
      "--window-size=1280,900",
      "about:blank",
    ],
    { stdout: "ignore", stderr: "ignore" },
  );
  const portFile = join(profile, "DevToolsActivePort");
  for (let attempt = 0; attempt < 100 && !existsSync(portFile); attempt++) await Bun.sleep(100);
  if (!existsSync(portFile)) {
    browser.kill();
    throw new Error("Chromium didn't start.");
  }
  const [port, path] = (await readFile(portFile, "utf8")).trim().split("\n");
  const cdp = await Cdp.connect("ws://127.0.0.1:" + port + path);
  // The browser goes with the script, however the script ends.
  const kill = () => {
    browser.kill();
    process.exit(130);
  };
  process.on("SIGINT", kill);
  process.on("SIGTERM", kill);
  return {
    cdp,
    stop: async () => {
      await cdp.send("Browser.close").catch(() => ({}));
      cdp.close();
      await browser.exited;
      await rm(profile, { recursive: true, force: true });
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------
// A tab, in a browser context of its own for each scheme.

interface Frame {
  file: string;
  /** Epoch milliseconds, the compositor's own timestamp. */
  at: number;
}

interface Film {
  still: (shot: { data: string }) => Promise<void>;
  count: () => number;
  last: () => number;
  stop: () => Promise<Frame[]>;
}

interface PageLog {
  url: string;
  start: number;
  events: { name: string; at: number; detail: Params | null }[];
  states: { at: number; state: Params }[];
}

class Tab {
  private constructor(
    private cdp: Cdp,
    readonly session: string,
    readonly context: string,
    readonly target: string,
  ) {}

  static async open(cdp: Cdp, scheme: "light" | "dark", context?: string): Promise<Tab> {
    const browserContextId = context ?? (await cdp.send<{ browserContextId: string }>("Target.createBrowserContext")).browserContextId;
    const { targetId } = await cdp.send<{ targetId: string }>("Target.createTarget", { url: "about:blank", browserContextId, newWindow: true });
    const { sessionId } = await cdp.send<{ sessionId: string }>("Target.attachToTarget", { targetId, flatten: true });
    const tab = new Tab(cdp, sessionId, browserContextId, targetId);
    await tab.prepare(scheme);
    return tab;
  }

  /** A tab the page opened, paused before it runs: set it up, start filming, and let it go, all at once. */
  static async adopt(cdp: Cdp, sessionId: string, context: string, target: string, scheme: "light" | "dark", dir: string | null): Promise<{ tab: Tab; film: Film | null }> {
    const tab = new Tab(cdp, sessionId, context, target);
    const prepared = tab.prepare(scheme);
    const film = dir ? tab.record(dir) : null;
    await Promise.all([prepared, tab.send("Runtime.runIfWaitingForDebugger")]);
    return { tab, film };
  }

  /** Where screencast frames go while recording. Every frame is acknowledged, even one that arrives after a stop: an unacknowledged frame stalls the next screencast. */
  private sink: ((params: Params) => void) | null = null;

  private async prepare(scheme: "light" | "dark") {
    this.on("Page.screencastFrame", (params) => {
      void this.send("Page.screencastFrameAck", { sessionId: params.sessionId });
      this.sink?.(params);
    });
    await Promise.all([this.send("Page.enable"), this.send("Runtime.enable")]);
    await this.send("Page.addScriptToEvaluateOnNewDocument", { source: probe });
    await this.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: scheme }, { name: "prefers-reduced-motion", value: "no-preference" }] });
  }

  send<T = Params>(method: string, params: Params = {}): Promise<T> {
    return this.cdp.send<T>(method, params, this.session);
  }

  on(method: string, listener: (params: Params) => void): () => void {
    return this.cdp.on((message) => {
      if (message.sessionId === this.session && message.method === method) listener(message.params ?? {});
    });
  }

  async evaluate<T>(expression: string): Promise<T> {
    const result = await this.send<{ result: { value?: T }; exceptionDetails?: { exception?: { description?: string }; text: string } }>("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error((result.exceptionDetails.exception?.description ?? result.exceptionDetails.text) + "\n  in: " + expression.slice(0, 200));
    return result.result.value as T;
  }

  async waitFor(expression: string, timeout = 20000): Promise<void> {
    const until = Date.now() + timeout;
    while (Date.now() < until) {
      if (await this.evaluate<boolean>("!!(" + expression + ")").catch(() => false)) return;
      await Bun.sleep(100);
    }
    throw new Error("Timed out waiting for " + expression.slice(0, 160));
  }

  async goto(url: string): Promise<void> {
    const loaded = this.next("Page.loadEventFired", 30000);
    await this.send("Page.navigate", { url });
    await loaded;
  }

  next(method: string, timeout: number): Promise<Params | null> {
    return new Promise((done) => {
      const off = this.on(method, (params) => {
        off();
        clearTimeout(timer);
        done(params);
      });
      const timer = setTimeout(() => {
        off();
        done(null);
      }, timeout);
    });
  }

  async url(): Promise<string> {
    return this.evaluate<string>("location.href");
  }

  async clearCookies(): Promise<void> {
    await this.cdp.send("Storage.clearCookies", { browserContextId: this.context });
  }

  /** The middle of the element, scrolled into view. */
  async point(expression: string): Promise<{ x: number; y: number }> {
    await this.waitFor(expression);
    return this.evaluate<{ x: number; y: number }>("(() => { const el = " + expression + "; el.scrollIntoView({ block: 'center', behavior: 'instant' }); const box = el.getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + box.height / 2 }; })()");
  }

  async click(at: { x: number; y: number }): Promise<void> {
    await this.send("Input.dispatchMouseEvent", { type: "mouseMoved", ...at });
    await this.send("Input.dispatchMouseEvent", { type: "mousePressed", ...at, button: "left", clickCount: 1 });
    await this.send("Input.dispatchMouseEvent", { type: "mouseReleased", ...at, button: "left", clickCount: 1 });
  }

  async enter(): Promise<void> {
    await this.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, text: "\r" });
    await this.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
  }

  /** Every frame the compositor sends, written as it arrives; each is acknowledged at once so none is held back. */
  record(dir: string): Film {
    const frames: Frame[] = [];
    const writes: Promise<number>[] = [];
    let lastAt = 0;
    this.sink = (params) => {
      const metadata = params.metadata as { timestamp?: number };
      const at = (metadata.timestamp ?? Date.now() / 1000) * 1000;
      const file = join(dir, String(frames.length).padStart(4, "0") + ".jpg");
      frames.push({ file, at });
      lastAt = Date.now();
      writes.push(Bun.write(file, Buffer.from(String(params.data), "base64")));
    };
    this.send("Page.startScreencast", { format: "jpeg", quality: 60, everyNthFrame: 1 }).catch((error: unknown) => console.error("The screencast didn't start: " + String(error)));
    return {
      still: async (shot: { data: string }) => {
        const file = join(dir, "still.jpg");
        await Bun.write(file, Buffer.from(shot.data, "base64"));
        frames.unshift({ file, at: Date.now() - 1 });
      },
      count: () => frames.length,
      last: () => lastAt,
      stop: async () => {
        await this.send("Page.stopScreencast").catch(() => ({}));
        this.sink = null;
        await Promise.all(writes);
        return frames;
      },
    };
  }

  async stopFilming(): Promise<void> {
    this.sink = null;
    await this.send("Page.stopScreencast").catch(() => ({}));
  }

  async log(): Promise<PageLog | null> {
    return this.evaluate<PageLog | null>("window.__nav ? { url: window.__nav.url, start: window.__nav.start, events: window.__nav.events, states: window.__nav.states.map((s) => ({ at: s.at, state: s.state })) } : null").catch(() => null);
  }

  async close(): Promise<void> {
    await this.cdp.send("Target.closeTarget", { targetId: this.target }).catch(() => ({}));
  }
}

// ---------------------------------------------------------------------------------------------------------------
// The lab: a page of this script's own server that reads the frames back, measures them and draws the strips.

const lab = String.raw`
const SIZE = { w: 160, h: 100 };
async function load(url) { const img = new Image(); img.src = url; await img.decode(); return img; }
function luma(img) {
  const canvas = new OffscreenCanvas(SIZE.w, SIZE.h);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, SIZE.w, SIZE.h);
  const data = ctx.getImageData(0, 0, SIZE.w, SIZE.h).data;
  const out = new Float32Array(SIZE.w * SIZE.h);
  for (let i = 0; i < out.length; i++) out[i] = 0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2];
  return out;
}
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const std = (a) => { const m = mean(a); return Math.sqrt(a.reduce((s, v) => s + (v - m) * (v - m), 0) / a.length); };
const diff = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };
function box(a, b) {
  let x0 = SIZE.w, y0 = SIZE.h, x1 = -1, y1 = -1;
  for (let y = 0; y < SIZE.h; y++) for (let x = 0; x < SIZE.w; x++) if (Math.abs(a[y * SIZE.w + x] - b[y * SIZE.w + x]) > 24) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return x1 < 0 ? null : [x0 / SIZE.w, y0 / SIZE.h, (x1 + 1) / SIZE.w, (y1 + 1) / SIZE.h].map((v) => Math.round(v * 100) / 100);
}
function residual(f, o, n) {
  let best = Infinity;
  for (let k = 0; k <= 20; k++) { const a = k / 20; let s = 0; for (let i = 0; i < f.length; i++) s += Math.abs(f[i] - (a * o[i] + (1 - a) * n[i])); best = Math.min(best, s / f.length); }
  return best;
}
window.measure = async (urls, ref) => {
  const lumas = [];
  let width = 0, height = 0;
  for (const url of urls) { const img = await load(url); width = img.naturalWidth; height = img.naturalHeight; lumas.push(luma(img)); }
  const o = lumas[ref], n = lumas[lumas.length - 1];
  const r1 = (v) => Math.round(v * 10) / 10;
  return { width, height, frames: lumas.map((f, i) => ({ L: r1(mean(f)), S: r1(std(f)), dPrev: i ? r1(diff(f, lumas[i - 1])) : 0, dOld: r1(diff(f, o)), dNew: r1(diff(f, n)), res: r1(residual(f, o, n)), box: i ? box(f, lumas[i - 1]) : null })) };
};
window.strip = async (title, subtitle, tiles) => {
  const cols = 6, tw = 320, th = Math.round(tw * tiles.aspect), lh = 34, pad = 6, head = 46;
  const rows = Math.ceil(tiles.items.length / cols);
  const canvas = document.createElement("canvas");
  canvas.width = cols * (tw + pad) + pad;
  canvas.height = head + rows * (th + lh + pad) + pad;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#1d1f24"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#ffffff"; ctx.font = "600 16px -apple-system, system-ui, sans-serif"; ctx.fillText(title, pad + 2, 20);
  ctx.fillStyle = "#b8bcc6"; ctx.font = "12px -apple-system, system-ui, sans-serif"; ctx.fillText(subtitle, pad + 2, 38);
  for (let i = 0; i < tiles.items.length; i++) {
    const item = tiles.items[i];
    const x = pad + (i % cols) * (tw + pad), y = head + Math.floor(i / cols) * (th + lh + pad);
    const img = await load(item.url);
    ctx.drawImage(img, x, y, tw, th);
    ctx.strokeStyle = item.flags.length ? "#ff5a4f" : "#3a3d45"; ctx.lineWidth = item.flags.length ? 3 : 1; ctx.strokeRect(x + 0.5, y + 0.5, tw - 1, th - 1);
    ctx.fillStyle = "#ffffff"; ctx.font = "600 12px ui-monospace, Menlo, monospace"; ctx.fillText(item.label, x + 2, y + th + 14);
    ctx.fillStyle = item.flags.length ? "#ff8a80" : "#9aa0ab"; ctx.font = "11px ui-monospace, Menlo, monospace"; ctx.fillText(item.note, x + 2, y + th + 28);
  }
  return canvas.toDataURL("image/png").split(",")[1];
};
`;

// ---------------------------------------------------------------------------------------------------------------
// One recorded step: its frames, measured, classified, and drawn.

interface Measured {
  L: number;
  S: number;
  dPrev: number;
  dOld: number;
  dNew: number;
  res: number;
  box: number[] | null;
}

interface FrameRecord extends Measured {
  i: number;
  /** Milliseconds after the act. */
  t: number;
  flags: string[];
  state: Params | null;
}

interface StepRecord {
  id: string;
  app: string;
  title: string;
  kind: string;
  mode: string;
  scheme: "light" | "dark";
  from: string;
  to: string;
  strip: string;
  frameCount: number;
  /** The act's time, epoch ms, and the record's length after it. */
  t0: number;
  duration: number;
  /** When the screen first changed, first looked like the end state (within 2), and last changed, in ms after the act. */
  firstChange: number | null;
  firstNear: number | null;
  lastChange: number | null;
  /** Runs of frames the measures flagged, by kind. */
  flagged: { kind: string; from: number; to: number; frames: [number, number]; ms: number }[];
  frames: FrameRecord[];
  events: { name: string; t: number; detail: Params | null }[];
  states: { t: number; state: Params }[];
  intervals: { median: number; max: number };
  error?: string;
}

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.floor(sorted.length / 2)]! : 0;
};

/**
 * Flags, for each frame after the screen first left the old one: "blank" (one flat color), "bright" or "dark" (far
 * from the end state's brightness, the other way from its scheme), "luma" (outside the old and new screens'
 * brightness), "off-path" (not a blend of the old and new screens: something else was drawn), "late" (the screen
 * changed again after it had reached its end state).
 */
function classify(frames: FrameRecord[], ref: number, scheme: "light" | "dark") {
  const old = frames[ref];
  const end = frames[frames.length - 1];
  if (!old || !end) return;
  const low = Math.min(old.L, end.L) - 4;
  const high = Math.max(old.L, end.L) + 4;
  let left = false;
  let arrived = false;
  for (const frame of frames.slice(ref + 1, -1)) {
    if (frame.dOld > 1.5) left = true;
    if (!left) continue;
    const flags: string[] = [];
    if (frame.S < 3 && frame.dNew > 6) flags.push("blank");
    else if (scheme === "dark" && end.L < 90 && frame.L > high + 30) flags.push("bright");
    else if (scheme === "light" && end.L > 150 && frame.L < low - 30) flags.push("dark");
    if (frame.L < low || frame.L > high) flags.push("luma");
    if (frame.res > 5) flags.push("off-path");
    if (arrived && frame.dPrev > 1 && frame.dNew > 1) flags.push("late");
    if (frame.dNew < 2) arrived = true;
    frame.flags = flags;
  }
}

function runs(frames: FrameRecord[]) {
  const found: StepRecord["flagged"] = [];
  for (const kind of ["blank", "bright", "dark", "luma", "off-path", "late"]) {
    let start: FrameRecord | null = null;
    let prev: FrameRecord | null = null;
    for (const frame of [...frames, null]) {
      const has = frame?.flags.includes(kind) ?? false;
      if (has && !start) start = frame;
      if (!has && start && prev) {
        const following = frames[prev.i + 1];
        found.push({ kind, from: start.t, to: prev.t, frames: [start.i, prev.i], ms: Math.round((following?.t ?? prev.t) - start.t) });
        start = null;
      }
      prev = frame;
    }
  }
  return found.sort((a, b) => a.from - b.from);
}

const stateAt = (states: { at: number; state: Params }[], at: number) => {
  let found: Params | null = null;
  for (const entry of states) if (entry.at <= at) found = entry.state;
  return found;
};

// ---------------------------------------------------------------------------------------------------------------

async function main() {
  await mkdir(out, { recursive: true });
  if (args.includes("--index")) return writeIndex();
  const framesRoot = resolve(option("frames") ?? join(tmpdir(), "filmstrip-" + label + "-" + mode));
  await rm(framesRoot, { recursive: true, force: true });
  await mkdir(framesRoot, { recursive: true });

  const server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const path = decodeURIComponent(new URL(request.url).pathname);
      if (path === "/lab") return new Response("<!doctype html><title>lab</title><script>" + lab + "</script>", { headers: { "content-type": "text/html" } });
      const file = Bun.file(join(framesRoot, path.replace(/^\/frames\//, "")));
      return (await file.exists()) ? new Response(file) : new Response("not found", { status: 404 });
    },
  });
  const { cdp, stop } = await launch();
  let labTab: Tab | undefined;
  const records: StepRecord[] = [];
  const ended = new Map<string, string>();
  const resultFile = join(out, label + "-" + mode + (option("only") ? "-" + [...only].join("-") : "") + (chainNames ? "-" + chainNames.join("-") : "") + (stepIds ? "-" + stepIds.join("-") : "") + ".json");
  const started = new Date().toISOString();
  // Written after every step, so a run cut short keeps what it filmed.
  const save = () => writeFile(resultFile, JSON.stringify({ label, mode, recorded: started, steps: records }));

  try {
    labTab = await Tab.open(cdp, "light");
    await labTab.goto("http://127.0.0.1:" + server.port + "/lab");
    for (const scheme of schemes) {
      const tab = await Tab.open(cdp, scheme);
      // The editor follows the system's scheme, as for an editor who chose that.
      if (bases[editorApp] && (only.has("editor") || only.has("sweep"))) {
        await tab.goto(bases[editorApp] + "/admin/login");
        await tab.evaluate("localStorage.setItem('cms-theme', 'system')");
      }
      for (const chain of chains(scheme)) {
        for (const pass of chain.warm ? ["warm", "record"] : ["record"]) {
          for (const step of chain.steps) {
            if (stepIds && !stepIds.includes(step.id)) continue;
            const base = bases[step.app]!;
            const dir = join(framesRoot, scheme, step.id);
            try {
              const record = await Promise.race([run(tab, step, base, dir, scheme, pass === "record", ended), Bun.sleep(90000).then(() => Promise.reject(new Error("The step took over 90 s.")))]);
              if (record) {
                records.push(record);
                await save();
                console.log(mode + " " + scheme + " " + step.id + ": " + record.frameCount + " frames, " + (record.flagged.map((f) => f.kind + " " + f.ms + "ms").join(", ") || "nothing flagged"));
              }
            } catch (error) {
              await tab.stopFilming();
              await cdp.send("Target.setAutoAttach", { autoAttach: false, waitForDebuggerOnStart: false, flatten: true }).catch(() => ({}));
              const message = error instanceof Error ? error.message : String(error);
              console.error(mode + " " + scheme + " " + step.id + " (" + pass + ") failed: " + message);
              if (pass === "record") records.push({ id: step.id, app: step.app, title: step.title, kind: step.kind, mode, scheme, from: "", to: "", strip: "", frameCount: 0, t0: 0, duration: 0, firstChange: null, firstNear: null, lastChange: null, flagged: [], frames: [], events: [], states: [], intervals: { median: 0, max: 0 }, error: message });
            }
          }
        }
      }
      await tab.close();
    }
  } finally {
    await stop();
    void server.stop(true);
  }
  await save();
  await writeIndex();

  async function run(tab: Tab, step: Step, base: string, dir: string, scheme: "light" | "dark", keep: boolean, endedAt: Map<string, string>): Promise<StepRecord | null> {
    if (step.clearCookies) await tab.clearCookies();
    const goto = step.goto ?? (stepIds ? step.at : undefined);
    if (goto) {
      const target = goto.startsWith("@") ? endedAt.get(goto.slice(1)) : base + goto;
      if (!target) throw new Error("No URL for " + goto);
      await tab.goto(target);
    }
    for (const pre of step.pre ?? []) {
      await tab.click(await tab.point(pre.click));
      if (pre.ready) await tab.waitFor(pre.ready);
      await Bun.sleep(300);
    }
    if (step.ready) await tab.waitFor(step.ready);
    if (step.setup) await tab.evaluate(step.setup);
    const at = "click" in step.act ? await tab.point(step.act.click) : "enter" in step.act ? await tab.point(step.act.enter) : null;
    if ("enter" in step.act) await tab.evaluate("(" + step.act.enter + ").focus()");
    await Bun.sleep(keep ? 700 : 200);
    const from = await tab.url();
    await rm(dir, { recursive: true, force: true });
    await mkdir(dir, { recursive: true });
    const film = keep ? tab.record(dir) : null;
    await Bun.sleep(keep ? 400 : 0);
    // A still page sends no frame: photograph it as the frame before.
    if (film && film.count() === 0) await film.still(await tab.send<{ data: string }>("Page.captureScreenshot", { format: "jpeg", quality: 85 }));
    await tab.evaluate("window.__navMark && window.__navMark()").catch(() => undefined);

    const opened = step.expect === "new-tab" ? watchPopup(tab, scheme, keep ? dir + "-tab" : null) : null;
    const loaded = step.expect === "document" ? tab.next("Page.loadEventFired", 30000) : null;
    const t0 = Date.now();
    if ("click" in step.act && at) await tab.click(at);
    else if ("enter" in step.act) await tab.enter();
    else if ("eval" in step.act) await tab.evaluate(step.act.eval);
    else if ("reload" in step.act) await tab.send("Page.reload", { ignoreCache: true });
    else if ("navigate" in step.act) await tab.send("Page.navigate", { url: base + step.act.navigate });

    let target = tab;
    let recording = film;
    let popup: Tab | null = null;
    if (opened) {
      const found = await opened;
      popup = found.tab;
      target = found.tab;
      recording = found.film;
      await target.next("Page.loadEventFired", 30000);
    }
    if (loaded) await loaded;
    // Long enough to see everything the page does after its load, and the view transition finish.
    const min = step.id.startsWith("editor") ? 3500 : 2500;
    const deadline = t0 + 9000;
    while (Date.now() < deadline) {
      await Bun.sleep(100);
      if (Date.now() - t0 > min && (!recording || Date.now() - recording.last() > 700)) break;
    }
    const frames = recording ? await recording.stop() : [];
    if (film && film !== recording) await film.stop();
    if (keep && frames.filter((frame) => frame.at > t0).length < (step.expect === "same-document" ? 1 : 2)) throw new Error("The window drew nothing after the act (hidden by the system?): film it again with --steps.");
    const to = await target.url();
    endedAt.set(step.id, to);
    const page = await target.log();
    if (popup) await popup.close();
    if (opened) await cdp.send("Target.setAutoAttach", { autoAttach: false, waitForDebuggerOnStart: false, flatten: true });
    if (step.teardown) await tab.evaluate(step.teardown).catch(() => undefined);
    if (!keep) return null;
    return analyse(step, scheme, from, to, t0, frames, page);
  }

  /** A tab the page opens is a top-level target: the browser's own auto-attach catches it, paused, before it runs. */
  function watchPopup(tab: Tab, scheme: "light" | "dark", dir: string | null): Promise<{ tab: Tab; film: Film | null }> {
    return new Promise((done, failed) => {
      const off = cdp.on((message) => {
        if (message.method !== "Target.attachedToTarget" || message.sessionId) return;
        const params = message.params as { sessionId: string; waitingForDebugger: boolean; targetInfo: { targetId: string; type: string; openerId?: string } };
        if (params.targetInfo.type !== "page" || params.targetInfo.openerId !== tab.target) {
          if (params.waitingForDebugger) void cdp.send("Runtime.runIfWaitingForDebugger", {}, params.sessionId).catch(() => ({}));
          return;
        }
        off();
        void (async () => {
          if (dir) await mkdir(dir, { recursive: true });
          // Turning auto-attach off detaches what it attached, this tab included, so that waits for the step's end.
          done(await Tab.adopt(cdp, params.sessionId, tab.context, params.targetInfo.targetId, scheme, dir));
        })().catch(failed);
      });
      cdp.send("Target.setAutoAttach", { autoAttach: true, waitForDebuggerOnStart: true, flatten: true, filter: [{ type: "page", exclude: false }] }).catch(failed);
      setTimeout(() => {
        off();
        failed(new Error("No tab opened."));
      }, 20000);
    });
  }

  async function analyse(step: Step, scheme: "light" | "dark", from: string, to: string, t0: number, frames: Frame[], page: PageLog | null): Promise<StepRecord> {
    const name = mode + "-" + scheme + "-" + step.id + ".png";
    const base: StepRecord = { id: step.id, app: step.app, title: step.title, kind: step.kind, mode, scheme, from, to, strip: name, frameCount: frames.length, t0, duration: 0, firstChange: null, firstNear: null, lastChange: null, flagged: [], frames: [], events: [], states: [], intervals: { median: 0, max: 0 } };
    if (frames.length < 2) return { ...base, strip: "", error: "fewer than two frames" };
    // Frames can arrive out of order; the compositor's timestamps put them right.
    frames.sort((a, b) => a.at - b.at);
    const url = (frame: Frame) => "/frames/" + frame.file.slice(framesRoot.length + 1);
    // The reference is the last frame before the act; a new tab's is its first.
    let ref = 0;
    for (let i = 0; i < frames.length; i++) if (frames[i]!.at <= t0) ref = i;
    if (!labTab) throw new Error("No lab tab.");
    const measured = await labTab.evaluate<{ width: number; height: number; frames: Measured[] }>("measure(" + JSON.stringify(frames.map(url)) + ", " + ref + ")");
    const states = page?.states ?? [];
    const records: FrameRecord[] = measured.frames.map((m, i) => ({ ...m, i, t: Math.round(frames[i]!.at - t0), flags: [], state: stateAt(states, frames[i]!.at) }));
    classify(records, ref, scheme);
    const after = records.filter((f) => f.i > ref);
    const firstChange = after.find((f) => f.dOld > 1.5)?.t ?? null;
    const firstNear = after.find((f) => f.dNew < 2)?.t ?? null;
    const lastChange = [...after].reverse().find((f) => f.dPrev > 1)?.t ?? null;
    const flagged = runs(records);
    // A new tab has no screen before it: what it shows before the page's first paint is the flash.
    if (step.expect === "new-tab" && records[0] && records[0].S < 3 && records[0].dNew > 6) {
      const firstPaint = records.find((f) => f.S >= 3 || f.dNew <= 6);
      records[0].flags = ["blank"];
      flagged.unshift({ kind: "blank", from: records[0].t, to: records[0].t, frames: [0, Math.max(0, (firstPaint?.i ?? 1) - 1)], ms: (firstPaint?.t ?? records[0].t) - records[0].t });
    }
    const gaps = after.slice(1).map((f, k) => f.t - after[k]!.t);

    // The strip: the frame before, then every frame that changed the screen, up to 42, keeping the flagged ones.
    let chosen = records.filter((f) => f.i === ref || (f.i > ref && (f.dPrev > 0.6 || f.flags.length > 0)) || f.i === records.length - 1);
    if (chosen.length > 42) {
      const keepAll = chosen.filter((f) => f.i === ref || f.flags.length > 0 || f.i === records.length - 1);
      const rest = chosen.filter((f) => !keepAll.includes(f));
      const room = Math.max(0, 42 - keepAll.length);
      const every = Math.ceil(rest.length / Math.max(1, room));
      chosen = [...keepAll, ...rest.filter((_, k) => k % every === 0)].sort((a, b) => a.i - b.i).slice(0, 60);
    }
    const tiles = {
      aspect: measured.height / measured.width,
      items: chosen.map((f) => ({
        url: url(frames[f.i]!),
        label: (f.i === ref ? (step.expect === "new-tab" ? "first " : "before ") : "#" + f.i + " ") + (f.t >= 0 ? "+" : "") + f.t + " ms",
        note: (f.flags.length ? f.flags.join(" ") + " · " : "") + "L" + f.L + " Δ" + f.dPrev + " res" + f.res,
        flags: f.flags,
      })),
    };
    const path = (address: string) => address.replace(/^https?:\/\/[^/]+/, "").replace(/([?&]preview=)[^&]+/, "$1…");
    const subtitle = label + " · " + mode + " · " + scheme + " · " + step.kind + " · " + path(from) + " → " + path(to) + " · " + frames.length + " frames · " + (flagged.map((f) => f.kind + " " + f.ms + " ms (#" + f.frames[0] + "–#" + f.frames[1] + ")").join(", ") || "nothing flagged");
    const png = await labTab.evaluate<string>("strip(" + JSON.stringify(step.title) + ", " + JSON.stringify(subtitle) + ", " + JSON.stringify(tiles) + ")");
    await writeFile(join(out, name), Buffer.from(png, "base64"));
    return {
      ...base,
      duration: Math.round(frames[frames.length - 1]!.at - t0),
      firstChange,
      firstNear,
      lastChange,
      flagged,
      frames: records.map((f) => ({ ...f, state: null })),
      events: (page?.events ?? []).filter((e) => e.at >= t0 - 50).map((e) => ({ name: e.name, t: Math.round(e.at - t0), detail: e.detail })),
      states: states.filter((s) => s.at >= t0 - 50).map((s) => ({ t: Math.round(s.at - t0), state: s.state })),
      intervals: { median: Math.round(median(gaps)), max: Math.round(Math.max(0, ...gaps)) },
    };
  }
}

async function writeIndex() {
  const files = readdirSync(out).filter((name) => name.endsWith(".json"));
  const recorded: { label: string; mode: string; recorded: string; steps: StepRecord[] }[] = [];
  for (const name of files) {
    const data = JSON.parse(await readFile(join(out, name), "utf8")) as { label?: string; mode?: string; recorded?: string; steps?: StepRecord[] };
    if (data.steps && data.label && data.mode) recorded.push({ label: data.label, mode: data.mode, recorded: data.recorded ?? "", steps: data.steps });
  }
  // A step filmed again (--steps) replaces its earlier record, unless the new one failed.
  const best = new Map<string, { recorded: string; step: StepRecord }>();
  for (const run of recorded)
    for (const step of run.steps) {
      const key = step.mode + "|" + step.scheme + "|" + step.id;
      const known = best.get(key);
      const better = !known || (known.step.error && !step.error) || (!step.error && run.recorded > known.recorded);
      if (better) best.set(key, { recorded: run.recorded, step });
    }
  for (const run of recorded) run.steps = run.steps.filter((step) => best.get(step.mode + "|" + step.scheme + "|" + step.id)?.step === step);
  const escape = (text: string) => text.replace(/[<>&"]/g, (char) => "&#" + char.charCodeAt(0) + ";");
  const sections = recorded
    .filter((run) => run.steps.length > 0)
    .sort((a, b) => a.mode.localeCompare(b.mode) || b.steps.length - a.steps.length)
    .map((run) => {
      const figures = run.steps
        .map((step) => {
          const flagged = step.error ? "failed: " + step.error : step.flagged.map((f) => f.kind + " " + f.ms + " ms (#" + f.frames[0] + "–#" + f.frames[1] + ")").join(", ") || "nothing flagged";
          const image = step.strip && existsSync(join(out, step.strip)) ? '<a href="' + escape(step.strip) + '"><img loading="lazy" src="' + escape(step.strip) + '" alt=""></a>' : "";
          return '<figure id="' + escape(step.mode + "-" + step.scheme + "-" + step.id) + '"><figcaption><strong>' + escape(step.title) + "</strong> · " + escape(step.mode) + " · " + escape(step.scheme) + " · " + escape(step.kind) + "<br><span>" + escape(flagged) + "</span></figcaption>" + image + "</figure>";
        })
        .join("\n");
      return "<section><h2>" + escape(run.label + ", " + run.mode) + "</h2><p>Recorded " + escape(run.recorded) + ".</p>\n" + figures + "</section>";
    })
    .join("\n");
  const html =
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>NAV-1 filmstrips, ' +
    escape(label) +
    '</title><style>body{font:14px/1.5 system-ui,sans-serif;margin:2rem;background:#111317;color:#e7e9ee}a{color:#9cc4ff}figure{margin:0 0 2.5rem}figcaption{margin-bottom:.5rem}figcaption span{color:#b8bcc6}img{max-width:100%;border:1px solid #2c2f36}</style></head><body><h1>NAV-1 filmstrips: ' +
    escape(label) +
    '</h1><p>The full Chromium binary in new headless mode, filmed through the CDP screencast: every frame the compositor produced, at 1280 by 900. Each strip starts with the frame before the act, then every frame that changed the screen (sampled if there are more than 42); times are after the act. A red border is a frame the measures flagged: blank, bright or dark against the scheme, a brightness outside both pages (luma), not a blend of the two pages (off-path), or a change after the page had arrived (late). <a href="NAV-1.md">NAV-1.md</a> has the reading.</p>\n' +
    sections +
    "</body></html>";
  await writeFile(join(out, "index.html"), html);
}

await main();
// The steps' timeouts would otherwise hold the process open.
process.exit(0);
