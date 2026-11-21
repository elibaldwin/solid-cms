import { expect, misalignedLists, test } from "@cms/e2e";

test("DEMO-FOOD-2 and 5: a location has its hours, a map, whether it is open now, and a gallery with a lightbox", async ({ page }) => {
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

test("DEMO-FOOD-2 and 5: a menu is rendered from its sections and dishes, and filters by diet, in the address", async ({ page }) => {
  await page.goto("/menus/wharf-dinner", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Raw bar", exact: true })).toBeVisible();
  const count = page.locator(".salt-diet-count");
  await expect(count).toHaveText("18 dishes");
  await expect(page.locator(".salt-dish", { hasText: "Fried squid" })).toContainText("Sold out");

  const filter = page.getByRole("group", { name: "Show only dishes that are" });
  await filter.getByRole("button", { name: "Vegan" }).click();
  await expect(count).toHaveText("3 of 18 dishes");
  await expect(page.locator(".salt-dish h3")).toHaveText([/^Charred carrots/, /^Squash and farro/, /^Charred broccoli/]);
  await expect(page).toHaveURL(/\?diet=vegan$/);
  // Two at once: what is vegan and gluten-free. A section with nothing left is not shown.
  await filter.getByRole("button", { name: "Gluten-free" }).click();
  await expect(page).toHaveURL(/\?diet=vegan%2Cgluten-free$/);
  const both = await page.locator(".salt-dish").count();
  expect(both).toBeLessThanOrEqual(3);
  await expect(page.getByRole("heading", { name: "Raw bar", exact: true })).toBeHidden();
  // The address is the filter.
  await page.reload({ waitUntil: "networkidle" });
  await expect(filter.getByRole("button", { name: "Vegan" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".salt-dish")).toHaveCount(both);
});

test("DEMO-FOOD-3: a table is booked over four editor-composed pages, the choices kept from one to the next", async ({ page }) => {
  await page.goto("/reserve", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Book a table", level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Choose a time" })).toHaveCount(0);
  await page.getByRole("radio", { name: /Saltgrass Mill/ }).check();
  await page.getByRole("link", { name: "Choose a time" }).click();

  await expect(page).toHaveURL(/\/reserve\/time$/);
  await expect(page.locator(".salt-step-where")).toContainText("Saltgrass Mill");
  await page.getByLabel("Party size").selectOption("4");
  const days = page.getByRole("group", { name: "Day" });
  await days.getByRole("button").first().click();
  const times = page.getByRole("group", { name: /^Time on / });
  const free = times.locator("button:not([disabled])").first();
  const chosen = (await free.textContent()) ?? "";
  await free.click();
  await expect(free).toHaveAttribute("aria-pressed", "true");
  // Back a step and forward again: nothing is lost.
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page.getByRole("radio", { name: /Saltgrass Mill/ })).toBeChecked();
  await page.getByRole("link", { name: "Choose a time" }).click();
  await expect(page.getByLabel("Party size")).toHaveValue("4");
  await expect(times.getByRole("button", { name: chosen, exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "Your details" }).click();

  await expect(page).toHaveURL(/\/reserve\/details$/);
  await expect(page.locator(".salt-step-where")).toContainText(`4 guests at Saltgrass Mill`);
  await expect(page.locator(".salt-step-where")).toContainText(chosen);
  await page.getByLabel("Name").fill("Robin Ash");
  await page.getByLabel("Email").fill("robin@example.com");
  await page.getByRole("button", { name: "Book the table" }).click();

  await expect(page).toHaveURL(/\/reserve\/confirmed\?reference=SG-\d+$/);
  await expect(page.locator(".salt-confirmation")).toHaveText(/^Booking SG-\d+$/);
  await expect(page.getByText(/4 guests at Saltgrass Mill/)).toBeVisible();
  // The next booking starts from nothing, and a table for two needs no party size chosen.
  await page.goto("/reserve", { waitUntil: "networkidle" });
  await expect(page.getByRole("radio", { name: /Saltgrass Mill/ })).not.toBeChecked();
  await page.getByRole("radio", { name: /Saltgrass Wharf/ }).check();
  await page.getByRole("link", { name: "Choose a time" }).click();
  await days.getByRole("button").nth(1).click();
  const slots = await times.locator("button").allTextContents();
  // Brunch times come before dinner times.
  const halves = slots.map((slot) => (slot.endsWith("am") || slot === "noon" ? 0 : 1));
  expect(halves).toEqual(halves.toSorted());
  await times.locator("button:not([disabled])").first().click();
  await page.getByRole("link", { name: "Your details" }).click();
  await expect(page.locator(".salt-step-where")).toContainText("2 guests at Saltgrass Wharf");
});

test("DEMO-FOOD-4: the contact and private dining forms are kept as submissions, which the editor lists", async ({ page }) => {
  const stamp = Date.now().toString(36);
  await page.goto("/contact", { waitUntil: "networkidle" });
  await page.getByLabel("Your name").fill(`Morgan ${stamp}`);
  await page.getByLabel("Email").fill("morgan@example.com");
  await page.getByLabel("Message").fill("Do you take bookings for twelve on a Sunday?");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText("Thank you. Someone from the restaurant will write back")).toBeVisible();

  await page.goto("/private-dining", { waitUntil: "networkidle" });
  await page.getByLabel("Your name").fill(`Avery ${stamp}`);
  await page.getByLabel("Email").fill("avery@example.com");
  await page.getByLabel("Which restaurant, which date, how many people").fill("The Granary, March 20th, about thirty.");
  await page.getByRole("button", { name: "Send the inquiry" }).click();
  await expect(page.getByText("Thank you. Our events team will reply")).toBeVisible();

  await page.goto("/admin/content/submission");
  await page.getByRole("searchbox").fill(stamp);
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await page.getByRole("link", { name: `Private dining inquiry from Avery ${stamp}` }).click();
  await expect(page.getByLabel("Email", { exact: true })).toHaveValue("avery@example.com");
  await expect(page.getByRole("textbox", { name: "Everything sent" })).toHaveValue(/about thirty/);
});

test("DEMO-FOOD-6: the seasonal promo is one fragment, with its own headline, photo and link on each page", async ({ page }) => {
  const promoOn = async (path: string) => {
    await page.goto(path);
    const promo = page.locator("main aside").first();
    return { heading: await promo.getByRole("heading").textContent(), link: await promo.getByRole("link").getAttribute("href"), photo: await promo.locator("img").getAttribute("src") };
  };
  const home = await promoOn("/");
  const events = await promoOn("/events");
  const mill = await promoOn("/locations/mill");
  expect(new Set([home.heading, events.heading, mill.heading]).size).toBe(3);
  expect(new Set([home.photo, events.photo, mill.photo]).size).toBe(3);
  expect(home.link).toBeTruthy();
});

test("SITE-1: on a menu, a dish without a photo starts its name and ends its price where a dish with one does, the photo under the price", async ({ page }) => {
  await page.goto("/menus/mill-dinner", { waitUntil: "networkidle" });
  const lists = await page.locator("main").evaluate(misalignedLists);
  expect(lists.mixed).toBeGreaterThan(0);
  expect(lists.found).toEqual([]);
  const dish = page.locator(".salt-dish", { has: page.locator(".salt-dish-photo") }).first();
  const [name, photo] = [(await dish.locator("h3").boundingBox())!, (await dish.locator(".salt-dish-photo").boundingBox())!];
  expect(Math.abs(name.x - (await dish.boundingBox())!.x)).toBeLessThan(1);
  expect(photo.x).toBeGreaterThan(name.x + name.width);
  // Each price ends at its dish's right edge, with a photo under it or not.
  const ends = await page.locator(".salt-dish").evaluateAll((dishes) =>
    dishes.flatMap((each) => {
      const price = each.querySelector(".salt-dish-price");
      return price ? [Math.round(each.getBoundingClientRect().right - price.getBoundingClientRect().right)] : [];
    }),
  );
  expect(new Set(ends)).toEqual(new Set([0]));
  expect((await dish.locator(".salt-dish-price").boundingBox())!.y).toBeLessThan(photo.y);
});
