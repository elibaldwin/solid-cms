import { execFileSync } from "node:child_process";
import { e2eDatabase, expect, test } from "@cms/e2e";
import type { Page } from "@playwright/test";

// The basic pages' headers, forms and page parts, on invented content (HOME-1, QUIET-1, QUIET-3, COMP-2).
const PATH = "/harbor";

/** Every request the page makes from now on, by address. */
function requests(page: Page): string[] {
  const seen: string[] = [];
  page.on("request", (request) => void seen.push(request.url()));
  return seen;
}

test.describe.configure({ mode: "serial" });
let made = false;
const ready = (project: string) => {
  if (!made) execFileSync("bun", ["e2e/parts-fixture.ts", e2eDatabase("usafacts", project)], { cwd: process.cwd(), stdio: "pipe" });
  made = true;
};

test("QUIET-3: the contact form must be filled, then says it is off and sends nothing", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  await page.goto(PATH);
  const form = page.locator(".uf-contact");
  await expect(form.getByRole("heading", { level: 2 })).toHaveText("Write to the harbor");
  const status = form.getByRole("status");
  const send = form.getByRole("button", { name: "Send it" });
  await send.click();
  await expect(status).toHaveText("");
  await form.getByLabel("Your name").fill("A. Keeper");
  await form.getByLabel("Your email").fill("keeper@example.org");
  await form.getByLabel("Your message").fill("Is berth 4 free?");
  await expect(form.getByLabel("Boat name")).toBeVisible();
  // Until its script runs the form does nothing; once it has, it answers.
  await expect(async () => {
    await send.click();
    await expect(status).toHaveText("The contact form is off in this demo. Nothing was sent.", { timeout: 1000 });
  }).toPass();
  const sent = requests(page);
  await send.click();
  await page.waitForTimeout(500);
  expect(sent).toEqual([]);
  expect(new URL(page.url()).pathname).toBe(PATH);
});

test("QUIET-3: the sign-up header says sign-up is off and sends nothing", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  await page.goto(PATH);
  const header = page.locator(".uf-swooshy");
  await expect(header.getByRole("heading", { level: 1 })).toHaveText("Get the harbor letter");
  await expect(async () => {
    await header.getByRole("textbox", { name: "Email" }).fill("reader@example.org");
    await header.getByRole("button", { name: "Sign up for newsletter" }).click();
    await expect(header.getByRole("status")).toHaveText("Sign-up is off in this demo. Nothing was sent.", { timeout: 1000 });
  }).toPass();
  const sent = requests(page);
  await header.getByRole("button", { name: "Sign up for newsletter" }).click();
  await page.waitForTimeout(500);
  expect(sent).toEqual([]);
});

test("an archive with its arrow folds its cards away and opens them; without one, they show; each item links to its address", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  await page.goto(PATH);
  const letters = page.locator(".uf-archive").filter({ hasText: "Past letters" });
  const spring = letters.getByRole("link", { name: /Spring tides arrive/ });
  await expect(spring).toBeHidden();
  await letters.getByRole("heading", { name: "Past letters" }).click();
  await expect(spring).toBeVisible();
  await expect(spring).toHaveAttribute("href", "/harbor/spring-tides");
  await expect(spring.locator("time")).toHaveText("March 2, 2026");
  await expect(letters.getByText("The pier reopens")).toBeVisible();
  await expect(letters.getByRole("link", { name: /The pier reopens/ })).toHaveCount(0);
  await letters.getByRole("heading", { name: "Past letters" }).click();
  await expect(spring).toBeHidden();

  const reports = page.locator(".uf-archive").filter({ hasText: "Past reports" });
  await expect(reports.getByRole("link", { name: "The harbor in 2025" })).toBeVisible();
});

test("a stored link to a wrapping address leads to the one it wraps, one to a click-tracking address draws its text with no link, and one on this site is written as its page's path", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  await page.goto(PATH);
  const letters = page.locator(".uf-archive").filter({ hasText: "Past letters" });
  await letters.getByRole("heading", { name: "Past letters" }).click();
  await expect(letters.getByRole("link", { name: /Tide tables by mail/ })).toHaveAttribute("href", "https://harbor.example/tides");
  await expect(letters.getByText("A tracked letter")).toBeVisible();
  await expect(letters.getByRole("link", { name: /A tracked letter/ })).toHaveCount(0);
  await expect(page.getByText("Read the tracked letter")).toBeVisible();
  await expect(page.getByRole("link", { name: "Read the tracked letter" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "the tide office" })).toHaveAttribute("href", "https://harbor.example/office");
  await expect(page.getByText("the tracked note")).toBeVisible();
  await expect(page.getByRole("link", { name: "the tracked note" })).toHaveCount(0);
  // A link on this site is written as its page's path is stored, its query and anchor kept.
  await expect(page.getByRole("link", { name: "the high tide chart" })).toHaveAttribute("href", "/harbor/charts?tide=high#map");
  await expect(page.getByRole("link", { name: "Open the charts" })).toHaveAttribute("href", "/harbor/charts");
  // Nowhere on the page links to either kind.
  const hrefs = await page.locator("a[href]").evaluateAll((links) => links.map((link) => link.getAttribute("href") ?? ""));
  expect(hrefs.filter((href) => /safelinks|klclick/.test(href))).toEqual([]);
});

