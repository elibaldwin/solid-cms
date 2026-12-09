import { execFileSync } from "node:child_process";
import type { Page, Route } from "@playwright/test";
import { e2eDatabase, expect, openEditor, test } from "@cms/e2e";
import { pageHosts } from "../src/shared/hosts";

// SHELL-4, CHART-5, CHART-6 and REL-3 on invented content: an article's shell, and what articles draw from other sites.
const PATH = "/articles/analyst-notes/lighthouses";
const PIXEL = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");
const frame = (message?: unknown) => `<!doctype html><title>Stand-in</title><body>${message ? `<script>parent.postMessage(${JSON.stringify(JSON.stringify(message))}, "*")</script>` : ""}</body>`;

test.describe.configure({ mode: "serial" });
// oxlint-disable-next-line no-empty-pattern
test.beforeAll(({}, testInfo) => {
  execFileSync("bun", ["e2e/article-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
});

/** Datawrapper's and Flourish's pages answered by stand-ins: one chart of each says its height, the others say nothing. */
async function standIns(page: Page) {
  const requests: string[] = [];
  const origin = new URL(test.info().project.use.baseURL!).host;
  await page.route("**/*", (route: Route) => {
    const url = new URL(route.request().url());
    if (url.host === origin) return route.continue();
    requests.push(`${url.host}${url.pathname}${url.search}`);
    if (url.pathname.endsWith(".png")) return route.fulfill({ contentType: "image/png", body: PIXEL });
    if (url.pathname === "/Lt7Hs/") return route.fulfill({ contentType: "text/html", body: frame({ "datawrapper-height": { Lt7Hs: 321 } }) });
    if (url.pathname === "/visualisation/1234567/embed") return route.fulfill({ contentType: "text/html", body: frame({ sender: "Flourish", context: "iframe.resize", method: "resize", height: 444 }) });
    return route.fulfill({ contentType: "text/html", body: frame() });
  });
  return requests;
}

test("SHELL-4: an article has its banner in its theme, its trail, its date and byline beside the body, the related pages and its own sources", async ({ page }) => {
  await standIns(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(PATH);
  const banner = page.locator(".uf-banner");
  await expect(banner).toHaveAttribute("data-theme", "green");
  await expect(banner.getByRole("heading", { level: 1 })).toHaveText("How many lighthouses still shine?");
  await expect(banner).toContainText("Most of the coast's beacons are automated now.");
  await expect(banner.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link")).toHaveText(["Lighthouses"]);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);

  const published = page.locator(".uf-published");
  await expect(published).toContainText("Updated Mar 2, 2026");
  await expect(published).toContainText("by Ada L.");
  const [aside, body] = [await published.boundingBox(), await page.locator(".uf-article-body").boundingBox()];
  expect(aside!.x + aside!.width).toBeLessThan(body!.x);

  // A quote takes the banner's theme unless it names a color of its own.
  await expect(page.locator(".uf-quote")).toHaveCount(2);
  await expect(page.locator(".uf-quote").nth(0)).toHaveAttribute("data-scale", "green");
  await expect(page.locator(".uf-quote").nth(1)).toHaveAttribute("data-scale", "purple");

  // "Jump to" lists the article's headings once the page has loaded, each a link to its heading.
  await page.locator(".uf-jump-to summary").click();
  await expect(page.locator(".uf-jump-to").getByRole("link")).toHaveText(["Beacons today", "Keepers"]);
  await page.locator(".uf-jump-to").getByRole("link", { name: "Keepers" }).click();
  await expect(page.getByRole("heading", { name: "Keepers", level: 2 })).toBeInViewport();

  const related = page.getByRole("region", { name: "Get more Analyst Notes" });
  await expect(related.getByRole("link")).toHaveText([/Where the beams reach$/, /Which lighthouse is the tallest\?$/]);
  const sources = page.getByRole("region", { name: "Sources", exact: true });
  await expect(sources.getByRole("heading", { name: "Page sources" })).toBeVisible();
  await expect(sources.getByRole("link", { name: "Coast Light Board" })).toHaveAttribute("href", "https://lights.example.org");
  await expect(sources).toContainText("Beacon logs");
  await expect(sources).toContainText("Keeper rolls");
});

test("SHELL-4: a viz lab page has its own banner and byline, and brand content its own theme whatever the page asks", async ({ page }) => {
  await standIns(page);
  await page.goto("/articles/the-viz-lab/beams");
  await expect(page.locator(".uf-banner")).toHaveCount(0);
  await expect(page.locator(".uf-viz-banner").getByRole("link", { name: "The Viz Lab" })).toHaveAttribute("href", "/the-viz-lab");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Where the beams reach");
  await expect(page.locator(".uf-published")).toContainText("by The Viz Lab");
  // As live, the header is grey while a grey viz banner shows, and white again once it has gone by.
  const header = page.locator("header.uf-header");
  await expect(header).toHaveCSS("background-color", "rgb(247, 247, 243)");
  await page.mouse.wheel(0, 1600);
  await expect(header).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await page.goto("/articles/lights-we-sponsor");
  await expect(page.locator(".uf-banner")).toHaveAttribute("data-theme", "brand-content");
  await expect(page.locator(".uf-published")).toContainText("by the USAFacts team");
});

test("CHART-9, CLOAD-1: a Datawrapper chart is framed from Datawrapper's host and takes the height it says; until it says, a skeleton holds its box and its image isn't drawn; the stored code never runs", async ({ page }) => {
  const requests = await standIns(page);
  await page.goto(PATH);
  const charts = page.locator('.uf-embed[data-kind="datawrapper"]');
  await expect(charts).toHaveCount(2);
  // The first chart's page says its height: the frame takes it, and the skeleton gives way.
  const drawn = charts.first();
  await drawn.scrollIntoViewIfNeeded();
  await expect(drawn.locator("iframe")).toHaveAttribute("src", /^https:\/\/datawrapper\.dwcdn\.net\/Lt7Hs\//);
  await expect(drawn).toHaveAttribute("data-state", "drawn");
  await expect(drawn.locator("iframe")).toHaveCSS("height", "321px");
  await expect(drawn.getByRole("progressbar", { name: "Chart loading" })).toBeHidden();
  // The second says nothing: its box keeps the height its code gives, with the skeleton and no image.
  const quiet = charts.nth(1);
  await quiet.scrollIntoViewIfNeeded();
  await expect(quiet.locator("iframe")).toHaveAttribute("src", /Qq9Zz/);
  await expect(quiet).not.toHaveAttribute("data-state", "drawn");
  await expect(quiet.getByRole("progressbar", { name: "Chart loading" })).toBeVisible();
  await expect(quiet.getByRole("img")).toHaveCount(0);
  expect(requests.filter((request) => request.includes("embed.js"))).toEqual([]);
  expect(await page.locator('script[src*="dwcdn"]').count()).toBe(0);
  const allowed = pageHosts({ flourishKey: false });
  expect(requests.map((request) => request.split("/")[0]).filter((host) => !allowed.has(host!))).toEqual([]);
});

test("CHART-5, CHART-6, CLOAD-4: without script, a Datawrapper chart shows its image, and a Flourish chart with no picture shows nothing", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL: test.info().project.use.baseURL! });
  const page = await context.newPage();
  await standIns(page);
  await page.goto(PATH);
  await expect(page.locator('.uf-embed[data-kind="datawrapper"]').first().getByRole("img", { name: "Lighthouses by decade" })).toBeVisible();
  await expect(page.locator(".uf-embed iframe").first()).toBeHidden();
  await expect(page.locator('.uf-embed[data-kind="flourish"]').first()).toBeHidden();
  await context.close();
});

test("CHART-6: a Flourish chart and a Flourish Embed are framed from Flourish's public embed, with no key, taking the height the chart says", async ({ page }) => {
  await standIns(page);
  await page.goto(PATH);
  const [chart, story] = [page.locator('.uf-embed[data-kind="flourish"]').nth(0), page.locator('.uf-embed[data-kind="flourish"]').nth(1)];
  await chart.scrollIntoViewIfNeeded();
  await expect(chart.locator("iframe")).toHaveAttribute("src", "https://flo.uri.sh/visualisation/1234567/embed?auto=1");
  await expect(chart).toHaveAttribute("data-state", "drawn");
  expect((await chart.locator("iframe").boundingBox())!.height).toBe(444);
  await story.scrollIntoViewIfNeeded();
  await expect(story.locator("iframe")).toHaveAttribute("src", "https://flo.uri.sh/story/7654321/embed?auto=1");
  await expect(story).toHaveAttribute("data-state", "drawn");
});

test("REL-3: a guide tile reads its guide through its reference", async ({ page }) => {
  await standIns(page);
  await page.goto(PATH);
  const tile = page.locator(".uf-guide-tile");
  await expect(tile).toHaveAttribute("href", "/guides/lighthouses");
  await expect(tile).toContainText("A guide to lighthouses");
  await expect(tile).toContainText("Beacons, keepers and coasts.");
});

test.describe("in the editor", () => {
  test.use({ javaScriptEnabled: true });
  test("AUTHOR-1: an article's quote and headline are typed in place on the canvas, and its charts are drawn there", async ({ page }, testInfo) => {
    execFileSync("bun", ["e2e/article-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
    await standIns(page);
    const frame = await openEditor(page, `a${"5".padStart(31, "0")}`, { fresh: true });
    const quote = frame.getByText("The last keeper left in 1990.");
    await quote.click();
    await expect(quote).toHaveAttribute("contenteditable", "plaintext-only");
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("The last keeper left in 1991.");
    await page.keyboard.press("Enter");
    await expect(frame.getByText("The last keeper left in 1991.")).toBeVisible();

    const headline = frame.getByRole("heading", { level: 1 });
    await headline.click();
    await expect(headline).toHaveAttribute("contenteditable", "plaintext-only");
    // CHART-9: the chart is drawn on the canvas in Datawrapper's frame, at the height it says.
    const chart = frame.locator('.uf-embed[data-kind="datawrapper"]').first();
    await chart.scrollIntoViewIfNeeded();
    await expect(chart).toHaveAttribute("data-state", "drawn");
    await expect(chart.locator("iframe")).toBeVisible();
  });
});
