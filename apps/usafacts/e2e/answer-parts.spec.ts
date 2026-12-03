import { execFileSync } from "node:child_process";
import { e2eDatabase, expect, test } from "@cms/e2e";
import type { Page } from "@playwright/test";

// The answer page's drawn parts, on invented content: related pages (REL-1), and the parts that would talk to a
// service, which here do nothing outside the page (QUIET-3).
const PATH = "/answers/flow/ashford-today";
const fixture = (project: string) => execFileSync("bun", ["e2e/answer-parts-fixture.ts", e2eDatabase("usafacts", project)], { cwd: process.cwd(), stdio: "pipe" });

/** Every request the page makes from now on, by address. */
function requests(page: Page): string[] {
  const seen: string[] = [];
  page.on("request", (request) => void seen.push(request.url()));
  return seen;
}

// The pages are made once for the file, which runs its tests in order in one worker.
test.describe.configure({ mode: "serial" });
let made = false;
const ready = (project: string) => {
  if (!made) fixture(project);
  made = true;
};

test("REL-1: related pages are those in the page's category, then its secondary one, newest first, without the page itself, other places or hidden formats", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  await page.goto(PATH);
  const related = page.getByRole("region", { name: "Keep exploring" });
  await expect(related.locator(".uf-card-title")).toHaveText(["Rivers explained", "Flow in the US", "Flow in Ashford", "River charts"]);
  expect(await related.getByRole("link").evaluateAll((links) => links.map((link) => link.getAttribute("href")))).toEqual(["/explainers/rivers", "/answers/flow/us", "/answers/flow/ashford", "/river-charts"]);
});

test("REL-3: an answer card reads its page through its reference: the page's card and its address", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  await page.goto(PATH);
  const card = page.locator(".uf-answer-card");
  await expect(card).toHaveAttribute("href", "/answers/flow/ashford");
  await expect(card.locator(".uf-answer-card-title")).toHaveText("The river in Ashford runs at 3 knots.");
  await expect(card.locator(".uf-answer-card-pre")).toHaveText("Flow");
});

test("QUIET-3, MATCH-8: a newsletter ask says what its configuration says; submitting says sign-up is off and sends nothing; the collapsed one's panel closes on Escape", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  await page.goto(PATH);
  const ask = page.locator(".uf-nl-inline");
  await expect(ask.getByRole("heading")).toHaveText("The river letter");
  await expect(ask).toContainText("Rivers, weekly.");
  const status = ask.getByRole("status");
  // Until its script runs the form does nothing; once it has, it answers.
  await expect(async () => {
    await ask.getByRole("textbox", { name: "Email" }).fill("reader@example.org");
    await ask.getByRole("button", { name: "Sign up for newsletter" }).click();
    await expect(status).toHaveText("Sign-up is off in this demo. Nothing was sent.", { timeout: 1000 });
  }).toPass();
  const sent = requests(page);
  await ask.getByRole("button", { name: "Sign up for newsletter" }).click();
  await page.waitForTimeout(500);
  expect(sent).toEqual([]);
  expect(page.url()).toContain(PATH);

  // The collapsed ask opens its sheet, which says the same.
  await page.getByRole("button", { name: "Get the river letter" }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("heading")).toHaveText("Get weekly insights");
  await sheet.getByRole("textbox", { name: "Email" }).fill("reader@example.org");
  await sheet.getByRole("button", { name: "Sign up for newsletter" }).click();
  await expect(sheet.getByRole("status")).toHaveText("Sign-up is off in this demo. Nothing was sent.");
  expect(sent).toEqual([]);
  // MATCH-8: it is the side panel the header's subscribe opens, and closes as it does.
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(page.getByRole("button", { name: "Get the river letter" })).toBeFocused();
});

