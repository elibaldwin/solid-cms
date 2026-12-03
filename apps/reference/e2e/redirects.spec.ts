import { expect, test } from "@cms/e2e";

// These tests add and remove redirects of their own, one after another.
test.describe.configure({ mode: "serial" });

const addRedirect = async (page: import("@playwright/test").Page, from: string, to?: string) => {
  const dialog = page.getByRole("dialog", { name: "Add a redirect" });
  await dialog.getByLabel("From", { exact: true }).fill(from);
  if (to !== undefined) await dialog.getByLabel("To", { exact: true }).fill(to);
  await dialog.getByRole("button", { name: "Add redirect" }).click();
  return dialog;
};

test("REDIR-2: the Redirects screen lists redirects, searches them, adds one and removes one", async ({ page, request }) => {
  await page.goto("/admin");
  await page.getByRole("navigation", { name: "Content" }).getByRole("link", { name: "Redirects" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Redirects" })).toBeVisible();

  await page.getByRole("button", { name: "Add redirect" }).click();
  let dialog = await addRedirect(page, "/redir-old-about", "/about");
  await expect(dialog).toBeHidden();
  const row = (path: string) => page.getByRole("row").filter({ has: page.getByRole("cell", { name: path, exact: true }) });
  await expect(row("/redir-old-about")).toContainText("About");
  await expect(row("/redir-old-about")).toContainText("admin");

  await page.getByRole("button", { name: "Add redirect" }).click();
  dialog = await addRedirect(page, "/redir-elsewhere", "https://example.org/landing");
  await expect(row("/redir-elsewhere")).toContainText("https://example.org/landing");

  // One that can't work is refused, with why.
  await page.getByRole("button", { name: "Add redirect" }).click();
  dialog = await addRedirect(page, "/about", "/shop");
  await expect(dialog.getByRole("alert")).toContainText("Couldn't add the redirect");
  await expect(dialog.getByRole("alert")).toContainText("/about is the address of a published page");
  await dialog.getByRole("button", { name: "Cancel" }).click();

  await page.getByRole("searchbox", { name: "Search redirects" }).fill("elsewhere");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect((await request.get("/redir-elsewhere", { maxRedirects: 0 })).headers().location).toBe("https://example.org/landing");
  await row("/redir-elsewhere").getByRole("button", { name: "Remove the redirect from /redir-elsewhere" }).click();
  await page.getByRole("dialog", { name: "Remove the redirect from /redir-elsewhere?" }).getByRole("button", { name: "Remove redirect" }).click();
  await expect(page.getByText("Redirect removed")).toBeVisible();
  await expect(page.locator("tbody tr")).toHaveText([/No redirects match/]);
  expect((await request.get("/redir-elsewhere", { maxRedirects: 0 })).status()).toBe(404);
});

test("REDIR-2 and ABOUT-4: a page's About screen lists the other addresses that lead to it, and adds one there", async ({ page, request }) => {
  await page.goto("/admin");
  await page.getByRole("row").filter({ has: page.getByRole("link", { name: "About", exact: true }) }).getByRole("link").click();
  await page.getByRole("button", { name: "About this page" }).click();
  const panel = page.locator(".cms-about");
  const leading = panel.getByRole("list", { name: "Addresses that lead here" });
  await expect(leading).toContainText("/redir-old-about");

  await panel.getByRole("button", { name: "Add an address" }).click();
  await addRedirect(page, "/redir-about-too/");
  await expect(leading.getByRole("listitem")).toHaveText([/\/redir-about-too/, /\/redir-old-about/]);
  const answer = await request.get("/redir-about-too", { maxRedirects: 0 });
  expect(answer.status()).toBe(301);
  expect(answer.headers().location).toBe("/about");
});

test("REDIR-4: the site answers a redirect in one step, with or without a closing slash, with the request's query, and makes up none to another site", async ({ page, request }) => {
  // A redirect added to another redirect is stored as its end.
  await page.goto("/admin/redirects");
  await page.getByRole("button", { name: "Add redirect" }).click();
  await addRedirect(page, "/redir-chain", "/redir-old-about?from=chain");
  await expect(page.getByRole("row").filter({ hasText: "/redir-chain" })).toContainText("/about?from=chain");

  for (const [asked, location] of [
    ["/redir-old-about", "/about"],
    ["/redir-old-about?utm_source=mail", "/about?utm_source=mail"],
    ["/redir-old-about/?utm_source=mail", "/about?utm_source=mail"],
    ["/redir-old-about//", "/about"],
    ["/redir-chain/?utm_source=mail", "/about?from=chain&utm_source=mail"],
  ] as const) {
    const answer = await request.get(asked, { maxRedirects: 0 });
    expect(answer.status(), asked).toBe(301);
    expect(answer.headers().location, asked).toBe(location);
    // The end is the page itself: no second hop.
    expect((await request.get(location, { maxRedirects: 0 })).status(), location).toBe(200);
  }

  const base = test.info().project.use.baseURL!.replace(/\/+$/, "");
  for (const asked of ["//evil.example", "/%2F%2Fevil.example", "/%5Cevil.example", "/redir-old-about%2F..%2F%2Fevil.example"]) {
    const answer = await request.get(`${base}${asked}`, { maxRedirects: 0 });
    expect(answer.status(), asked).toBe(404);
  }
  const answer = await request.get("/redir-old-about?next=//evil.example", { maxRedirects: 0 });
  expect(new URL(answer.headers().location!, base).origin).toBe(new URL(base).origin);
});

test("REDIR-2: someone who may not publish sees the redirects, and can't add or remove one", async ({ browser }) => {
  const context = await browser.newContext();
  await context.request.post("/admin/login", { form: { username: "editor", password: "editor" } });
  const page = await context.newPage();
  await page.goto("/admin/redirects");
  await expect(page.getByRole("row").filter({ hasText: "/redir-old-about" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add redirect" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Remove the redirect/ })).toHaveCount(0);
  const refused = await context.request.post("/admin/api/addRedirect", { headers: { "x-cms-editor": "1" }, data: { args: ["/redir-by-editor", "/about"] } });
  expect(await refused.json()).toMatchObject({ value: { ok: false } });
  await context.close();
});
