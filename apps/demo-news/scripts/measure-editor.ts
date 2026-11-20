import { expect, test } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

const stats = (samples: number[]) => {
  const sorted = [...samples].sort((a, b) => a - b);
  const at = (q: number) => Number(sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]!.toFixed(2));
  return { median: at(0.5), p95: at(0.95), max: at(1), runs: sorted.length };
};

// The editor on the newspaper's front page, a realistic large page; and image variants made on first request.
test("the front page in the editor, and image transforms", async ({ page, context, request }) => {
  // Image variants: each URL in the front page's srcsets is made on its first request, then read from storage.
  const html = await (await request.get("/")).text();
  const urls = [...new Set([...html.matchAll(/(\/media\/[^\s"]+\?w=\d+[^\s",]*)/g)].map((match) => match[1]!.replaceAll("&amp;", "&")))].slice(0, 12);
  const timed = async (url: string) => {
    const started = performance.now();
    const response = await request.get(url);
    expect(response.ok()).toBe(true);
    await response.body();
    return performance.now() - started;
  };
  const first: number[] = [];
  for (const url of urls) first.push(await timed(url));
  const cached: number[] = [];
  for (let run = 0; run < 5; run++) for (const url of urls) cached.push(await timed(url));

  await context.request.post("/admin/login", { form: { username: "admin", password: "admin" } });
  const opened = Date.now();
  await page.goto("/admin/pages/page-home");
  const outline = page.getByRole("tree", { name: "Blocks" });
  await expect(outline.getByRole("treeitem").first()).toBeVisible({ timeout: 120_000 });
  const frame = page.frames().find((candidate) => candidate.url().includes("/admin/preview"))!;
  await expect(frame.locator("main").first()).toBeVisible();
  await expect(frame.locator("main img").first()).toBeVisible();
  const editorReadyMs = Date.now() - opened;
  const outlineRows = await outline.getByRole("treeitem").count();

  await page.getByRole("tab", { name: "Insert" }).click();
  await expect(page.getByRole("button", { name: "Add Text", exact: true })).toBeVisible();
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
    const untilMutation = (target: Node, action: () => void, options: MutationObserverInit = { childList: true, characterData: true, subtree: true }) =>
      new Promise<number>((resolve, reject) => {
        const Observer = (preview as unknown as { MutationObserver: typeof MutationObserver }).MutationObserver;
        const started = performance.now();
        const giveUp = setTimeout(() => reject(new Error(`No change in the preview after: ${action}`)), 10_000);
        const observer = new Observer(() => {
          observer.disconnect();
          clearTimeout(giveUp);
          resolve(performance.now() - started);
        });
        observer.observe(target, options);
        action();
      });
    const click = (selector: string) => (document.querySelector(selector) as HTMLElement).click();
    const main = previewDocument.querySelector("main")!;

    // A structural edit: a Text block added at the end until it is in the preview, then undone.
    const structural: number[] = [];
    for (let run = 0; run < 20; run++) {
      structural.push(await untilMutation(main, () => click('button[aria-label="Add Text"]'), { childList: true, subtree: true }));
      await settle();
      await untilMutation(main, () => click('button[aria-label="Undo"]'), { childList: true, subtree: true });
      await settle();
    }

    // Typing: a Text block is added and selected; one keystroke in its field until the preview's text changes.
    click('button[aria-label="Add Text"]');
    await settle();
    (document.querySelector('[role="tab"][aria-controls*="content"], [role="tab"][id*="content"]') as HTMLElement | null)?.click();
    await settle();
    const input = [...document.querySelectorAll("label")].find((label) => label.textContent === "Text")!.control as HTMLInputElement;
    const type = (value: string) => {
      input.value = value;
      input.dispatchEvent(new InputEvent("input", { bubbles: true }));
    };
    type("A first line");
    await settle();
    const typing: number[] = [];
    for (let run = 0; run < 40; run++) {
      typing.push(await untilMutation(main, () => type(`A line ${run}`)));
      await settle();
    }
    return { previewElements: previewDocument.querySelectorAll("main *").length, typingToPreviewMs: stats(typing), structuralEditToPreviewMs: stats(structural) };
  });

  const result = {
    measuredAt: new Date().toISOString(),
    page: "/ (the front page)",
    editorReadyMs,
    outlineRows,
    ...measured,
    imageVariants: { urls: urls.length, firstRequestMs: stats(first), cachedRequestMs: stats(cached) },
  };
  await mkdir("measurements", { recursive: true });
  await writeFile("measurements/editor.json", `${JSON.stringify(result, null, 2)}\n`);
  console.log(JSON.stringify(result, null, 2));
});
