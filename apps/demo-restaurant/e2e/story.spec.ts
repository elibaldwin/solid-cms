import type { APIRequestContext, Locator } from "@playwright/test";
import { expect, openEditor, outline, publish, showInsert, test } from "@cms/e2e";

// The restaurant's region stories: its header and footer edited from a page.
test.use({ colorScheme: null });
// REGION-3 and REGION-4 (the editor's side): the site header and footer are regions, each one component, selected
// from any page. The header is published here, and every page draws it, so these run with the stories.
test("REGION-3: one click on the site header in a page's preview selects it, with its fields, its own history and its own Publish; a click on the page goes back to the page as it was", async ({ page, request }) => {
  test.setTimeout(120_000);
  const frame = await openEditor(page, "page-home", { fresh: true });
  const tree = outline(page);
  const header = page.getByRole("button", { name: /^Site header, on every page/ });
  const footer = page.getByRole("button", { name: /^Site footer, on every page/ });
  // The regions are rows above and below the page's blocks, not blocks of the page.
  const top = async (locator: Locator) => (await locator.boundingBox())!.y;
  expect(await top(header)).toBeLessThan(await top(tree));
  expect(await top(footer)).toBeGreaterThan(await top(tree));

  // The page has history of its own, and a selection.
  const blocks = await tree.getByRole("treeitem").count();
  await tree.getByRole("treeitem").first().click();
  await page.keyboard.press("ControlOrMeta+d");
  await expect(tree.getByRole("treeitem")).not.toHaveCount(blocks);

  // One click on the header selects it: its label, where it stands, its own Publish and its fields, and nothing a block of a page has.
  const book = frame.locator("header.salt-header .cms-button");
  await book.click();
  const region = page.getByRole("region", { name: "Site header, on every page" });
  await expect(region.getByRole("heading", { name: "Site header · every page" })).toBeVisible();
  await expect(header).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("tab", { name: "Style" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /is a parameter/ })).toHaveCount(0);
  await expect(region.getByRole("group", { name: "Menus", exact: true }).getByRole("textbox", { name: /^Label/ })).toHaveValue("Menus");
  const label = region.getByRole("group", { name: "Booking button" }).getByLabel("Label", { exact: true });
  await expect(label).toHaveValue("Book a table");
  await label.fill("Book with us");
  await expect(book).toHaveText("Book with us");
  // Unpublished, said on its outline row and on the canvas.
  await expect(page.getByRole("button", { name: "Site header, on every page, unpublished changes" })).toBeVisible();
  await expect(frame.locator('[data-cms-overlay-label="fragment"]')).toContainText("Site header · every page · unpublished");
  // Undo is the region's while it is selected: the page's duplicate stays.
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(book).toHaveText("Book a table");
  await page.getByRole("button", { name: "Redo" }).click();
  await expect(book).toHaveText("Book with us");
  await expect(tree.getByRole("treeitem")).not.toHaveCount(blocks);
  // Its Publish publishes the region, on every page.
  await publish(page, "Publish site header");
  await expect.poll(async () => (await request.get("/our-story")).text()).toContain("Book with us<");
  await expect(page.getByRole("button", { name: "Site header, on every page" })).toBeVisible();
  // A change left as a draft shows here, marked, and stays out of the page's publish.
  await label.fill("Book with us tonight");
  await expect(book).toHaveText("Book with us tonight");

  // A click on the page goes back to it, at the block clicked, with its own history.
  await frame.locator("main h1").first().click();
  await expect(region).toHaveCount(0);
  await expect(header).toHaveAttribute("aria-pressed", "false");
  await expect(tree.getByRole("treeitem", { selected: true })).toHaveCount(1);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(tree.getByRole("treeitem")).toHaveCount(blocks);
  await expect(book).toHaveText("Book with us tonight");
  await publish(page);
  await expect(page.getByRole("status")).toHaveText("Saved");
  await expect(page.locator(".cms-publication")).toHaveText("Published");
  const home = await (await request.get("/")).text();
  expect(home).toContain("Book with us<");
  expect(home).not.toContain("Book with us tonight");

  // Escape, from the region, goes back to the page too.
  await header.click();
  await expect(region).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(region).toHaveCount(0);
});

