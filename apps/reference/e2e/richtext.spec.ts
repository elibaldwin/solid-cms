import type { Frame, Page } from "@playwright/test";
import { expect, openEditor, outlineRow, test } from "@cms/e2e";

// The rich text tests have a page of their own ("/text-lab") and build on each other's content.
test.describe.configure({ mode: "serial" });

const panel = (page: Page) => page.getByRole("complementary", { name: "Properties" });
const surface = (page: Page) => panel(page).getByRole("textbox", { name: "Body" });
const toolbar = (page: Page) => panel(page).getByRole("toolbar", { name: "Body formatting" });
const tool = (page: Page, name: string) => toolbar(page).getByRole("button", { name, exact: true });
const saved = (page: Page) => expect(page.locator(".cms-save-state")).toHaveAttribute("data-state", "saved");
const canvasText = (frame: Frame) => frame.locator('main [data-cms-edit="body"]');

test("PLAT-4: the editor in the props panel formats text, links it, and places images and blocks in it", async ({ page, request }) => {
  const frame = await openEditor(page, "page-text-lab", { fresh: true });
  await outlineRow(page, "Rich text").click();
  await expect(surface(page)).toHaveText("Edit me.");

  // Headings and marks. Every change is on the canvas as it is made.
  await surface(page).click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("Tide tables");
  await toolbar(page).getByRole("combobox", { name: "Text style" }).selectOption("heading2");
  await expect(frame.locator("main h2")).toHaveText("Tide tables");
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Low water at ");
  await tool(page, "Bold").click();
  await expect(tool(page, "Bold")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.type("six");
  await tool(page, "Bold").click();
  await page.keyboard.type(". ");
  await expect(frame.locator("main p strong")).toHaveText("six");
  await expect(toolbar(page).getByRole("combobox", { name: "Text style" })).toHaveValue("paragraph");

  // A link to a web address, on selected text.
  await page.keyboard.type("timetable");
  for (let count = 0; count < "timetable".length; count++) await page.keyboard.press("Shift+ArrowLeft");
  await tool(page, "Link").click();
  const linking = page.getByRole("dialog", { name: "Link" });
  await linking.getByLabel("Address", { exact: true }).fill("https://example.com/timetable");
  await linking.getByRole("button", { name: "Apply" }).click();
  await expect(linking).toBeHidden();
  await expect(frame.locator('main a[href="https://example.com/timetable"]')).toHaveText("timetable");

  // A link to a page, with text of its own because nothing is selected. It is stored by the page's id.
  await page.keyboard.press("End");
  await page.keyboard.type(" See ");
  await tool(page, "Link").click();
  await linking.getByRole("radio", { name: "Page" }).click();
  await linking.getByRole("button", { name: "Choose…" }).click();
  await linking.getByRole("searchbox").fill("about");
  await linking.getByRole("option", { name: /About/ }).click();
  await linking.getByLabel("Text", { exact: true }).fill("about us");
  await linking.getByRole("button", { name: "Apply" }).click();
  await expect(linking).toBeHidden();
  await expect(frame.locator('main a[href="/about"]')).toHaveText("about us");

  // Lists, a quote and a rule.
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await tool(page, "Bullet list").click();
  await page.keyboard.type("Ropes");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Fenders");
  await expect(frame.locator("main ul li")).toHaveText(["Ropes", "Fenders"]);
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await tool(page, "Quote").click();
  await page.keyboard.type("Red sky at night.");
  await expect(frame.locator("main blockquote")).toHaveText("Red sky at night.");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await tool(page, "Horizontal rule").click();
  await expect(frame.locator("main hr")).toHaveCount(1);

  // An image from the asset library, drawn on the canvas as the published page will draw it.
  await tool(page, "Image").click();
  await page.getByRole("dialog", { name: "Choose an asset" }).getByRole("button", { name: "Choose harbor.jpg" }).click();
  await expect(surface(page).locator(".cms-rich-image img")).toHaveAttribute("src", /asset-harbor/);
  const picture = frame.locator('main img[alt="A harbor at sunrise"]');
  await expect(picture).toHaveAttribute("srcset", /harbor\.jpg\?w=320&fm=webp 320w/);

  // A block the field allows, with its own props. In the panel it is a card; on the canvas, the component itself.
  await tool(page, "Embed a block").click();
  await page.getByRole("menuitem", { name: "Pull quote" }).click();
  const embedding = page.getByRole("dialog", { name: "Pull quote" });
  await embedding.getByLabel("Quote", { exact: true }).fill("The sea keeps time.");
  await embedding.getByLabel("Said by", { exact: true }).fill("Ada");
  await embedding.getByRole("button", { name: "Insert" }).click();
  await expect(embedding).toBeHidden();
  await expect(frame.locator("main figure blockquote")).toHaveText("The sea keeps time.");
  await expect(frame.locator("main figure figcaption")).toHaveText("Ada");
  const card = surface(page).locator(".cms-rich-embed");
  await expect(card).toHaveText(/Pull quote.*The sea keeps time\. · Ada/);

  // Selecting the card offers to edit or remove it.
  await card.click();
  await toolbar(page).getByRole("button", { name: "Edit pull quote" }).click();
  await embedding.getByLabel("Quote", { exact: true }).fill("The sea keeps better time.");
  await embedding.getByRole("button", { name: "Update" }).click();
  await expect(embedding).toBeHidden();
  await expect(frame.locator("main figure blockquote")).toHaveText("The sea keeps better time.");
  await expect(surface(page).locator(".cms-rich-embed")).toHaveCount(1);

  // A block with a reference of its own, which the preview resolves like any other.
  await tool(page, "Embed a block").click();
  await page.getByRole("menuitem", { name: "Product card" }).click();
  const product = page.getByRole("dialog", { name: "Product card" });
  await product.getByRole("group", { name: "Product" }).getByRole("button", { name: "Choose…" }).click();
  await product.getByRole("radio", { name: "As a list" }).click();
  await product.getByRole("searchbox").fill("mug");
  await product.getByRole("option", { name: /Mug/ }).click();
  await product.getByRole("button", { name: "Insert" }).click();
  await expect(product).toBeHidden();
  await expect(frame.locator("main article h3")).toHaveText("Mug");
  await saved(page);

  // What the text points at knows it is used there: the image, by its place in the text.
  await page.goto("/admin/assets/asset-harbor");
  await expect(page.getByRole("region", { name: "Referenced by" })).toContainText("Text lab · Landing page › a block (draft)");

  // Published, it is plain HTML: the page link by its path, the image with its sizes, the blocks as their components.
  await openEditor(page, "page-text-lab");
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.locator(".cms-publication")).toHaveText("Published");
  const html = await (await request.get("/text-lab")).text();
  const main = /<main>([\s\S]*)<\/main>/.exec(html)![1]!.replace(/<!--.*?-->/g, "");
  expect(main).toContain("<h2>Tide tables</h2>");
  expect(main).toContain('<p>Low water at <strong>six</strong>. <a href="https://example.com/timetable">timetable</a> See <a href="/about">about us</a></p>');
  expect(main).toContain("<ul><li><p>Ropes</p></li><li><p>Fenders</p></li></ul>");
  expect(main).toContain("<blockquote><p>Red sky at night.</p></blockquote><hr>");
  expect(main).toMatch(/<img src="\/media\/asset-harbor\/harbor\.jpg\?w=1600&amp;fm=webp" srcset="[^"]+" sizes="[^"]+" width="1600" height="1000" alt="A harbor at sunrise"/);
  expect(main).toContain("<figure><blockquote>The sea keeps better time.</blockquote><figcaption>Ada</figcaption></figure>");
  expect(main).toMatch(/<article>.*<h3>Mug<\/h3>/);
  expect(main).not.toMatch(/data-|contenteditable|ProseMirror|cms-rich/);
});

