import { execFileSync } from "node:child_process";
import { keptDir, keptFile } from "@cms/host/remote";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { basename, dirname } from "node:path";
import type { BrowserContext, Frame, Page, Route } from "@playwright/test";
import { e2eDatabase, expect, openEditor, previewAgainstPage, test } from "@cms/e2e";
import { CHART_COUNTS, settleCharts } from "./chart-counts";
import { CHART_DATA, pageHosts } from "../src/shared/hosts";

// CHART-2, CHART-3, QUIET-1 and QUIET-2 on invented content. The servers run without the Flourish key, as verify does.
const PATH = "/answers/harbor-tides/port-wren";
const PIXEL = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");

test.describe.configure({ mode: "serial" });
// Playwright reads a hook's fixtures from its first parameter, so one that needs none takes `{}`.
// oxlint-disable-next-line no-empty-pattern
test.beforeAll(({}, testInfo) => {
  execFileSync("bun", ["e2e/charts-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
});

/** Every request to another host is answered here, and recorded: nothing leaves the machine during a test. */
async function otherHosts(page: Page) {
  const hosts: string[] = [];
  const origin = new URL(test.info().project.use.baseURL!).host;
  await page.route("**/*", (route: Route) => {
    const url = new URL(route.request().url());
    if (url.host === origin) return route.continue();
    hosts.push(url.host);
    return /\.(png|gif|jpe?g)$/.test(url.pathname) ? route.fulfill({ contentType: "image/png", body: PIXEL }) : route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Stand-in</title>" });
  });
  return hosts;
}

async function scrollThrough(page: Page) {
  for (let y = 0; y < (await page.evaluate(() => document.documentElement.scrollHeight)); y += 300) {
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(50);
  }
}

test("QUIET-1, QUIET-2: a page with a chart, an image and an embed asks only this site and the hosts on the list, and stored markup runs nothing else", async ({ page }) => {
  const hosts = await otherHosts(page);
  await page.goto(PATH);
  await scrollThrough(page);
  await expect(page.locator(".uf-chart-failed").first()).toBeVisible();
  const allowed = pageHosts({ flourishKey: false });
  expect(hosts.filter((host) => !allowed.has(host))).toEqual([]);
  // YouTube's player in stored markup loads as it is, as on the live site (the owner's exception, 2026-11-25). A
  // chart's picture is only for a reader without script (LOAD-4), so it isn't asked for.
  expect(new Set(hosts)).toEqual(new Set(["datawrapper.dwcdn.net", "www.youtube.com"]));
  await expect(page.locator('iframe[title="A film about the harbor"]')).toHaveAttribute("src", "https://www.youtube.com/embed/abcdefghijk");
  // The stored scripts never ran.
  expect(await page.evaluate(() => (window as { ranStored?: boolean }).ranStored)).toBeUndefined();
});

test("LOAD-3: a chart that can't be drawn keeps its box and says so once, with no picture, so no title is there twice", async ({ page }) => {
  const hosts = await otherHosts(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(PATH);
  // Without the key no chart here can be drawn, and trying again wouldn't help.
  const [image, table, none] = [page.locator(".uf-chart").nth(0), page.locator(".uf-chart").nth(1), page.locator(".uf-chart").nth(2)];
  for (const chart of [image, table, none]) {
    await expect(chart.locator(".uf-chart-failed")).toHaveText(/^This chart couldn't be loaded\./);
    await expect(chart.getByRole("button", { name: "Try again" })).toBeHidden();
    await expect(chart.locator(".uf-flourish img")).toBeHidden();
  }
  await expect(image.getByRole("img")).toHaveCount(0);
  // The box keeps the height the content gives for a wide screen.
  expect((await image.locator(".uf-flourish").boundingBox())!.height).toBe(1200);
  await expect(page.getByText("Tide heights by month", { exact: true })).toHaveCount(1);
  await expect(page.locator("[data-flourish-key]")).toHaveCount(0);
  await scrollThrough(page);
  expect(hosts.filter((host) => /flourish|flo\.uri\.sh/.test(host))).toEqual([]);
});

test("LOAD-4: a reader without script gets the chart's picture, else a plain table of its data, and nothing of the skeleton", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL: test.info().project.use.baseURL! });
  const page = await context.newPage();
  await otherHosts(page);
  await page.goto(PATH);
  const [image, table, none] = [page.locator(".uf-chart").nth(0), page.locator(".uf-chart").nth(1), page.locator(".uf-chart").nth(2)];
  await expect(image.getByRole("img", { name: "Tide heights by month" })).toBeVisible();
  await expect(table.locator(".uf-flourish").getByRole("table", { name: "Tide data" }).getByRole("row")).toHaveText([/Month\s*Height/, /January\s*4\.1/, /February\s*3\.8/, /March\s*4\.4/]);
  await expect(none.locator(".uf-flourish")).toBeHidden();
  await expect(page.getByRole("progressbar")).toHaveCount(0);
  await expect(page.locator(".uf-chart-failed").filter({ visible: true })).toHaveCount(0);
  await context.close();
});

// Flourish's API makes its frame with scripts and same-origin allowed, which Chrome warns about: the one warning a
// drawn chart may leave in the console.
const withFlourish = test.extend({
  consoleGuard: async ({ page }, use) => {
    const problems: string[] = [];
    page.on("console", (message) => {
      // A preview document the test answers (LOAD-6) has no local address, so the dev server's live-reload socket is refused.
      if (["error", "warning"].includes(message.type()) && !/both allow-scripts and allow-same-origin|WebSocket connection to 'ws:\/\/localhost|\[vite\]|Vite server/.test(message.text())) problems.push(`[${message.type()}] ${message.text()}`);
    });
    page.on("pageerror", (error) => problems.push(`[pageerror] ${error.message}`));
    await use();
    expect(problems, "the browser console must stay clean").toEqual([]);
  },
});

test("CHART-4: a chart offers its image and its data to download, and its data as a table to a screen reader", async ({ page }) => {
  await otherHosts(page);
  await page.goto(PATH);
  const [image, table] = [page.locator(".uf-chart").nth(0), page.locator(".uf-chart").nth(1)];
  // The round button at the card's top right opens to the downloads.
  await image.getByLabel("download", { exact: true }).filter({ visible: true }).click();
  await expect(image.getByRole("link", { name: "Download image" })).toHaveAttribute("href", "https://cdn.usafacts.org/invented/tide-heights-download.png");
  // The import keeps a token for which screenshot is meant; no address drawn holds it.
  expect(await page.evaluate(() => [...document.querySelectorAll("[src], [href], [srcset]")].flatMap((element) => ["src", "href", "srcset"].map((name) => element.getAttribute(name) ?? "")).filter((value) => value.includes("screenshot_type")))).toEqual([]);
  const csv = await image.getByRole("link", { name: "Download CSV" }).getAttribute("href");
  expect(decodeURIComponent(csv!.replace(/^data:text\/csv;charset=utf-8,/, ""))).toBe("Month,Height\nJanuary,4.1\nFebruary,3.8\nMarch,4.4");
  await expect(image.getByRole("table", { name: "Tide heights by month: the data" }).getByRole("row")).toHaveCount(4);
  await expect(table.getByRole("link", { name: "Download image" })).toHaveCount(0);
  await expect(table.getByRole("table")).toHaveCount(1);
});

test.describe("CHART-2, LOAD-1: with the key, a chart is drawn by Flourish's Live API", () => {
  withFlourish("SLIDE-2: with the page, as live's, in the box its content declares, the one further down too", async ({ page }) => {
    // The page as the server sends it with a key (the attribute it writes, added as the page is parsed), and Flourish's
    // hosts answered by stand-ins: the template answers each message from the API, which is how the API learns the chart
    // has drawn.
    await page.addInitScript(() => {
      new MutationObserver(() => {
        for (const skeleton of document.querySelectorAll(".uf-chart-skeleton:not([data-flourish-key])")) skeleton.setAttribute("data-flourish-key", "invented-key");
      }).observe(document, { childList: true, subtree: true });
    });
    await page.setViewportSize({ width: 1280, height: 400 });
    const requests: string[] = [];
    const origin = new URL(test.info().project.use.baseURL!).host;
    let release = () => {};
    const held = new Promise<void>((done) => (release = done));
    await page.route("**/*", async (route: Route) => {
      const url = new URL(route.request().url());
      if (url.host === origin) return route.continue();
      requests.push(`${url.host}${url.pathname}`);
      if (url.pathname.endsWith("/metadata")) {
        const columns = ["Month", "Height"].map((key) => ({ dataset: "data", key, type: "column", optional: true }));
        return route.fulfill({ contentType: "application/json", body: JSON.stringify({ data_bindings: columns, settings: {}, hide_credit: true }) });
      }
      if (url.pathname.endsWith("/template")) {
        await held;
        return route.fulfill({ contentType: "text/html", body: '<!doctype html><script>addEventListener("message", function (e) { if (e.ports[0]) e.ports[0].postMessage({}); });</script>' });
      }
      return route.fulfill({ contentType: "image/png", body: PIXEL });
    });
    await page.goto(PATH);
    const [first, second] = [page.locator(".uf-flourish").nth(0), page.locator(".uf-flourish").nth(1)];
    // Until it has drawn, the first chart holds the height its content declares for a wide screen, showing a skeleton
    // and not its image (LOAD-1).
    // Both start with the page: the second is further down than the viewport, and isn't scrolled to.
    await expect.poll(() => requests.filter((request) => request.endsWith("/template")).length).toBe(2);
    await expect(second).toHaveAttribute("data-state", "loading");
    expect((await first.boundingBox())!.height).toBe(1200);
    await expect(first.getByRole("progressbar", { name: "Chart loading" })).toBeVisible();
    await expect(first.getByRole("img")).toHaveCount(0);
    release();
    await expect(first).toHaveAttribute("data-state", "drawn");
    await expect(first.locator("iframe")).toBeVisible();
    await expect(first.getByRole("progressbar")).toBeHidden();
    await expect(second).toHaveAttribute("data-state", "drawn");
    expect(requests.filter((request) => request.endsWith("/template"))).toHaveLength(2);
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });
});

test.describe("LOAD-2, SLIDE-2: why charts were left undrawn", () => {
  withFlourish("a chart below the screen has drawn, without scrolling, and is still drawn once the wait would have run out", async ({ page }) => {
    await page.clock.install();
    await page.addInitScript(() => {
      new MutationObserver(() => {
        for (const skeleton of document.querySelectorAll(".uf-chart-skeleton:not([data-flourish-key])")) skeleton.setAttribute("data-flourish-key", "invented-key");
      }).observe(document, { childList: true, subtree: true });
    });
    await standInFlourish(page);
    await page.setViewportSize({ width: 1280, height: 400 });
    await page.goto(PATH);
    const [first, second] = [page.locator(".uf-flourish").nth(0), page.locator(".uf-flourish").nth(1)];
    // The charts' code has loaded once the first, in view, has drawn.
    await expect(first).toHaveAttribute("data-state", "drawn");
    await expect(second).toHaveAttribute("data-state", "drawn");
    await page.clock.fastForward("00:30");
    await page.clock.resume();
    await expect(second).toHaveAttribute("data-state", "drawn");
    await expect(first).toHaveAttribute("data-state", "drawn");
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });
});

test.describe("LOAD-3: a chart that can't be drawn", () => {
  withFlourish("one whose template doesn't answer in time says so once, and Try again draws it", async ({ page }) => {
    await page.clock.install();
    await page.addInitScript(() => {
      new MutationObserver(() => {
        for (const skeleton of document.querySelectorAll(".uf-chart-skeleton:not([data-flourish-key])")) skeleton.setAttribute("data-flourish-key", "invented-key");
      }).observe(document, { childList: true, subtree: true });
    });
    await standInFlourish(page);
    // The first time, Flourish's template loads and never answers.
    let quiet = true;
    await page.route((url) => url.pathname.endsWith("/template"), (route: Route) =>
      quiet ? route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Quiet</title>" }) : route.fallback(),
    );
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(PATH);
    const first = page.locator(".uf-flourish").first();
    await expect(first).toHaveAttribute("data-state", "loading");
    await page.clock.fastForward("00:16");
    await expect(first).toHaveAttribute("data-state", "failed");
    await expect(first.locator(".uf-chart-failed")).toBeVisible();
    await expect(first.getByRole("img")).toHaveCount(0);
    expect((await first.boundingBox())!.height).toBe(1200);
    quiet = false;
    await page.clock.resume();
    await first.getByRole("button", { name: "Try again" }).click();
    await expect(first).toHaveAttribute("data-state", "drawn");
    await expect(first.locator(".uf-chart-failed")).toBeHidden();
  });
});

test.describe("ASIDE-1: an aside's chart", () => {
  withFlourish("an answer page drawn as an aside asks Flourish for the chart's small form, and a large card doesn't", async ({ page }) => {
    await page.addInitScript(() => {
      new MutationObserver(() => {
        for (const skeleton of document.querySelectorAll(".uf-chart-skeleton:not([data-flourish-key])")) skeleton.setAttribute("data-flourish-key", "invented-key");
      }).observe(document, { childList: true, subtree: true });
    });
    const origin = new URL(test.info().project.use.baseURL!).host;
    await page.route("**/*", async (route: Route) => {
      const url = new URL(route.request().url());
      if (url.host === origin) return route.continue();
      if (url.pathname.endsWith("/metadata")) {
        const columns = ["Month", "Height"].map((key) => ({ dataset: "data", key, type: "column", optional: true }));
        return route.fulfill({ contentType: "application/json", body: JSON.stringify({ data_bindings: columns, settings: {}, hide_credit: true }) });
      }
      // The template keeps what the API hands it.
      if (url.pathname.endsWith("/template"))
        return route.fulfill({ contentType: "text/html", body: '<!doctype html><script>window.handed = []; addEventListener("message", function (e) { window.handed.push(JSON.stringify(e.data)); if (e.ports[0]) e.ports[0].postMessage({}); });</script>' });
      return route.fulfill({ contentType: "image/png", body: PIXEL });
    });
    await page.goto("/answers/harbor-tides/cards");
    const drawn = page.locator(".uf-flourish[data-state=drawn]");
    await expect(drawn).toHaveCount(2);
    const handed = async (card: string) => {
      const frame = await page.locator(`${card} iframe`).elementHandle();
      return ((await (await frame!.contentFrame())!.evaluate(() => (window as unknown as { handed: string[] }).handed)) as string[]).join("\n");
    };
    const [aside, large] = [await handed(".uf-answer-aside"), await handed(".uf-answer-card")];
    expect(aside).toContain('"simplified":true');
    expect(large).toContain('"color_background"');
    expect(large).not.toContain('"simplified"');
  });
});

/** The key the server would write into the editor's preview (LOAD-6), invented: the test servers have none. */
async function previewKey(page: Page | BrowserContext) {
  await page.route("**/admin/preview", async (route: Route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()).replace("<head>", '<head><meta name="cms:flourish-key" content="invented-key">') });
  });
}

