import { execFileSync } from "node:child_process";
import type { Page, Route } from "@playwright/test";
import { e2eDatabase, expect, openEditor, test } from "@cms/e2e";
import { pageHosts } from "../src/hosts";

// The cards, charts and lists of the basic pages (group B) on invented content: what each links to, and the parts that
// work with no script; the interactive charts step through their charts and ask only the hosts on the list.
const PATH = "/shore/kit";

test.describe.configure({ mode: "serial" });
// oxlint-disable-next-line no-empty-pattern
test.beforeAll(({}, testInfo) => {
  execFileSync("bun", ["e2e/tiles-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
});

/** Every request to another host is answered here with a stand-in, and recorded. */
async function otherHosts(page: Page) {
  const hosts: string[] = [];
  const origin = new URL(test.info().project.use.baseURL!).host;
  await page.route("**/*", (route: Route) => {
    const url = new URL(route.request().url());
    if (url.host === origin) return route.continue();
    hosts.push(url.host);
    return route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Stand-in</title>" });
  });
  return hosts;
}

test("IMP-9: a featured visualization draws the chart it picked live, scaled to fit: its own height up to 500 px from md, 262 px on a phone, and the card stays one link", async ({ page }) => {
  const origin = new URL(test.info().project.use.baseURL!).host;
  await page.route("**/*", (route: Route) => {
    const url = new URL(route.request().url());
    if (url.host === origin) return route.continue();
    const said = url.pathname === "/FvTall/" ? `<script>parent.postMessage(${JSON.stringify(JSON.stringify({ "datawrapper-height": { FvTall: 900 } }))}, "*")</script>` : "";
    return route.fulfill({ contentType: "text/html", body: `<!doctype html><title>Stand-in</title><body>${said}</body>` });
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/shore/kelp-chart");
  const featured = page.locator("#featured-chart");
  await featured.scrollIntoViewIfNeeded();
  await expect(featured).toHaveAttribute("href", "/shore/kelp-forests");
  const chart = featured.locator(".uf-scaled-chart");
  await expect(chart.locator("iframe")).toHaveAttribute("src", /^https:\/\/datawrapper\.dwcdn\.net\/FvTall\//);
  await expect(featured.locator(".uf-featured-viz-image")).toHaveCount(0);
  const height = () => chart.evaluate((element) => Math.round(element.getBoundingClientRect().height));
  await expect.poll(height).toBe(500);
  // Inside the card nothing takes the pointer or focus: the card is the link.
  expect(await chart.evaluate((element) => (element as HTMLElement).inert)).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(height).toBe(262);
});

test.describe("with no script", () => {
  test.use({ javaScriptEnabled: false });

  test("a button card with one button is that button's link, and with two each button is its own", async ({ page }) => {
    await page.goto(PATH);
    const single = page.locator("#one-button");
    await expect(single).toHaveAttribute("href", "/shore/tide-pools");
    await expect(single.locator("a")).toHaveCount(0);
    // A light grey made for a grey surface is drawn as the default on a white card.
    await expect(single.locator(".uf-btn")).toHaveAttribute("data-look", "primary");
    const pair = page.locator("#two-buttons");
    await expect(pair).not.toHaveAttribute("href");
    await expect(pair.getByRole("link", { name: "Read about otters" })).toHaveAttribute("href", "/shore/sea-otters");
    await expect(pair.getByRole("link", { name: "Read about kelp" })).toHaveAttribute("target", "_blank");
  });

  test("the featured visualization, the linked tile in its section, the listing and an older chart card link where they say", async ({ page }) => {
    await page.goto(PATH);
    await expect(page.getByRole("link", { name: "Explore: Kelp cover by bay" })).toHaveAttribute("href", "/shore/kelp-forests");
    const tile = page.locator("#tiles").getByRole("link", { name: /Otters at rest/ });
    await expect(tile).toHaveAttribute("href", "/shore/sea-otters");
    await expect(tile.locator("img")).toHaveCount(1);
    const listing = page.locator("#listing");
    await expect(listing).toHaveAttribute("href", "/shore/tide-pools");
    await expect(listing).toHaveAttribute("target", "_blank");
    // The live site doesn't draw a chart card any more: only the blocks inside it show.
    await expect(page.locator("#old-card")).toHaveText("A chart drawn as an image");
  });

  test("IMP-9: a featured visualization draws its title and description above the visual", async ({ page }) => {
    await page.goto(PATH);
    const featured = page.locator("#featured-titled");
    await expect(featured).toHaveAccessibleName("Explore: Tide pools by bay");
    await expect(featured.getByRole("heading", { level: 3 })).toHaveText("Tide pools by month");
    await expect(featured.locator(".uf-featured-viz-description")).toHaveText("How many pools each bay holds at low tide.");
    const [head, visual] = await Promise.all([featured.locator(".uf-featured-viz-head").boundingBox(), featured.locator(".uf-featured-viz-visual").boundingBox()]);
    expect(head!.y + head!.height).toBeLessThanOrEqual(visual!.y);
    await expect(page.locator("#featured .uf-featured-viz-head")).toHaveCount(0);
  });

  test("an asset list numbers its item, links its title to the video, and opens its menu of files with no script", async ({ page }) => {
    await page.goto(PATH);
    const item = page.locator("#assets");
    await expect(item.getByRole("heading", { level: 3 })).toHaveText(/^03\. Why do tides turn\?/);
    await expect(item.getByRole("link", { name: /Why do tides turn/ }).first()).toHaveAttribute("href", "https://www.youtube.com/watch?v=abcdefghijk");
    await expect(item.getByRole("link", { name: "Kelp page" })).toHaveAttribute("href", "/shore/kelp-forests");
    const file = item.getByRole("link", { name: "Download the sheet" });
    await expect(file).toBeHidden();
    await item.getByText("Worksheets").click();
    await expect(file).toBeVisible();
    await expect(file).toHaveAttribute("href", "/files/tide-sheet.pdf");
    await expect(item.getByRole("link", { name: "Open the otter page" })).toHaveAttribute("target", "_blank");
    await expect(item.locator(".uf-asset-list-thumb")).toHaveAttribute("href", "/shore/tide-pools");
  });

  test("related content by topic reads its pages by their addresses, leaves out one that isn't here, and switches topic with no script", async ({ page }) => {
    await page.goto(PATH);
    const topics = page.locator("#by-topic");
    await expect(topics.getByRole("heading", { level: 2 })).toHaveText("Shore facts in the US");
    const cards = topics.locator(".uf-geo-related-card").filter({ visible: true });
    await expect(cards.locator(".uf-geo-related-card-title")).toHaveText(["Tide pools"]);
    await expect(cards.first()).toHaveAttribute("href", "/shore/tide-pools");
    await expect(cards.first()).toContainText("Updates weekly");
    await topics.getByText("Forests", { exact: true }).click();
    await expect(cards.locator(".uf-geo-related-card-title")).toHaveText(["Kelp forests", "Sea otters"]);
  });
});

test("an interactive chart steps through its charts, a picker's title names the US, and only the hosts on the list are asked", async ({ page }) => {
  const hosts = await otherHosts(page);
  await page.goto(PATH);
  const steps = page.locator(".uf-icw").filter({ hasText: "Pools by year" });
  await steps.scrollIntoViewIfNeeded();
  const current = steps.locator(".uf-icw-page[data-current] iframe");
  await expect(current).toHaveAttribute("src", "https://flo.uri.sh/visualisation/1111111/embed?auto=1");
  await expect(steps.locator(".uf-icw-words p[data-current]")).toHaveText("Pools first counted.");
  await steps.getByRole("button", { name: "Next" }).click();
  await expect(current).toHaveAttribute("src", "https://flo.uri.sh/visualisation/2222222/embed?auto=1");
  await expect(steps.locator(".uf-icw-words p[data-current]")).toHaveText("Pools counted again.");
  await steps.getByRole("button", { name: "Restart" }).click();
  await expect(steps.locator(".uf-icw-words p[data-current]")).toHaveText("Pools first counted.");
  await expect(steps.getByText("Source: Shore Survey Office")).toBeVisible();

  const picker = page.locator(".uf-icw").filter({ hasText: "Pools counted in" });
  await expect(picker.getByRole("heading", { level: 2 })).toHaveText("Pools counted in the US");
  await picker.scrollIntoViewIfNeeded();
  await expect(picker.locator("iframe")).toHaveCount(1);
  await expect(picker.locator("iframe")).toHaveAttribute("src", "https://flo.uri.sh/visualisation/3333333/embed?auto=1");
  const allowed = pageHosts({ flourishKey: false });
  expect(hosts.filter((host) => !allowed.has(host))).toEqual([]);
});

test("AUTHOR-1: in the editor a tile's title is typed in place, and the cards and charts are drawn as on the page", async ({ page }) => {
  const frame = await openEditor(page, `p${"20".padStart(31, "0")}`, { fresh: true });
  const title = frame.getByText("Otters at rest");
  await title.click();
  await expect(title).toHaveAttribute("contenteditable", "plaintext-only");
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("Otters asleep");
  await page.keyboard.press("Enter");
  await expect(frame.getByText("Otters asleep")).toBeVisible();
  await expect(frame.locator(".uf-geo-related-card-title").filter({ visible: true })).toHaveText(["Tide pools"]);
  await expect(frame.getByRole("heading", { name: "Pools counted in the US" })).toBeVisible();
});
