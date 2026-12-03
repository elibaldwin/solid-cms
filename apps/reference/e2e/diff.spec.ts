import type { APIRequestContext, FrameLocator, Page } from "@playwright/test";
import { expect, test } from "@cms/e2e";

// DIFF (v9 3.6): what a draft changes, in words and as the two versions drawn side by side. Everything a test makes is
// named for its run, and set up through the editor's API: published first, then a draft saved over it.
const run = Date.now().toString(36);
const call = async (request: APIRequestContext, name: string, ...args: unknown[]) => {
  const response = await request.post(`/admin/api/${name}`, { headers: { "x-cms-editor": "1" }, data: { args } });
  expect(response.ok(), `${name}: ${await response.text()}`).toBe(true);
  return ((await response.json()) as { value: Record<string, unknown> }).value;
};
const rich = (text: string) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });
const text = (id: string, words: string) => ({ id, type: "RichText", props: { body: rich(words) } });
const long = (n: number) => `Paragraph ${n}. ${"Prices are measured every month by surveys of shops across the country. ".repeat(40)}`;

/** A landing page published with one set of blocks, then a draft saved with another. */
async function pageWithDraft(request: APIRequestContext, name: string, published: { title?: string; blocks: unknown[] }, draft: { title?: string; blocks: unknown[] }) {
  const path = `/${name}-${run}`;
  const title = `${name} ${run}`;
  const made = await call(request, "createPage", "landingPage", { title, path });
  const first = { title: published.title ?? title, path, blocks: published.blocks };
  expect((await call(request, "saveDraft", made.id, first)).ok).toBe(true);
  expect((await call(request, "publishEntry", made.id, first)).ok).toBe(true);
  expect((await call(request, "saveDraft", made.id, { title: draft.title ?? title, path, blocks: draft.blocks })).ok).toBe(true);
  return { id: made.id as string, path, title };
}
const changes = (page: Page) => page.getByRole("dialog", { name: /^What changed in/ });
async function openChanges(page: Page, id: string) {
  await page.goto(`/admin/pages/${id}`);
  await page.getByRole("button", { name: "Published · unpublished changes" }).click();
  await expect(changes(page).getByRole("list", { name: "Changes" })).toBeVisible();
}
const side = (page: Page, which: "Published" | "Draft" | string) => page.frameLocator(`iframe[title="${which}, as the site draws it"]`);
/** A block's box in one side's own viewport, as its preview reports it. */
const rectIn = (frame: FrameLocator, block: string) =>
  frame.locator("body").evaluate((_, id) => (window as unknown as { __cmsPreview: { rectOf(id: string): { top: number; height: number } | null } }).__cmsPreview.rectOf(id), block);

test("DIFF-1: a draft's changes are listed in words, from its status: blocks added, removed, moved and changed by name and place, with the words taken out and put in", async ({ page }) => {
  const made = await pageWithDraft(
    page.request,
    "diff-words",
    { title: `Lantern market ${run}`, blocks: [{ id: "hero", type: "Hero", props: { title: "Lantern market", subtitle: "Ten percent off" } }, text("first", "Prices rose in March."), text("second", "Rent stayed the same."), text("third", "Goodbye for now.")] },
    { title: `Lantern market, extended ${run}`, blocks: [{ id: "hero", type: "Hero", props: { title: "Lantern market", subtitle: "Twenty percent off" } }, text("second", "Rent stayed the same."), text("third", "Goodbye for now."), text("fourth", "One more thing.")] },
  );
  await openChanges(page, made.id);
  const dialog = changes(page);
  await expect(dialog.getByText("Changes from what is published to the draft.")).toBeVisible();
  const items = dialog.getByRole("list", { name: "Changes" }).locator(":scope > li");
  await expect(items).toHaveText([
    /^Title\s*Lantern market/,
    /^Changed Hero “Lantern market”\s*1st on the page\s*Subtitle/,
    /^Removed Rich text “Prices rose in March\.”\s*2nd on the page$/,
    /^Added Rich text “One more thing\.”\s*4th on the page$/,
  ]);
  await expect(items.nth(0).locator("ins")).toHaveText(/^Put in: , extended$/);
  await expect(items.nth(1).locator("del")).toHaveText(/Ten/);
  await expect(items.nth(1).locator("ins")).toHaveText(/Twenty/);
  // No ids and no JSON anywhere in the words.
  const words = await dialog.getByRole("region", { name: "What changed, in words" }).innerText();
  expect(words).not.toMatch(/\bhero\b|\bfirst\b|\bfourth\b|[{}]|"type"/);
});

