import { execFileSync } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { basename, dirname } from "node:path";
import type { Frame, Page, Route } from "@playwright/test";
import { keptDir, keptFile } from "@cms/host/remote";
import { describeNested, nestedControls } from "@cms/e2e/nested";
import { e2eDatabase, expect, openEditor, test } from "@cms/e2e";
import { CHART_DATA, pageHosts } from "../src/shared/hosts";

// The cards, charts and lists of the basic pages (group B) on invented content: what each links to, and the parts that
// work with no script; the interactive charts step through their charts and ask only the hosts on the list.
const PATH = "/shore/kit";

test.describe.configure({ mode: "serial" });
// oxlint-disable-next-line no-empty-pattern
test.beforeAll(({}, testInfo) => {
  execFileSync("bun", ["e2e/cards-and-spotlights-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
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

test("SPOT-1: a spotlight card draws the chart it picked, of each kind, scaled into its pane and out of reach; a picture shows only where there is no chart", async ({ page }) => {
  const hosts = await otherHosts(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/shore/spotlights");
  const card = (key: string) => page.locator(`#${key}`);
  for (const [key, kind] of [["spot-flourish", "flourish"], ["spot-embed", "flourish-embed"], ["spot-datawrapper", "datawrapper"]] as const) {
    await card(key).scrollIntoViewIfNeeded();
    const chart = card(key).locator(".uf-spotlight-chart .uf-scaled-chart");
    await expect(chart).toHaveAttribute("data-chart-kind", kind);
    expect(await chart.evaluate((element) => [(element as HTMLElement).inert, getComputedStyle(element).pointerEvents])).toEqual([true, "none"]);
    // The chart fits the pane under its caption, never past it.
    const [pane, box] = await Promise.all([card(key).locator(".uf-spotlight-chart").boundingBox(), chart.boundingBox()]);
    expect(box!.width).toBeLessThanOrEqual(pane!.width);
    expect(box!.y + box!.height).toBeLessThanOrEqual(pane!.y + pane!.height);
    // The whole card is one link: nothing inside it takes focus.
    await expect(card(key).locator("a")).toHaveCount(1);
  }
  // With no key here, a chart by its id is drawn with the Live API's box and skeleton, not a frame of another kind.
  await expect(card("spot-flourish").locator(".uf-flourish")).toHaveCount(1);
  await expect(card("spot-embed").locator("iframe")).toHaveAttribute("src", "https://flo.uri.sh/visualisation/6666666/embed?auto=1");
  await expect(card("spot-datawrapper").locator("iframe")).toHaveAttribute("src", /^https:\/\/datawrapper\.dwcdn\.net\/SpDw1\//);
  // A picked chart wins over the card's picture, as live's; a card with only a picture keeps it.
  await expect(card("spot-datawrapper").locator(".uf-spotlight-image")).toHaveCount(0);
  await expect(card("spot-image").locator(".uf-spotlight-image")).toBeVisible();
  await expect(card("spot-image").locator(".uf-scaled-chart")).toHaveCount(0);
  // A block's own display doesn't undo the card's grid: its pane is as wide as the others'.
  const width = (key: string) => card(key).locator(".uf-spotlight-chart").evaluate((element) => Math.round(element.getBoundingClientRect().width));
  expect(await width("spot-datawrapper")).toBe(await width("spot-embed"));
  const allowed = pageHosts({ flourishKey: false });
  expect(hosts.filter((host) => !allowed.has(host))).toEqual([]);
});

test("SPOT-1: in the editor's preview a spotlight card draws its chart as the page does", async ({ page }) => {
  await otherHosts(page);
  await page.setViewportSize({ width: 1600, height: 1000 });
  const frame = await openEditor(page, `p${"22".padStart(31, "0")}`, { fresh: true });
  await expect(frame.locator(".uf-spotlight-chart .uf-scaled-chart")).toHaveCount(3);
  await frame.locator("#spot-embed").scrollIntoViewIfNeeded();
  await expect(frame.locator("#spot-embed iframe")).toHaveAttribute("src", "https://flo.uri.sh/visualisation/6666666/embed?auto=1");
  expect(await frame.locator("#spot-embed .uf-scaled-chart").evaluate((element) => (element as HTMLElement).inert)).toBe(true);
});

test("SPOT-2: a spotlight's chart picked by its data address is read on the server from the kept copy, and a chart that can't be drawn says so at the text's size, with nothing to press", async ({ page }) => {
  const remote = "https://staticweb.usafacts.org/flourish/invented-tide heights-us_chart_1.json";
  const file = keptFile(keptDir(CHART_DATA.dir), remote);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify({ template: "@flourish/scatter", version: "1", data: { data: [{ Tide: "Spring", Height: 3.2 }] } }));
  try {
    const hosts = await otherHosts(page);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/shore/spotlight-remote");
    // The chart is handed this origin's address of the kept copy, never the remote one.
    const html = await page.content();
    expect(html).toContain(`${CHART_DATA.servedAt}/${basename(file)}`);
    expect(html).not.toContain("staticweb.usafacts.org");
    expect(hosts).not.toContain("staticweb.usafacts.org");
    // With no key here it can't be drawn: the line isn't scaled with the chart, and offers no "Try again".
    const pane = page.locator("#spot-remote .uf-spotlight-chart");
    const line = pane.locator(".uf-chart-failed");
    await expect(line).toBeVisible();
    expect(await pane.locator(".uf-scaled-chart-content").evaluate((element) => getComputedStyle(element).transform)).toBe("none");
    const [lineBox, scaledBox] = await Promise.all([line.boundingBox(), pane.locator(".uf-scaled-chart").boundingBox()]);
    expect(Math.round(lineBox!.width)).toBe(Math.round(scaledBox!.width));
    await expect(line.getByRole("button", { name: "Try again" })).toBeHidden();
  } finally {
    await rm(file, { force: true });
  }
});

test("SPOT-3: a spotlight of an answer links to the answer and draws its title, with the description the import gave it", async ({ page }) => {
  await page.goto("/shore/spotlights");
  const card = page.locator("#spot-answer");
  await expect(card.getByRole("link")).toHaveAttribute("href", "/answers/tides/port-wren");
  await expect(card.getByRole("heading", { level: 3 })).toHaveText("How high do the tides run in Port Wren?");
  await expect(card.locator(".uf-spotlight-description")).toHaveText("Spring tides run highest.");
});

test("NEST-1: a card that is one link holds no link or control, as sent: a chart in a spotlight or an answer card has no \"Try again\"", async ({ request }) => {
  for (const path of ["/shore/spotlights", "/shore/spotlight-remote", "/shore/card-with-link"]) {
    const html = await (await request.get(path)).text();
    expect(describeNested(nestedControls(html)), path).toEqual([]);
  }
});

test("NEST-2: a linked card whose words hold a link is one box: a press on it goes to the card's page, a press on the link to the link's", async ({ page }) => {
  await page.goto("/shore/card-with-link");
  const card = page.locator("#linked-card");
  await expect(page.locator(".uf-basic-card")).toHaveCount(1);
  const link = card.getByRole("link", { name: "kept the kelp counts here." });
  const [cardBox, linkBox] = [(await card.boundingBox())!, (await link.boundingBox())!];
  expect(linkBox.y).toBeGreaterThan(cardBox.y);
  expect(linkBox.y + linkBox.height).toBeLessThan(cardBox.y + cardBox.height);
  await expect(card.getByRole("link", { name: "Wondering how the tides turned?" })).toHaveAttribute("href", "/shore/tide-pools");
  await link.click();
  await expect(page).toHaveURL(/\/shore\/kelp-forests$/);
  await page.goBack();
  await page.mouse.click(cardBox.x + 12, cardBox.y + 12);
  await expect(page).toHaveURL(/\/shore\/tide-pools$/);
});

test("MARK-1: a highlight on words with a size of their own is as tall as them, one highlight, on the page, in the preview and while the text is edited", async ({ page }) => {
  await otherHosts(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  const check = async (root: Page | Frame) => {
    const words = root.locator("#mark-heading h2").getByText("the tides");
    await expect(words).toBeVisible();
    return words.evaluate((element) => {
      const marks = [...element.closest("h2")!.querySelectorAll("mark")].filter((mark) => getComputedStyle(mark).backgroundColor !== "rgba(0, 0, 0, 0)");
      const mark = marks[0]!;
      const size = parseFloat(getComputedStyle(mark).fontSize);
      return { highlights: marks.length, size, tall: mark.getBoundingClientRect().height >= size, sized: parseFloat(getComputedStyle(mark.parentElement!).fontSize) === size };
    });
  };
  await page.goto("/shore/spotlights");
  const drawn = await check(page);
  expect(drawn).toEqual({ highlights: 1, size: 64, tall: true, sized: true });
  const frame = await openEditor(page, `p${"22".padStart(31, "0")}`, { fresh: true });
  expect(await check(frame)).toEqual(drawn);
  await frame.getByText("Data about").click();
  await expect(frame.locator("#mark-heading[contenteditable=true]")).toHaveCount(1);
  expect(await check(frame)).toEqual(drawn);
});

test("WRAP-1: a basic header's title takes all the width its picture leaves, with no gap between them", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/shore/spotlights");
  const header = page.locator("#wrap-header");
  const [inner, text, image] = await Promise.all([".uf-basic-header-inner", ".uf-basic-header-text", ".uf-basic-header-image"].map((part) => header.locator(part).boundingBox()));
  expect(Math.round(text!.x + text!.width)).toBe(Math.round(image!.x));
  expect(Math.round(text!.width)).toBe(Math.round(inner!.width - image!.width));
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
