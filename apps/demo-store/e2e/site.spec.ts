import { expect, test, tagNames } from "@cms/e2e";

test("DEMO-STORE-2: a collection filters and sorts from its address, and keeps both across pages", async ({ page }) => {
  await page.goto("/collections/outerwear");
  const names = page.locator("main .fern-card-title");
  await expect(page.getByRole("status")).toHaveText("8 products");
  await page.getByRole("navigation", { name: "Sort" }).getByRole("link", { name: "Lightest" }).click();
  await expect(page).toHaveURL(/\?sort=lightest$/);
  const lightest = await names.allTextContents();
  await page.getByRole("navigation", { name: "Sort" }).getByRole("link", { name: "A to Z" }).click();
  await expect(page).toHaveURL(/\?sort=name$/);
  const alphabetical = await names.allTextContents();
  expect(alphabetical).toEqual([...alphabetical].sort((a, b) => a.localeCompare(b)));
  expect(lightest).not.toEqual(alphabetical);
  // A filter keeps the order; "All" takes the filter away again.
  await page.getByRole("navigation", { name: "Filter by activity" }).getByRole("link", { name: "Hiking" }).click();
  await expect(page).toHaveURL(/activity=hiking/);
  await expect(page).toHaveURL(/sort=name/);
  const hiking = Number((await page.getByRole("status").textContent())?.split(" ")[0]);
  expect(hiking).toBeGreaterThan(0);
  expect(hiking).toBeLessThan(8);
  await expect(page.getByRole("navigation", { name: "Filter by activity" }).getByRole("link", { name: "Hiking" })).toHaveAttribute("aria-current", "true");
  await page.getByRole("navigation", { name: "Filter by activity" }).getByRole("link", { name: "All" }).click();
  await expect(page.getByRole("status")).toHaveText("8 products");
});

test("DEMO-STORE-2 and 4: pick a variant, add it, and the basket in the header has it: islands sharing one store", { tag: "@smoke" }, async ({ page }) => {
  await page.goto("/products/larchfold-2-tent", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Larchfold 2 tent", level: 1 })).toBeVisible();
  // Price and stock are the commerce platform's.
  await expect(page.locator(".fern-price")).toHaveText("$389.00");
  await page.getByRole("button", { name: /^Color Clay/ }).click();
  await expect(page.getByText("Color: Clay")).toBeVisible();
  await page.getByLabel("Quantity").fill("2");
  await page.getByRole("button", { name: "Add to basket · $778.00" }).click();
  const basket = page.getByRole("region", { name: "Your basket" });
  await expect(basket).toBeVisible();
  await expect(basket.getByRole("listitem")).toHaveText([/Larchfold 2 tent\s*Clay.*2.*\$778\.00/]);
  await expect(page.locator(".fern-cart-count")).toHaveText("2");
  // It survives going elsewhere: another page's basket island reads the same store.
  await page.goto("/collections/shelter", { waitUntil: "networkidle" });
  await expect(page.locator(".fern-cart-count")).toHaveText("2");
  // The photo zooms.
  await page.goto("/products/larchfold-2-tent", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Zoom in" }).click();
  await expect(page.getByRole("button", { name: "Zoom out" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Photo 2" }).click();
  await expect(page.getByRole("button", { name: "Photo 2" })).toHaveAttribute("aria-current", "true");
});

test("DEMO-STORE-2: the mock checkout places the order with the commerce platform and ends at a confirmation", async ({ page }) => {
  await page.goto("/products/larchfold-2-tent", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /^Add to basket/ }).click();
  await page.getByRole("region", { name: "Your basket" }).getByRole("link", { name: "Check out" }).click();
  await expect(page).toHaveURL(/\/checkout$/);
  const checkout = page.getByRole("region", { name: "Checkout" });
  await expect(checkout.getByRole("listitem")).toHaveText([/1 × Larchfold 2 tent/]);
  await checkout.getByLabel("Name").fill("Robin Ash");
  await checkout.getByLabel("Email").fill("robin@example.com");
  await checkout.getByLabel("Address").fill("3 Mill Lane, Fernhill");
  await checkout.getByRole("button", { name: /^Place order/ }).click();
  await expect(page).toHaveURL(/\/checkout\/thanks\?order=FH-\d+&total=389$/);
  await expect(page.locator(".fern-confirmation-number")).toContainText(/Order FH-\d+/);
  await expect(page.getByText("We have your order for $389.00")).toBeVisible();
  // The basket is empty now.
  await expect(page.locator(".fern-cart-count")).toHaveText("0");
});

test("DEMO-STORE-3: pages are tagged with the commerce ids they show, and a story's spotlight has today's price", async ({ page, request }) => {
  // The page tags itself with every commerce id it shows, so a price change can drop exactly these pages.
  const tags = tagNames((await request.get("/products/larchfold-2-tent")).headers()["x-cms-tags"]);
  expect(tags).toEqual(expect.arrayContaining(["external:commerce:fern-larchfold-2-tent", "external:commerce:fern-larchfold-2-footprint"]));
  await page.goto("/journal/holloway-tinworks");
  await expect(page.locator(".fern-spotlight")).toContainText("From the shop");
  await expect(page.locator(".fern-spotlight .fern-card-price")).toContainText("$");
});

test("SITE-5: moving between a collection's filters never paints the page without its photo", async ({ page }) => {
  // The photo itself, without the cross-fade's frames in between.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/collections/sleep", { waitUntil: "networkidle" });
  const cdp = await page.context().newCDPSession(page);
  // A slower machine, as the owner's: the photo was drawn a frame or more after the page around it.
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 6 });
  const box = (await page.locator(".fern-page-photo").boundingBox())!;
  const frames: string[] = [];
  cdp.on("Page.screencastFrame", (event) => {
    frames.push(event.data);
    void cdp.send("Page.screencastFrameAck", { sessionId: event.sessionId }).catch(() => {});
  });
  await cdp.send("Page.startScreencast", { format: "png", maxWidth: 1280, maxHeight: 800 });
  await page.getByRole("navigation", { name: "Filter by activity" }).getByRole("link", { name: "Hiking" }).click();
  await page.waitForURL(/activity=hiking/);
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(500);
  await cdp.send("Page.stopScreencast");
  expect(frames.length).toBeGreaterThan(1);
  // How bright the photo's box is in each frame, from the frames' own pixels.
  const viewport = page.viewportSize()!;
  const brightness = await page.evaluate(
    async ({ frames, box, viewport }) => {
      const out: number[] = [];
      for (const frame of frames) {
        const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(frame), (char) => char.charCodeAt(0))], { type: "image/png" }));
        const scale = bitmap.width / viewport.width;
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d", { willReadFrequently: true })!;
        canvas.drawImage(bitmap, 0, 0);
        const pixels = canvas.getImageData(Math.round(box.x * scale), Math.round(box.y * scale), Math.round(box.width * scale), Math.round(box.height * scale)).data;
        let sum = 0;
        for (let at = 0; at < pixels.length; at += 4) sum += pixels[at]! + pixels[at + 1]! + pixels[at + 2]!;
        out.push(sum / (pixels.length / 4) / 3);
      }
      return out;
    },
    { frames, box, viewport },
  );
  const settled = brightness.at(-1)!;
  expect(brightness.map((value) => Math.round(Math.abs(value - settled))).filter((difference) => difference > 4)).toEqual([]);
});