const GOOGLE_DOCS =
  '<meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-1"><p dir="ltr" style="line-height:1.38;"><span style="font-size:11pt;font-family:Arial;color:#000000;font-weight:400;">The ferry is </span><span style="font-size:11pt;font-weight:700;">late</span><span style="font-size:11pt;font-weight:400;font-style:italic;"> again</span></p><ul style="margin-top:0;"><li dir="ltr" style="list-style-type:disc;"><p dir="ltr" role="presentation"><span style="font-weight:400;">Pasted item</span></p></li></ul></b>';

test("PLAT-4: on the canvas the same editor works in place, and the panel's toolbar drives it", async ({ page }) => {
  const frame = await openEditor(page, "page-text-lab", { fresh: true });
  const text = canvasText(frame);
  await expect(text).not.toHaveClass(/ProseMirror/);

  // A click in the text puts the editor on that element, with the cursor where the click was.
  await frame.locator("main ul li", { hasText: "Fenders" }).click();
  await expect(text).toHaveClass(/ProseMirror/);
  await expect(text).toHaveAttribute("contenteditable", "true");
  await expect(toolbar(page)).toBeVisible();
  await page.keyboard.press("End");
  await page.keyboard.type(" and lines");
  await expect(frame.locator("main ul li").nth(1)).toHaveText("Fenders and lines");
  // The panel's copy of the text follows.
  await expect(surface(page).locator("li").nth(1)).toHaveText("Fenders and lines");

  // The toolbar is in the editor's window, the text in the preview's. A press on it formats the selection without ending the edit.
  for (let count = 0; count < "lines".length; count++) await page.keyboard.press("Shift+ArrowLeft");
  await tool(page, "Italic").click();
  await expect(frame.locator("main ul li em")).toHaveText("lines");
  await expect(tool(page, "Italic")).toHaveAttribute("aria-pressed", "true");
  await expect(text).toHaveClass(/ProseMirror/);
  // Typing goes on where it was, and the keyboard's own shortcuts work in place.
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ControlOrMeta+i");
  await page.keyboard.type(" coiled");
  await expect(frame.locator("main ul li").nth(1)).toHaveText("Fenders and lines coiled");

  // A dialog takes the focus and gives it back: a link put on canvas text from the panel's toolbar.
  for (let count = 0; count < "coiled".length; count++) await page.keyboard.press("Shift+ArrowLeft");
  await tool(page, "Link").click();
  const linking = page.getByRole("dialog", { name: "Link" });
  await linking.getByLabel("Address", { exact: true }).fill("https://example.com/knots");
  await linking.getByRole("button", { name: "Apply" }).click();
  await expect(linking).toBeHidden();
  await expect(frame.locator('main ul li a[href="https://example.com/knots"]')).toHaveText("coiled");
  await expect(text).toHaveClass(/ProseMirror/);

  // A paste from Google Docs arrives as structure, with none of its styling.
  await frame.locator("main blockquote", { hasText: "Red sky at night." }).click();
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await text.evaluate((element, html) => {
    const data = new DataTransfer();
    data.setData("text/html", html);
    element.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  }, GOOGLE_DOCS);
  await expect(frame.locator("main p", { hasText: "The ferry is" }).locator("strong")).toHaveText("late");
  await expect(frame.locator("main p", { hasText: "The ferry is" }).locator("em")).toHaveText(" again");
  await expect(frame.locator("main li", { hasText: "Pasted item" })).toHaveCount(1);
  expect(await text.evaluate((element) => element.querySelectorAll("[style], span, [dir], b").length)).toBe(0);

  // Escape ends it. The block is drawn by its component again, with everything that was typed.
  await page.keyboard.press("Escape");
  await expect(text).not.toHaveClass(/ProseMirror/);
  await expect(text).not.toHaveAttribute("contenteditable");
  await expect(frame.locator("main ul li").nth(1)).toHaveText("Fenders and lines coiled");
  await expect(frame.locator("main figure blockquote")).toHaveText("The sea keeps better time.");
  await saved(page);

  // The whole visit to the text is one step back.
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(frame.locator("main ul li").nth(1)).toHaveText("Fenders");
  await expect(frame.locator("main p", { hasText: "The ferry is" })).toHaveCount(0);
});

