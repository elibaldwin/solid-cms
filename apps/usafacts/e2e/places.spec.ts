import { execFileSync } from "node:child_process";
import { e2eDatabase, expect, openEditor, test } from "@cms/e2e";
import type { Frame, Page } from "@playwright/test";

// PLACES-1, PLACES-2, PLACES-4, PLACES-6: the place picker's first list, its search, and the page without script.
test.describe.configure({ mode: "serial" });
const PAGE = "/answers/how-deep-is-the-snow/county/cook-county-il";
let made = "";
let cook = "";
const fixture = (project: string) => {
  if (made !== project) cook = execFileSync("bun", ["e2e/places-fixture.ts", e2eDatabase("usafacts", project)], { cwd: process.cwd(), stdio: "pipe" }).toString().trim().split("\n").at(-1)!;
  made = project;
};
const open = async (page: Page) => {
  await page.goto(PAGE);
  await page.getByRole("heading", { level: 1 }).getByRole("button", { name: "Choose a location" }).click();
  return page.getByRole("dialog", { name: "Choose a location" }).first();
};

test.describe("without script", () => {
  test.use({ javaScriptEnabled: false });
  test("PLACES-1, PLACES-4: without script the panel opens on the live first list, each a link, and offers no search", async ({ page }, testInfo) => {
  fixture(testInfo.project.name);
  const sheet = await open(page);
  const list = sheet.getByRole("navigation", { name: "Choose a location" });
  await expect(list.locator("summary")).toHaveText(["State", "County", "Metro area"]);
  // The states start open, and so does a section of one place: Seattle is the only one of live's top metro areas here.
  await expect(list.locator("details[open] > summary")).toHaveText(["State", "Metro area"]);
  const metros = list.locator("details", { has: page.locator("summary", { hasText: "Metro area" }) });
  await expect(metros.getByRole("link")).toHaveText(["Seattle, WASeattle, Tacoma and Bellevue"]);
  await list.locator("summary", { hasText: "County" }).click();
  const counties = list.locator("details", { has: page.locator("summary", { hasText: "County" }) });
  await expect(counties.getByRole("link")).toHaveText(["Cook County, IL", "Dallas County, TX", "Harris County, TX", "Kings County, NY", "Los Angeles County, CA", "Maricopa County, AZ", "Miami-Dade County, FL", "Orange County, CA", "Riverside County, CA", "San Diego County, CA"]);
  await expect(counties.getByRole("link", { name: "Cook County, IL" })).toHaveAttribute("aria-current", "page");
  await expect(counties.getByRole("link", { name: "Harris County, TX" })).toHaveAttribute("href", "/answers/how-deep-is-the-snow/county/harris-county-tx");
  await expect(sheet.getByRole("textbox", { name: "Search" })).toBeHidden();
  await expect(counties.getByText(/We have 60 county pages/)).toBeHidden();
  // The rest of the places are data, not rows: one copy, though the title and the card both draw the panel.
  expect(await page.locator("a[href='/answers/how-deep-is-the-snow/county/pine-county-mn']").count()).toBe(0);
  expect(await page.locator("script[type='application/json'][id^='cms-shared-places-']").count()).toBe(1);
  // The pickers are islands (ISLAND-3): no script of their own in the page.
  expect(await page.locator("script:not([type]):not([src])").evaluateAll((scripts) => scripts.filter((script) => script.textContent?.includes("rankPlaces")).length)).toBe(0);
  });
});

test.describe("with script", () => {
  test.use({ javaScriptEnabled: true });
  test("PLACES-2, PLACES-6: typing draws a link for each match, to fifty with the count beyond, in place of the sections, and clearing brings them back", { tag: "@smoke" }, async ({ page }, testInfo) => {
    fixture(testInfo.project.name);
    const sheet = await open(page);
    const field = sheet.getByRole("textbox", { name: "Search" });
    await expect(field).toBeVisible();
    await expect(field).toHaveAttribute("placeholder", "State, county, or metro area");
    const first = sheet.getByRole("navigation", { name: "Choose a location" });
    const matches = sheet.getByRole("navigation", { name: "Matches" });

    await field.fill("pine county wi");
    await expect(matches.getByRole("link")).toHaveText(["Pine County, WI"]);
    await expect(matches.getByRole("link")).toHaveAttribute("href", "/answers/how-deep-is-the-snow/county/pine-county-wi");
    await expect(first).toBeHidden();
    await field.fill("seatle");
    await expect(matches.getByRole("link")).toHaveText(["Seattle, WASeattle, Tacoma and Bellevue"]);
    await field.fill("dona ana");
    await expect(matches.getByRole("link")).toHaveText(["Doña Ana County, NM"]);
    await field.fill("county");
    await expect(matches.getByRole("link")).toHaveCount(50);
    await expect(sheet.getByText("10 more match. Type more of the name to narrow the list.")).toBeVisible();
    await field.fill("pine county");
    await expect(sheet.locator(".uf-picker-overflow")).toHaveText("");
    await field.fill("zzzz");
    await expect(matches.getByRole("link")).toHaveCount(0);
    await expect(sheet.getByText("Sorry, that location isn't available in this particular dataset. Try searching for another state, county, or metro area.")).toBeVisible();
    await field.fill("");
    await expect(first).toBeVisible();
    await expect(matches).toBeHidden();

    // The arrow keys move from the field through the matches and back, and a match is a link.
    await field.fill("county mn");
    await field.press("ArrowDown");
    await expect(matches.getByRole("link").first()).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(matches.getByRole("link").nth(1)).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowUp");
    await expect(field).toBeFocused();
    await field.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/county\/[a-z]+-county-mn$/);
  });

  test("PLACES-2: the location card's panel searches the same places", async ({ page }, testInfo) => {
    fixture(testInfo.project.name);
    await page.goto(PAGE);
    await page.getByRole("button", { name: "Find new location" }).click();
    const sheet = page.getByRole("dialog", { name: "Choose a location" }).filter({ visible: true });
    await sheet.getByRole("textbox", { name: "Search" }).fill("emerald");
    await expect(sheet.getByRole("navigation", { name: "Matches" }).getByRole("link")).toHaveText(["Seattle, WASeattle, Tacoma and Bellevue"]);
  });

  test("ISLAND-3: the preview draws the same picker, and its search works there", async ({ page }, testInfo) => {
    fixture(testInfo.project.name);
    const frame = await openEditor(page, cook, { fresh: true });
    await frame.getByRole("heading", { level: 1 }).getByRole("button", { name: "Choose a location" }).click();
    const sheet = frame.getByRole("dialog", { name: "Choose a location" }).first();
    await expect(sheet.getByRole("navigation", { name: "Choose a location" }).locator("summary")).toHaveText(["State", "County", "Metro area"]);
    await sheet.getByRole("textbox", { name: "Search" }).fill("pine county wi");
    await expect(sheet.getByRole("navigation", { name: "Matches" }).getByRole("link")).toHaveText(["Pine County, WI"]);
  });
});