test("DEF-1: a block stored without a value its registration starts new blocks with is drawn as live draws it", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  await page.goto("/answers/flow/defaults");
  // The highlighted ask's own title, not the registration's starting one.
  await expect(page.locator(".uf-nl-highlight").getByRole("heading")).toHaveText("Our government is complex. Our data doesn’t have to be.");
  // A breadcrumb with no separator chosen is drawn with lines.
  await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toHaveAttribute("data-separator", "line");
  // A related list with no formats chosen lists basic pages of every format.
  await expect(page.getByRole("region", { name: "More on rivers" }).locator(".uf-card-title")).toHaveText(["River charts", "Lake levels"]);
  // The collapsed ask's panel has no description of its own.
  await page.getByRole("button", { name: "Open the river letter" }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("heading")).toHaveText("Get weekly insights");
  await expect(sheet.locator(".uf-subscribe-text")).toHaveCount(0);
});

test("QUIET-3, MATCH-8: a video shows YouTube's thumbnail and asks its player's host for nothing until the reader presses play, then shows the host's own player, in place or over the whole screen", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  const sent = requests(page);
  await page.route(/youtube|vimeo/, (route) => route.fulfill({ contentType: "text/html", body: "<p>player</p>" }));
  await page.goto(PATH);
  await page.waitForLoadState("networkidle");
  await expect(page.locator(".uf-video .uf-video-poster")).toHaveAttribute("src", "https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg");
  // Before play, the only YouTube host asked is its image host (QUIET-1).
  expect(sent.filter((address) => /youtube|vimeo/.test(address))).toEqual([]);
  expect(sent.filter((address) => /ytimg/.test(address))).toEqual(["https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg"]);
  const video = page.locator(".uf-video").first();
  await expect(async () => {
    await video.getByRole("button", { name: "Play video: Rivers in a minute" }).click({ timeout: 1000 });
    await expect(video.locator("iframe")).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(video.locator("iframe")).toHaveAttribute("src", /^https:\/\/www\.youtube-nocookie\.com\/embed\/abcdefghijk\?autoplay=1/);

  // MATCH-8: as live, a lightbox covers the screen, and closing it stops the player and gives focus back.
  const boxed = page.locator(".uf-video").nth(1);
  const lightbox = boxed.locator("dialog");
  const play = boxed.getByRole("button", { name: "Play video: Rivers at length" });
  await expect(async () => {
    await play.click({ timeout: 1000 });
    await expect(lightbox).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(lightbox.locator("iframe")).toHaveAttribute("src", "https://player.vimeo.com/video/123456?autoplay=1&dnt=1");
  const viewport = page.viewportSize()!;
  // The whole screen, the scrollbar's gutter too.
  expect(await lightbox.boundingBox()).toEqual({ x: 0, y: 0, width: viewport.width, height: viewport.height });
  await page.keyboard.press("Escape");
  await expect(lightbox).toBeHidden();
  await expect(lightbox.locator("iframe")).toHaveCount(0);
  await expect(play).toBeFocused();

  // As live (source-button.tsx), a video's sources are a button in the open video's head row, opposite the close, and
  // nothing under its picture.
  const sourced = page.locator(".uf-video").nth(2);
  await expect(sourced.getByRole("link", { name: "Rivers' sources" })).toBeHidden();
  const open = sourced.getByRole("button", { name: "Play video: Rivers with sources" });
  await expect(async () => {
    await open.click({ timeout: 1000 });
    await expect(sourced.locator("dialog")).toBeVisible({ timeout: 1000 });
  }).toPass();
  const sources = sourced.locator("dialog").getByRole("link", { name: "Rivers' sources" });
  await expect(sources).toBeVisible();
  await expect(sources).toHaveAttribute("target", "_blank");
  const [link, close] = [await sources.boundingBox(), await sourced.locator("dialog").getByRole("button", { name: "Close video" }).boundingBox()];
  expect(link!.x).toBeLessThan(close!.x);
  expect(Math.abs(link!.y + link!.height / 2 - (close!.y + close!.height / 2))).toBeLessThan(2);
});
