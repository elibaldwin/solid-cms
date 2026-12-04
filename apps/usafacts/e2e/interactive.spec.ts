import { execFileSync } from "node:child_process";
import type { Page, Route } from "@playwright/test";
import { e2eDatabase, expect, openEditor, outlineRow, showInsert, test } from "@cms/e2e";
import { pageHosts } from "../src/shared/hosts";

// The sheet, the peekaboo, the video banner and the story in steps, on invented content (COMP-2, QUIET-1, QUIET-3,
// CHART-7).
const PLEDGE = "/river-pledge";
const VIDEOS = "/river-videos";
const STEPS = "/articles/river-steps";
const DEBATE = "/river-debate";
const id = (n: number) => `q${String(n).padStart(31, "0")}`;

test.describe.configure({ mode: "serial" });
// oxlint-disable-next-line no-empty-pattern
test.beforeAll(({}, testInfo) => {
  execFileSync("bun", ["e2e/interactive-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
});

/** Every request to another host is answered by a stand-in here, and recorded: nothing leaves the machine. */
async function standIns(page: Page) {
  const requests: string[] = [];
  const origin = new URL(test.info().project.use.baseURL!).host;
  await page.route("**/*", (route: Route) => {
    const url = new URL(route.request().url());
    if (url.host === origin) return route.continue();
    requests.push(`${url.host}${url.pathname}`);
    return route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Stand-in</title>" });
  });
  return requests;
}

test.describe("with no script", () => {
  test.use({ javaScriptEnabled: false });

  test("COMP-2: a sheet opens from its button, from a sticky one and from a peekaboo's Show more, and closes with Escape or its close button", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(PLEDGE);
    const numbers = page.getByRole("dialog", { name: "See the numbers" });
    await expect(numbers).toBeHidden();
    await page.getByRole("button", { name: "See the numbers" }).click();
    await expect(numbers).toBeVisible();
    await expect(numbers.getByText("Forty rivers were measured.")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(numbers).toBeHidden();

    const pledge = page.getByRole("dialog", { name: "The river pledge" });
    await page.getByRole("button", { name: "Sign the pledge" }).click();
    await expect(pledge).toBeVisible();
    await expect(pledge.getByRole("link", { name: "Sign" })).toHaveAttribute("href", "#sign");
    await expect(pledge.getByText("Sign below to join the pledge.")).not.toBeInViewport();
    await pledge.getByRole("link", { name: "Sign" }).click();
    await expect(pledge.getByText("Sign below to join the pledge.")).toBeInViewport();
    await pledge.getByRole("button", { name: "Close" }).click();
    await expect(pledge).toBeHidden();

    // From lg up the peekaboo's text scrolls in its box, and Show more isn't there.
    const peek = page.locator(".uf-peek");
    await expect(peek.getByRole("button", { name: "Show more" })).toBeHidden();
    expect(await peek.locator(".uf-peek-scroll").evaluate((element) => getComputedStyle(element).overflowY)).toBe("auto");

    // On a phone the text is cut short, and Show more opens the sheet it names.
    await page.setViewportSize({ width: 390, height: 800 });
    expect(await peek.locator(".uf-peek-scroll").evaluate((element) => [getComputedStyle(element).overflowY, element.scrollHeight > element.clientHeight])).toEqual(["hidden", true]);
    await peek.getByRole("button", { name: "Show more" }).click();
    await expect(pledge).toBeVisible();
    await expect(pledge.getByText("Clean rivers need every town upstream.")).toBeVisible();
  });
});

test("COMP-2: a sticky sheet button floats at the foot of the screen, and hides while the section it names, or the footer, is in view", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(PLEDGE);
  const sticky = page.getByRole("button", { name: "Sign the pledge" });
  await expect(sticky).toBeInViewport();
  const box = (await sticky.boundingBox())!;
  expect(box.y + box.height).toBeGreaterThan(700);

  await page.getByText("The pledge form is here.").scrollIntoViewIfNeeded();
  await expect(sticky).toBeHidden();
  await page.getByText("Rivers carry a third of the country's drinking water.").scrollIntoViewIfNeeded();
  await expect(sticky).toBeVisible();
  await page.locator("#site-footer").scrollIntoViewIfNeeded();
  await expect(sticky).toBeHidden();
});

test("QUIET-1, QUIET-3: a video banner draws its trail, episode, title and bylines, links down the page, shows YouTube's thumbnail and asks the player's host for nothing until play, then plays in place", async ({ page }) => {
  const requests = await standIns(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(VIDEOS);
  await page.waitForLoadState("networkidle");
  const banner = page.locator(".uf-vbanner");
  await expect(banner.getByRole("heading", { level: 1 })).toHaveText("River videos");
  const trail = banner.getByRole("navigation", { name: "Breadcrumb" });
  await expect(trail.getByRole("link")).toHaveText(["Rivers", "All videos"]);
  await expect(trail.getByRole("link", { name: "All videos" })).toHaveAttribute("href", "/river-videos");
  // The items are parted by live's dot.
  await expect(trail.locator(".uf-crumb-mark")).toHaveCount(1);
  await expect(trail.locator(".uf-crumb-mark")).toBeVisible();
  await expect(banner.getByText("Episode 2")).toBeVisible();
  // DUR-1: as live, the video's length on its still.
  await expect(banner.locator(".uf-video-start .uf-video-duration")).toHaveText("9:33");
  await expect(banner.locator(".uf-vbanner-person")).toHaveText(["River Crew", "Valley Desk"]);
  await expect(banner.getByText("Short films about where the water goes.")).toBeVisible();

  const jump = banner.getByRole("link", { name: "Jump to the maps" });
  await expect(jump).toHaveAttribute("href", "#maps");
  await jump.click();
  await expect(page.getByText("The maps of every basin.")).toBeInViewport();
  await page.evaluate(() => scrollTo(0, 0));

  // Before play, only YouTube's image host is asked, for the thumbnail (QUIET-1).
  expect(requests).toEqual(["i.ytimg.com/vi/abcdefghijk/hqdefault.jpg"]);
  await expect(async () => {
    await banner.getByRole("button", { name: "Play video: Where rivers start" }).click({ timeout: 1000 });
    await expect(banner.locator("iframe")).toHaveAttribute("src", /^https:\/\/www\.youtube-nocookie\.com\/embed\/abcdefghijk\?autoplay=1/, { timeout: 1000 });
  }).toPass();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const played = pageHosts({ flourishKey: false, played: true });
  expect(requests.map((request) => request.split("/")[0]).filter((host) => !played.has(host!))).toEqual([]);
});

test("TOP-1: a video page draws its banner from its own fields, as its heading, and plays in place", async ({ page }) => {
  const requests = await standIns(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(DEBATE);
  const banner = page.locator(".uf-vbanner");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Rivers in debate");
  await expect(banner.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(banner.getByRole("navigation", { name: "Breadcrumb" })).toHaveText(/Rivers\s*Debate/);
  await expect(banner.getByRole("navigation", { name: "Breadcrumb" }).locator(".uf-crumb-mark")).toBeVisible();
  await expect(banner.getByText("Two towns argue over one river.")).toBeVisible();
  // It is above the page's blocks.
  const below = (await page.getByText("The data behind the debate.").boundingBox())!;
  expect((await banner.boundingBox())!.y).toBeLessThan(below.y);
  // The banner's script runs: play swaps in the player.
  await expect(async () => {
    await banner.getByRole("button", { name: /^Play video/ }).click({ timeout: 1000 });
    await expect(banner.locator("iframe")).toHaveAttribute("src", /^https:\/\/www\.youtube-nocookie\.com\/embed\/lmnopqrstuv\?autoplay=1/, { timeout: 1000 });
  }).toPass();
  expect(requests.some((request) => request.startsWith("www.youtube-nocookie.com/embed/lmnopqrstuv"))).toBe(true);
});

test("TOP-4: in the page editor's preview, a video page's banner follows its fields as they are typed", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  const preview = await openEditor(page, id(5), { fresh: true });
  const banner = preview.locator(".uf-vbanner");
  await expect(banner.getByRole("heading", { level: 1 })).toHaveText("Rivers in debate");
  await page.getByRole("tab", { name: "Page" }).click();
  await page.getByRole("textbox", { name: "Description", exact: true }).fill("Three towns argue over one river.");
  await expect(banner.getByText("Three towns argue over one river.")).toBeVisible();
  await expect(preview.getByRole("heading", { level: 1 })).toHaveCount(1);
});

test("CHART-7, QUIET-1: a story in steps holds its chart in view beside the steps, and each step brings its own chart forward, or keeps the one before", async ({ page }) => {
  const requests = await standIns(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(STEPS);
  const story = page.locator(".uf-scrolly");
  const shown = story.locator("iframe[data-shown]");
  const step = (words: string) => story.locator(".uf-scrolly-step", { hasText: words });
  const middle = async (words: string) => {
    await step(words).evaluate((element) => {
      const box = element.getBoundingClientRect();
      scrollBy(0, box.top + box.height / 2 - innerHeight / 2);
    });
  };

  await middle("Rain falls on the hills.");
  await expect(step("Rain falls on the hills.")).toHaveAttribute("aria-current", "step");
  await expect(shown).toHaveAttribute("src", "https://flo.uri.sh/visualisation/1111111/embed?auto=1");
  const [steps, chart] = [(await story.locator(".uf-scrolly-steps").boundingBox())!, (await story.locator(".uf-scrolly-chart").boundingBox())!];
  expect(chart.x).toBeGreaterThan(steps.x + steps.width - 1);
  expect(chart.y).toBeGreaterThanOrEqual(0);
  expect(chart.y + chart.height).toBeLessThanOrEqual(800);

  await middle("The streams fill.");
  await expect(step("The streams fill.")).toHaveAttribute("aria-current", "step");
  await expect(shown).toHaveAttribute("src", "https://flo.uri.sh/visualisation/1111111/embed?auto=1");

  await middle("The river leaves its banks.");
  await expect(step("The river leaves its banks.")).toHaveAttribute("aria-current", "step");
  await expect(shown).toHaveAttribute("src", "https://flo.uri.sh/visualisation/2222222/embed?auto=1");
  await expect(story.locator("iframe")).toHaveCount(2);

  const allowed = pageHosts({ flourishKey: false });
  expect(requests.map((request) => request.split("/")[0]).filter((host) => !allowed.has(host!))).toEqual([]);
  expect(requests).toContain("flo.uri.sh/visualisation/2222222/embed");
});

test("SHEET-1: in the editor a sheet opens while it or a block in it is selected, beside the page, and its label is typed in place", async ({ page }) => {
  const frame = await openEditor(page, `q${"2".padStart(31, "0")}`, { fresh: true });
  const numbers = frame.locator(".uf-modal-block", { hasText: "Forty rivers were measured." }).locator("dialog");
  const pledge = frame.locator("dialog#pledge");
  // Closed, only the button shows: no note, no copy of its blocks.
  await expect(numbers).toBeHidden();
  await expect(frame.getByText("Forty rivers were measured.")).toBeHidden();
  await expect(frame.getByText(/Opens in a sheet/)).toHaveCount(0);

  // Its button selects it and opens it, and its label is typed in place.
  const label = frame.locator(".uf-modal-trigger span", { hasText: "See the numbers" });
  await label.click();
  await expect(numbers).toBeVisible();
  await expect(label).toHaveAttribute("contenteditable", "plaintext-only");
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("See the counts");
  await page.keyboard.press("Enter");
  await expect(frame.locator(".uf-modal-trigger span", { hasText: "See the counts" })).toBeVisible();

  // A block in the sheet is selected there, and outlined over it.
  await frame.getByText("Forty rivers were measured.").click();
  await expect(numbers).toBeVisible();
  const box = frame.locator('[data-cms-overlay] [data-cms-overlay-label="block"]').locator("..");
  await expect(numbers).toBeInViewport({ ratio: 1 });
  await expect(page.locator("[role=treeitem][aria-selected=true]")).toHaveText(/^Rich text/);
  const inside = (await box.last().boundingBox())!;
  const sheet = (await numbers.boundingBox())!;
  expect(inside.x).toBeGreaterThanOrEqual(sheet.x - 1);
  expect(inside.x + inside.width).toBeLessThanOrEqual(sheet.x + sheet.width + 1);

  // The page beside it stays selectable, and selecting it closes the sheet.
  await frame.getByText("Rivers carry a third of the country's drinking water.").click({ position: { x: 4, y: 4 } });
  await expect(numbers).toBeHidden();

  // Chosen in the outline, the sheet opens, and so does it for a block inside it; the sticky button is drawn in place.
  await outlineRow(page, "Sheet").first().click();
  await expect(pledge).toBeVisible();
  await outlineRow(page, "Rich text").first().click();
  await expect(pledge).toBeHidden();
  await outlineRow(page, "Rich text").nth(1).click();
  await expect(pledge).toBeVisible();
  await expect(frame.getByText("Clean rivers need every town upstream.")).toBeVisible();
  await expect(frame.locator(".uf-modal-sticky")).toHaveCount(0);
  await frame.getByText("Clean rivers need every town upstream.").click();
  await expect(pledge).toBeVisible();
  // The page doesn't lock its scrolling while the sheet is open in the editor.
  expect(await frame.locator("html").evaluate((html) => getComputedStyle(html).overflowY)).not.toBe("hidden");
  await page.keyboard.press("Escape");
  await outlineRow(page, "Rich text").first().click();
  await expect(pledge).toBeHidden();
});

test("RAW-1: in the editor a Raw HTML block draws its markup as the page does, and what the page would run runs only in a sandboxed frame", async ({ page }) => {
  // Nothing leaves the machine: a listed host's script is answered here, and any other request is refused and noted.
  const asked: string[] = [];
  await page.context().route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (route) => {
    const url = new URL(route.request().url());
    asked.push(url.host);
    if (url.host !== "datawrapper.dwcdn.net") return route.abort();
    return route.fulfill({
      contentType: "text/javascript",
      body: `document.body.insertAdjacentHTML("beforeend", "<p id='ran'>Ran</p>");
        let reached = "no"; try { reached = String(parent.document.title); } catch {}
        let stored = "no"; try { localStorage.getItem("x"); stored = "yes"; } catch {}
        document.body.insertAdjacentHTML("beforeend", "<p id='reach'>" + reached + "</p><p id='store'>" + stored + "</p>");`,
    });
  });
  const frame = await openEditor(page, `q${"2".padStart(31, "0")}`, { fresh: true });
  const properties = page.getByRole("complementary", { name: "Properties" });
  const add = async (html: string) => {
    await (await showInsert(page)).getByRole("button", { name: "Add Raw HTML", exact: true }).click();
    await properties.getByLabel("HTML", { exact: true }).fill(html);
  };

  // Nothing in it would run on the page: it is written in place, as the page writes it, and its scripts don't run.
  await add('<p class="raw-inline">Hi <b>there</b></p><img src="javascript:void 0"><script>window.rawRan = true</script><script src="https://embed.typeform.com/next/embed.js"></script>');
  const inline = frame.locator("[data-raw-html]", { has: frame.locator("p.raw-inline") });
  await expect(inline.locator("p.raw-inline")).toHaveText("Hi there");
  // As on the page: the scripts go, and the image loses its address.
  await expect(inline.locator("script, iframe, img[src]")).toHaveCount(0);
  await expect(frame.getByText(/shown as its source/)).toHaveCount(0);
  expect(await frame.evaluate(() => (window as { rawRan?: boolean }).rawRan)).toBeUndefined();

  // A script from a host the site lists for code runs, in a frame that can't reach the editor's page or storage.
  await add('<p class="raw-framed">Framed</p><script src="https://datawrapper.dwcdn.net/cms-test/embed.js"></script>');
  const sandboxed = frame.locator("iframe.cms-raw-html-frame");
  await expect(sandboxed).toHaveAttribute("sandbox", "allow-scripts allow-popups allow-popups-to-escape-sandbox");
  const inside = frame.frameLocator("iframe.cms-raw-html-frame");
  await expect(inside.locator("p.raw-framed")).toHaveText("Framed");
  await expect(inside.locator("#ran")).toHaveText("Ran");
  await expect(inside.locator("#reach")).toHaveText("no");
  await expect(inside.locator("#store")).toHaveText("no");
  await expect.poll(async () => (await sandboxed.boundingBox())?.height ?? 0).toBeGreaterThan(20);
  expect([...new Set(asked)]).toEqual(["datawrapper.dwcdn.net"]);

  // It is a block as any other: selected on the canvas, its source in the inspector.
  await frame.locator("p.raw-inline").click();
  await expect(properties.getByLabel("HTML", { exact: true })).toHaveValue(/raw-inline/);
});

