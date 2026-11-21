import { expect, test } from "@cms/e2e";

test("EXT-4: the editor needs a sign-in, and the sign-in form works without JavaScript", { tag: "@smoke" }, async ({ browser }, testInfo) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();

  await page.goto("/admin/pages/page-sandbox");
  await expect(page).toHaveURL(/\/admin\/login$/);
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  // The dev server adds its own client script to every document. The built page loads none: its one inline script puts
  // the editor's theme on the document before it paints (NAV-3), and the form works without it, as here.
  if (testInfo.project.name === "prod") {
    expect(await page.locator("script[src]").count()).toBe(0);
    expect(await page.locator("script:not([src])").evaluateAll((scripts) => scripts.map((script) => script.textContent?.includes("data-cms-theme")))).toEqual([true]);
  }

  await page.getByLabel("Username").fill("admin");
  await page.getByLabel("Password").fill("wrong");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert")).toHaveText("Wrong username or password.");

  await page.getByLabel("Username").fill("admin");
  await page.getByLabel("Password").fill("admin");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin$/);

  await page.goto("/admin/logout");
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login$/);
  await context.close();
});

test("EXT-4: nothing behind the editor answers a caller with no session", async ({ request }) => {
  // The anonymous request fixture can load public pages, and nothing behind the editor. Every editor call is checked
  // the same way in every app, by the shared ACCESS-2 spec.
  expect((await request.get("/about")).status()).toBe(200);
  const editor = await request.get("/admin", { maxRedirects: 0 });
  expect(editor.status()).toBe(303);
  expect(editor.headers().location).toBe("/admin/login");
  expect((await request.post("/admin/api/listPages", { headers: { "x-cms-editor": "1" }, data: { args: [] } })).status()).toBe(401);
});

test("EXT-4: access rules decide what a signed-in user may do", async ({ browser }) => {
  const context = await browser.newContext();
  await context.request.post("/admin/login", { form: { username: "editor", password: "editor" } });
  const page = await context.newPage();

  // An editor may create and save...
  await page.goto("/admin/content/author/new");
  await page.getByLabel("Name", { exact: true }).fill("Edited by an editor");
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page.getByRole("heading", { name: "Edit author" })).toBeVisible();
  await page.getByLabel("Bio", { exact: true }).fill("Saved.");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved");

  // ...but publishing is for admins, by the rule in cms.config.ts.
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Not saved");
  await expect(page.getByRole("list", { name: "Problems" })).toContainText("Not allowed to publish author");
  await context.close();
});
