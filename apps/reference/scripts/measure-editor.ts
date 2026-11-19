import { expect, test } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { target } from "./target";

// QUAL-1: how the editor behaves on a page of about 500 blocks. Every number is taken inside the browser.
test("editor responsiveness on the large page", async ({ page, context }) => {
  await context.request.post("/admin/login", { form: { username: "admin", password: "admin" } });

  const opened = Date.now();
  await page.goto("/admin/pages/gen-large");
  const outline = page.getByRole("tree", { name: "Blocks" });
  await expect(outline.getByRole("treeitem").first()).toBeVisible({ timeout: 120_000 });
  const frame = page.frames().find((candidate) => candidate.url().includes("/admin/preview"))!;
  await expect(frame.locator("main article").first()).toBeVisible();
  const editorReadyMs = Date.now() - opened;

  // Select the hero, so the props and style panels are showing a block.
  await outline.getByRole("treeitem", { name: "Hero", exact: true }).click();
  await expect(page.getByLabel("Title", { exact: true })).toBeVisible();

  const measured = await page.evaluate(async () => {
    const preview = (document.querySelector("iframe") as HTMLIFrameElement).contentWindow!;
    const previewDocument = preview.document;
    const frameTick = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    const settle = async () => {
      await frameTick();
      await frameTick();
    };
    const stats = (samples: number[]) => {
      const sorted = [...samples].sort((a, b) => a - b);
      const at = (q: number) => Number(sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]!.toFixed(2));
      return { median: at(0.5), p95: at(0.95), max: at(1), runs: sorted.length };
    };
    /** Runs an action and resolves with the time until the preview's DOM changes under `target`. */
    const untilMutation = (target: Node, action: () => void, options: MutationObserverInit = { childList: true, characterData: true, subtree: true }) =>
      new Promise<number>((resolve, reject) => {
        const MutationObserverInPreview = (preview as unknown as { MutationObserver: typeof MutationObserver }).MutationObserver;
        const started = performance.now();
        const giveUp = setTimeout(() => reject(new Error(`No change in the preview after: ${action}`)), 10_000);
        const observer = new MutationObserverInPreview(() => {
          observer.disconnect();
          clearTimeout(giveUp);
          resolve(performance.now() - started);
        });
        observer.observe(target, options);
        action();
      });
    /** Runs an action and resolves with the time until a condition holds, checked once per animation frame. */
    const untilFrame = async (action: () => void, done: () => boolean) => {
      const started = performance.now();
      action();
      for (let frames = 0; frames < 600 && !done(); frames++) await frameTick();
      return performance.now() - started;
    };
    const click = (selector: string) => (document.querySelector(selector) as HTMLElement).click();
    const type = (input: HTMLInputElement, value: string) => {
      input.value = value;
      input.dispatchEvent(new InputEvent("input", { bubbles: true }));
    };

    // Typing: one keystroke in the props panel until the heading's text changes in the preview.
    const tab = async (name: string) => {
      ([...document.querySelectorAll('[role="tab"]')].find((candidate) => candidate.textContent?.trim() === name) as HTMLElement).click();
      await settle();
    };
    const title = [...document.querySelectorAll("label")].find((label) => label.textContent === "Title")!.control as HTMLInputElement;
    const heading = previewDocument.querySelector("main h1")!;
    const typing: number[] = [];
    for (let run = 0; run < 40; run++) {
      typing.push(await untilMutation(heading, () => type(title, `Large page ${run}`)));
      await settle();
    }

    // A style change: adding a declaration until the page's stylesheet is rewritten.
    const styles = previewDocument.getElementById("cms-styles")!;
    await tab("Style");
    // The Layout section's Display control: one click sets a declaration, the next one changes it.
    const layout = [...document.querySelectorAll("button[aria-expanded]")].find((button) => button.textContent?.trim().startsWith("Layout")) as HTMLElement | undefined;
    if (layout?.getAttribute("aria-expanded") === "false") {
      layout.click();
      await settle();
    }
    const display = (name: string) =>
      [...document.querySelectorAll('[role="radiogroup"][aria-label="Display"] [role="radio"]')].find((radio) => (radio.getAttribute("aria-label") ?? radio.textContent ?? "").trim() === name) as HTMLElement;
    const style: number[] = [];
    for (let run = 0; run < 20; run++) {
      style.push(await untilMutation(styles, () => display("Flex").click()));
      await settle();
      await untilMutation(styles, () => display("Block").click());
      await settle();
    }

    // A structural edit: adding a block until it is in the preview, then undoing it.
    const main = previewDocument.querySelector("main")!;
    await tab("Insert");
    const structural: number[] = [];
    for (let run = 0; run < 20; run++) {
      structural.push(await untilMutation(main, () => click('button[aria-label="Add Hero"]'), { childList: true }));
      await settle();
      await untilMutation(main, () => click('button[aria-label="Undo"]'), { childList: true });
      await settle();
    }

    // Selection: a click on a block in the preview until its outline is drawn around it. The overlay follows
    // geometry once per animation frame, so this is measured in whole frames.
    const overlay = previewDocument.querySelector("[data-cms-overlay]")!;
    const cards = [...previewDocument.querySelectorAll("main article")].slice(0, 30) as HTMLElement[];
    const selection: number[] = [];
    for (const card of cards) {
      card.scrollIntoView({ block: "center" });
      await settle();
      const box = card.getBoundingClientRect();
      const MouseEventInPreview = (preview as unknown as { MouseEvent: typeof MouseEvent }).MouseEvent;
      const outlined = () =>
        [...overlay.children].some((outline) => {
          const drawn = outline.getBoundingClientRect();
          return Math.abs(drawn.x - box.x) < 1 && Math.abs(drawn.y - box.y) < 1 && Math.abs(drawn.width - box.width) < 1;
        });
      selection.push(await untilFrame(() => card.dispatchEvent(new MouseEventInPreview("click", { bubbles: true, clientX: box.x + 5, clientY: box.y + 5 })), outlined));
      await settle();
    }

    // Dragging: the cost of working out the drop target for one pointer position, which runs on every pointer move.
    const bridge = (preview as unknown as { __cmsPreview: { dropTargetAt(x: number, y: number, dragged: { type: string }): unknown; clearDrop(): void } }).__cmsPreview;
    const drag: number[] = [];
    for (let run = 0; run < 300; run++) {
      const started = performance.now();
      bridge.dropTargetAt(100 + (run % 20) * 40, 50 + (run % 15) * 50, { type: "Hero" });
      drag.push(performance.now() - started);
    }
    bridge.clearDrop();

    return {
      previewElements: previewDocument.querySelectorAll("main *").length,
      typingToPreviewMs: stats(typing),
      styleChangeToPreviewMs: stats(style),
      structuralEditToPreviewMs: stats(structural),
      selectionToOutlineMs: stats(selection),
      dropTargetPerPointerMoveMs: stats(drag),
    };
  });

  const result = { measuredAt: new Date().toISOString(), database: target.label, page: "/large (gen-large)", editorReadyMs, ...measured };
  await mkdir("measurements", { recursive: true });
  await writeFile(`measurements/editor.${target.name}.json`, `${JSON.stringify(result, null, 2)}\n`);
  console.log(JSON.stringify(result, null, 2));
});
