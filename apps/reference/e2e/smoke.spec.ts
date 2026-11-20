import { expect, test } from "@cms/e2e";
import { pages } from "./pages";

// The seeded pages. The sandbox is the editor specs' own page to change, so it isn't read here (TEST-7).
for (const { path, name } of pages) {
  test(`RENDER-6 ${name}: renders with a clean console`, { tag: "@site" }, async ({ page }) => {
    await page.goto(path, { waitUntil: "networkidle" });
    await expect(page.locator("main")).not.toBeEmpty();
  });
}

test("home: accordion and newsletter islands respond", { tag: "@site" }, async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const question = page.getByRole("button", { name: "Is it fast?" });
  await expect(page.getByText("Only interactive blocks hydrate.")).toBeHidden();
  await question.click();
  await expect(page.getByText("Only interactive blocks hydrate.")).toBeVisible();
  await expect(question).toHaveAttribute("aria-expanded", "true");

  await page.getByLabel("Email").fill("ada@example.com");
  await page.getByRole("button", { name: "Subscribe" }).click();
  await expect(page.getByRole("status")).toHaveText("Thanks, ada@example.com!");
});

test("shop: carousel island responds", { tag: "@site" }, async ({ page }) => {
  await page.goto("/shop", { waitUntil: "networkidle" });
  const current = page.getByRole("group", { name: "Featured products" }).locator("output");
  await expect(current).toHaveText("Mug — $12.00");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(current).toHaveText("Tote — $18.50");
  await page.getByRole("button", { name: "Previous" }).click();
  await page.getByRole("button", { name: "Previous" }).click();
  await expect(current).toHaveText("Cap — $22.00");
});

test("tabs: static children of an island stay server HTML and nested islands hydrate", { tag: "@site" }, async ({ page }) => {
  await page.goto("/tabs", { waitUntil: "networkidle" });
  const story = page.getByText("Static content inside an interactive block.");
  const before = await story.elementHandle();
  await expect(story).toBeVisible();

  await page.getByRole("tab", { name: "Product" }).click();
  await expect(story).toBeHidden();
  await expect(page.getByRole("tabpanel").getByRole("heading", { name: "Mug" })).toBeVisible();

  await page.getByRole("tab", { name: "Nested" }).click();
  const inner = page.getByRole("button", { name: "Inner island" });
  await inner.click();
  await expect(page.getByText("Hydrated on its own.")).toBeVisible();
  await expect(inner).toHaveAttribute("data-clicks", "1");

  await page.getByRole("tab", { name: "Story" }).click();
  await expect(story).toBeVisible();
  expect(await story.evaluate((node, original) => node === original, before)).toBe(true);
  expect(await page.locator("[role=tabpanel] :not([_hk])").count()).toBeGreaterThan(0);
});

test("tabs: a multi-root island updates in place between its static siblings", { tag: "@site" }, async ({ page }) => {
  await page.goto("/tabs", { waitUntil: "networkidle" });
  const more = page.getByRole("button", { name: "More" });
  await more.click();
  await expect(more).toHaveAttribute("data-clicks", "1");
  const order = () =>
    page.locator("main").evaluate((main) =>
      [...main.children].filter((el) => el.tagName !== "SCRIPT").map((el) => el.textContent?.slice(0, 12)),
    );
  expect((await order()).slice(-3)).toEqual(["More", "Revealed bet", "A static blo"]);
  await more.click();
  await expect(page.getByText("Revealed between its siblings.")).toHaveCount(0);
  await more.click();
  expect((await order()).slice(-3)).toEqual(["More", "Revealed bet", "A static blo"]);
  await expect(more).toHaveAttribute("data-clicks", "3");
});
