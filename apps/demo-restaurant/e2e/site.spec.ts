import { expect, test } from "@cms/e2e";

test("DEMO-FOOD-2 and 5: a location has its hours, a map, whether it is open now, and a gallery with a lightbox", { tag: "@smoke" }, async ({ page }) => {
  await page.goto("/locations/wharf", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Saltgrass Wharf", level: 1 })).toBeVisible();
  // Worked out in the browser from the structured hours.
  await expect(page.locator(".salt-open")).toHaveText(/^(Open now, until|Closed now, opens|Closed for now)/);
  await expect(page.locator(".salt-open")).toHaveAttribute("data-open", /true|false/);
  const hours = page.getByRole("region", { name: "Hours" });
  await expect(hours.locator("dt")).toHaveText(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]);
  await expect(hours.locator("dd").nth(5)).toContainText("Brunch 10 am to 2 pm; Dinner 5 pm to 10:30 pm");
  await expect(page.getByRole("img", { name: /sketch of the coast with Saltgrass Wharf/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open in a map" })).toHaveAttribute("href", /openstreetmap\.org/);

  const gallery = page.getByRole("region", { name: "Inside Saltgrass Wharf" });
  await gallery.getByRole("button", { name: /^Open photo 2 of 4/ }).click();
  const lightbox = page.getByRole("dialog", { name: "Photo" });
  await expect(lightbox).toBeVisible();
  await expect(lightbox.locator("figcaption")).toContainText("2 of 4");
  await page.keyboard.press("ArrowRight");
  await expect(lightbox.locator("figcaption")).toContainText("3 of 4");
  await lightbox.getByRole("button", { name: "Previous" }).click();
  await expect(lightbox.locator("figcaption")).toContainText("2 of 4");
  await page.keyboard.press("Escape");
  await expect(lightbox).toBeHidden();
});

