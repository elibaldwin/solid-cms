import { chromium, type Browser } from "@playwright/test";
import { Progress } from "@cms/e2e/progress";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { componentsOf, fragmentsPlaced, groupBySet, hostsInHtml, propStrings, type HostKind, type PageSet, type SetGroup } from "./component-sets";
import { hostOfUrl, isServerError, settle, startProduction, toolPort, type LogLine, type Production } from "../production";
import { iconSet, missingIconNames } from "./icons";
import { openReadOnly, publicPageTypes, publishedPages, readFragments, table } from "../stored";
import { blockClasses, type Block } from "@cms/core";
import config from "../../cms.config";
import { markupFrames, pageHosts, rawHtmlHosts } from "../../src/shared/hosts";
import { isTrackingHref, isWrappedHref } from "../../src/shared/links";
import { readSideways, type Sideways } from "../fidelity/sideways";
import { describeNested, nestedControls } from "@cms/e2e/nested";

// COVER-4: the render sweep, run by hand. One page for each distinct set of components a page type uses, requested
// from a production build. It fails on a status other than 200, an error in the server's log or a console error in
// the browser, a link or a control inside a link or a button in the HTML as sent (NEST-1), and lists every host the pages requested (QUIET-1) and the hosts named by stored HTML (QUIET-2). A
// request to a host that isn't on the app's list (src/shared/hosts.ts) fails the page; a console error from another site's
// frame (a drawn chart's) is listed, and isn't one.
//   bun run sweep                          builds, serves the build on the import, and sweeps
//   bun run sweep --url http://localhost:4600   sweeps a server that is already running (its log isn't read)
//   bun run sweep --no-build --concurrency 2 --type answer-page --limit 20
//   bun run sweep --no-build --path /economy --path /       just these pages, to look again at a failure
// It also lists the icon names the content stores, and the pages draw, that the icon set lacks (ICON-4).
// Results: .data/sweep/result.json and summary.md (partial.json and partial-summary.md for a run over some pages).

const { values: args } = parseArgs({
  options: {
    url: { type: "string" },
    "no-build": { type: "boolean", default: false },
    port: { type: "string" },
    concurrency: { type: "string", default: "3" },
    type: { type: "string", multiple: true },
    limit: { type: "string" },
    timeout: { type: "string", default: "30000" },
    path: { type: "string", multiple: true },
  },
});
const app = resolve(import.meta.dir, "../..");
const outDir = join(app, ".data/sweep");
const concurrency = Math.max(1, Number(args.concurrency));
const pageTimeout = Number(args.timeout);
const startedAt = new Date();
const elapsed = () => `${((Date.now() - startedAt.getTime()) / 1000).toFixed(0)}s`;

