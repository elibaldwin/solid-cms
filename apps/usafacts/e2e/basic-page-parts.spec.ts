import { execFileSync } from "node:child_process";
import { e2eDatabase, expect, openEditor, outlineRow, previewAgainstPage, test } from "@cms/e2e";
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
  if (!made) execFileSync("bun", ["e2e/basic-page-parts-fixture.ts", e2eDatabase("usafacts", project)], { cwd: process.cwd(), stdio: "pipe" });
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
  // TZ-2: an evening in the site's zone is that day, on the page and in the time's datetime.
  await expect(spring.locator("time")).toHaveText("March 2, 2026");
  await expect(spring.locator("time")).toHaveAttribute("datetime", "2026-03-02");
  await expect(letters.getByText("The pier reopens")).toBeVisible();
  await expect(letters.getByRole("link", { name: /The pier reopens/ })).toHaveCount(0);
  await letters.getByRole("heading", { name: "Past letters" }).click();
  await expect(spring).toBeHidden();

  const reports = page.locator(".uf-archive").filter({ hasText: "Past reports" });
  await expect(reports.getByRole("link", { name: "The harbor in 2025" })).toBeVisible();
});

test("SIGNUP-1: from md the sign-up header has live's swoosh along its bottom and 100 px under the form; a phone has no picture and 80 px; the magenta contact form has its own from lg", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  const look = (selector: string) => page.locator(selector).first().evaluate((element) => { const s = getComputedStyle(element); return { image: s.backgroundImage, repeat: s.backgroundRepeat, position: s.backgroundPosition, size: s.backgroundSize, bottom: s.paddingBottom }; });
  // An SVG file, inlined by the build or by its address; one by its address is served.
  const svg = expect.stringMatching(/^url\("(data:image\/svg\+xml|[^"]*cropped-logo)/);
  const loads = async (image: string) => (image.includes("data:") ? 200 : (await page.request.get(/url\("?([^")]+)"?\)/.exec(image)![1]!)).status());
  let swoosh = "";
  for (const width of [768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(PATH);
    const header = await look(".uf-swooshy");
    expect(header).toMatchObject({ image: svg, repeat: "no-repeat", position: "50% 100%", size: "100% auto", bottom: "100px" });
    expect(await loads(header.image)).toBe(200);
    swoosh = header.image;
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(PATH);
  expect(await look(".uf-swooshy")).toMatchObject({ image: "none", bottom: "80px" });

  await page.goto("/harbor/petition");
  expect((await look(".uf-contact")).image).toBe("none");
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/harbor/petition");
  const contact = await look(".uf-contact");
  expect(contact).toMatchObject({ image: svg, repeat: "no-repeat", position: "50% 100%", size: "100% auto" });
  expect(contact.image).not.toBe(swoosh);
  expect(await loads(contact.image)).toBe(200);
});

test("SIGNUP-2: from md an open archive has live's Previous and Next buttons, which step the row by the cards in view without folding it; a phone has none", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(PATH);
  const letters = page.locator(".uf-archive").filter({ hasText: "Past letters" });
  const previous = letters.getByRole("button", { name: "Previous newsletter archive" });
  const next = letters.getByRole("button", { name: "Next newsletter archive" });
  const row = letters.locator(".uf-archive-row");
  // Folded, there is nothing to step.
  await expect(next).toBeHidden();
  await letters.getByRole("heading", { name: "Past letters" }).click();
  await expect(next).toBeVisible();
  await expect(previous).toBeDisabled();
  const look = (button: typeof next) => button.evaluate((element) => { const s = getComputedStyle(element); const box = element.getBoundingClientRect(); return { width: box.width, height: box.height, background: s.backgroundColor, shadow: s.boxShadow, opacity: s.opacity, cursor: s.cursor, icon: element.querySelector("svg")!.getBoundingClientRect().width }; });
  expect(await look(next)).toEqual({ width: 32, height: 32, background: "rgb(255, 255, 255)", shadow: "rgba(0, 0, 0, 0.15) 0px 4px 64px 0px", opacity: "1", cursor: "pointer", icon: 16 });
  expect(await look(previous)).toMatchObject({ opacity: "0.5", cursor: "not-allowed" });
  const [left, right] = [await previous.boundingBox(), await next.boundingBox()];
  expect(right!.x - (left!.x + left!.width)).toBe(12);
  expect(await row.evaluate((element) => getComputedStyle(element).scrollSnapType)).toBe("none");

  // Under the pointer: magenta, with a white arrow.
  await next.hover();
  await expect.poll(() => next.evaluate((element) => [getComputedStyle(element).backgroundColor, getComputedStyle(element).color])).toEqual(["rgb(225, 25, 122)", "rgb(255, 255, 255)"]);

  // Next moves the row by its width and a gap, three cards, and the archive stays open.
  const stride = await row.evaluate((element) => { const cards = element.children as HTMLCollectionOf<HTMLElement>; return cards[3]!.offsetLeft - cards[0]!.offsetLeft; });
  const scrolled = () => row.evaluate((element) => Math.round(element.scrollLeft));
  await next.click();
  await expect.poll(scrolled).toBe(Math.min(stride, await row.evaluate((element) => element.scrollWidth - element.clientWidth)));
  await expect(letters.locator("details")).toHaveAttribute("open", "");
  await expect(next).toBeDisabled();
  await expect(previous).toBeEnabled();

  // From the keyboard.
  await previous.focus();
  await page.keyboard.press("Enter");
  await expect.poll(scrolled).toBe(0);
  await expect(letters.locator("details")).toHaveAttribute("open", "");
  await next.focus();
  await page.keyboard.press(" ");
  await expect.poll(scrolled).toBeGreaterThan(0);
  await expect(letters.locator("details")).toHaveAttribute("open", "");

  // An issue's icon under the pointer is live's caret.
  const ice = letters.getByRole("link", { name: /Ice on the moorings/ });
  await ice.hover();
  await expect(ice.locator('[data-icon="arrow-right-16"]')).toHaveCSS("opacity", "1");

  // A phone scrolls by touch: no buttons.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(next).toBeHidden();
  await expect(previous).toBeHidden();
});