test("DIFF-1: opening a page with unpublished changes and reviewing them writes nothing, so its updated time stays", async ({ page }) => {
  const made = await pageWithDraft(page.request, "diff-untouched", { blocks: [text("first", "Tides rose in May.")] }, { blocks: [text("first", "Tides rose in June.")] });
  const revision = async () => (await call(page.request, "loadPage", made.id)).revision;
  const before = await revision();
  await openChanges(page, made.id);
  await page.keyboard.press("Escape");
  await expect(changes(page)).toBeHidden();
  await page.getByRole("button", { name: "Published · unpublished changes" }).click();
  await expect(changes(page).getByRole("list", { name: "Changes" })).toBeVisible();
  await page.keyboard.press("Escape");
  // Past the autosave's pause.
  await page.waitForTimeout(2500);
  expect(await revision()).toBe(before);
});

test("DIFF-2: the published page and the draft are drawn side by side at one width, the changed blocks outlined in both, and a line of the list brings its block into view in both", async ({ page }) => {
  const blocks = Array.from({ length: 12 }, (_, n) => text(`p${n}`, long(n)));
  const draft = blocks.map((block, n) => (n === 10 ? text("p10", `${long(10)} Revised.`) : block));
  const made = await pageWithDraft(page.request, "diff-side", { blocks }, { blocks: draft });
  const asked: string[] = [];
  page.on("request", (each) => asked.push(new URL(each.url()).pathname));
  await openChanges(page, made.id);
  const before = page.locator('iframe[title="Published, as the site draws it"]');
  const after = page.locator('iframe[title="Draft, as the site draws it"]');
  await expect(side(page, "Published").locator('[data-cms-mark="changed"]')).toHaveCount(1);
  await expect(side(page, "Draft").locator('[data-cms-mark="changed"]')).toHaveCount(1);
  const [one, two] = [(await before.boundingBox())!, (await after.boundingBox())!];
  expect(Math.abs(one.width - two.width)).toBeLessThan(1);
  expect(one.x + one.width).toBeLessThanOrEqual(two.x);
  // The published side is the published version as stored: the public page is never asked for.
  expect(asked).not.toContain(made.path);

  await changes(page).getByRole("button", { name: /^Changed Rich text “Paragraph 10/ }).click();
  await expect.poll(async () => (await rectIn(side(page, "Draft"), "p10"))?.top ?? -1).toBeGreaterThan(0);
  const [shown, there] = [(await rectIn(side(page, "Published"), "p10"))!, (await rectIn(side(page, "Draft"), "p10"))!];
  expect(Math.abs(shown.top - there.top)).toBeLessThan(2);
  expect(there.top).toBeLessThan(await after.evaluate((frame: HTMLIFrameElement) => frame.contentWindow!.innerHeight));
});