// PICK-3: the picked phrase as live draws it, measured on the page: one underline under every word of a line, across
// the spaces, every word on one baseline with the title's text, and the last word on the chevron's line.
const phrase = (target: Page | Frame, wrapAt?: "first word") =>
  target.locator("h1 .uf-picker").evaluate((picker, wrap) => {
    const h1 = picker.closest("h1")!;
    const rectOf = (node: Node, from: number, to: number) => {
      const range = document.createRange();
      range.setStart(node, from);
      range.setEnd(node, to);
      return range.getBoundingClientRect();
    };
    const wordsIn = (root: Node) => {
      const found: DOMRect[] = [];
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) for (const match of (node.textContent ?? "").matchAll(/\S+/g)) found.push(rectOf(node, match.index!, match.index! + match[0].length));
      return found;
    };
    if (wrap) h1.style.maxWidth = `${wordsIn(picker)[0]!.right - h1.getBoundingClientRect().left + 8}px`;
    const words = wordsIn(picker);
    const before = [...h1.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE).flatMap((node) => wordsIn(node)).filter((rect) => rect.width > 0);
    const lines = [...new Set(words.map((word) => Math.round(word.bottom)))];
    const underlines = picker.querySelectorAll(".uf-picker-underline");
    const rects = [...underlines[0]!.getClientRects()].filter((rect) => rect.width > 0);
    const covered = words.every((word) => rects.some((rect) => rect.left <= word.left && rect.right >= word.right && rect.top <= word.top + 1 && rect.bottom >= word.bottom - 1));
    const oneBaseline = lines.every((line) => {
      const bottoms = [...words, ...before].filter((word) => Math.abs(word.bottom - line) < 4).map((word) => word.bottom);
      return Math.max(...bottoms) - Math.min(...bottoms) < 0.5;
    });
    const last = words.at(-1)!;
    const chevron = picker.querySelector("button")!.getBoundingClientRect();
    const middle = (chevron.top + chevron.bottom) / 2;
    return { words: words.length, lines: lines.length, runs: underlines.length, pieces: rects.length, covered, oneBaseline, chevronWithLast: chevron.left >= last.right - 1 && middle > last.top && middle < last.bottom };
  }, wrapAt);

test.describe("PICK-3", () => {
  for (const [name, path, count] of [["two words", "/answers/how-deep-is-the-snow/metro-area/seattle-wa", 2], ["three words", PAGE, 3]] as const) {
    for (const width of [1280, 390]) {
      test(`PICK-3: a picked phrase of ${name} at ${width} is one underline on one baseline, the last word with the chevron, and wrapped, each line's part underlined whole`, async ({ page }, testInfo) => {
        fixture(testInfo.project.name);
        await page.setViewportSize({ width, height: 900 });
        await page.goto(path);
        await page.evaluate(() => document.fonts.ready);
        const shown = await phrase(page);
        expect(shown).toEqual({ words: count, lines: shown.lines, runs: 1, pieces: shown.lines, covered: true, oneBaseline: true, chevronWithLast: true });
        if (width === 1280) expect(shown.lines).toBe(1);
        const wrapped = await phrase(page, "first word");
        expect(wrapped).toEqual({ words: count, lines: wrapped.lines, runs: 1, pieces: wrapped.lines, covered: true, oneBaseline: true, chevronWithLast: true });
        expect(wrapped.lines).toBeGreaterThan(1);
        await page.getByRole("heading", { level: 1 }).getByRole("button", { name: "Choose a location" }).click();
        await expect(page.getByRole("dialog", { name: "Choose a location" }).first()).toBeVisible();
      });
    }
  }

  test("PICK-3: the preview draws the phrase as the page does", async ({ page }, testInfo) => {
    fixture(testInfo.project.name);
    const frame = await openEditor(page, cook, { fresh: true });
    await expect(frame.locator("h1 .uf-picker")).toBeVisible();
    expect(await phrase(frame)).toEqual({ words: 3, lines: 1, runs: 1, pieces: 1, covered: true, oneBaseline: true, chevronWithLast: true });
  });
});