test("SIGNUP-2: in the page editor's preview the archive's buttons are drawn and step the row", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  await page.setViewportSize({ width: 1600, height: 1000 });
  const frame = await openEditor(page, `n${"1".padStart(31, "0")}`);
  const letters = frame.locator(".uf-archive").filter({ hasText: "Past letters" });
  const next = letters.getByRole("button", { name: "Next newsletter archive" });
  // It starts folded, as on the page (SAME-4).
  await letters.locator(".uf-archive-caret").click();
  await expect(next).toBeVisible();
  await next.click();
  await expect.poll(() => letters.locator(".uf-archive-row").evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
  await expect(letters.getByRole("button", { name: "Previous newsletter archive" })).toBeEnabled();
});

test("ISLAND-5: an archive's cards are static HTML: its data holds none, and its buttons step the server's own row", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(PATH);
  const archives = await page.locator("script[id^='cms-islands']").evaluateAll((scripts) => scripts.flatMap((script) => JSON.parse(script.textContent!) as { type: string; props: Record<string, unknown>; slots: Record<string, number> }[]).filter((island) => island.type === "Archive"));
  expect(archives).toHaveLength(2);
  for (const archive of archives) {
    expect(archive.props).not.toHaveProperty("cards");
    expect(archive.slots).toEqual({ children: 1 });
  }
  const letters = page.locator(".uf-archive").filter({ hasText: "Past letters" });
  const row = letters.locator(".uf-archive-row");
  await row.evaluate((element) => ((element as HTMLElement & { served?: boolean }).served = true));
  await letters.getByRole("heading", { name: "Past letters" }).click();
  await letters.getByRole("button", { name: "Next newsletter archive" }).click();
  await expect.poll(() => row.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
  expect(await row.evaluate((element) => (element as HTMLElement & { served?: boolean }).served)).toBe(true);
});

test("SAME-4: in the page editor's preview a folded archive starts folded, its links hidden, and opens when its title is pressed or while it is selected", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  await page.setViewportSize({ width: 1600, height: 1000 });
  const { differences } = await previewAgainstPage(page, { id: `n${"1".padStart(31, "0")}`, path: PATH, root: "main" });
  expect(differences.filter((difference) => difference.kind === "count")).toEqual([]);
  const frame = await openEditor(page, `n${"1".padStart(31, "0")}`);
  const letters = frame.locator(".uf-archive").filter({ hasText: "Past letters" });
  const spring = letters.getByRole("link", { name: /Spring tides arrive/ });
  await expect(spring).toBeHidden();
  await outlineRow(page, "Archive").first().click();
  await expect(spring).toBeVisible();
  await outlineRow(page, "Rich text").first().click();
  await expect(spring).toBeHidden();
  await letters.locator(".uf-archive-caret").click();
  await expect(spring).toBeVisible();
});

test("SIGNUP-3: a stored link to a wrapping address leads to the one it wraps, one to a click-tracking address is drawn as stored, as live's, and one on this site is written as its page's path", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  const requested: string[] = [];
  page.on("request", (request) => void requested.push(new URL(request.url()).hostname));
  await page.goto(PATH);
  const letters = page.locator(".uf-archive").filter({ hasText: "Past letters" });
  await letters.getByRole("heading", { name: "Past letters" }).click();
  await expect(letters.getByRole("link", { name: /Tide tables by mail/ })).toHaveAttribute("href", "https://harbor.example/tides");
  await expect(letters.getByRole("link", { name: /A tracked letter/ })).toHaveAttribute("href", "https://ctrk.klclick1.com/l/01HARBOR_tracked");
  await expect(page.getByRole("link", { name: "Read the tracked letter" })).toHaveAttribute("href", "https://ctrk.klclick.com/l/01HARBOR_button");
  await expect(page.getByRole("link", { name: "the tide office" })).toHaveAttribute("href", "https://harbor.example/office");
  await expect(page.getByRole("link", { name: "the tracked note" })).toHaveAttribute("href", "https://ctrk.klclick.com/l/01HARBOR_text");
  // Only a reader who follows one goes there: the page asks nothing of those hosts.
  expect(requested.filter((host) => /klclick/.test(host))).toEqual([]);
  // A link on this site is written as its page's path is stored, its query and anchor kept.
  await expect(page.getByRole("link", { name: "the high tide chart" })).toHaveAttribute("href", "/harbor/charts?tide=high#map");
  await expect(page.getByRole("link", { name: "Open the charts" })).toHaveAttribute("href", "/harbor/charts");
  // Nowhere on the page links to a wrapping address.
  const hrefs = await page.locator("a[href]").evaluateAll((links) => links.map((link) => link.getAttribute("href") ?? ""));
  expect(hrefs.filter((href) => /safelinks/.test(href))).toEqual([]);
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

test("the wide callout is a link to its address; a symbol skeleton draws its blocks; the counter counts", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  const sent = requests(page);
  await page.goto(PATH);
  const callout = page.locator("a.uf-wide-callout");
  await expect(callout).toHaveAttribute("href", "/harbor/charts");
  await expect(callout).toHaveAttribute("target", "_blank");
  await expect(callout).toContainText("The harbor is only as safe as its charts.");
  await expect(page.locator(".uf-symbol").getByText("Inside the symbol")).toBeVisible();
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