test("DIFF-3: where a block was added near the top, the two sides stay level block by block as they scroll", async ({ page }) => {
  const blocks = Array.from({ length: 16 }, (_, n) => text(`p${n}`, long(n)));
  const draft = [blocks[0], { id: "added", type: "Hero", props: { title: "Something new", subtitle: "Added near the top" } }, ...blocks.slice(1)];
  const made = await pageWithDraft(page.request, "diff-level", { blocks }, { blocks: draft });
  await openChanges(page, made.id);
  await expect(side(page, "Draft").locator('[data-cms-mark="added"]')).toHaveCount(1);
  const after = page.locator('iframe[title="Draft, as the site draws it"]');
  const box = (await after.boundingBox())!;
  // Scrolled on the draft's side, by the wheel, a person's way.
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  for (const step of [600, 600, 600]) {
    await page.mouse.wheel(0, step);
    await page.waitForTimeout(150);
    // Every block both have, on screen on both sides, is at the same height on both.
    await expect
      .poll(async () => {
        const gaps: number[] = [];
        for (const id of blocks.map((block) => block.id).slice(1)) {
          const [one, two] = [await rectIn(side(page, "Published"), id), await rectIn(side(page, "Draft"), id)];
          if (one && two && two.top + two.height > 0 && two.top < box.height) gaps.push(Math.abs(one.top - two.top));
        }
        return gaps.length > 0 && Math.max(...gaps) < 2;
      })
      .toBe(true);
  }
});

test("DIFF-4: a slider shows one page, the published one left of a divider and the draft right of it, scrolled together", async ({ page }) => {
  const blocks = Array.from({ length: 12 }, (_, n) => text(`p${n}`, long(n)));
  const made = await pageWithDraft(page.request, "diff-slider", { blocks: [{ id: "hero", type: "Hero", props: { title: "Before", subtitle: "Old look" } }, ...blocks] }, { blocks: [{ id: "hero", type: "Hero", props: { title: "After", subtitle: "New look" } }, ...blocks] });
  await openChanges(page, made.id);
  await changes(page).getByRole("radio", { name: "Slider" }).click();
  const before = page.locator('iframe[title="Published, as the site draws it"]');
  const after = page.locator('iframe[title="Draft, as the site draws it"]');
  await expect.poll(async () => Math.abs((await before.boundingBox())!.x - (await after.boundingBox())!.x)).toBeLessThan(1);
  await changes(page).getByRole("slider", { name: "Divider" }).fill("30");
  await expect(page.locator('.cms-diff-side[data-side="after"]')).toHaveCSS("clip-path", "inset(0px 0px 0px 30%)");
  const box = (await after.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2);
  await page.mouse.wheel(0, 500);
  const scrolled = (frame: typeof before) => frame.evaluate((element: HTMLIFrameElement) => element.contentWindow!.scrollY);
  await expect.poll(async () => (await scrolled(after)) > 0 && (await scrolled(after)) === (await scrolled(before))).toBe(true);
});

test("DIFF-5: an entry with no page to draw gets the list alone, each field's old value and new value", async ({ page }) => {
  // A notice: no other test counts them.
  const data = { title: `Kiosk closed ${run}`, on: "2026-04-01", data: { hours: 4 } };
  const made = await call(page.request, "createEntry", "notice", data);
  expect((await call(page.request, "publishEntry", made.id, data)).ok).toBe(true);
  expect((await call(page.request, "saveDraft", made.id, { title: `Kiosk closed early ${run}`, on: "2026-04-02", data: { hours: 6 } })).ok).toBe(true);
  await page.goto(`/admin/content/notice/${made.id as string}`);
  await page.getByRole("button", { name: "Published · unpublished changes" }).click();
  const dialog = changes(page);
  await expect(dialog.getByRole("list", { name: "Changes" }).locator(":scope > li")).toHaveText([/^Title\s*Kiosk closed\s*Put in: early\s/, /^On\s*Apr 1, 2026\s*→\s*changed to\s*Apr 2, 2026$/, /^Data\s*Changed$/]);
  await expect(dialog.locator("iframe")).toHaveCount(0);
});