test("REGION-4: the palette, the Layout item and a region's own address open a page with the region selected; a component region is no fragment anywhere", async ({ page }) => {
  test.setTimeout(90_000);
  const selected = (name: string) => page.getByRole("region", { name: `${name}, on every page` });
  // Not among the fragments.
  await openEditor(page, "page-story");
  await page.goto("/admin/content/fragment");
  await expect(page.locator(".cms-table")).toBeVisible();
  await expect(page.locator("[data-region]")).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Site (header|footer)/ })).toHaveCount(0);
  // Its own address leads to the page last opened, with it selected.
  await page.goto("/admin/fragments/region-footer");
  await expect(page).toHaveURL(/\/admin\/pages\/page-story(\?(?!.*region=)|$)/);
  await expect(selected("Site footer")).toBeVisible();
  // The Layout item in the navigation, and the palette away from a page's editor.
  await page.goto("/admin");
  await page.getByRole("navigation", { name: "Content" }).getByRole("link", { name: "Layout" }).click();
  await expect(page).toHaveURL(/\/admin\/pages\/page-story(\?(?!.*region=)|$)/);
  await expect(selected("Site header")).toBeVisible();
  await page.goto("/admin");
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Search commands" }).fill("edit site footer");
  await page.getByRole("option", { name: /Edit site footer/ }).click();
  await expect(selected("Site footer")).toBeVisible();
  // In a page's editor the palette selects it where it is, and it is nothing to insert.
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox", { name: "Search commands" }).fill("edit site header");
  await page.getByRole("option", { name: /Edit site header/ }).click();
  await expect(selected("Site header")).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/pages\/page-story(\?(?!.*region=)|$)/);
  const insert = await showInsert(page);
  // A search lists fragments whether their section is folded or not (INSERT-5).
  await insert.getByRole("searchbox", { name: "Search blocks" }).fill("Site");
  await expect(insert.getByRole("button", { name: /^Add fragment Site/ })).toHaveCount(0);
  const refused = await page.request.post("/admin/api/deleteEntry", { headers: { "x-cms-editor": "1" }, data: { args: ["region-header"] } });
  expect(refused.status()).toBe(409);
});

// DIFF-6 in a demo: the site footer, a layout region edited apart from any page, shows what its draft changes from
// its own status, in words and drawn. The draft is the test's own, and is discarded after.
const call = async (request: APIRequestContext, name: string, ...args: unknown[]) => {
  const response = await request.post(`/admin/api/${name}`, { headers: { "x-cms-editor": "1" }, data: { args } });
  expect(response.ok(), `${name}: ${await response.text()}`).toBe(true);
  return ((await response.json()) as { value: Record<string, unknown> | null }).value;
};

test("DIFF-6: the site footer's draft is compared with what is published, from the footer's own status, in words and drawn", async ({ page }) => {
  const id = "region-footer";
  const entry = (await call(page.request, "loadEntry", id)) as { data: { blocks: { props: Record<string, unknown> }[] } };
  const [footer, ...rest] = entry.data.blocks;
  const note = `${String(footer!.props.note ?? "")} Closed on Mondays.`.trim();
  expect((await call(page.request, "saveDraft", id, { ...entry.data, blocks: [{ ...footer!, props: { ...footer!.props, note } }, ...rest] }))?.ok).toBe(true);
  try {
    await page.goto("/admin/pages/page-home");
    await page.getByRole("button", { name: /^Site footer, on every page/ }).click();
    const inspector = page.getByRole("region", { name: "Site footer, on every page" });
    await inspector.getByRole("button", { name: "Published · unpublished changes" }).click();
    const dialog = page.getByRole("dialog", { name: /^What changed in/ });
    await expect(dialog.getByRole("list", { name: "Changes" }).locator(":scope > li")).toHaveText([/^Changed Site footer[\s\S]*1st on the site footer\s*Note[\s\S]*Put in: [\s\S]*Closed on Mondays\.$/]);
    await expect(dialog.frameLocator('iframe[title="Published, as the site draws it"]').getByText("Closed on Mondays.")).toHaveCount(0);
    await expect(dialog.frameLocator('iframe[title="Draft, as the site draws it"]').getByText("Closed on Mondays.")).toBeVisible();
    await expect(dialog.frameLocator('iframe[title="Draft, as the site draws it"]').locator('[data-cms-mark="changed"]')).toHaveCount(1);
  } finally {
    await call(page.request, "discardDraft", id);
  }
});