test("PLAT-4: an entry's rich text field is the same editor, with the blocks its type allows", async ({ page }) => {
  await page.goto("/admin/content/blogPost/post-hello");
  const body = page.getByRole("textbox", { name: "Body" });
  await expect(body.locator("p").first()).toHaveText("Schemas live in code.");
  await expect(body.locator('a[data-ref="page-shop"]')).toHaveText("Browse the shop");
  await expect(body.locator(".cms-rich-embed")).toHaveText([/Pull quote.*Structure in code/, /Product card/]);
  await expect(body.locator(".cms-rich-image img")).toHaveAttribute("src", /asset-harbor/);
  const tools = page.getByRole("toolbar", { name: "Body formatting" });
  await tools.getByRole("button", { name: "Embed a block" }).click();
  await expect(page.getByRole("menuitem")).toHaveText(["Pull quote", "Product card"]);
  await page.keyboard.press("Escape");

  // An address that would run script is not a link, typed or pasted.
  await body.locator("p").first().click();
  await page.keyboard.press("End");
  await page.keyboard.type(" unsafe");
  for (let count = 0; count < "unsafe".length; count++) await page.keyboard.press("Shift+ArrowLeft");
  await tools.getByRole("button", { name: "Link", exact: true }).click();
  await page.getByRole("dialog", { name: "Link" }).getByLabel("Address", { exact: true }).fill("javascript:alert(1)");
  await page.getByRole("dialog", { name: "Link" }).getByRole("button", { name: "Apply" }).click();
  await expect(body.locator("p").first()).toHaveText("Schemas live in code. unsafe");
  await expect(body.locator("p").first().locator("a")).toHaveCount(0);
});

test("INLINE-1: starting to edit rich text in place changes nothing on screen: a heading's block and a paragraph's keep their height", async ({ page }) => {
  const frame = await openEditor(page, "page-text-lab");
  const text = () => canvasText(frame).first();
  const height = () => text().evaluate((element) => Math.round(element.getBoundingClientRect().height));
  for (const style of ["heading2", "paragraph"]) {
    await outlineRow(page, "Rich text").click();
    await surface(page).click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("Tide tables for the harbour this week");
    await toolbar(page).getByRole("combobox", { name: "Text style" }).selectOption(style);
    await expect(text()).toHaveText("Tide tables for the harbour this week");
    await frame.locator("main").click({ position: { x: 2, y: 2 } });
    const drawn = await height();
    await text().click();
    await expect(text()).toHaveAttribute("contenteditable", "true");
    await expect.poll(height).toBe(drawn);
    // The editor adds nothing of its own: the text is still one block.
    await expect(text().locator(":scope > *")).toHaveCount(1);
  }
});
