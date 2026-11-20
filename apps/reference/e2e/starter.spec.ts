import type { Page } from "@playwright/test";
import { expect, openEditor, outlineRow, showInsert, showOutline, test } from "@cms/e2e";

// The editor test changes a page of its own ("/starter-lab"); the others only read "/starter".
test.describe.configure({ mode: "serial" });

const tops = (page: Page) => page.locator(".cms-columns > .cms-stack").evaluateAll((columns) => columns.map((column) => Math.round(column.getBoundingClientRect().top)));

test("PLAT-5: a page of starter blocks is laid out from the site's tokens, and responds without a media query or a script", { tag: "@site" }, async ({ page, request }) => {
  expect(await (await request.get("/starter")).text()).not.toContain("<script");

  await page.setViewportSize({ width: 1200, height: 900 });
  await page.goto("/starter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Built from starter blocks");
  // Three columns side by side, with the gaps the blocks' props chose from the spacing scale.
  expect(new Set(await tops(page)).size).toBe(1);
  await expect(page.locator(".cms-columns")).toHaveCSS("column-gap", "24px");
  await expect(page.locator(".cms-columns > .cms-stack").first()).toHaveCSS("row-gap", "8px");
  await expect(page.locator(".cms-spacer")).toHaveCSS("height", "32px");
  await expect(page.locator("hr.cms-divider")).toHaveCSS("border-top-width", "1px");

  // Narrower than three columns of the least width, there are fewer; on a phone, one.
  await page.setViewportSize({ width: 560, height: 900 });
  expect(new Set(await tops(page)).size).toBe(2);
  await page.setViewportSize({ width: 380, height: 900 });
  expect(new Set(await tops(page)).size).toBe(3);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("PLAT-5: the form posts to the handler the site registered and shows its thanks, with no script on the page", { tag: "@site" }, async ({ page }) => {
  await page.goto("/starter");
  const thanks = page.locator("#form-contact-sent");
  await expect(thanks).toBeHidden();

  // The browser itself holds back a form with a required field empty.
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page).toHaveURL(/\/starter$/);

  const message = `Hello at ${Date.now()}`;
  await page.getByLabel("Name").fill("Ada");
  await page.getByLabel("Email").fill("ada@example.com");
  await page.getByLabel("Message").fill(message);
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page).toHaveURL(/\/starter#form-contact-sent$/);
  await expect(thanks).toBeVisible();
  await expect(thanks).toHaveText("Thank you. Your message was sent.");

  const received = (await (await page.request.get("/admin/forms.json")).json()) as Record<string, string>[];
  expect(received.find((entry) => entry.message === message)).toEqual({ name: "Ada", email: "ada@example.com", message });
});

test("PLAT-5: in the editor the starter blocks are ordinary components, and the style editor overrides their defaults", async ({ page }) => {
  // The frames point at other sites. The test answers for them, so nothing leaves the machine.
  await page.route(/youtube-nocookie\.com|openstreetmap\.org/, (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<p>framed</p>" }));
  const frame = await openEditor(page, "page-starter-lab", { fresh: true });

  // Only sites on the list are framed, at the address made for framing. Anything else is a link.
  await expect(frame.locator(".cms-video iframe")).toHaveAttribute("src", "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
  await expect(frame.locator(".cms-video iframe")).toHaveAttribute("title", "A music video");
  await expect(frame.locator(".cms-embed iframe")).toHaveAttribute("src", /^https:\/\/www\.openstreetmap\.org\/export\/embed\.html\?bbox=/);
  await expect(frame.locator(".cms-embed")).toHaveCSS("aspect-ratio", "4 / 3");
  await expect(frame.getByRole("link", { name: "Not on the list" })).toHaveAttribute("href", "https://example.com/widget");

  // They are in the palette under the same headings as the site's own components.
  const palette = await showInsert(page);
  for (const name of ["Box", "Stack", "Columns", "Spacer", "Divider", "Heading", "Text", "Video", "Embed", "Form"]) {
    await expect(palette.getByRole("button", { name: `Add ${name}`, exact: true })).toBeVisible();
  }

  // A prop changes the layout, and what it chose from the spacing scale arrives as a custom property.
  const stack = frame.locator(".cms-stack").first();
  await expect(stack).toHaveCSS("flex-direction", "row");
  await expect(stack).toHaveCSS("column-gap", "16px");
  await showOutline(page);
  await outlineRow(page, "Stack").click();
  const panel = page.getByRole("complementary", { name: "Properties" });
  await panel.getByLabel("Direction", { exact: true }).selectOption("column");
  await expect(stack).toHaveCSS("flex-direction", "column");
  await panel.getByLabel("Gap", { exact: true }).selectOption("spacing.8");
  await expect(stack).toHaveCSS("row-gap", "32px");

  // The stylesheet's rules have no specificity, so what the style editor says about the same property wins.
  await page.getByRole("tab", { name: "Style" }).click();
  const styles = page.getByRole("region", { name: "Styles" });
  const layout = styles.getByRole("button", { name: /^Layout/ });
  if ((await layout.getAttribute("aria-expanded")) === "false") await layout.click();
  await styles.getByRole("region", { name: /^Layout/ }).getByRole("radiogroup", { name: "Direction" }).getByRole("radio", { name: "Row", exact: true }).click();
  await expect(stack).toHaveCSS("flex-direction", "row");
  expect(await frame.locator("#cms-styles").textContent()).toContain(".c-labstack{flex-direction:row}");
});
