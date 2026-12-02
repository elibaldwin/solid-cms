import type { Page } from "@playwright/test";
import { expect, test } from "@cms/e2e";
import { headerDeps } from "./pages";

// The second test changes a menu of its own ("lab"), which only "/menu-lab" shows.
test.describe.configure({ mode: "serial" });

const rows = (page: Page) => page.locator(".cms-list-input").first().locator("> .cms-list-item");
const handle = (page: Page, position: number) => page.getByRole("button", { name: `Move items ${position}`, exact: true });
const topLabels = (page: Page) => rows(page).evaluateAll((items) => items.map((item) => (item.querySelector("input") as HTMLInputElement).value));

test("PLAT-7: the site's header is a menu kept as content, nested, with links that are references", async ({ page, request }) => {
  await page.goto("/about");
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.locator(":scope > ul > li > a")).toHaveText(["About", "Shop", "Tabs", "Blog", "Docs"]);
  await expect(nav.locator(":scope > ul > li", { hasText: "Shop" }).locator("ul a")).toHaveText(["Mug"]);
  // A link to a page is that page's address now; a web address is itself.
  await expect(nav.getByRole("link", { name: "Mug" })).toHaveAttribute("href", "/products/mug");
  await expect(nav.getByRole("link", { name: "Docs" })).toHaveAttribute("href", "https://example.com/docs");
  // So every page depends on the menu and on the pages it names.
  const tags = ((await request.get("/about")).headers()["cache-tag"] ?? "").split(",");
  expect(tags).toEqual(expect.arrayContaining(headerDeps));
});

test("PLAT-7: a menu is a list that is reordered by dragging or from the keyboard, nested, and protects the pages it links to", async ({ page, request }) => {
  // Tall enough to hold the whole list: a drag doesn't scroll the page.
  await page.setViewportSize({ width: 1280, height: 1500 });
  await page.goto("/admin/content/menu");
  await page.getByRole("link", { name: "lab", exact: true }).click();
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("lab");
  await expect.poll(() => topLabels(page)).toEqual(["About", "Shop", "Tabs"]);

  // Dragging a row by its handle: the last one to the top.
  await handle(page, 3).dragTo(handle(page, 1), { targetPosition: { x: 4, y: 2 } });
  await expect.poll(() => topLabels(page)).toEqual(["Tabs", "About", "Shop"]);
  // From the keyboard, with the focus following the row.
  await handle(page, 1).focus();
  await page.keyboard.press("ArrowDown");
  await expect.poll(() => topLabels(page)).toEqual(["About", "Tabs", "Shop"]);
  await expect(handle(page, 2)).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowUp");
  await expect.poll(() => topLabels(page)).toEqual(["About", "Tabs", "Shop"]);

  // A new item that links to a page, with an item under it that links elsewhere.
  await page.getByRole("button", { name: "Add to items" }).click();
  const added = rows(page).nth(3);
  await added.getByLabel("Label", { exact: true }).fill("Journal");
  await added.getByLabel("To type", { exact: true }).selectOption("internal");
  await added.getByRole("button", { name: "Choose…" }).click();
  await added.getByRole("searchbox").fill("journal");
  await added.getByRole("option", { name: /Journal/ }).click();
  await added.getByRole("button", { name: "Add to under it" }).click();
  const under = added.locator(".cms-list-input > .cms-list-item").first();
  await under.getByLabel("Label", { exact: true }).fill("Archive");
  await under.getByLabel("To address", { exact: true }).fill("https://example.com/archive");
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Saved");
  await expect(page.locator(".cms-publication")).toHaveText("Published");

  // The page that shows this menu has it in its new order, each link at its page's address.
  const html = await (await request.get("/menu-lab")).text();
  const shown = (/<nav aria-label="lab">([\s\S]*?)<\/nav>/.exec(html)?.[1] ?? "").replace(/<!--.*?-->/g, "");
  expect(shown).toBe(
    '<ul><li><a href="/about">About</a></li><li><a href="/tabs">Tabs</a></li><li><a href="/shop">Shop</a></li><li><a href="/journal">Journal</a><ul><li><a href="https://example.com/archive">Archive</a></li></ul></li></ul>',
  );

  // A page a menu links to says so, and can't be deleted from under it.
  await page.goto("/admin");
  await page.getByRole("button", { name: "Actions for Journal" }).click();
  await page.getByRole("menuitem", { name: "Delete…" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("list", { name: "Referenced by" })).toContainText("lab · Menu › Items 4 › To");
  await expect(dialog.getByRole("button", { name: "Delete page" })).toBeDisabled();
});
