import type { APIRequestContext, Page } from "@playwright/test";
import { openEditor, outlineRow } from "../../reference/e2e/editor";
import { expect, test } from "../../reference/e2e/fixtures";

// DEMO-NEWS-6: a reporter's afternoon, from a new story to the front page.
const TITLE = "Gull Point light shines again after storm repairs";
const PATH = "/news/gull-point-light-shines-again";
const LINKED = "/coast/seal-pup-season-begins-gull-point";
const cache = async (request: APIRequestContext, path: string) => (await request.get(path)).headers()["x-cms-cache"];
const panel = (page: Page) => page.getByRole("complementary", { name: "Properties" });
const toolbar = (page: Page) => panel(page).getByRole("toolbar", { name: "Body formatting" });

test("DEMO-NEWS-6: write a story with a photo and a pull quote, link it, publish it, lead with it; exactly the pages that show it change", async ({ page, request }) => {
  test.setTimeout(90_000);
  // Every page involved, and some that aren't, are in the site's cache to begin with.
  const shown = ["/", "/news", LINKED];
  const unrelated = ["/sports", "/business/second-gear-bike-shop-opens-lantern-row", "/authors/june-oakes", "/tags/regatta", "/coast"];
  for (const path of [...shown, ...unrelated]) {
    await request.get(path);
    expect(await cache(request, path), path).toBe("hit");
  }

  // 1. A new article, from the "Story" template, with what an article can't be without.
  await page.goto("/admin");
  await page.getByRole("button", { name: "New page" }).click();
  const dialog = page.getByRole("dialog", { name: "New page" });
  await dialog.getByLabel("Type", { exact: true }).selectOption("article");
  await dialog.getByRole("radio", { name: /Story/ }).check();
  await dialog.getByLabel("Title", { exact: true }).fill(TITLE);
  await dialog.getByLabel("Address", { exact: true }).fill(PATH);
  const section = dialog.getByRole("group", { name: "Section" });
  await section.getByRole("button", { name: "Choose…" }).click();
  await section.getByRole("option", { name: /Local News/ }).click();
  const byline = dialog.getByRole("group", { name: "Byline" });
  await byline.getByRole("button", { name: "Add…" }).click();
  await byline.getByRole("searchbox").fill("Hana");
  await byline.getByRole("option", { name: /Hana Brisk/ }).click();
  await dialog.getByLabel("Published", { exact: true }).fill("2026-11-19T16:00");
  await dialog.getByRole("textbox", { name: "Body" }).click();
  await page.keyboard.type("The beam at Gull Point lit the Sound again at dusk on Thursday, four weeks after Storm Ondine cracked its lantern glass.");
  await dialog.getByRole("button", { name: "Create page" }).click();
  await expect(page).toHaveURL(/\/admin\/pages\/[\w-]{8,}(\?|$)/);
  await expect(page.getByRole("tree", { name: "Blocks" }).getByRole("treeitem").first()).toBeVisible();
  const frame = page.frames().find((candidate) => candidate.url().includes("/admin/preview"))!;
  await expect(frame.getByRole("heading", { name: TITLE, level: 1 })).toBeVisible();

  // An inline photo from the library, and a pull quote, in the story's text.
  const body = panel(page).getByRole("textbox", { name: "Body" });
  await body.click();
  await page.keyboard.press("ControlOrMeta+End");
  await page.keyboard.press("Enter");
  await toolbar(page).getByRole("button", { name: "Image", exact: true }).click();
  const assets = page.getByRole("dialog", { name: "Choose an asset" });
  await assets.getByRole("searchbox").fill("lighthouse");
  await assets.getByRole("button", { name: /^Choose lighthouse\.jpg/ }).click();
  await expect(frame.locator('main .ledger-body img[alt="A tall white lighthouse against a pale sky"]')).toBeVisible();
  await toolbar(page).getByRole("button", { name: "Embed a block", exact: true }).click();
  await page.getByRole("menuitem", { name: "Pull quote" }).click();
  const quoting = page.getByRole("dialog", { name: "Pull quote" });
  await quoting.getByLabel("Quote", { exact: true }).fill("You don't notice the light until it's gone.");
  await quoting.getByLabel("Said by", { exact: true }).fill("Declan Roe, harbormaster");
  await quoting.getByRole("button", { name: "Insert" }).click();
  await expect(frame.locator("main .ledger-body figure.ledger-quote blockquote")).toHaveText("You don't notice the light until it's gone.");

  // 2. Linked to an existing story, as a follow-up of it.
  const related = panel(page).getByRole("group", { name: "Related stories" });
  await related.getByRole("button", { name: "Add…" }).click();
  await related.getByRole("searchbox").fill("First grey seal pup");
  await related.getByRole("option", { name: /First grey seal pup of the season born at Gull Point/ }).click();
  await expect(frame.getByRole("heading", { name: "Related stories" })).toBeVisible();

  // 3. Published.
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.locator(".cms-publication")).toHaveText("Published");
  const story = await (await request.get(PATH)).text();
  expect(story).toContain(TITLE);
  expect(story).toContain("You don't notice the light until it's gone.");
  expect(story).toMatch(/<img[^>]+alt="A tall white lighthouse against a pale sky"/);

  // 5. The front page (its latest list), the section front and the linked story's follow-ups are new; nothing else is.
  for (const path of shown) expect(await cache(request, path), path).toBe("miss");
  for (const path of unrelated) expect(await cache(request, path), path).toBe("hit");
  const linked = await (await request.get(LINKED)).text();
  expect(linked).toMatch(new RegExp(`Stories that follow this one[\\s\\S]*${TITLE}`));
  expect(await (await request.get("/news")).text()).toContain(TITLE);

  // 4. Pinned as the front page's lead.
  await openEditor(page, "page-home");
  await outlineRow(page, "Lead story").click();
  const pick = panel(page).getByRole("group", { name: "Story" });
  await pick.getByRole("button", { name: "Change…" }).click();
  await pick.getByRole("searchbox").fill("Gull Point light");
  await pick.getByRole("option", { name: new RegExp(TITLE) }).click();
  const preview = page.frames().find((candidate) => candidate.url().includes("/admin/preview"))!;
  await expect(preview.locator(".ledger-lead-title")).toHaveText(TITLE);
  await expect(page.locator(".cms-save-state")).not.toHaveAttribute("data-state", "clean");
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.locator(".cms-save-state")).toHaveAttribute("data-state", "clean");
  const front = await request.get("/");
  expect(front.headers()["x-cms-cache"]).toBe("miss");
  expect(await front.text()).toMatch(new RegExp(`class="ledger-lead-title"><a href="${PATH}">${TITLE}`));
  // (Publishing the front page itself is another matter: every page's footer links to it, so every page is new.)
});