// The sets, from the stored blocks, and the hosts stored HTML names.
const types = args.path ? [] : publicPageTypes().filter((type) => !args.type || args.type.includes(type));
const db = openReadOnly();
const fragments = await readFragments(db);
const fragmentHosts = new Map<string, { host: string; kind: HostKind }[]>();
for (const [id, blocks] of fragments) fragmentHosts.set(id, scan(blocks));
const storedHosts = new Map<string, { kinds: Set<HostKind>; pages: number; firstPath: string }>();
const icons = iconSet();
const fragmentIcons = new Map<string, string[]>();
for (const [id, blocks] of fragments) fragmentIcons.set(id, missingIconNames(blocks, (name) => icons.has(name)));
const storedIcons = new Map<string, { pages: number; firstPath: string }>();
const sets: PageSet[] = [];
// A block's stored styles reach the page only through its class: each page's own blocks that have one, by component.
// The server marks each block's first drawn element (data-fid-id, FID-1), so a block that draws nothing isn't counted.
const styledClasses = new Map<string, { id: string; cls: string; type: string }[]>();
const styledOf = (blocks: readonly Block[], out: { id: string; cls: string; type: string }[] = []) => {
  for (const block of blocks) {
    if (block.styles && Object.keys(block.styles).length > 0) for (const cls of (blockClasses(config, block, block.id) ?? "").split(" ")) if (cls.startsWith("c-")) out.push({ id: block.id, cls, type: block.type });
    for (const slot of Object.values(block.slots ?? {})) styledOf(slot as Block[], out);
  }
  return out;
};
const published: Record<string, number> = {};
// Every published page's path, whatever is swept: a link to one of them answers without being asked (below).
const pagePaths = new Set<string>();
for (const type of publicPageTypes()) for (const row of (await db.query<{ path: string }>(`select path from ${table(type)} where stage = 'published'`)).rows) pagePaths.add(row.path);
for (const type of types) {
  let count = 0;
  for await (const page of publishedPages(db, type)) {
    count++;
    sets.push({ type, path: page.path, components: componentsOf(page.blocks, fragments) });
    const styled = styledOf(page.blocks);
    if (styled.length) styledClasses.set(page.path, styled);
    const hosts = new Map<string, Set<HostKind>>();
    for (const found of [...scan(page.blocks), ...[...fragmentsPlaced(page.blocks, fragments)].flatMap((id) => fragmentHosts.get(id) ?? [])]) {
      hosts.set(found.host, (hosts.get(found.host) ?? new Set()).add(found.kind));
    }
    const iconNames = new Set([...missingIconNames(page.blocks, (name) => icons.has(name)), ...[...fragmentsPlaced(page.blocks, fragments)].flatMap((id) => fragmentIcons.get(id) ?? [])]);
    for (const name of iconNames) {
      const entry = storedIcons.get(name) ?? { pages: 0, firstPath: page.path };
      entry.pages++;
      if (page.path < entry.firstPath) entry.firstPath = page.path;
      storedIcons.set(name, entry);
    }
    for (const [host, kinds] of hosts) {
      const entry = storedHosts.get(host) ?? { kinds: new Set(), pages: 0, firstPath: page.path };
      for (const kind of kinds) entry.kinds.add(kind);
      entry.pages++;
      if (page.path < entry.firstPath) entry.firstPath = page.path;
      storedHosts.set(host, entry);
    }
  }
  published[type] = count;
  console.error(`${elapsed()} read ${count.toLocaleString("en-US")} ${type} pages`);
}
// Pages named on the command line are checked for their stored styles too.
if (args.path) for (const type of publicPageTypes()) for (const row of (await db.query<{ path: string; blocks: Block[] | null }>(`select path, blocks from ${table(type)} where stage = 'published' and path = any($1)`, [args.path])).rows) {
  const styled = styledOf(row.blocks ?? []);
  if (styled.length) styledClasses.set(row.path, styled);
}
await db.close();
const groups = groupBySet(sets);
const chosen: SetGroup[] = (args.path ?? []).map((path) => ({ type: "chosen", components: [], pages: 0, path }));
const targets = args.path ? chosen : args.limit ? groups.slice(0, Number(args.limit)) : groups;
console.error(`${elapsed()} ${groups.length} distinct sets; requesting ${targets.length} pages`);

function scan(blocks: Parameters<typeof propStrings>[0]) {
  const found: { host: string; kind: HostKind }[] = [];
  for (const text of propStrings(blocks)) if (/<(script|iframe)\b/i.test(text)) found.push(...hostsInHtml(text));
  return found;
}

interface Visit {
  type: string;
  path: string;
  components: string[];
  pagesWithThisSet: number;
  status: number | null;
  ms: number;
  timedOut: boolean;
  /** Still loading images or fonts, or still busy on the network, 10 s after it loaded: worth a look, not a failure. */
  unsettled: boolean;
  error?: string;
  consoleErrors: string[];
  serverErrors: string[];
  writes: string[];
  hosts: string[];
  /** Requested hosts that aren't on the list (QUIET-1). */
  outside: string[];
  /** Console errors from other sites' frames: a chart's template, say. */
  frameErrors: string[];
  /** Links drawn to a wrapping address, which `publicHref` in src/shared/links.ts unwraps. */
  wrapped: string[];
  /** Links drawn to a click-tracking address, kept as live keeps them (SIGNUP-3): counted, not a failure. */
  tracked: string[];
  /** Its links to this site, by path and query, each asked for once after the pages are swept. */
  links: string[];
  /** Icons it names that the set lacks, drawn as nothing (ICON-4). */
  missingIcons: string[];
  /** Components whose block has stored styles and was drawn without its class. */
  droppedStyles: string[];
  /** Images that loaded to nothing, or whose address still holds a placeholder the import kept. */
  brokenImages: string[];
  /** NEST-1: links and controls inside a link or a button in the HTML as sent, by what holds them. */
  nested: string[];
  /** MATCH-9: at 390, how far the page is wider than the screen, and the outermost element past its edge. */
  sideways?: Sideways;
}

