import { expect, test } from "@playwright/test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// SCALE-3: the editor on 56k imported entries. Results join .import/measure.json under "editor".
const app = join(import.meta.dirname, "../..");
const since = (started: number) => Math.round(performance.now() - started);

test("the editor on the full import", async ({ page, context }) => {
  const measured = JSON.parse(readFileSync(join(app, ".import/measure.json"), "utf8")) as { largestPages?: Record<string, { path: string }>; editor?: unknown };
  await context.request.post("/admin/login", { form: { username: "admin", password: "admin" } });
  const result: Record<string, unknown> = {};

  // The pages list: 37k pages as a tree, a search over them, and a filter by type.
  let started = performance.now();
  await page.goto("/admin");
  const status = page.locator(".cms-pager").getByRole("status");
  await expect(status).toHaveText(/ of \d+$/, { timeout: 120_000 });
  result.pagesListMs = since(started);
  result.pagesListSays = await status.textContent();
  started = performance.now();
  await page.getByRole("searchbox", { name: "Search pages" }).fill("inflation");
  await expect(status).not.toHaveText(result.pagesListSays as string, { timeout: 60_000 });
  result.pagesSearchMs = since(started);
  result.pagesSearchSays = await status.textContent();
  await page.getByRole("searchbox", { name: "Search pages" }).fill("");
  await expect(status).toHaveText(result.pagesListSays as string, { timeout: 60_000 });
  started = performance.now();
  await page.getByRole("combobox", { name: "Page type" }).selectOption("article-page");
  await expect(status).not.toHaveText(result.pagesListSays as string, { timeout: 60_000 });
  result.pagesFilterMs = since(started);

  // A content list of 11k entries: open, search, save the search, apply it again.
  started = performance.now();
  await page.goto("/admin/content/item-cpi-table");
  await expect(page.locator("tbody tr").first()).toBeVisible({ timeout: 60_000 });
  result.listMs = since(started);
  started = performance.now();
  await page.getByRole("searchbox", { name: /^Search / }).fill("2020");
  await expect(page.locator("tbody tr").first()).toContainText("2020", { timeout: 60_000 });
  result.listSearchMs = since(started);
  await page.getByRole("button", { name: "Save search" }).click();
  const naming = page.getByRole("dialog");
  if (await naming.isVisible().catch(() => false)) {
    await naming.getByRole("textbox").first().fill("Twenty-twenty");
    await naming.getByRole("button", { name: /Save/ }).click();
  }
  await page.getByRole("searchbox", { name: /^Search / }).fill("");
  const savedSearch = page.getByRole("navigation", { name: "Saved searches" }).getByRole("button").first();
  started = performance.now();
  await savedSearch.click();
  await expect(page.locator("tbody tr").first()).toContainText("2020", { timeout: 60_000 });
  result.savedSearchMs = since(started);

  // The 36k answer pages as a content list (TEST-4): open, search, save the search, apply it again.
  const answers: Record<string, unknown> = {};
  started = performance.now();
  await page.goto("/admin/content/answer-page");
  await expect(page.locator("tbody tr").first()).toBeVisible({ timeout: 120_000 });
  answers.listMs = since(started);
  answers.says = (await page.locator(".cms-pager [role=status]").textContent())?.trim();
  started = performance.now();
  await page.getByRole("searchbox", { name: /^Search / }).fill("inflation");
  // Ranked by the whole text, so the first row's title needn't say it: the count says the search is applied.
  await expect(page.locator(".cms-pager [role=status]")).not.toHaveText((answers.says as string).trim(), { timeout: 60_000 });
  answers.searchSays = (await page.locator(".cms-pager [role=status]").textContent())?.trim();
  answers.searchMs = since(started);
  await page.getByRole("button", { name: "Save search" }).click();
  const answersNaming = page.getByRole("dialog");
  if (await answersNaming.isVisible().catch(() => false)) {
    await answersNaming.getByRole("textbox").first().fill("Inflation answers");
    await answersNaming.getByRole("button", { name: /Save/ }).click();
  }
  await page.getByRole("searchbox", { name: /^Search / }).fill("");
  started = performance.now();
  await page.getByRole("navigation", { name: "Saved searches" }).getByRole("button").first().click();
  await expect(page.locator(".cms-pager [role=status]")).toHaveText(answers.searchSays as string, { timeout: 60_000 });
  answers.savedSearchMs = since(started);
  // FILTER-7: a filtered page of the answer pages, opened as the unfiltered one was, and the server's answer alone for
  // each, the median of five.
  started = performance.now();
  await page.goto("/admin/content/answer-page?f=%24status.anyOf%3Apublished&f=title.contains%3Aincome");
  await expect(page.locator("tbody tr").first()).toBeVisible({ timeout: 120_000 });
  answers.filteredMs = since(started);
  answers.filteredSays = (await page.locator(".cms-pager [role=status]").textContent())?.trim();
  const listView = async (query: Record<string, unknown>) => {
    const times: number[] = [];
    for (let run = 0; run < 6; run++) {
      const at = performance.now();
      await page.request.post("/admin/api/listView", { headers: { "x-cms-editor": "1" }, data: { args: [{ type: "answer-page", page: 1, pageSize: 10, ...query }] } });
      if (run > 0) times.push(since(at));
    }
    return times.sort((a, b) => a - b)[2];
  };
  answers.apiUnfilteredMs = await listView({});
  // The call the list made before M50, unfiltered: the time "today" FILTER-7 compares with.
  const before: number[] = [];
  for (let run = 0; run < 6; run++) {
    const at = performance.now();
    await page.request.post("/admin/api/listEntries", { headers: { "x-cms-editor": "1" }, data: { args: ["answer-page", { page: 1, pageSize: 10 }] } });
    if (run > 0) before.push(since(at));
  }
  answers.apiBeforeMs = before.sort((a, b) => a - b)[2];
  answers.apiFilteredMs = await listView({ filter: { match: "all", items: [{ column: "$status", op: "anyOf", value: ["published"] }, { column: "title", op: "contains", value: "income" }] } });
  answers.apiPathSortedMs = await listView({ filter: { match: "all", items: [{ column: "path", op: "startsWith", value: "/answers/what-is-the-income" }] }, sort: { field: "title", direction: "asc" } });
  result.answerPages = answers;

  // Bulk publish of 1,000 entries through the editor's own action: drafts of 1,000 answer pages, chosen on the list,
  // published with its Publish button. Only the publish is timed.
  const call = async (name: string, args: unknown[]) =>
    ((await (await page.request.post(`/admin/api/${name}`, { headers: { "x-cms-editor": "1" }, data: { args } })).json()) as { value: unknown }).value;
  const ids: string[] = [];
  for (let at = 1; ids.length < 1000; at++) {
    const { rows } = (await call("listEntries", ["answer-page", { page: at, pageSize: 100 }])) as { rows: { id: string }[] };
    if (rows.length === 0) break;
    ids.push(...rows.map((row) => row.id).slice(0, 1000 - ids.length));
  }
  started = performance.now();
  for (const id of ids) {
    const entry = (await call("loadEntry", [id])) as { data: Record<string, unknown>; revision?: string };
    await call("saveDraft", [id, { ...entry.data, title: `${String(entry.data.title)} (edited)` }, entry.revision]);
  }
  const draftsMs = since(started);
  // A hundred to a page (TABLE-3), so ten pages hold the thousand.
  await page.goto("/admin/content/answer-page?size=100");
  await page.getByRole("searchbox", { name: /^Search / }).fill("(edited)");
  const pager = page.locator(".cms-pager");
  await expect(pager).toContainText(/of 1,?000/, { timeout: 120_000 });
  // A page type's list is a page list (TYPES-2): its selection is of pages.
  const bar = page.getByRole("toolbar", { name: /^Selected (entries|pages)$/ });
  const range = pager.getByRole("status");
  for (let turn = 0; turn < 10; turn++) {
    await page.locator("thead").getByRole("checkbox").check();
    await expect(bar).toContainText(`${(turn + 1) * 100} selected`);
    if (turn === 9) break;
    const shown = await range.textContent();
    await page.getByRole("button", { name: /Next/ }).click();
    await expect(range).not.toHaveText(shown ?? "");
  }
  await expect(bar).toContainText("1000 selected");
  // A change to several entries is asked about first (UNDO-4); the publish is timed from the dialog's answer.
  await bar.getByRole("button", { name: "Publish…", exact: true }).click();
  started = performance.now();
  await page.getByRole("dialog", { name: /^Publish 1,?000 (entries|pages)\?$/ }).getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByText(/Published 1,?000 (entries|pages)/)).toBeVisible({ timeout: 600_000 });
  result.bulkPublish = { entries: ids.length, draftsMs, publishMs: since(started), perEntryMs: Number((since(started) / ids.length).toFixed(1)) };

  // The largest page in the editor: from opening it to its outline and preview, then the palette.
  for (const [type, largest] of Object.entries(measured.largestPages ?? {})) {
    await page.goto("/admin");
    await page.getByRole("searchbox", { name: "Search pages" }).fill(largest.path);
    const row = page.locator("tbody tr").filter({ hasText: largest.path }).first();
    await expect(row).toBeVisible({ timeout: 60_000 });
    started = performance.now();
    await row.getByRole("link").first().click();
    await expect(page.getByRole("tree", { name: "Blocks" }).getByRole("treeitem").first()).toBeVisible({ timeout: 120_000 });
    await expect.poll(() => page.frames().some((candidate) => candidate.url().includes("/admin/preview")), { timeout: 60_000 }).toBe(true);
    const frame = page.frames().find((candidate) => candidate.url().includes("/admin/preview"))!;
    await expect(frame.locator("main").first()).toBeVisible({ timeout: 60_000 });
    // The page's blocks are drawn: its first heading, paragraph or text.
    await expect(frame.locator("main :is(h1, h2, p, .cms-rich-text)").first()).toBeVisible({ timeout: 60_000 });
    result[`ready ${type}`] = { ms: since(started), outlineRows: await page.getByRole("tree", { name: "Blocks" }).getByRole("treeitem").count() };
  }
  started = performance.now();
  await page.getByRole("tab", { name: "Insert" }).click();
  const palette = page.getByRole("region", { name: "Add block" }).locator("button:not([data-fragment])");
  await expect(palette.first()).toBeVisible({ timeout: 60_000 });
  result.palette = { ms: since(started), components: await palette.count() };

  // What the editor and its preview load: the admin build's JavaScript.
  const dir = join(app, "dist/client/_admin");
  const files = readdirSync(dir).filter((name) => name.endsWith(".js"));
  const bytes = (match: RegExp) => files.filter((name) => match.test(name)).reduce((sum, name) => sum + statSync(join(dir, name)).size, 0);
  result.bundles = { totalBytes: bytes(/./), files: files.length, editorEntryBytes: bytes(/^editor-/), previewEntryBytes: bytes(/^preview-/), configBytes: bytes(/^cms\.config-/) };

  const { writeFileSync } = await import("node:fs");
  writeFileSync(join(app, ".import/measure.json"), `${JSON.stringify({ ...measured, editor: result }, null, 2)}\n`);
  console.log(JSON.stringify(result, null, 2));
});
