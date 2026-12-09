import type { APIRequestContext, Locator, Page } from "@playwright/test";
import { expect, openEditor, outline, test } from "@cms/e2e";

// FRAME-1: on the canvas a frame takes the pointer only once its own block is selected. The page is the test's own; the
// framed site is a stand-in that counts what reaches it.
const run = Date.now().toString(36);
const call = async (request: APIRequestContext, name: string, ...args: unknown[]) => {
  const response = await request.post(`/admin/api/${name}`, { headers: { "x-cms-editor": "1" }, data: { args } });
  expect(response.ok(), `${name}: ${await response.text()}`).toBe(true);
  return ((await response.json()) as { value: { ok?: boolean; id?: string } }).value;
};
const STAND_IN =
  '<!doctype html><body style="margin:0;block-size:100vh" onclick="document.body.dataset.clicks=+(document.body.dataset.clicks||0)+1" oncontextmenu="document.body.dataset.menus=+(document.body.dataset.menus||0)+1">framed</body>';

/** What reached the framed page: its clicks and right clicks. */
async function reached(frame: Locator) {
  const inside = await (await frame.elementHandle())!.contentFrame();
  return inside!.evaluate(() => ({ clicks: Number(document.body.dataset.clicks ?? 0), menus: Number(document.body.dataset.menus ?? 0) }));
}
const selected = (page: Page) => outline(page).getByRole("treeitem", { selected: true });
const middle = async (locator: Locator) => {
  const box = (await locator.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

test("FRAME-1: a frame takes the pointer once its own block is selected; until then a click or right click over it acts on the block", async ({ page }) => {
  await page.context().route(/^https?:\/\/(?!localhost)/, (route) => route.fulfill({ contentType: "text/html", body: STAND_IN }));
  const made = await call(page.request, "createPage", "landingPage", { title: `Frames ${run}`, path: `/frames-${run}` });
  const blocks = [
    { id: "framehero", type: "Hero", props: { title: "Frames", subtitle: "A page with maps." } },
    { id: "framemap", type: "Embed", props: { url: "https://www.openstreetmap.org/#map=14/52.37000/4.89000", title: "Harbor map", shape: "4:3" } },
    { id: "framebox", type: "Section", props: { heading: "Boxed" }, slots: { children: [{ id: "framemap2", type: "Embed", props: { url: "https://www.openstreetmap.org/#map=12/51.50000/0.12000", title: "Bay map", shape: "4:3" } }] } },
  ];
  expect((await call(page.request, "saveDraft", made.id, { title: `Frames ${run}`, path: `/frames-${run}`, blocks })).ok).toBe(true);
  const preview = await openEditor(page, made.id!);
  const map = preview.locator('iframe[title="Harbor map"]');
  const bay = preview.locator('iframe[title="Bay map"]');
  await expect(map).toBeVisible();
  await expect.poll(async () => (await reached(map)).clicks).toBe(0);

  // The first click selects the block and doesn't reach the frame; the next one does.
  await page.mouse.click(...(Object.values(await middle(map)) as [number, number]));
  await expect(selected(page)).toContainText("Embed");
  expect(await reached(map)).toEqual({ clicks: 0, menus: 0 });
  await expect(map).toHaveCSS("pointer-events", "auto");
  await page.mouse.click(...(Object.values(await middle(map)) as [number, number]));
  await expect.poll(async () => (await reached(map)).clicks).toBe(1);
  await expect(selected(page)).toContainText("Embed");

  // With the focus in the frame, the editor's keys are back once the pointer is on the page again: Escape lets go.
  await page.mouse.move(...(Object.values(await middle(preview.getByRole("heading", { name: "Frames" }))) as [number, number]));
  await page.keyboard.press("Escape");
  await expect(selected(page)).toHaveCount(0);
  await expect(map).toHaveCSS("pointer-events", "none");

  // A right click over a frame whose block isn't selected is the editor's, with its menu.
  await page.mouse.click(...(Object.values(await middle(map)) as [number, number]), { button: "right" });
  await expect(page.getByRole("menu")).toBeVisible();
  expect((await reached(map)).menus).toBe(0);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toBeHidden();

  // Selected means the block itself: with the section around it selected, a frame inside still doesn't take the pointer.
  await preview.getByRole("heading", { name: "Boxed" }).click();
  await expect(selected(page)).toContainText("Section");
  await expect(bay).toHaveCSS("pointer-events", "none");
  await page.mouse.click(...(Object.values(await middle(bay)) as [number, number]));
  await expect(selected(page)).toContainText("Embed");
  expect((await reached(bay)).clicks).toBe(0);
  // And the first map gave the pointer back when the selection moved away.
  await expect(map).toHaveCSS("pointer-events", "none");
});
