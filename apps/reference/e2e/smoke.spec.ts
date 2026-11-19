import { expect, test } from "./fixtures";

test("the page is server-rendered and hydrates", async ({ page, request }) => {
  const html = await (await request.get("/")).text();
  expect(html).toContain("<h1>cms reference</h1>");

  await page.goto("/");
  const button = page.getByRole("button");
  await expect(async () => {
    await button.click();
    await expect(button).not.toHaveText("Clicked 0 times", { timeout: 250 });
  }).toPass();
});