/** Flourish's hosts answered by stand-ins: the template answers each message from the API, and keeps what it was handed. */
async function standInFlourish(page: Page | BrowserContext) {
  const origin = new URL(test.info().project.use.baseURL!).host;
  await page.route("**/*", async (route: Route) => {
    const url = new URL(route.request().url());
    if (url.host === origin) return route.continue();
    if (url.pathname.endsWith("/metadata")) {
      const columns = ["Month", "Height"].map((key) => ({ dataset: "data", key, type: "column", optional: true }));
      return route.fulfill({ contentType: "application/json", body: JSON.stringify({ data_bindings: columns, settings: {}, hide_credit: true }) });
    }
    if (url.pathname.endsWith("/template"))
      return route.fulfill({ contentType: "text/html", body: '<!doctype html><script>window.handed = []; addEventListener("message", function (e) { window.handed.push(JSON.stringify(e.data)); if (e.ports[0]) e.ports[0].postMessage({}); });</script>' });
    return route.fulfill({ contentType: "image/png", body: PIXEL });
  });
}

test.describe("LOAD-6: the page editor's preview draws a live chart as the page does", () => {
  withFlourish("with the key the server hands the preview, a chart in the preview is drawn by Flourish's Live API", async ({ page }) => {
    await standInFlourish(page);
    await previewKey(page);
    const preview = await openEditor(page, `h${"3".padStart(31, "0")}`);
    const first = preview.locator(".uf-flourish").first();
    await first.scrollIntoViewIfNeeded();
    await expect(first).toHaveAttribute("data-state", "drawn");
    await expect(first.locator(".uf-flourish-live iframe")).toBeVisible();
  });

  withFlourish("ASIDE-1: an aside's chart in the preview asks for the small form, as on the page", async ({ page }) => {
    await standInFlourish(page);
    await previewKey(page);
    const preview = await openEditor(page, `h${"6".padStart(31, "0")}`);
    await expect(preview.locator(".uf-flourish[data-state=drawn]")).toHaveCount(2);
    const handed = async (card: string) => {
      const frame = await preview.locator(`${card} iframe`).elementHandle();
      return ((await (await frame!.contentFrame())!.evaluate(() => (window as unknown as { handed: string[] }).handed)) as string[]).join("\n");
    };
    expect(await handed(".uf-answer-aside")).toContain('"simplified":true');
    expect(await handed(".uf-answer-card")).not.toContain('"simplified"');
  });
});

