import { execFileSync } from "node:child_process";
import { e2eDatabase, expect, openEditor, outlineRow, test } from "@cms/e2e";
import type { Page } from "@playwright/test";

// The explainer's shell and its pickers (SHELL-3, PICK-2), and the parts answer pages still needed, on invented
// content. The pages are made once for the file, which runs its tests in order in one worker.
test.describe.configure({ mode: "serial" });
let made = false;
const ready = (project: string) => {
  if (!made) execFileSync("bun", ["e2e/explainer-fixture.ts", e2eDatabase("usafacts", project)], { cwd: process.cwd(), stdio: "pipe" });
  made = true;
};

/** Every request the page makes from now on, by address. */
function requests(page: Page): string[] {
  const seen: string[] = [];
  page.on("request", (request) => void seen.push(request.url()));
  return seen;
}

test("SHELL-3: an explainer has its banner and trail, its title, and its sources, as an answer page does", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  await page.goto("/explainers/harbor-office/agency/tide-office");
  const banner = page.locator(".uf-banner");
  await expect(banner).toHaveAttribute("data-theme", "purple");
  await expect(banner.getByRole("heading", { level: 1 })).toHaveAccessibleName("What does the Tide Office (TO) do?");
  await expect(banner.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link")).toHaveText(["Harbors"]);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  const sources = page.getByRole("region", { name: "Sources", exact: true });
  await expect(sources.getByRole("link", { name: "Harbor Board" })).toHaveAttribute("href", "https://harbors.example.org");
});

test("PICK-2: an explainer's agency lists the agencies its question is answered for, and goes to the one chosen", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  await page.goto("/explainers/harbor-office/agency/tide-office");
  const title = page.getByRole("heading", { level: 1 });
  await title.getByRole("button", { name: /^Choose/ }).click();
  const agencies = title.getByRole("navigation", { name: "Choose an agency" });
  await expect(agencies.getByRole("link")).toHaveText(["Buoy Bureau (BB)", "Lighthouse Service (LS)", "Tide Office (TO)"]);
  await agencies.getByRole("link", { name: "Lighthouse Service (LS)" }).click();
  await expect(page).toHaveURL(/\/explainers\/harbor-office\/agency\/lighthouse-service$/);
});

test("PLACES-2: an explainer's short pickers filter their own list as the reader types", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  await page.goto("/explainers/harbor-office/agency/tide-office");
  await page.getByRole("heading", { level: 1 }).getByRole("button", { name: /^Choose/ }).click();
  const sheet = page.getByRole("dialog", { name: "Choose an agency" });
  const field = sheet.getByRole("textbox", { name: "Search" });
  await field.fill("lighthouse");
  const matches = sheet.getByRole("navigation", { name: "Matches" });
  await expect(matches.getByRole("link")).toHaveText(["Lighthouse Service (LS)"]);
  await field.fill("bouy");
  await expect(matches.getByRole("link")).toHaveText(["Buoy Bureau (BB)"]);
  await expect(matches.getByRole("link")).toHaveAttribute("href", /\/explainers\/harbor-office\/agency\/buoy-bureau$/);
  await field.fill("zzzz");
  await expect(sheet.getByText("Sorry, nothing in this list matches. Try another name.")).toBeVisible();
});

test("PICK-2: an explainer's other picker groups its pages by type, in counting order, under the type it names", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  await page.goto("/explainers/harbor-article/2");
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toHaveAccessibleName("What is the 2nd Article?");
  await title.getByRole("button", { name: /^Choose/ }).click();
  const list = title.getByRole("navigation", { name: "Choose an article" });
  await expect(list.locator("summary")).toHaveText(["All", "Article"]);
  await expect(list.getByRole("link")).toHaveText(["All articles", "1st Article", "2nd Article", "10th Article"]);
  await list.getByRole("link", { name: "10th Article" }).click();
  await expect(page).toHaveURL(/\/explainers\/harbor-article\/10$/);
});

test("QUIET-3: a quiz says whether the answer is right from the stored answer, and sends nothing", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  await page.goto("/answers/moorings/port-wren");
  const quiz = page.locator(".uf-quiz");
  await expect(quiz).toBeHidden();
  await page.getByText("Test your skills").click();
  await expect(quiz.getByText("How many knots is a fast tide?")).toBeVisible();
  await expect(page.getByText("Hide the quiz")).toBeVisible();
  const sent = requests(page);
  // Until its script runs the quiz does nothing; once it has, it answers.
  await expect(async () => {
    await quiz.getByRole("radio", { name: "A. Two" }).check();
    await quiz.getByRole("button", { name: "Submit" }).click({ timeout: 1000 });
    await expect(quiz.getByRole("status")).toHaveText("Not quite. The correct value is B. Six.", { timeout: 1000 });
  }).toPass();
  await expect(quiz.getByRole("radio")).toHaveCount(0);
  expect(sent.filter((address) => !address.startsWith(new URL(page.url()).origin))).toEqual([]);

  await page.reload();
  await page.getByText("Test your skills").click();
  await expect(async () => {
    await quiz.getByRole("radio", { name: "B. Six" }).check();
    await quiz.getByRole("button", { name: "Submit" }).click({ timeout: 1000 });
    await expect(quiz.getByRole("status")).toHaveText("Nice work, that's right!", { timeout: 1000 });
  }).toPass();
});

test("PICK-1, MATCH-8: the location picker as a card opens the title picker's panel, lists the other places the question is answered for, and goes to the one chosen", async ({ page }, testInfo) => {
  ready(testInfo.project.name);
  await page.goto("/answers/moorings/port-wren");
  await expect(page.locator(".uf-updated-date")).toHaveText("Data updated May 9, 2026");
  const card = page.locator(".uf-picker-card");
  await expect(card.getByRole("heading")).toHaveText("Change location to see this data for another county.");
  const open = card.getByRole("button", { name: "Find new location" });
  await open.click();
  // MATCH-8: the title picker's panel, which closes as it does.
  await expect(card.getByRole("dialog", { name: "Choose a location" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(card.getByRole("dialog")).toBeHidden();
  await expect(open).toBeFocused();
  await open.click();
  const places = card.getByRole("navigation", { name: "Choose a location" });
  // A county section starts folded, as live's (PLACES-1).
  await places.locator("summary", { hasText: "County" }).click();
  await expect(places.getByRole("link")).toHaveText(["Gull Bay", "Port Wren"]);
  await places.getByRole("link", { name: "Gull Bay" }).click();
  await expect(page).toHaveURL(/\/answers\/moorings\/gull-bay$/);
});

test.describe("in the editor", () => {
  test.use({ javaScriptEnabled: true });

  test("SHEET-2: a collapsible section is closed in the editor as on the page, and open while it or a block in it is selected", async ({ page }, testInfo) => {
    ready(testInfo.project.name);
    const frame = await openEditor(page, `x${"33".padStart(31, "0")}`, { fresh: true });
    const section = frame.locator("details.uf-collapsible");
    await expect(section).not.toHaveAttribute("open");
    await expect(frame.getByText("How many knots is a fast tide?")).toBeHidden();

    await outlineRow(page, "Quiz").click();
    await expect(section).toHaveAttribute("open");
    await expect(frame.getByText("How many knots is a fast tide?")).toBeVisible();

    await outlineRow(page, "Updated Date").click();
    await expect(section).not.toHaveAttribute("open");

    // Its toggle selects it, which opens it.
    await frame.getByText("Test your skills").click();
    await expect(section).toHaveAttribute("open");
  });
});
