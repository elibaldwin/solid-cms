import type { Frame, Page } from "@playwright/test";
import { expect } from "./fixtures";

/**
 * Opens the visual editor for a page and waits until the preview has rendered it.
 * With `fresh`, any draft left by an earlier test is discarded first, so the page starts as published.
 */
export async function openEditor(page: Page, id: string, options: { fresh?: boolean } = {}): Promise<Frame> {
  await page.goto(`/admin/pages/${id}`);
  const firstBlock = page.getByRole("navigation", { name: "Blocks" }).getByRole("button").first();
  await expect(firstBlock).toBeVisible();
  const discard = page.getByRole("button", { name: "Discard draft" });
  if (options.fresh && (await discard.isEnabled())) {
    await discard.click();
    await expect(discard).toBeDisabled();
    await expect(firstBlock).toBeVisible();
  }
  const frame = page.frames().find((candidate) => candidate.url().includes("/admin/preview"));
  if (!frame) throw new Error("The preview frame did not load.");
  return frame;
}

/**
 * A canonical form of a DOM subtree for comparing server-rendered and client-rendered output.
 * It drops what legitimately differs between the two: comments, Solid's hydration keys, the island
 * data script, the editor's own annotations (data-cms-*, contenteditable), attribute order, style formatting and declaration order, and whether a form value is an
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
      if (element.id === "cms-islands" || element.hasAttribute("data-cms-overlay")) continue;
      flush();
      const control = element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement;
      const attributes = [...element.attributes]
        .filter((attribute) => !["_hk", "contenteditable"].includes(attribute.name) && !attribute.name.startsWith("data-cms-") && !(control && attribute.name === "value"))
        .map((attribute) => `${attribute.name}=${JSON.stringify(attribute.name === "style" ? styleOf(element) : attribute.value)}`);
      if (control) attributes.push(`[value]=${JSON.stringify(element.value)}`);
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