// The server this starts reads the key from .env, as the app does: Flourish's hosts are on the list only with it.
const flourishKey = Boolean(process.env.FLOURISH_API_KEY);
const allowed = pageHosts({ flourishKey });
let serverHost = "";
let production: Production | undefined;
let browser: Browser | undefined;
const visits: Visit[] = [];
const linkPages = new Map<string, string[]>();
/** A link's answer; for a redirect on this site, what its end answered (REDIR-5: a redirect that ends at a page works). */
const linkStatus = new Map<string, { status: number; location?: string; end?: number | "elsewhere" }>();
const loose: LogLine[] = [];
try {
  production = args.url ? undefined : await startProduction({ name: "sweep", port: args.port ? Number(args.port) : toolPort(4650), build: !args["no-build"], env: { CMS_FIDELITY_MARKS: "1" } });
  const base = (args.url ?? production!.url).replace(/\/+$/, "");
  const origin = new URL(base).host;
  serverHost = origin;
  console.error(`${elapsed()} sweeping ${base}, ${concurrency} at a time`);
  browser = await chromium.launch({ headless: true });
  const inFlight = new Set<Visit>();
  const logSeen = { at: production?.log.length ?? 0 };
  const collectLog = () => {
    if (!production) return;
    for (const line of production.log.slice(logSeen.at)) {
      if (!isServerError(line)) continue;
      if (inFlight.size === 0) loose.push(line);
      for (const visit of inFlight) visit.serverErrors.push(line.text);
    }
    logSeen.at = production.log.length;
  };
  let next = 0;
  const worker = async () => {
    const context = await browser!.newContext({ viewport: { width: 1280, height: 900 } });
    try {
      while (next < targets.length) {
        const group = targets[next++]!;
        visits.push(await visit(context, group));
        progress.tick();
      }
    } finally {
      await context.close();
    }
  };
  const visit = async (context: Awaited<ReturnType<Browser["newContext"]>>, group: SetGroup): Promise<Visit> => {
    const result: Visit = { type: group.type, path: group.path, components: group.components, pagesWithThisSet: group.pages, status: null, ms: 0, timedOut: false, unsettled: false, consoleErrors: [], serverErrors: [], writes: [], hosts: [], outside: [], frameErrors: [], wrapped: [], tracked: [], links: [], missingIcons: [], droppedStyles: [], brokenImages: [], nested: [] };
    const hosts = new Set<string>();
    const page = await context.newPage();
    page.on("request", (request) => {
      const host = hostOfUrl(request.url());
      // What an allowed frame's own page loads is that page's, inside its frame; the frame itself is counted.
      const frame = request.frame();
      const inPlayer = frame !== page.mainFrame() && (markupFrames as readonly string[]).includes(hostOfUrl(frame.url()) ?? "") && request.resourceType() !== "document";
      if (host && !inPlayer) hosts.add(host);
    });
    page.on("console", (message) => {
      if (message.type() !== "error") return;
      const from = hostOfUrl(message.location().url);
      if (from && from !== origin) result.frameErrors.push(`${from}: ${message.text()}`);
      else result.consoleErrors.push(message.text());
    });
    // Playwright reports an uncaught error in another site's frame here too: its stack says where it was thrown.
    page.on("pageerror", (error) => {
      const thrown = hostOfUrl(/https?:\/\/[^\s)]+/.exec(String(error.stack ?? ""))?.[0] ?? "");
      if (thrown && thrown !== origin) result.frameErrors.push(`${thrown}: ${error.message}`);
      else result.consoleErrors.push(String(error.stack ?? error));
    });
    // The sweep only reads: a request that would change something on this app's server is stopped, and reported.
    await page.route("**/*", async (route) => {
      const request = route.request();
      if (!["GET", "HEAD", "OPTIONS"].includes(request.method()) && hostOfUrl(request.url()) === origin) {
        result.writes.push(`${request.method()} ${new URL(request.url()).pathname}`);
        await route.abort();
      } else await route.continue();
    });
    inFlight.add(result);
    collectLog();
    const started = performance.now();
    try {
      const response = await page.goto(base + group.path, { waitUntil: "load", timeout: pageTimeout });
      result.status = response?.status() ?? null;
      result.nested = response ? describeNested(nestedControls(await response.text())) : [];
      result.unsettled = (await settle(page, 10_000)).timedOut;
      const hrefs = await page.locator("a[href]").evaluateAll((links) => links.map((link) => link.getAttribute("href") ?? ""));
      result.wrapped = hrefs.filter(isWrappedHref);
      result.tracked = hrefs.filter(isTrackingHref);
      const expected = styledClasses.get(group.path) ?? [];
      const dropped = await page.evaluate((list) => list.filter((each) => document.querySelector(`[data-fid-id="${CSS.escape(each.id)}"]`) && !document.querySelector(`.${CSS.escape(each.cls)}`)).map((each) => each.type), expected);
      result.droppedStyles = [...new Set(dropped)].sort();
      result.missingIcons = [...new Set(await page.locator("[data-icon-missing]").evaluateAll((marked) => marked.map((each) => each.getAttribute("data-icon-missing") ?? "")))].sort();
      result.brokenImages = [
        ...new Set(
          await page.locator("img").evaluateAll((images) =>
            (images as HTMLImageElement[]).filter((image) => image.getAttribute("src") && ((image.complete && image.naturalWidth === 0) || /screenshot_type/.test(image.src + image.srcset))).map((image) => image.src.replace(/[?#].*/, "")),
          ),
        ),
      ].sort();
      result.links = await page.locator("a[href]").evaluateAll((links, here) => {
        const found = new Set<string>();
        for (const link of links) {
          // An address that isn't one (a source's url that is its dataset's name, as live draws it) leads nowhere here.
          if (!URL.canParse((link as HTMLAnchorElement).href)) continue;
          const to = new URL((link as HTMLAnchorElement).href);
          if (to.origin === here) found.add(to.pathname + to.search);
        }
        return [...found];
      }, new URL(base).origin);
      // MATCH-9: the same page on a phone's screen is no wider than the screen.
      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForTimeout(150);
      result.sideways = await page.evaluate(readSideways);
    } catch (error) {
      const message = error instanceof Error ? error.message.split("\n")[0]! : String(error);
      if (/timeout/i.test(message)) result.timedOut = true;
      else result.error = message;
    } finally {
      result.ms = Math.round(performance.now() - started);
      await page.close().catch(() => {});
      await Bun.sleep(50);
      collectLog();
      inFlight.delete(result);
    }
    result.hosts = [...hosts].sort();
    result.outside = result.hosts.filter((host) => host !== origin && !allowed.has(host));
    return result;
  };
  const progress = new Progress(targets.length === groups.length ? "sweep" : `sweep of ${targets.length} pages`, targets.length);
  await Promise.all(Array.from({ length: Math.min(concurrency, targets.length) }, worker));
  progress.finish();
  collectLog();
  // Every distinct link to this site on the swept pages, asked for once, not following a redirect.
  for (const visit of visits) for (const link of visit.links) (linkPages.get(link) ?? linkPages.set(link, []).get(link)!).push(visit.path);
  // A link to a published page's path is known to answer (the swept pages show its kind renders), so only the rest is
  // asked of the server: rendering each of some 32,000 answer pages one by one only to read a 200 took 20 minutes.
  const pathOnly = (link: string) => {
    const bare = link.split(/[?#]/)[0]!;
    return bare.length > 1 ? bare.replace(/\/+$/, "") || "/" : bare;
  };
  const queue: string[] = [];
  for (const link of linkPages.keys()) {
    if (pagePaths.has(pathOnly(link))) linkStatus.set(link, { status: 200 });
    else queue.push(link);
  }
  console.error(`${elapsed()} ${linkPages.size} distinct links to this site: ${linkPages.size - queue.length} to published pages, ${queue.length} asked`);
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      while (queue.length > 0) {
        const link = queue.pop()!;
        try {
          const response = await fetch(base + link, { redirect: "manual" });
          const location = response.headers.get("location") ?? undefined;
          await response.body?.cancel();
          let end: number | "elsewhere" | undefined;
          if (response.status >= 300 && response.status < 400 && location) {
            // Followed once, never off this site: a redirect to another one is listed, not asked.
            const next = new URL(location, base + link);
            if (next.origin !== new URL(base).origin) end = "elsewhere";
            else {
              const ended = await fetch(next, { redirect: "manual" });
              end = ended.status;
              await ended.body?.cancel();
            }
          }
          linkStatus.set(link, { status: response.status, location, ...(end === undefined ? {} : { end }) });
        } catch (error) {
          linkStatus.set(link, { status: 0, location: error instanceof Error ? error.message : String(error) });
        }
      }
    }),
  );
} finally {
  await browser?.close();
  await production?.stop();
}

// The result.
const failures = {
  status: visits.filter((visit) => visit.status !== null && visit.status !== 200),
  timeout: visits.filter((visit) => visit.timedOut),
  navigation: visits.filter((visit) => visit.error !== undefined),
  server: visits.filter((visit) => visit.serverErrors.length > 0),
  console: visits.filter((visit) => visit.consoleErrors.length > 0),
  writes: visits.filter((visit) => visit.writes.length > 0),
  outside: visits.filter((visit) => visit.outside.length > 0),
  wrapped: visits.filter((visit) => visit.wrapped.length > 0),
  sideways: visits.filter((visit) => (visit.sideways?.over ?? 0) > 0),
  images: visits.filter((visit) => visit.brokenImages.length > 0),
  styles: visits.filter((visit) => visit.droppedStyles.length > 0),
  nested: visits.filter((visit) => visit.nested.length > 0),
};
const linkList = [...linkStatus].map(([link, answer]) => ({ link, ...answer, pages: linkPages.get(link)!.length, firstPage: [...linkPages.get(link)!].sort()[0]! }));
const redirectedLinks = linkList.filter((each) => each.status !== 200 && (each.end === 200 || each.end === "elsewhere"));
const brokenLinks = linkList.filter((each) => each.status !== 200 && !redirectedLinks.includes(each)).sort((a, b) => b.pages - a.pages || (a.link < b.link ? -1 : 1));
const failed = visits.filter((visit) => Object.values(failures).some((list) => list.includes(visit)));
const requested = new Map<string, { pages: number; firstPath: string }>();
for (const visit of visits) {
  for (const host of visit.hosts) {
    const entry = requested.get(host) ?? { pages: 0, firstPath: visit.path };
    entry.pages++;
    if (visit.path < entry.firstPath) entry.firstPath = visit.path;
    requested.set(host, entry);
  }
}
const drawnIcons = [...new Set(visits.flatMap((visit) => visit.missingIcons))].sort().map((name) => ({ name, pages: visits.filter((visit) => visit.missingIcons.includes(name)).map((visit) => visit.path) }));
const byPages = <T extends { pages: number }>(entries: Map<string, T>) => [...entries].sort((a, b) => b[1].pages - a[1].pages || (a[0] < b[0] ? -1 : 1));
const result = {
  startedAt: startedAt.toISOString(),
  seconds: Math.round((Date.now() - startedAt.getTime()) / 1000),
  server: args.url ?? production?.url,
  serverLogRead: production !== undefined,
  concurrency,
  published,
  sets: Object.fromEntries(types.map((type) => [type, groups.filter((group) => group.type === type).length])),
  requested: visits.length,
  failed: failed.length,
  failures: Object.fromEntries(Object.entries(failures).map(([kind, list]) => [kind, list.length])),
  serverErrorsBetweenPages: loose.map((line) => line.text),
  flourishKey,
  hostsRequested: byPages(requested).map(([host, entry]) => ({ host, ...entry, onList: host === serverHost || allowed.has(host) })),
  // Stored markup runs a script or a frame only from a host on the list; anything else isn't run here (QUIET-2).
  hostsInStoredHtml: byPages(storedHosts).map(([host, entry]) => ({ host, kinds: [...entry.kinds].sort(), pages: entry.pages, firstPath: entry.firstPath, runs: rawHtmlHosts.code.includes(host) })),
  internalLinks: { distinct: linkList.length, ok: linkList.length - brokenLinks.length - redirectedLinks.length, redirected: redirectedLinks, notOk: brokenLinks },
  iconsMissing: { stored: byPages(storedIcons).map(([name, entry]) => ({ name, ...entry })), drawn: drawnIcons },
  pages: visits.sort((a, b) => (a.type === b.type ? b.pagesWithThisSet - a.pagesWithThisSet : a.type < b.type ? -1 : 1)),
};
const first = (list: string[]) => (list[0] ?? "").replace(/\s+/g, " ").slice(0, 160);
const summary = [
  `Render sweep, ${startedAt.toISOString().slice(0, 16).replace("T", " ")} UTC, ${result.seconds}s: ${visits.length} pages from ${result.server}, ${args.path ? "the ones asked for" : "one for each distinct set of components a page type uses"}.`,
  "",
  ...(types.length ? [`Sets by page type: ${types.map((type) => `${type} ${result.sets[type]} (of ${published[type]!.toLocaleString("en-US")} pages)`).join(", ")}.`, ""] : []),
  `Failed: ${failed.length} of ${visits.length} pages.`,
  `- status other than 200: ${failures.status.length}${failures.status.length ? ` (${[...new Set(failures.status.map((visit) => visit.status))].join(", ")})` : ""}`,
  `- time-outs: ${failures.timeout.length}`,
  `- navigation errors: ${failures.navigation.length}`,
  `- errors in the server's log: ${failures.server.length}${production ? "" : " (not read: the server was already running)"}`,
  `- console errors in the browser: ${failures.console.length}`,
  `- requests that would write, stopped: ${failures.writes.length}`,
  `- pages that requested a host not on the list (QUIET-1): ${failures.outside.length}${failures.outside.length ? ` (${[...new Set(failures.outside.flatMap((visit) => visit.outside))].join(", ")})` : ""}`,
  `- pages that link to a wrapping address: ${failures.wrapped.length}`,
  `- pages wider than a 390 px screen (MATCH-9): ${failures.sideways.length}${failures.sideways.length ? ` (first: ${failures.sideways[0]!.path}: ${failures.sideways[0]!.sideways!.over} px, ${failures.sideways[0]!.sideways!.culprit ?? "nothing found past the edge"})` : ""}`,
  `- pages whose blocks' stored styles weren't drawn (their class missing): ${failures.styles.length}${failures.styles.length ? ` (${[...new Set(failures.styles.flatMap((visit) => visit.droppedStyles))].join(", ")}; first: ${failures.styles[0]!.path})` : ""}`,
  `- pages with an image that loaded to nothing or keeps a placeholder: ${failures.images.length}${failures.images.length ? ` (first: ${failures.images[0]!.path}: ${failures.images[0]!.brokenImages[0]})` : ""}`,
  `- pages with a link or a control inside a link or a button (NEST-1): ${failures.nested.length}${failures.nested.length ? ` (${[...new Set(failures.nested.flatMap((visit) => visit.nested.map((said) => said.replace(/ \(\d+\)$/, ""))))].join("; ")}; first: ${failures.nested[0]!.path})` : ""}`,
  `- links to this site: ${linkList.length} distinct, ${linkList.length - brokenLinks.length - redirectedLinks.length} answer 200, ${redirectedLinks.filter((each) => each.end === 200).length} redirected to a page that answers 200${redirectedLinks.some((each) => each.end === "elsewhere") ? `, ${redirectedLinks.filter((each) => each.end === "elsewhere").length} redirected to another site (not followed)` : ""}; not working: ${brokenLinks.filter((each) => each.status >= 300 && each.status < 400).length} redirect to what doesn't answer 200, ${brokenLinks.filter((each) => each.status === 404).length} answer 404, ${brokenLinks.filter((each) => each.status !== 404 && (each.status < 300 || each.status >= 400)).length} answer otherwise`,
  ...brokenLinks.slice(0, 40).map((each) => `  - ${each.link}: ${each.status}${each.location ? ` to ${each.location}${each.end === undefined ? "" : `, which answers ${each.end}`}` : ""}, on ${each.pages} page${each.pages === 1 ? "" : "s"} (${each.firstPage})`),
  ...(brokenLinks.length > 40 ? [`  - and ${brokenLinks.length - 40} more, in result.json`] : []),
  ...(loose.length ? [`- server log errors between pages: ${loose.length}`] : []),
  `Pages that link to a click-tracking address, as live's do (SIGNUP-3, not a failure): ${visits.filter((visit) => visit.tracked.length > 0).length}.`,
  `Not settled 10 s after loading (not a failure): ${visits.filter((visit) => visit.unsettled).length}.`,
  `Icon names the set lacks, drawn as nothing (ICON-4, not a failure): stored on published pages: ${result.iconsMissing.stored.map((entry) => `${entry.name} (${entry.pages}, ${entry.firstPath})`).join(", ") || "none"}; on the swept pages: ${drawnIcons.map((entry) => `${entry.name} (${entry.pages.length})`).join(", ") || "none"}.`,
  "",
  `Hosts the pages requested (QUIET-1), by pages, with the Flourish key ${flourishKey ? "set" : "not set"}: ${result.hostsRequested.map((entry) => `${entry.host} (${entry.pages}${entry.host === serverHost ? ", this app" : entry.onList ? "" : ", NOT ON THE LIST"})`).join(", ") || "none"}.`,
  `Console errors from other sites' frames (not failures): ${visits.filter((visit) => visit.frameErrors.length > 0).length} pages${visits.some((visit) => visit.frameErrors.length > 0) ? `, from ${[...new Set(visits.flatMap((visit) => visit.frameErrors.map((line) => line.split(":")[0])))].join(", ")}` : ""}.`,
  "",
  `Hosts named by scripts and iframes in stored HTML (QUIET-2), by published pages; only those on the list run here: ${result.hostsInStoredHtml.map((entry) => `${entry.host} (${entry.pages}; ${entry.kinds.join(", ")}; ${entry.runs ? "runs" : "not run"})`).join(", ") || "none"}.`,
  ...(failed.length
    ? [
        "",
        "Failed pages:",
        ...failed.map((visit) => {
          const reasons = [
            visit.status !== 200 && visit.status !== null ? `status ${visit.status}` : "",
            visit.timedOut ? `timed out after ${visit.ms} ms` : "",
            visit.error ? `couldn't load: ${visit.error}` : "",
            visit.serverErrors.length ? `server: ${first(visit.serverErrors)}` : "",
            visit.consoleErrors.length ? `console (${visit.consoleErrors.length}): ${first(visit.consoleErrors)}` : "",
            visit.writes.length ? `writes: ${visit.writes.join(", ")}` : "",
            visit.outside.length ? `hosts not on the list: ${visit.outside.join(", ")}` : "",
            visit.wrapped.length ? `links to wrapping addresses: ${visit.wrapped.length}` : "",
            visit.sideways?.over ? `${visit.sideways.over} px wider than a 390 px screen: ${visit.sideways.culprit ?? "nothing found past the edge"}` : "",
          ].filter(Boolean);
          return `- ${visit.path} [${visit.type}, ${visit.pagesWithThisSet} pages with this set]: ${reasons.join("; ")}`;
        }),
      ]
    : []),
].join("\n");
// A run over part of the pages keeps the last full run's files.
const partial = Boolean(args.path || args.limit || args.type);
const [jsonFile, summaryFile] = partial ? ["partial.json", "partial-summary.md"] : ["result.json", "summary.md"];
await mkdir(outDir, { recursive: true });
await writeFile(join(outDir, jsonFile), `${JSON.stringify(result, null, 2)}\n`);
await writeFile(join(outDir, summaryFile), `${summary}\n`);
console.log(summary);
console.error(`\nWritten to ${join(outDir, jsonFile)} and ${summaryFile}.`);
process.exit(failed.length > 0 || loose.length > 0 ? 1 : 0);