test("DIFF-6: a fragment edited apart from the page shows what its draft changes, in words and drawn", async ({ page }) => {
  // A hero at its top: no page the fragment tests list fragments on takes one, so it never shows in their lists.
  const hero = (subtitle: string) => [{ id: "notice-hero", type: "Hero", props: { title: "Free delivery", subtitle } }];
  const data = { name: `Diffed notice ${run}`, blocks: hero("This week only") };
  const made = await call(page.request, "createEntry", "fragment", data);
  try {
    expect((await call(page.request, "publishEntry", made.id, data)).ok).toBe(true);
    expect((await call(page.request, "saveDraft", made.id, { ...data, blocks: hero("All month long") })).ok).toBe(true);
    await page.goto(`/admin/fragments/${made.id as string}`);
    await page.getByRole("button", { name: "Published · unpublished changes" }).click();
    const dialog = changes(page);
    await expect(dialog.getByRole("list", { name: "Changes" }).locator(":scope > li")).toHaveText([/^Changed Hero “Free delivery”\s*1st on the fragment\s*Subtitle\s*Taken out: This week only\s*Put in: All month long$/]);
    await expect(side(page, "Published").getByText("This week only")).toBeVisible();
    await expect(side(page, "Draft").getByText("All month long")).toBeVisible();
  } finally {
    await call(page.request, "deleteEntry", made.id);
  }
});

test("DIFF-7: any two versions are compared, from the history, and the list is shown again when reviewing before publishing", async ({ page, request }) => {
  const made = await pageWithDraft(page.request, "diff-versions", { blocks: [text("only", "Version one words.")] }, { blocks: [text("only", "Version two words.")] });
  const second = { title: made.title, path: made.path, blocks: [text("only", "Version two words.")] };
  expect((await call(page.request, "publishEntry", made.id, second)).ok).toBe(true);
  expect((await call(page.request, "saveDraft", made.id, { ...second, blocks: [text("only", "Version three words.")] })).ok).toBe(true);

  await page.goto(`/admin/content/landingPage/${made.id}`);
  await page.getByRole("button", { name: "See changes in version 2" }).click();
  const dialog = changes(page);
  await expect(dialog.getByText("Changes from version 1 to version 2.")).toBeVisible();
  await expect(dialog.getByRole("list", { name: "Changes" }).locator("del")).toHaveText(/one/);
  await expect(dialog.getByRole("list", { name: "Changes" }).locator("ins")).toHaveText(/two/);
  await dialog.getByLabel("Before").selectOption({ label: "Published" });
  await dialog.getByLabel("After").selectOption({ label: "Draft" });
  await expect(dialog.getByRole("list", { name: "Changes" }).locator("ins")).toHaveText(/three/);
  await dialog.getByRole("button", { name: "Close" }).click();

  // Reviewing before publishing, from the dialog Publish opens: the same list, with Publish beside it.
  await page.goto(`/admin/pages/${made.id}`);
  await page.getByRole("button", { name: "More actions" }).click();
  await page.getByRole("menuitem", { name: "Publish…", exact: true }).click();
  await page.getByRole("dialog", { name: /^Publish “/ }).getByRole("button", { name: "Review changes" }).click();
  await expect(changes(page).getByRole("list", { name: "Changes" }).locator("ins")).toHaveText(/three/);
  await changes(page).getByRole("button", { name: "Publish", exact: true }).click();
  await expect(changes(page)).toHaveCount(0);
  await expect(page.getByText("Published", { exact: true }).first()).toBeVisible();
  await expect.poll(async () => (await request.get(made.path)).text()).toContain("Version three words.");
});

test("DIFF-1 and AUTHOR-2: the diff view loads nothing until it is opened", async ({ page }) => {
  const made = await pageWithDraft(page.request, "diff-lazy", { blocks: [text("only", "Before.")] }, { blocks: [text("only", "After.")] });
  const asked: string[] = [];
  page.on("request", (each) => asked.push(each.url()));
  await page.goto(`/admin/pages/${made.id}`);
  await expect(page.getByRole("button", { name: "Published · unpublished changes" })).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(asked.filter((url) => /entryChanges|DiffView/.test(url))).toEqual([]);
  await page.getByRole("button", { name: "Published · unpublished changes" }).click();
  await expect(changes(page).getByRole("list", { name: "Changes" })).toBeVisible();
  expect(asked.some((url) => url.includes("/admin/api/entryChanges"))).toBe(true);
  expect(asked.some((url) => /DiffView/.test(url))).toBe(true);
});
