import type { APIRequestContext, Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { e2eDatabase, expect, outlineRow, test } from "@cms/e2e";

// IMP-6: a page brought in by the importer, from a small invented export shaped like this site's, is edited and published.
const database = (project: string) => e2eDatabase("usafacts", project);
const panel = (page: Page) => page.getByRole("complementary", { name: "Properties" });
// Each test imports the fixture afresh: they run one after the other, so neither sees the other's edits.
test.describe.configure({ mode: "serial" });
const call = async (request: APIRequestContext, name: string, ...args: unknown[]) => {
  const response = await request.post(`/admin/api/${name}`, { headers: { "x-cms-editor": "1" }, data: { args } });
  expect(response.ok(), `${name}: ${await response.text()}`).toBe(true);
  return ((await response.json()) as { value: Record<string, unknown> | null }).value;
};

test("IMP-6 and COVER-3: an imported page opens in the editor with placeholders, its fragment's parameter and a prop are edited, a legacy color is flagged, and it publishes; a reader sees no placeholder", async ({ page }, testInfo) => {
  execFileSync("bun", ["e2e/import-fixture.ts", database(testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
  // As imported, a reader sees the symbol's text with the value this place gives it, and no placeholder (COVER-3).
  await page.goto("/answers/fixture/rain");
  await expect(page.getByRole("heading", { name: "Rain facts", level: 3 })).toBeVisible();
  await expect(page.locator(".cms-placeholder")).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText("Rain falls");

  await page.goto("/admin");
  await page.getByRole("link", { name: /Rain at the fixture/ }).first().click();
  await expect(outlineRow(page, "Builder:mutation")).toBeVisible();
  await expect.poll(() => page.frames().some((candidate) => candidate.url().includes("/admin/preview"))).toBe(true);
  const frame = () => page.frames().find((candidate) => candidate.url().includes("/admin/preview"))!;
  await expect(frame().locator('[data-component="Builder:Mutation"]')).toContainText("Rain falls");

  // The bright green isn't in the design system: kept, and flagged.
  await outlineRow(page, "Rich text").click();
  await expect(panel(page).getByRole("toolbar", { name: "Body formatting" }).locator("[data-legacy-count]")).toHaveText("1 value isn't in the design system");

  // The symbol is a fragment; this place's title is its parameter.
  await outlineRow(page, "Rain callout Fragment").click();
  const title = page.getByRole("group", { name: "Parameters" }).getByRole("textbox", { name: "title" });
  await title.click();
  await page.keyboard.press("End");
  await page.keyboard.type(" today");
  await expect(title).toContainText("Rain facts today");
  const symbolText = () => frame().locator(".cms-rich-text", { has: frame().getByRole("heading", { name: "Rain facts" }) });
  await expect(symbolText()).toContainText("today");

  // A placeholder's prop, edited like any other.
  await outlineRow(page, "Builder:mutation").click();
  await panel(page).getByLabel("Selector", { exact: true }).fill("Rain falls hard");
  await expect(frame().locator('[data-component="Builder:Mutation"]')).toContainText("Rain falls hard");
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Saved");
  await expect(page.locator(".cms-publication")).toHaveText("Published");

  await page.goto("/answers/fixture/rain");
  await expect(page.locator(".cms-rich-text", { has: page.getByRole("heading", { name: "Rain facts", level: 3 }) })).toContainText("today");
  await expect(page.locator(".cms-placeholder")).toHaveCount(0);
});

test("DIFF-1 and DIFF-2: an imported page's draft is listed in words and drawn beside the published page, read from what is stored", async ({ page }, testInfo) => {
  execFileSync("bun", ["e2e/import-fixture.ts", database(testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
  const id = `f${"4".padStart(31, "0")}`;
  const loaded = (await call(page.request, "loadPage", id)) as { data: { title: string; blocks: { type: string }[] } };
  const blocks = loaded.data.blocks.filter((block) => block.type !== "Builder:Mutation");
  expect(blocks.length).toBe(loaded.data.blocks.length - 1);
  expect((await call(page.request, "saveDraft", id, { ...loaded.data, title: "Rain at the fixture, revised", blocks }))?.ok).toBe(true);

  const asked: string[] = [];
  page.on("request", (each) => asked.push(new URL(each.url()).pathname));
  await page.goto(`/admin/pages/${id}`);
  await page.getByRole("button", { name: "Published · unpublished changes" }).click();
  const dialog = page.getByRole("dialog", { name: /^What changed in/ });
  await expect(dialog.getByRole("list", { name: "Changes" }).locator(":scope > li")).toHaveText([/^Title\/NameRain at the fixture\s*Put in: , revised$/, /^Removed Builder:mutation “Rain falls”\s*3rd on the page$/]);
  const published = dialog.frameLocator('iframe[title="Published, as the site draws it"]');
  const draft = dialog.frameLocator('iframe[title="Draft, as the site draws it"]');
  await expect(published.locator('[data-component="Builder:Mutation"]')).toContainText("Rain falls");
  await expect(published.locator('[data-cms-mark="removed"]')).toHaveCount(1);
  await expect(draft.locator('[data-component="Builder:Mutation"]')).toHaveCount(0);
  await expect(draft.getByRole("heading", { name: "Rain facts", level: 3 })).toBeVisible();
  // The published side is the stored published version: the public page is never asked for.
  expect(asked).not.toContain("/answers/fixture/rain");
});
