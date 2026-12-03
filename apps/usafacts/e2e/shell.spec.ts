import { execFileSync } from "node:child_process";
import { e2eDatabase, expect, test } from "@cms/e2e";

// SHELL-2: an answer page's shell draws what isn't a block, from the page's fields and its queries, in one read.
// One after another: both make the same invented content.
test.describe.configure({ mode: "serial" });
test("SHELL-2: an answer page has its banner and trail, its update status beside it, its sources, and the guides that include it", async ({ page }, testInfo) => {
  execFileSync("bun", ["e2e/shell-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
  await page.goto("/answers/tide/port-wren");
  const banner = page.locator(".uf-banner");
  await expect(banner).toHaveAttribute("data-theme", "green");
  await expect(banner.getByRole("heading", { level: 1 })).toHaveAccessibleName("How high is the tide in Port Wren?");
  await expect(banner.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link")).toHaveText(["Tides", "The coast"]);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);

  // The first update status stands beside the page on a wide screen, and the Spacer after it is left out.
  const status = page.locator(".uf-status").first();
  await expect(status).toContainText("Updated Mar. 2, 2026");
  await expect(status).toContainText("Refreshed weekly");
  await page.setViewportSize({ width: 1280, height: 900 });
  const [asideBox, numberBox] = [await status.boundingBox(), await page.locator(".uf-big-number").boundingBox()];
  expect(asideBox!.x + asideBox!.width).toBeLessThan(numberBox!.x);
  await expect(page.locator('.uf-status + .uf-spacer[data-size="XL"]')).toBeHidden();
  await expect(page.locator(".uf-big-number-value")).toHaveText("4.2m");

  const sources = page.getByRole("region", { name: "Sources", exact: true });
  await expect(sources.getByRole("link", { name: "Bureau of Tides" })).toHaveAttribute("href", "https://tides.example.org");
  await expect(sources).toContainText("Harbor gauges");
  await expect(sources).toContainText("Gauge readings, averaged by day.");
  await expect(page.getByRole("navigation", { name: "Appears in" }).getByRole("link")).toContainText("A guide to the coast");
});

test("SHELL-2: with the parent guides setting off, as the live site has its flag, an answer page draws no Appears in and no guide in its trail @prod", async ({ page }, testInfo) => {
  execFileSync("bun", ["e2e/shell-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
  await page.goto("/answers/tide/port-wren");
  await expect(page.locator(".uf-banner").getByRole("navigation", { name: "Breadcrumb" }).getByRole("link")).toHaveText(["Tides"]);
  await expect(page.getByRole("region", { name: "Sources", exact: true })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Appears in" })).toHaveCount(0);
});

test("QUIET-3: the footer's and the header's sign-up forms are drawn as the live ones, send nothing, and say sign-up is off", async ({ page }, testInfo) => {
  execFileSync("bun", ["e2e/shell-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/answers/tide/port-wren");
  const sent: string[] = [];
  page.on("request", (request) => void (request.method() !== "GET" && sent.push(request.url())));
  const footer = page.locator("footer");
  await footer.getByRole("textbox", { name: "Email" }).fill("reader@example.org");
  await footer.getByRole("button", { name: "Sign up for newsletter" }).click();
  await expect(footer.getByText("Sign-up is off in this demo. Nothing was sent.")).toBeVisible();
  await page.keyboard.press("Escape");
  // Down at the footer the header has slid away, as the live one does; scrolling up brings it back.
  await page.mouse.wheel(0, -300);
  await page.locator("header").getByRole("button", { name: "Subscribe" }).click();
  const sheet = page.getByRole("dialog", { name: "Subscribe" });
  await expect(sheet.getByRole("textbox", { name: "Email" })).toBeVisible();
  await sheet.getByRole("button", { name: "Sign up for newsletter" }).click();
  await expect(sheet.getByText("Sign-up is off in this demo. Nothing was sent.")).toBeVisible();
  expect(sent).toEqual([]);
  expect(new URL(page.url()).pathname).toBe("/answers/tide/port-wren");
});

test("LINK-1: a link in the Subscribe sheet's text is drawn as a rich text link, at rest, under the pointer and with focus, not as the header's own", async ({ page }, testInfo) => {
  execFileSync("bun", ["e2e/shell-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
  // The header offers the sheet from lg up, and draws it the same at xl.
  for (const width of [1280, 1600]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/answers/tide/port-wren");
    await page.locator("header").getByRole("button", { name: "Subscribe" }).click();
    const link = page.getByRole("dialog", { name: "Subscribe" }).getByRole("link", { name: "tide letter archive" });
    const look = () => link.evaluate((a) => { const s = getComputedStyle(a); return { line: s.textDecorationLine, color: s.textDecorationColor, thickness: s.textDecorationThickness, text: s.color, margin: s.margin }; });
    // Live's .link: a magenta underline 1.5 px thick, the text in the secondary color, its padding taken back by its margin.
    expect(await look()).toEqual({ line: "underline", color: "rgb(225, 25, 122)", thickness: "1.5px", text: "rgb(78, 78, 78)", margin: "0px -4px -4px" });
    // Under the pointer and with focus the text turns magenta and the underline stays.
    await link.hover();
    await expect.poll(look).toMatchObject({ line: "underline", text: "rgb(225, 25, 122)" });
    await page.keyboard.press("Escape");
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.locator("header").getByRole("button", { name: "Subscribe" }).click();
  const link = page.getByRole("dialog", { name: "Subscribe" }).getByRole("link", { name: "tide letter archive" });
  await link.focus();
  expect(await link.evaluate((a) => { const s = getComputedStyle(a); return [s.textDecorationLine, s.color, s.borderTopStyle]; })).toEqual(["underline", "rgb(225, 25, 122)", "dashed"]);
});

test("PICK-1: the place in an answer page's title lists the other places the question is answered for, by kind, and goes to the one chosen", async ({ page }, testInfo) => {
  execFileSync("bun", ["e2e/shell-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
  await page.goto("/answers/tide/port-wren");
  const title = page.getByRole("heading", { level: 1 });
  await title.getByRole("button", { name: /^Choose/ }).click();
  const places = title.getByRole("navigation", { name: "Choose a location" });
  await expect(places.locator("summary", { hasText: /^State$/ })).toBeVisible();
  await expect(places.getByRole("link")).toHaveText(["Gull Bay", "Port Wren"]);
  await places.getByRole("link", { name: "Gull Bay" }).click();
  await expect(page).toHaveURL(/\/answers\/tide\/gull-bay$/);
});

test("MATCH-8: what the header and the title open closes as the live ones do: Escape, a press outside, its close button, and focus goes back to what opened it", async ({ page }, testInfo) => {
  execFileSync("bun", ["e2e/shell-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/answers/tide/port-wren");
  const header = page.locator("header");

  // The dropdown: under the pointer, and on a press.
  const more = header.locator(".uf-nav-more");
  const card = more.locator(".uf-popover");
  await more.locator("summary").hover();
  await expect(card).toBeVisible();
  await page.mouse.move(640, 600);
  await expect(card).toBeHidden();
  await more.locator("summary").click();
  await page.mouse.move(640, 600);
  await expect(card).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
  await expect(more.locator("summary")).toBeFocused();
  await more.locator("summary").click();
  await page.mouse.click(640, 600);
  await expect(card).toBeHidden();

  // The side panel.
  const subscribe = header.getByRole("button", { name: "Subscribe" });
  const sheet = page.getByRole("dialog", { name: "Subscribe" });
  await subscribe.click();
  await expect(sheet).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(subscribe).toBeFocused();
  await subscribe.click();
  await sheet.getByRole("button", { name: "Close" }).click();
  await expect(sheet).toBeHidden();
  await subscribe.click();
  await page.mouse.click(100, 450);
  await expect(sheet).toBeHidden();

  // The title's picker, from the other side.
  const choose = page.getByRole("heading", { level: 1 }).getByRole("button", { name: /^Choose/ });
  await choose.click();
  const picker = page.getByRole("dialog", { name: "Choose a location" });
  await expect(picker).toBeVisible();
  await page.mouse.click(1100, 450);
  await expect(picker).toBeHidden();
  await choose.click();
  await page.keyboard.press("Escape");
  await expect(choose).toBeFocused();

  // The phone menu, over the whole screen.
  await page.setViewportSize({ width: 390, height: 844 });
  const menu = header.getByRole("button", { name: "Menu" });
  const sheetMenu = page.getByRole("dialog", { name: /Topics|Menu/ });
  await menu.click();
  await expect(sheetMenu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sheetMenu).toBeHidden();
  await expect(menu).toBeFocused();
  await menu.click();
  await sheetMenu.getByRole("button", { name: "Close" }).click();
  await expect(sheetMenu).toBeHidden();
});

test("MATCH-8: the header slides away as the reader scrolls down past 80 px, and comes back on the way up and at the top", async ({ page }, testInfo) => {
  execFileSync("bun", ["e2e/shell-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/answers/tide/port-wren");
  // Room to scroll on an invented page with little on it.
  await page.addStyleTag({ content: "body { min-height: 4000px; }" });
  const header = page.locator("header.uf-header");
  const top = () => header.evaluate((element) => Math.round(element.getBoundingClientRect().top));
  await page.mouse.wheel(0, 60);
  await expect(header).not.toHaveAttribute("data-hidden");
  await page.mouse.wheel(0, 600);
  await expect(header).toHaveAttribute("data-hidden", "");
  await expect.poll(top).toBeLessThan(0);
  expect(await header.evaluate((element) => (element as HTMLElement).inert)).toBe(true);
  await page.mouse.wheel(0, -200);
  await expect(header).not.toHaveAttribute("data-hidden");
  await expect.poll(top).toBe(0);
  await page.mouse.wheel(0, 800);
  await expect(header).toHaveAttribute("data-hidden", "");
  await page.evaluate(() => scrollTo(0, 0));
  await expect(header).not.toHaveAttribute("data-hidden");
});