test.describe("LOAD-7: the preview against the page counts charts", () => {
  withFlourish("the charts drawn, those left on a skeleton and those that failed are the same in the preview as on the page", async ({ page, context }) => {
    // The page as the server sends it with a key, and the preview with the key the server hands it.
    await context.addInitScript(() => {
      if (location.pathname.startsWith("/admin")) return;
      new MutationObserver(() => {
        for (const skeleton of document.querySelectorAll(".uf-chart-skeleton:not([data-flourish-key])")) skeleton.setAttribute("data-flourish-key", "invented-key");
      }).observe(document, { childList: true, subtree: true });
    });
    await standInFlourish(context);
    await previewKey(context);
    const found = await previewAgainstPage(page, { id: `h${"3".padStart(31, "0")}`, path: PATH, root: "main", counts: CHART_COUNTS, settle: (target) => settleCharts(target, 5_000) });
    expect(found.differences.filter((difference) => difference.kind === "count")).toEqual([]);
    expect(found.page.counts["charts drawn"]).toBe(2);
  });
});

test("COMP-2, TYPED-1: a page with no chart loads no chart's code, only the client script every page loads", async ({ page }) => {
  const scripts: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "script") scripts.push(new URL(request.url()).pathname);
  });
  await page.goto("/answers/harbor-tides/depth");
  await expect(page.locator(".uf-big-number")).toBeVisible();
  await expect.poll(() => scripts.some((path) => /client-entry|cms-entry|entry-client/.test(path) || path.includes("/assets/"))).toBe(true);
  expect(scripts.filter((path) => /flourish|datawrapper|chart/i.test(path))).toEqual([]);
});

