import type { Page } from "@playwright/test";
import { showInsert } from "./editor";
import { expect, test } from "./fixtures";

const panel = (page: Page) => page.getByRole("complementary", { name: "Properties" });

test("STYLEUI-9: an element chosen from the component's list, an anchor per block, and an in-page link that reaches it", async ({ page }, testInfo) => {
  const path = `/html-${testInfo.project.name}`;
  await page.goto("/admin");
  await page.getByRole("button", { name: "New page" }).click();
  const dialog = page.getByRole("dialog", { name: "New page" });
  await dialog.getByLabel("Type", { exact: true }).selectOption("landingPage");
  await dialog.getByLabel("Title", { exact: true }).fill("Anchors");
  await dialog.getByLabel("Address", { exact: true }).fill(path);
  await dialog.getByRole("button", { name: "Create page" }).click();
  await expect(page).toHaveURL(/\/admin\/pages\/[\w-]{8,}(\?|$)/);
  await expect.poll(() => page.frames().some((candidate) => candidate.url().includes("/admin/preview"))).toBe(true);
  const frame = () => page.frames().find((candidate) => candidate.url().includes("/admin/preview"))!;

  // A section, drawn as an article: the component offers three elements and nothing else.
  await (await showInsert(page)).getByRole("button", { name: "Add Section", exact: true }).click();
  await panel(page).getByLabel("Heading", { exact: true }).fill("The story");
  const html = panel(page).getByRole("group", { name: "HTML" });
  const element = html.getByLabel("Element", { exact: true });
  await expect(element.locator("option")).toHaveText(["section", "article", "div"]);
  await element.selectOption("article");
  await expect(frame().locator("article", { has: frame().getByRole("heading", { name: "The story" }) })).toBeVisible();
  await html.getByLabel("Anchor", { exact: true }).fill("the story");
  // Spaces become dashes as they are typed, and the help says how to link to it.
  await expect(html.getByLabel("Anchor", { exact: true })).toHaveValue("the-story");
  await expect(html).toContainText("Links to #the-story lead here.");
  await expect(frame().locator("article#the-story")).toBeVisible();

  // A button with an anchor that another block already has is refused, with a plain reason.
  await (await showInsert(page)).getByRole("button", { name: "Add Button", exact: true }).click();
  await panel(page).getByLabel("Label", { exact: true }).fill("Read more");
  await panel(page).getByLabel("To type").selectOption("internal");
  await panel(page).getByRole("button", { name: "Choose…" }).click();
  await panel(page).getByRole("searchbox").fill("about");
  await panel(page).getByRole("option", { name: /About/ }).click();
  const buttonAnchor = panel(page).getByRole("group", { name: "HTML" }).getByLabel("Anchor", { exact: true });
  await buttonAnchor.fill("the-story");
  await expect(buttonAnchor).toHaveAccessibleDescription(/Another block on this page has this anchor/);
  await buttonAnchor.fill("read-more");
  await expect(frame().locator("a#read-more")).toHaveText("Read more");
  // No free-form attributes anywhere: the HTML group holds the anchor alone for a component without element choices.
  await expect(panel(page).getByRole("group", { name: "HTML" }).getByRole("textbox")).toHaveCount(1);
  await page.getByRole("tab", { name: "Style" }).click();
  await page.getByRole("region", { name: "Styles" }).getByRole("radiogroup", { name: "Variant" }).getByRole("radio", { name: "Ghost" }).click();

  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.locator(".cms-publication")).toHaveText("Published");

  // Published: the article and the button carry their anchors, the button its variant, and a link to an anchor lands on it.
  await page.goto(`${path}#read-more`);
  await expect(page.locator("article#the-story")).toContainText("The story");
  await expect(page.locator(":target")).toHaveAttribute("id", "read-more");
  await expect(page.locator("#read-more")).toHaveClass(/\bv-Button-ghost\b/);
  await expect(page.locator("#read-more")).toHaveCSS("color", "rgb(31, 78, 95)");
});
