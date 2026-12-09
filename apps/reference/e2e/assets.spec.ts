import type { Page } from "@playwright/test";
import sharp from "sharp";
import { expect, openEditor, outlineRow, test } from "@cms/e2e";

// These tests upload and delete files, and edit a page of their own ("/asset-lab"), one after another.
test.describe.configure({ mode: "serial" });

const picture = (width: number, height: number, color: string, format: "png" | "jpeg" = "png") =>
  sharp({ create: { width, height, channels: 3, background: color } })[format]().toBuffer();
const library = (page: Page) => page.getByRole("list", { name: "Assets" });
const saved = (page: Page) => expect(page.locator(".cms-save-state")).toHaveAttribute("data-state", "saved");

test("PLAT-2 and EDIT-12: files are uploaded by choosing or dropping them, found by search and folder, and described", async ({ page }) => {
  await page.goto("/admin");
  await page.getByRole("navigation", { name: "Content" }).getByRole("link", { name: "Assets" }).click();
  await expect(page).toHaveURL(/\/admin\/assets$/);
  await expect(page.getByRole("navigation", { name: "Content" }).getByRole("link", { name: "Assets" })).toHaveAttribute("aria-current", "page");
  await expect(library(page).getByRole("button", { name: "Open harbor.jpg" })).toContainText("JPEG · 1600 × 1000");
  // An asset that is only a URL is listed too, by its alt text.
  await expect(library(page).getByRole("button", { name: "Open A blue mug" })).toBeVisible();

  // By the file dialog. What the file is called doesn't decide what it is.
  await page.locator('input[type="file"]').setInputFiles({ name: "Lighthouse.jpeg", mimeType: "text/plain", buffer: await picture(900, 600, "#c0392b") });
  const lighthouse = library(page).getByRole("button", { name: "Open Lighthouse.jpeg" });
  await expect(lighthouse).toContainText("PNG · 900 × 600");
  await expect(lighthouse.locator("img")).toHaveJSProperty("complete", true);
  expect(await lighthouse.locator("img").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(320);

  // By dropping files on the library. One of these isn't something the library takes.
  const dropped = await page.evaluateHandle(
    ({ image }) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([new Uint8Array(image)], "pier.png", { type: "image/png" }));
      transfer.items.add(new File(["just some notes"], "notes.txt", { type: "text/plain" }));
      return transfer;
    },
    { image: [...(await picture(640, 640, "#2980b9"))] },
  );
  await page.dispatchEvent(".cms-asset-browser", "dragover", { dataTransfer: dropped });
  await expect(page.getByText("Drop files to upload")).toBeVisible();
  await page.dispatchEvent(".cms-asset-browser", "drop", { dataTransfer: dropped });
  await expect(page.getByText("Drop files to upload")).toBeHidden();
  await expect(library(page).getByRole("button", { name: "Open pier.png" })).toContainText("PNG · 640 × 640");
  await expect(page.getByRole("alert")).toContainText("notes.txt: .txt files can't be uploaded");

  // Describing one: alt text, credit, license, a folder, and the point crops keep in view.
  await lighthouse.click();
  await expect(page.getByRole("heading", { name: "Lighthouse.jpeg", level: 1 })).toBeVisible();
  await page.getByLabel("Alt text", { exact: true }).fill("A red lighthouse");
  await page.getByLabel("Credit", { exact: true }).fill("Ada Keeper");
  await page.getByLabel("License", { exact: true }).fill("CC BY 4.0");
  const folder = page.getByRole("combobox", { name: "Folder" });
  await folder.fill("Coast");
  await folder.press("Enter");
  const frame = page.locator(".cms-focal");
  await expect(frame.locator("img")).toHaveJSProperty("complete", true);
  const box = (await frame.boundingBox())!;
  await frame.click({ position: { x: box.width * 0.25, y: box.height * 0.8 } });
  const across = Number(await page.getByLabel("Across", { exact: true }).inputValue());
  const down = Number(await page.getByLabel("Down", { exact: true }).inputValue());
  expect(Math.abs(across - 25)).toBeLessThanOrEqual(1);
  expect(Math.abs(down - 80)).toBeLessThanOrEqual(1);
  // The keyboard moves it too.
  await page.getByLabel("Across", { exact: true }).press("ArrowRight");
  await expect(page.getByLabel("Across", { exact: true })).toHaveValue(String(across + 1));
  await expect(page.locator(".cms-form-status")).toHaveText("Unsaved changes");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".cms-form-status")).toHaveText("Saved");

  await page.reload();
  await expect(page.getByLabel("Alt text", { exact: true })).toHaveValue("A red lighthouse");
  await expect(page.getByLabel("Credit", { exact: true })).toHaveValue("Ada Keeper");
  await expect(page.getByLabel("License", { exact: true })).toHaveValue("CC BY 4.0");
  await expect(page.getByRole("combobox", { name: "Folder" })).toHaveValue("Coast");
  await expect(page.getByLabel("Across", { exact: true })).toHaveValue(String(across + 1));
  await expect(page.getByRole("region", { name: "Referenced by" })).toContainText("Nothing references this asset.");

  // Back in the library, the folder and the search both find it.
  await page.getByRole("link", { name: "← Assets" }).click();
  const folders = page.getByRole("tree", { name: "Folders" });
  await folders.getByRole("treeitem", { name: "Coast, 1 asset" }).click();
  await expect(library(page).getByRole("button", { name: /^Open / })).toHaveText([/Lighthouse\.jpeg/]);
  await folders.getByRole("treeitem", { name: /^All assets/ }).click();
  await page.getByRole("searchbox", { name: "Search assets" }).fill("keeper");
  await expect(library(page).getByRole("button", { name: /^Open / })).toHaveText([/Lighthouse\.jpeg/]);
  await page.getByRole("searchbox", { name: "Search assets" }).fill("no such file");
  await expect(library(page)).toContainText("Nothing matches.");
});