test("CHART-8: a remote chart's kept data is an asset of this origin: the page doesn't carry it, and this origin serves the kept copy without asking the remote host", async ({ page, request }) => {
  const remote = "https://staticweb.usafacts.org/flourish/invented-neap-tides.json";
  const file = keptFile(keptDir(CHART_DATA.dir), remote);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify({ template: "@flourish/line-bar-pie", version: "1", data: { data: [{ Tide: "Neap", Height: 2.1 }] } }));
  try {
    const hosts = await otherHosts(page);
    await page.goto(PATH);
    await scrollThrough(page);
    expect(await page.content()).not.toContain("Neap");
    // The address a chart fetches its data from when it starts (with the key, as the island has it).
    const served = await request.get(`${CHART_DATA.servedAt}/${basename(file)}`);
    expect(served.status()).toBe(200);
    expect(await served.json()).toMatchObject({ data: { data: [{ Tide: "Neap" }] } });
    expect((await request.get(`${CHART_DATA.servedAt}/not-kept-0123456789abcdef.json`)).status()).toBe(404);
    expect(hosts).not.toContain("staticweb.usafacts.org");
  } finally {
    await rm(file, { force: true });
  }
});

test("CHART-8: the run's servers read a remote chart's data from a stand-in, into kept copies of the run's own, and ask no host for it", async () => {
  // The e2e config gives the servers a folder for the copies that the run's set-up empties, and a stand-in for every host.
  expect(process.env.CMS_REMOTE_DIR).toMatch(/[\\/]\.data[\\/]e2e-remote-[^\\/]+[\\/]kept$/);
  // The pages above were drawn before CHART-8 kept the fixture's remote chart, so the server read it, from the stand-in.
  const asked = (await readFile(process.env.CMS_REMOTE_STANDIN!, "utf8")).split("\n").filter(Boolean);
  expect(asked).toContain("https://staticweb.usafacts.org/flourish/invented-neap-tides.json");
});

