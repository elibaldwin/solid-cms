import type { Frame, Locator, Page } from "@playwright/test";
import { expect } from "./fixtures";

/** The outline tree, and the row of the block (or slot) with a given name. */
export const outline = (page: Page): Locator => page.getByRole("tree", { name: "Blocks" });
export const outlineRow = (page: Page, name: string): Locator => outline(page).getByRole("treeitem", { name, exact: true });
/** The left panel shows either the outline or the palette. */
export const showOutline = (page: Page) => page.getByRole("tab", { name: "Outline" }).click();
export async function showInsert(page: Page): Promise<Locator> {
  await page.getByRole("tab", { name: "Insert" }).click();
  return page.getByRole("region", { name: "Add block" });
}
/** Runs one of the page actions kept in the top bar's "More actions" menu. */
export async function pageAction(page: Page, name: "Discard draft" | "Unpublish"): Promise<void> {
  await page.getByRole("button", { name: "More actions" }).click();
  await page.getByRole("menuitem", { name }).click();
  // Both ask first, saying what they do (UNDO-1, UNDO-4).
  await page.getByRole("dialog").getByRole("button", { name, exact: true }).click();
}

/**
 * Opens the visual editor for a page and waits until the preview has rendered it.
 * With `fresh`, any draft left by an earlier test is discarded first, so the page starts as published.
 */
/** Presses Publish (the bar's, a form's or the named one) and then Publish in the dialog that asks first (CONFIRM-1). */
export async function publish(page: Page, name = "Publish"): Promise<void> {
  await page.getByRole("button", { name, exact: true }).click();
  await page.getByRole("dialog", { name: /^Publish “/ }).getByRole("button", { name: "Publish", exact: true }).click();
}

export async function openEditor(page: Page, id: string, options: { fresh?: boolean } = {}): Promise<Frame> {
  await page.goto(`/admin/pages/${id}`);
  const firstBlock = outline(page).getByRole("treeitem").first();
  await expect(firstBlock).toBeVisible();
  if (options.fresh) {
    await page.getByRole("button", { name: "More actions" }).click();
    const discard = page.getByRole("menuitem", { name: "Discard draft" });
    await expect(discard).toBeVisible();
    if (await discard.isEnabled()) {
      await discard.click();
      await page.getByRole("dialog", { name: "Discard unpublished changes?" }).getByRole("button", { name: "Discard draft", exact: true }).click();
      await expect(page.locator(".cms-publication")).toHaveText("Published");
      await expect(firstBlock).toBeVisible();
    } else {
      await page.keyboard.press("Escape");
      await expect(discard).toBeHidden();
    }
  }
  const frame = page.frames().find((candidate) => candidate.url().includes("/admin/preview"));
  if (!frame) throw new Error("The preview frame did not load.");
  return frame;
}

/**
 * A canonical form of a DOM subtree for comparing server-rendered and client-rendered output.
 * It drops what legitimately differs between the two: comments, Solid's hydration keys, the islands'
 * data scripts, the editor's own annotations (data-cms-*, contenteditable), attribute order, style formatting and declaration order, and whether a form value is an
 * attribute or a property.
 * Runs in the browser, so it must not close over anything.
 */
export function canonical(root: Element): string {
  const out: string[] = [];
  let text = "";
  const flush = () => {
    if (text) out.push(JSON.stringify(text));
    text = "";
  };
  // Client rendering sets static style properties before dynamic ones, so declaration order differs.
  const styleOf = (element: HTMLElement) =>
    [...element.style]
      .map((property) => `${property}: ${element.style.getPropertyValue(property)}`)
      .sort()
      .join("; ");
  const walk = (node: Node) => {
    for (const child of node.childNodes) {
      if (child.nodeType === 3) text += child.nodeValue ?? "";
      if (child.nodeType !== 1) continue;
      const element = child as HTMLElement;
      if (element.id === "cms-islands" || element.id.startsWith("cms-islands-") || element.hasAttribute("data-cms-overlay")) continue;
      flush();
      const control = element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement;
      const attributes = [...element.attributes]
        .filter((attribute) => !["_hk", "contenteditable"].includes(attribute.name) && !attribute.name.startsWith("data-cms-") && !(control && ["value", "checked"].includes(attribute.name)))
        .map((attribute) => `${attribute.name}=${JSON.stringify(attribute.name === "style" ? styleOf(element) : attribute.value)}`);
      if (control) attributes.push(`[value]=${JSON.stringify(element.value)}`);
      if (element instanceof HTMLInputElement && ["checkbox", "radio"].includes(element.type)) attributes.push(`[checked]=${element.checked}`);
      out.push(`<${element.localName} ${attributes.sort().join(" ")}>`);
      walk(element);
      flush();
      out.push(`</${element.localName}>`);
    }
  };
  walk(root);
  flush();
  return out.join("\n");
}

/**
 * Chooses entries for a reference field in the entry picker (CHOOSE-1): opens it from the field's button, searches for
 * each name, and picks its row, ticking it where several are chosen. `type` picks the type control's choice first.
 */
export async function chooseEntries(page: Page, field: Locator, names: readonly (string | RegExp)[], options: { type?: string; search?: string } = {}): Promise<void> {
  await field.getByRole("button", { name: /(choose|change)…$/i }).click();
  const dialog = page.getByRole("dialog", { name: /^(Choose|Filter by) / }).last();
  await expect(dialog.getByRole("table")).toBeVisible();
  if (options.type) await dialog.getByRole("combobox", { name: "Type" }).selectOption(options.type);
  const many = (await dialog.getByRole("button", { name: "Choose", exact: true }).count()) > 0;
  const search = dialog.getByRole("searchbox");
  for (const name of names) {
    const words = options.search ?? (typeof name === "string" ? name : /^[\w\s'-]+$/.test(name.source) ? name.source : "");
    await search.fill(words);
    const row = dialog.locator("tbody tr").filter({ has: page.locator(".cms-pick > .cms-table-primary", { hasText: name }) }).first();
    await expect(row).toBeVisible();
    if (many) await row.getByRole("checkbox").check();
    else await row.click();
  }
  if (many) await dialog.getByRole("button", { name: "Choose", exact: true }).click();
  await expect(dialog).toHaveCount(0);
}