test("PLAT-2 and PLAT-3: an asset field picks from the library, the page shows resized copies, and an asset in use can't be deleted", async ({ page, request }) => {
  const frame = await openEditor(page, "page-asset-lab", { fresh: true });
  const panel = page.getByRole("complementary", { name: "Properties" });
  const image = frame.locator("main img");
  await expect(image).toHaveAttribute("src", "/demo/mug.svg");

  // The picker is the library in a dialog, limited to what the field accepts.
  await outlineRow(page, "Image").click();
  const field = panel.getByRole("group", { name: "Image" });
  await expect(field).toContainText("A blue mug");
  await field.getByRole("button", { name: "Change…" }).click();
  const dialog = page.getByRole("dialog", { name: "Choose an asset" });
  await expect(dialog.getByRole("button", { name: "Choose A blue mug" })).toHaveAttribute("aria-pressed", "true");
  await dialog.getByRole("searchbox", { name: "Search assets" }).fill("light");
  // The field looks up the asset it shows. A slow answer holds the edit back from a plain read of the editor's store
  // (Solid 2 keeps a write and the async read it feeds together), which once kept the preview from ever asking what it is.
  await page.route("**/admin/api/loadAsset", async (route) => {
    await new Promise((done) => setTimeout(done, 400));
    await route.continue();
  });
  await dialog.getByRole("button", { name: "Choose Lighthouse.jpeg" }).click();
  await expect(dialog).toBeHidden();
  await expect(field).toContainText("Lighthouse.jpeg");

  // The preview renders it as the published page will: resized copies, the space reserved, the alt text from the asset.
  // It asks the server what the new asset is first, which takes longer while every app's tests run at once.
  await expect(image).toHaveAttribute("alt", "A red lighthouse", { timeout: 15_000 });
  // Its own 900 pixels are the largest size, asked for at the next width up (PIX-1). It is a PNG, so that size is made, not the stored file (PIX-2).
  await expect(image).toHaveAttribute("srcset", /\?w=320&fm=webp 320w, .*\?w=768&fm=webp 768w, \S+\?w=1024&fm=webp 900w$/);
  await expect(image).toHaveAttribute("width", "900");
  await expect(image).toHaveAttribute("height", "600");
  await expect(image).toHaveJSProperty("complete", true);
  expect(await image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  // A shape crops it, around its focal point.
  await panel.getByLabel("Shape", { exact: true }).selectOption("1:1");
  await expect(image).toHaveAttribute("src", /\?w=640&ar=1x1&f=26-80&fm=webp$/);
  await expect(image).toHaveAttribute("height", "600");
  await saved(page);

  // A file uploaded from the picker is chosen at once.
  await field.getByRole("button", { name: "Change…" }).click();
  await dialog.locator('input[type="file"]').setInputFiles({ name: "buoy.png", mimeType: "image/png", buffer: await picture(500, 500, "#f1c40f") });
  await expect(dialog).toBeHidden();
  await expect(field).toContainText("buoy.png");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(field).toContainText("Lighthouse.jpeg");
  await saved(page);

  // The asset knows where it is used, and can't be deleted while it is.
  await page.goto("/admin/assets");
  await page.getByRole("searchbox", { name: "Search assets" }).fill("light");
  await library(page).getByRole("button", { name: "Open Lighthouse.jpeg" }).click();
  await expect(page.getByRole("region", { name: "Referenced by" }).getByRole("listitem")).toHaveText(["Asset lab · Landing page › a block (draft)"]);
  const file = await page.getByRole("link", { name: "Open file" }).getAttribute("href");
  expect((await request.get(file!)).status()).toBe(200);
  // The delete dialog says where, and doesn't offer to go ahead (USED-2).
  await page.getByRole("button", { name: "Delete" }).click();
  const deleting = page.getByRole("dialog", { name: "Delete “Lighthouse.jpeg”?" });
  await expect(deleting).toContainText("This asset can't be deleted while other content references it.");
  await expect(deleting.getByRole("listitem")).toHaveText(["Asset lab · Landing page › a block (draft)"]);
  await expect(deleting.getByRole("button", { name: "Delete asset" })).toBeDisabled();
  await deleting.getByRole("button", { name: "Cancel" }).click();
  expect((await request.get(file!)).status()).toBe(200);

  // Once nothing uses it, it goes, and its file with it.
  const reverted = await openEditor(page, "page-asset-lab", { fresh: true });
  await expect(reverted.locator("main img")).toHaveAttribute("src", "/demo/mug.svg");
  await page.goto("/admin/assets");
  await page.getByRole("searchbox", { name: "Search assets" }).fill("light");
  await library(page).getByRole("button", { name: "Open Lighthouse.jpeg" }).click();
  await expect(page.getByRole("region", { name: "Referenced by" })).toContainText("Nothing references this asset.");
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete asset" }).click();
  await expect(page).toHaveURL(/\/admin\/assets$/);
  await page.getByRole("searchbox", { name: "Search assets" }).fill("light");
  await expect(library(page)).toContainText("Nothing matches.");
  expect((await request.get(file!)).status()).toBe(404);
  expect((await request.get(`${file}?w=320`)).status()).toBe(404);
});

test("PLAT-3: a published page's images have a srcset of copies made on demand, in the size asked for", async ({ page, request }) => {
  const html = await (await request.get("/journal")).text();
  const img = /<img[^>]*asset-harbor[^>]*>/.exec(html)?.[0] ?? "";
  // 16:9 from a 1600 by 1000 picture, around the focal point the asset was given.
  expect(img).toContain('src="/media/asset-harbor/harbor.jpg?w=1600&amp;ar=16x9&amp;f=30-60&amp;fm=webp"');
  expect(img).toContain('sizes="(min-width: 60rem) 60rem, 100vw"');
  expect(img).toContain('width="1600" height="900"');
  expect(img).toContain('alt="A harbor at sunrise"');
  const widths = [...img.matchAll(/ (\d+)w/g)].map((match) => Number(match[1]));
  expect(widths).toEqual([320, 480, 640, 768, 1024, 1280, 1600]);

  const small = await request.get("/media/asset-harbor/harbor.jpg?w=640&ar=16x9&f=30-60&fm=webp");
  expect(small.headers()["content-type"]).toBe("image/webp");
  expect(small.headers()["cache-control"]).toContain("immutable");
  expect(await sharp(await small.body()).metadata()).toMatchObject({ width: 640, height: 360, format: "webp" });
  // Only the listed sizes exist.
  expect((await request.get("/media/asset-harbor/harbor.jpg?w=641")).status()).toBe(400);
  expect((await request.get("/media/asset-harbor/nope.jpg")).status()).toBe(404);

  // A narrow screen downloads a small copy, and the layout doesn't move when it arrives.
  await page.setViewportSize({ width: 400, height: 800 });
  await page.goto("/journal");
  const shown = page.locator("main img");
  await expect(shown).toHaveJSProperty("complete", true);
  const chosen = await shown.evaluate((element: HTMLImageElement) => ({ src: element.currentSrc, natural: element.naturalWidth, ratio: element.clientWidth / element.clientHeight }));
  expect(chosen.natural).toBeLessThanOrEqual(1024);
  expect(chosen.src).toContain("ar=16x9");
  expect(chosen.ratio).toBeCloseTo(16 / 9, 1);
});

test("STYLEUI-1: a background image is chosen from the asset library", async ({ page }) => {
  const frame = await openEditor(page, "page-asset-lab", { fresh: true });
  await outlineRow(page, "Section").click();
  await page.getByRole("tab", { name: "Style" }).click();
  const styles = page.getByRole("region", { name: "Styles" });
  const trigger = styles.getByRole("button", { name: /^Background/ });
  if ((await trigger.getAttribute("aria-expanded")) === "false") await trigger.click();
  await styles.getByRole("button", { name: "Choose from assets…" }).click();
  const dialog = page.getByRole("dialog", { name: "Choose an asset" });
  await dialog.getByRole("button", { name: "Choose harbor.jpg" }).click();
  await expect(dialog).toBeHidden();
  // The image at its own size, covering the block: the stored JPEG (PIX-2).
  expect(await frame.locator("#cms-styles").textContent()).toContain('background-image:url("/media/asset-harbor/harbor.jpg")');
  await expect(frame.locator("main section")).toHaveCSS("background-image", /\/media\/asset-harbor\/harbor\.jpg"/);
  await expect(frame.locator("main section")).toHaveCSS("background-size", "cover");
});