test("TYPED-1, MATCH-8: a chart's downloads and a chart wrapper's close on Escape, focus back on their button, and on a press outside, on the page and in the preview", async ({ page }) => {
  await otherHosts(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  const check = async (root: Page | Frame, menu: ReturnType<Page["locator"]>) => {
    const summary = menu.locator("summary");
    await summary.scrollIntoViewIfNeeded();
    await summary.click();
    await expect(menu).toHaveAttribute("open", "");
    await page.keyboard.press("Escape");
    await expect(menu).not.toHaveAttribute("open");
    await expect(summary).toBeFocused();
    await summary.click();
    await expect(menu).toHaveAttribute("open", "");
    await root.locator("h1").first().click();
    await expect(menu).not.toHaveAttribute("open");
  };
  // A chart's own, inside its island, and a wrapper's, an island of its own.
  const own = (root: Page | Frame) => root.locator("details.uf-chart-download:not([data-from])").first();
  const wrapper = (root: Page | Frame) => root.locator(".uf-chart-block", { hasText: "Chart, downloads" }).locator('details.uf-chart-download[data-from="wrapper"]');
  await page.goto(PATH);
  await check(page, own(page));
  const preview = await openEditor(page, `h${"3".padStart(31, "0")}`, { fresh: true });
  await check(preview, own(preview));
  await page.goto("/answers/harbor-tides/described");
  await check(page, wrapper(page));
  const described = await openEditor(page, `h${"8".padStart(31, "0")}`, { fresh: true });
  await check(described, wrapper(described));
});

test.describe("SLIDE-1, STATUS-1: a carousel of charts and an update status", () => {
  const CAROUSEL = "/answers/harbor-tides/carousel";
  /** Flourish's public embed stood in for: each chart says its height, and the third waits until it is released. */
  async function framedCharts(page: Page) {
    let release = () => {};
    const held = new Promise<void>((done) => (release = done));
    const heights: Record<string, number> = { "1111111": 300, "2222222": 340, "3333333": 280, "4444444": 320 };
    const origin = new URL(test.info().project.use.baseURL!).host;
    await page.route("**/*", async (route: Route) => {
      const url = new URL(route.request().url());
      if (url.host === origin) return route.continue();
      const id = url.pathname.match(/visualisation\/(\d+)/)?.[1];
      if (!id) return route.fulfill({ contentType: "image/png", body: PIXEL });
      if (id === "3333333") await held;
      const said = JSON.stringify(JSON.stringify({ sender: "Flourish", method: "resize", height: heights[id] }));
      return route.fulfill({ contentType: "text/html", body: `<!doctype html><script>parent.postMessage(${said}, "*")</script>` });
    });
    return release;
  }

  test("SLIDE-1: a slide whose chart is still waiting adds no height, and the carousel stays at its height as the rest draw and as it pages", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    const release = await framedCharts(page);
    await page.goto(CAROUSEL);
    const track = page.locator(".uf-carousel-track");
    const boxes = track.locator(".uf-chart-box");
    await expect(boxes.nth(0)).toHaveAttribute("data-state", "drawn");
    await expect(boxes.nth(1)).toHaveAttribute("data-state", "drawn");
    // Started with the page, though its slide is beside the screen (SLIDE-2), and still waiting at its declared height.
    await expect(boxes.nth(2)).toHaveAttribute("data-state", "loading");
    const height = () => track.evaluate((element) => Math.round(element.getBoundingClientRect().height));
    await expect.poll(() => boxes.nth(1).evaluate((element) => Math.round(element.getBoundingClientRect().height))).toBe(340);
    // The waiting slide's own content, at the skeleton's height, is taller than the row.
    const waiting = await track.locator("> *").nth(2).locator("> *").first().evaluate((element) => Math.round(element.getBoundingClientRect().height));
    const before = await height();
    expect(await boxes.nth(2).evaluate((element) => Math.round(element.getBoundingClientRect().height))).toBeGreaterThan(340);
    expect(before).toBeLessThan(waiting);
    release();
    await expect(boxes.nth(2)).toHaveAttribute("data-state", "drawn");
    await page.waitForTimeout(200);
    expect(await height()).toBe(before);
    await track.evaluate((element) => element.scrollTo({ left: element.scrollWidth }));
    await page.waitForTimeout(300);
    expect(await height()).toBe(before);
  });

  for (const width of [1280, 390]) {
    test(`STATUS-1: on a page with no banner the update status is a ${width === 1280 ? "column from lg up" : "row below lg"}, from the left, at ${width}`, async ({ page }) => {
      await framedCharts(page);
      await page.setViewportSize({ width, height: 900 });
      await page.goto(CAROUSEL);
      const status = page.locator(".uf-update-status");
      const [box, circle, date] = await Promise.all([status.boundingBox(), status.locator("svg").first().boundingBox(), status.locator("time").boundingBox()]);
      if (width === 1280) {
        expect(circle!.y + circle!.height).toBeLessThanOrEqual(date!.y);
        expect(Math.round(date!.x)).toBe(Math.round(box!.x));
      } else {
        expect(circle!.x + circle!.width).toBeLessThanOrEqual(date!.x);
        expect(circle!.y).toBeLessThan(date!.y + date!.height);
      }
      expect(date!.height).toBeLessThan(30);
    });
  }

  test("SLIDE-3: a chart in a closed dialog isn't started until the dialog opens, then starts at its size, on the page and in the preview", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await framedCharts(page);
    const asked: string[] = [];
    page.on("request", (request) => { if (request.url().includes("4444444")) asked.push(request.url()); });
    await page.goto(CAROUSEL);
    const shown = page.locator(".uf-chart-block", { hasText: "Tides, described" }).locator(".uf-chart-body .uf-chart-box");
    const described = page.locator("dialog.uf-described .uf-chart-box");
    await expect(shown).toHaveAttribute("data-state", "drawn");
    await expect(described).toHaveAttribute("data-state", "waiting");
    expect(await described.locator("iframe").getAttribute("src")).toBeNull();
    expect(asked).toHaveLength(1);
    await page.getByRole("button", { name: "This chart described" }).click();
    await expect(described).toHaveAttribute("data-state", "drawn");
    expect((await described.boundingBox())!.width).toBeGreaterThan(200);
    expect(asked).toHaveLength(2);

    const errors: string[] = [];
    page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
    const frame = await openEditor(page, `h${"7".padStart(31, "0")}`, { fresh: true });
    const inPreview = frame.locator("dialog.uf-described .uf-chart-box");
    await expect(frame.locator(".uf-chart-body .uf-chart-box").last()).toHaveAttribute("data-state", "drawn");
    await expect(inPreview).toHaveAttribute("data-state", "waiting");
    expect(await inPreview.locator("iframe").getAttribute("src")).toBeNull();
    await frame.locator("dialog.uf-described").evaluate((dialog: HTMLDialogElement) => dialog.showModal());
    await expect(inPreview).toHaveAttribute("data-state", "drawn");
    expect((await inPreview.boundingBox())!.width).toBeGreaterThan(200);
    expect(errors).toEqual([]);
  });

  test("DESC-1: a chart wrapper and an interactive chart wrapper whose description is an empty paragraph or spaces draw no description link or dialog, and the chart once, on the page and in the preview", async ({ page }) => {
    await framedCharts(page);
    const drawn = async (root: Page | Frame) => {
      for (const name of ["empty", "spaces", "real"]) {
        const described = name === "real" ? 1 : 0;
        const wrapper = root.locator(".uf-chart-block").filter({ has: root.locator(".uf-chart-title", { hasText: `Chart, ${name}` }) });
        await expect(wrapper.locator(".uf-chart-title")).toBeVisible();
        await expect(wrapper.getByRole("button", { name: `How do the tides turn, ${name}?` })).toHaveCount(described);
        await expect(wrapper.locator("dialog")).toHaveCount(described);
        await expect(wrapper.locator(".uf-chart-box")).toHaveCount(1 + described);
        const interactive = root.locator("figure.uf-icw").filter({ has: root.locator(".uf-chart-title", { hasText: `Interactive, ${name}` }) });
        await expect(interactive.locator(".uf-chart-title")).toBeVisible();
        await expect(interactive.getByText("This chart described")).toHaveCount(described);
      }
    };
    await page.goto("/answers/harbor-tides/described");
    await drawn(page);
    await drawn(await openEditor(page, `h${"8".padStart(31, "0")}`, { fresh: true }));
  });
});
