import { execFileSync } from "node:child_process";
import { e2eDatabase, expect, openEditor, outline, test } from "@cms/e2e";

// REDIR-7: a link to a redirected path is drawn to where the redirect ends. The stored link stays as it is, and the
// redirect still answers it.
test.describe.configure({ mode: "serial" });

test.describe("drawn to the end", () => {
  test.use({ javaScriptEnabled: true });
  test("REDIR-7: once a redirect is added, a cached page's links to its path are drawn to its end, and the redirect still answers them", { tag: "@smoke" }, async ({ page, request }, testInfo) => {
    execFileSync("bun", ["e2e/redirects-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
    const text = (where: import("@playwright/test").Page) => where.getByRole("link", { name: "the spring tides" });
    const button = (where: import("@playwright/test").Page) => where.getByRole("link", { name: "Read the old tides" });

    // Drawn, and cached, before the redirect exists.
    await page.goto("/harbor/moorings");
    await expect(text(page)).toHaveAttribute("href", "/harbor/old-tides?week=2#map");
    await expect(button(page)).toHaveAttribute("href", "/harbor/old-tides");

    await page.goto("/admin");
    await page.getByRole("navigation", { name: "Content" }).getByRole("link", { name: "Redirects" }).click();
    await page.getByRole("button", { name: "Add redirect" }).click();
    const dialog = page.getByRole("dialog", { name: "Add a redirect" });
    await dialog.getByLabel("From", { exact: true }).fill("/harbor/old-tides");
    await dialog.getByLabel("To", { exact: true }).fill("/harbor/tide-tables");
    await dialog.getByRole("button", { name: "Add redirect" }).click();
    await expect(dialog).toBeHidden();

    await page.goto("/harbor/moorings");
    await expect(text(page)).toHaveAttribute("href", "/harbor/tide-tables?week=2#map");
    await expect(button(page)).toHaveAttribute("href", "/harbor/tide-tables");
    const answer = await request.get("/harbor/old-tides", { maxRedirects: 0 });
    expect(answer.status()).toBe(301);
    expect(answer.headers().location).toBe("/harbor/tide-tables");

    // The editor shows and keeps the link as it is stored.
    await openEditor(page, `w${"2".padStart(31, "0")}`);
    await outline(page).getByRole("treeitem", { name: /Button/ }).first().click();
    await expect(page.getByRole("textbox", { name: "Url", exact: true })).toHaveValue("/harbor/old-tides");
  });
});