test("COMP-2: the trust module's first card starts open, and opening another closes it, with no script", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  await page.goto(PATH);
  const trust = page.locator(".uf-trust");
  const first = trust.getByText("Every tide is read off the pier's own gauge.");
  const second = trust.getByText("A second keeper reads the gauge an hour later.");
  await expect(first).toBeVisible();
  await expect(second).toBeHidden();
  await trust.getByRole("heading", { name: "Checked twice" }).click();
  await expect(second).toBeVisible();
  await expect(first).toBeHidden();
  await expect(trust.getByRole("link", { name: "See the gauge" })).toHaveAttribute("href", "/harbor/gauge");
  const more = trust.getByRole("link", { name: "About the harbor" });
  await expect(more).toHaveAttribute("href", "/harbor/about");
  await expect(more).toHaveAttribute("target", "_blank");
});

test("COMP-2: How We Can Help shows the first group's cards, and choosing another group shows its own, with no script", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  await page.goto(PATH);
  const help = page.locator(".uf-help");
  await expect(help.getByRole("heading", { level: 2 })).toHaveText("How the harbor helps");
  await expect(help.getByText("Find a mooring")).toBeVisible();
  await expect(help.getByRole("link", { name: "Tide tables" })).toHaveAttribute("href", "/harbor/tides");
  await expect(help.getByText("Catch limits")).toBeHidden();
  await help.getByText("Fishers").click();
  await expect(help.getByRole("link", { name: "Catch limits" })).toBeVisible();
  await expect(help.getByText("Find a mooring")).toBeHidden();
  // The search card opens nothing: there's no control in it.
  await expect(help.locator(".uf-help-search").getByRole("button")).toHaveCount(0);
});

test("the sources list the first two agencies, and See all shows the rest", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  await page.goto(PATH);
  const sources = page.getByRole("region", { name: "Sources and methodology" });
  await expect(sources.getByText("Every number here came from the harbor's own offices.")).toBeVisible();
  await expect(sources.getByText("Tide gauge and 2 others")).toBeVisible();
  await expect(sources.getByText("Depth chart")).toBeVisible();
  const third = sources.getByRole("heading", { name: "Lighthouse Board" });
  await expect(third).toBeHidden();
  await sources.getByText("See all").click();
  await expect(third).toBeVisible();
  await expect(sources.getByText("See all")).toBeHidden();
});

test("the wide callout is a link to its address; a symbol skeleton draws its blocks; the brand wrapper draws its blocks unless they're for the old design alone; the counter counts", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  const sent = requests(page);
  await page.goto(PATH);
  const callout = page.locator("a.uf-wide-callout");
  await expect(callout).toHaveAttribute("href", "/harbor/charts");
  await expect(callout).toHaveAttribute("target", "_blank");
  await expect(callout).toContainText("The harbor is only as safe as its charts.");
  await expect(page.locator(".uf-symbol").getByText("Inside the symbol")).toBeVisible();
  await expect(page.locator("main")).not.toContainText("Only in the old design");
  await expect(page.getByText("Shown with the new design")).toBeVisible();
  await expect(page.locator(".cms-placeholder")).toHaveCount(0);
  const counter = page.locator(".uf-counter");
  await expect(counter.locator("output")).toHaveText("7");
  await expect(async () => {
    await counter.getByRole("button", { name: "Add one" }).click();
    await expect(counter.locator("output")).not.toHaveText("7", { timeout: 1000 });
  }).toPass();
  const now = Number(await counter.locator("output").textContent());
  await counter.getByRole("button", { name: "Take one off" }).click();
  await expect(counter.locator("output")).toHaveText(String(now - 1));
  // QUIET-1: nothing on the page asks another host.
  const origin = new URL(page.url()).origin;
  expect(sent.filter((address) => !address.startsWith(origin) && !address.startsWith("data:"))).toEqual([]);
});

test("the sticky button stays at the bottom of the screen and links to its section", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/harbor/petition");
  const button = page.locator(".uf-sticky").getByRole("link", { name: "Skip to signing" });
  await expect(button).toHaveAttribute("href", "#sign");
  const box = (await button.boundingBox())!;
  expect(box.y + box.height).toBeGreaterThan(800 - 60);
  expect(box.y + box.height).toBeLessThanOrEqual(800);
  await button.click();
  await expect(page.getByRole("heading", { name: "Sign here" })).toBeInViewport();
});

test("a page asked for with a closing slash is sent to its path, its query kept", async ({ request }, testInfo) => {
  ready(testInfo.project.name);
  const slashed = await request.get(`${PATH}/?tide=high`, { maxRedirects: 0 });
  expect(slashed.status()).toBe(301);
  expect(slashed.headers().location).toBe(`${PATH}?tide=high`);
  expect((await request.get(`${PATH}/`)).status()).toBe(200);
});

test("MAP-3: a Builder row stacks where live's does, at the widths its blocks' stored styles change, and a block's stored styles reach what it draws", { tag: "@smoke" }, async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  const at = async (width: number) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/harbor/rows");
    const box = async (words: string) => (await page.getByText(words, { exact: true }).boundingBox())!;
    const [left, right, first, second] = [await box("The left column"), await box("The right column"), await box("The first phone column"), await box("The second phone column")];
    return { tablet: left.y === right.y ? "side by side" : "stacked", tops: Math.round(right.y - left.y), mobile: first.y === second.y ? "side by side" : "stacked", spacer: await page.locator(".uf-spacer").evaluate((spacer) => getComputedStyle(spacer).display) };
  };
  // Builder's "medium" is up to 1024 px here, "small" up to 767 px: the row and the spacer's own style change together.
  expect(await at(1025)).toEqual({ tablet: "side by side", tops: 0, mobile: "side by side", spacer: "none" });
  expect(await at(1024)).toMatchObject({ tablet: "stacked", mobile: "side by side", spacer: "flex" });
  expect(await at(768)).toMatchObject({ tablet: "stacked", mobile: "side by side", spacer: "flex" });
  expect(await at(767)).toMatchObject({ tablet: "stacked", mobile: "stacked", spacer: "flex" });
});
