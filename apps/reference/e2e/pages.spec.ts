import type { Page } from "@playwright/test";
import { expect, outline, publish, test } from "@cms/e2e";

// These tests make, move, copy and delete pages of their own, one after another.
test.describe.configure({ mode: "serial" });

const row = (page: Page, title: string) => page.getByRole("row").filter({ has: page.getByRole("link", { name: title, exact: true }) });
const saved = (page: Page) => expect(page.locator(".cms-save-state")).toHaveAttribute("data-state", /saved|clean/);

/**
 * The pages this attempt makes. A retry of the chain starts again from the first test, beside what the attempt before
 * left, so each attempt has its own title, search word and addresses.
 */
const ours = () => {
  const retry = test.info().retry;
  const word = ["Spring", "Summer", "Autumn", "Winter"][retry] ?? `Spring${retry}`;
  const sale = retry === 0 ? "/sale" : `/sale-${retry}`;
  return { title: `${word} Sale 2026!`, word: word.toLowerCase(), first: `/${word.toLowerCase()}-sale`, sale, terms: retry === 0 ? "Sale terms" : `Sale terms ${retry}` };
};

test("PLAT-6: a page is made from a type and a template, at an address that follows its title", async ({ page, request }) => {
  await page.goto("/admin");
  await page.getByRole("button", { name: "New page" }).click();
  const dialog = page.getByRole("dialog", { name: "New page" });
  const { title, word, first } = ours();

  // The address follows the title and the type's route, until it is typed over.
  await dialog.getByLabel("Title", { exact: true }).fill(title);
  await expect(dialog.getByLabel("Address", { exact: true })).toHaveValue(`/${word}-sale-2026`);
  await dialog.getByLabel("Type", { exact: true }).selectOption("blogPage");
  await expect(dialog.getByLabel("Address", { exact: true })).toHaveValue(`/blog/${word}-sale-2026`);
  // A type says what else a page of it can't do without, and has its own templates or none.
  await expect(dialog.getByRole("group", { name: "Post" })).toBeVisible();
  await expect(dialog.getByRole("radio")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Create page" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Post: is required");

  await dialog.getByLabel("Type", { exact: true }).selectOption("landingPage");
  await expect(dialog.getByRole("radio")).toHaveCount(2);
  await dialog.getByRole("radio", { name: /Campaign/ }).check();
  // An address that is taken is refused, with the reason.
  await dialog.getByLabel("Address", { exact: true }).fill("/about");
  await dialog.getByRole("button", { name: "Create page" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Path: is the address of another page");
  await dialog.getByLabel("Address", { exact: true }).fill(first);
  await dialog.getByRole("button", { name: "Create page" }).click();

  // It opens in the editor with the template's blocks, each its own to change.
  await expect(page).toHaveURL(/\/admin\/pages\/[\w-]{8,}(\?|$)/);
  await expect(outline(page).getByRole("treeitem")).toHaveText([/Hero/, /Section/, /Rich text/, /Newsletter/]);
  const frame = page.frames().find((candidate) => candidate.url().includes("/admin/preview"))!;
  await expect(frame.getByRole("heading", { level: 1 })).toHaveText("A new campaign");
  await expect(page.locator(".cms-publication")).toHaveText("Draft");
  expect((await request.get(first)).status()).toBe(404);
  await publish(page);
  await expect(page.locator(".cms-publication")).toHaveText("Published");
  expect(await (await request.get(first)).text()).toContain("A new campaign");
});

test("PLAT-6: moving a published page leaves a redirect from where it was", async ({ page, request }) => {
  const { title, first, sale } = ours();
  await page.goto("/admin");
  await row(page, title).getByRole("link").click();
  await expect(outline(page).getByRole("treeitem").first()).toBeVisible();
  await page.getByRole("tab", { name: "Page" }).click();
  const panel = page.getByRole("complementary", { name: "Properties" });

  // A draft move changes nothing for visitors.
  await panel.getByLabel("Path", { exact: true }).fill(sale);
  await saved(page);
  expect((await request.get(first, { maxRedirects: 0 })).status()).toBe(200);
  expect((await request.get(sale)).status()).toBe(404);

  await publish(page);
  await expect(page.locator(".cms-publication")).toHaveText("Published");
  const old = await request.get(`${first}?utm_source=mail`, { maxRedirects: 0 });
  expect(old.status()).toBe(301);
  expect(old.headers().location).toBe(`${sale}?utm_source=mail`);
  expect(await (await request.get(first)).text()).toContain("A new campaign");

  // Another page's address is not available, published or not.
  await panel.getByLabel("Path", { exact: true }).fill("/about");
  await expect(page.locator(".cms-save-state")).toHaveAttribute("data-state", "failed");
  await expect(page.getByRole("list", { name: "Problems" })).toContainText("is the address of another page");
  // Nothing was saved, so there is nothing to discard: putting the address back is all it takes.
  await panel.getByLabel("Path", { exact: true }).fill(sale);
  await saved(page);
  await expect(page.getByRole("list", { name: "Problems" })).toHaveCount(0);
});

test("PLAT-6: pages are listed as the site's tree, filtered by type and searched, and can be copied", async ({ page }) => {
  const { title, word, sale, terms } = ours();
  await page.goto("/admin");
  await expect(row(page, "About")).toBeVisible();
  const count = page.locator(".cms-pager").getByRole("status");
  const total = Number(/of (\d+)$/.exec((await count.textContent()) ?? "")?.[1]);

  // The copy is a draft beside the original, with an address of its own.
  await row(page, title).getByRole("button", { name: `Actions for ${title}` }).click();
  await page.getByRole("menuitem", { name: "Duplicate" }).click();
  await expect(row(page, `${title} (copy)`)).toContainText(`${sale}-copy`);
  await expect(row(page, `${title} (copy)`)).toContainText("Draft");
  // Other tests add pages of their own at the same time, so the count is at least one more, not exactly.
  const counted = async () => Number(/of (\d+)$/.exec((await count.textContent()) ?? "")?.[1]);
  await expect.poll(counted).toBeGreaterThanOrEqual(total + 1);

  await page.getByRole("searchbox", { name: "Search pages" }).fill(word);
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await expect(count).toHaveText("1–2 of 2");
  await page.getByRole("searchbox", { name: "Search pages" }).fill("/blog/");
  await expect(page.locator("tbody tr").first()).toContainText("/blog/");
  await page.getByRole("searchbox", { name: "Search pages" }).fill("");
  await page.getByRole("combobox", { name: "Page type" }).selectOption("productPage");
  await expect(page.locator("tbody tr")).toHaveText([/Mug.*\/products\/mug.*Product page/]);
  await page.getByRole("combobox", { name: "Page type" }).selectOption("");

  // A page whose address continues another page's is shown under it.
  await page.getByRole("button", { name: "New page" }).click();
  const dialog = page.getByRole("dialog", { name: "New page" });
  await dialog.getByLabel("Title", { exact: true }).fill(terms);
  await dialog.getByLabel("Address", { exact: true }).fill(`${sale}/terms`);
  await dialog.getByRole("button", { name: "Create page" }).click();
  await expect(page).toHaveURL(/\/admin\/pages\//);
  // A blank page has nothing in its outline yet.
  await expect(page.locator(".cms-publication")).toHaveText("Draft");
  await page.goto("/admin");
  await expect(row(page, terms)).toHaveAttribute("data-depth", "1");
  await expect(row(page, title)).toHaveAttribute("data-depth", "0");
  const order = await page.locator("tbody tr td:nth-child(3)").allTextContents();
  expect(order.indexOf(`${sale}/terms`)).toBe(order.indexOf(sale) + 1);
});

test("PLAT-6: deleting a page says what links to it, and is refused while anything does", async ({ page, request }) => {
  const { title: saleTitle, first, sale, terms } = ours();
  await page.goto("/admin");
  const dialog = page.getByRole("dialog");

  // The shop is linked to from a blog page's button and from a post's text.
  await row(page, "Shop").getByRole("button", { name: "Actions for Shop" }).click();
  await page.getByRole("menuitem", { name: "Delete…" }).click();
  await expect(dialog.getByRole("list", { name: "Referenced by" }).getByRole("listitem")).toHaveText([
    // A link inside a fragment is a reference like any other.
    "Shop badge · Fragment › a block",
    /^lab · Menu › Items \d › To$/,
    "main · Menu › Items 2 › To",
    "Hello, structured content · Blog page › a block",
    "Hello, structured content · Blog post › Body",
  ]);
  await expect(dialog.getByRole("button", { name: "Delete page" })).toBeDisabled();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(row(page, "Shop")).toBeVisible();

  // Pages nothing links to go, from the list or from the editor, and their addresses with them.
  for (const title of [terms, `${saleTitle} (copy)`]) {
    await row(page, title).getByRole("button", { name: `Actions for ${title}` }).click();
    await page.getByRole("menuitem", { name: "Delete…" }).click();
    await expect(dialog).toContainText("Nothing links to this page.");
    await dialog.getByRole("button", { name: "Delete page" }).click();
    await expect(row(page, title)).toHaveCount(0);
  }
  await row(page, saleTitle).getByRole("link").click();
  await expect(outline(page).getByRole("treeitem").first()).toBeVisible();
  await page.getByRole("button", { name: "More actions" }).click();
  await page.getByRole("menuitem", { name: "Delete page…" }).click();
  await expect(dialog).toContainText(`Another address leads to this page: ${first}. Deleting the page removes that redirect too.`);
  await dialog.getByRole("button", { name: "Delete page" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(row(page, saleTitle)).toHaveCount(0);
  expect((await request.get(sale)).status()).toBe(404);
  // The redirect went with the page it led to.
  expect((await request.get(first, { maxRedirects: 0 })).status()).toBe(404);
});

test("PLAT-6: a page asked for with a closing slash is sent to its path with its query; the home page, the editor and other sites are left alone", async ({ request }) => {
  const slashed = await request.get("/about/?ref=mail", { maxRedirects: 0 });
  expect(slashed.status()).toBe(301);
  expect(slashed.headers().location).toBe("/about?ref=mail");
  expect((await request.get("/about")).status()).toBe(200);
  expect((await request.get("/about/")).status()).toBe(200);
  expect((await request.get("/about//", { maxRedirects: 0 })).headers().location).toBe("/about");
  // An address that would name another site stays on this one.
  const base = test.info().project.use.baseURL!.replace(/\/+$/, "");
  expect((await request.get(`${base}//elsewhere.example/`, { maxRedirects: 0 })).headers().location).toBe("/elsewhere.example");
  expect((await request.get("/", { maxRedirects: 0 })).status()).toBe(200);
  expect((await request.get("/admin/", { maxRedirects: 0 })).status()).not.toBe(301);
});
