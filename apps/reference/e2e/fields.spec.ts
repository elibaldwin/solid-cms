import type { Page } from "@playwright/test";
import { expect, outlineRow, showInsert, showOutline, test } from "@cms/e2e";

const panel = (page: Page) => page.getByRole("complementary", { name: "Properties" });

test("the M22 SHOULDs: a multi-select, hosts an image may come from, a file from anywhere, raw HTML kept inert, and a highlight theme", async ({ page, request }, testInfo) => {
  test.setTimeout(90_000);
  const path = `/fields-${testInfo.project.name}`;
  await page.goto("/admin");
  await page.getByRole("button", { name: "New page" }).click();
  const dialog = page.getByRole("dialog", { name: "New page" });
  await dialog.getByLabel("Type", { exact: true }).selectOption("landingPage");
  await dialog.getByLabel("Title", { exact: true }).fill("Fields");
  await dialog.getByLabel("Address", { exact: true }).fill(path);
  await dialog.getByRole("button", { name: "Create page" }).click();
  await expect(page).toHaveURL(/\/admin\/pages\/[\w-]{8,}(\?|$)/);
  await expect.poll(() => page.frames().some((candidate) => candidate.url().includes("/admin/preview"))).toBe(true);
  const frame = () => page.frames().find((candidate) => candidate.url().includes("/admin/preview"))!;
  const origin = new URL(page.url()).origin;

  // FIELD-3: several choices, kept in the choices' own order.
  await (await showInsert(page)).getByRole("button", { name: "Add Figure", exact: true }).click();
  const kinds = panel(page).getByRole("group", { name: "Kind" });
  await kinds.getByRole("checkbox", { name: "Map" }).check();
  await kinds.getByRole("checkbox", { name: "Chart" }).check();
  await expect(frame().locator("main figure").first()).toHaveAttribute("data-kinds", "Chart Map");

  // MEDIA-3: an address on a host the site doesn't list is refused, and says why. The preview still shows it while it is typed.
  await page.context().route("https://elsewhere.example.com/**", (route) => route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>' }));
  await panel(page).getByRole("radiogroup", { name: "Image source" }).getByRole("radio", { name: "From a URL" }).click();
  await panel(page).getByLabel("Address", { exact: true }).fill("https://elsewhere.example.com/chart.png");
  await expect(panel(page)).toContainText("is on elsewhere.example.com, which this site doesn't take images from");
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.locator(".cms-publication")).not.toHaveText("Published");
  await panel(page).getByLabel("Address", { exact: true }).fill(`${origin}/demo/mug.svg`);
  await expect(panel(page)).not.toContainText("which this site doesn't take images from");

  // MEDIA-4: a file by address, linked by its own name.
  await (await showInsert(page)).getByRole("button", { name: "Add Download", exact: true }).click();
  await panel(page).getByRole("radiogroup", { name: "File source" }).getByRole("radio", { name: "From a URL" }).click();
  await panel(page).getByLabel("Address", { exact: true }).fill(`${origin}/data/rain%20fall.csv`);
  await expect(frame().locator("main a[data-remote]")).toHaveText("rain fall.csv");
  // And one from the library: a CSV uploaded from the picker, which lists only the kinds the field takes.
  await (await showInsert(page)).getByRole("button", { name: "Add Download", exact: true }).click();
  await panel(page).getByRole("group", { name: "File from the library" }).getByRole("button", { name: /Choose/ }).click();
  const choosing = page.getByRole("dialog", { name: "Choose an asset" });
  await expect(choosing.getByRole("button", { name: /^Choose harbor\.jpg/ })).toHaveCount(0);
  await choosing.locator('input[type="file"]').setInputFiles({ name: `rain-${testInfo.project.name}.csv`, mimeType: "text/csv", buffer: Buffer.from("month,mm\nJan,81\n") });
  await expect(choosing).toBeHidden();
  await expect(frame().locator("main a:not([data-remote])")).toHaveText(`rain-${testInfo.project.name}.csv`, { timeout: 30_000 });

  // FIELD-4 and RAW-1: this site doesn't allow raw HTML, so the preview says it isn't drawn, and its script doesn't run.
  await (await showInsert(page)).getByRole("button", { name: "Add Raw HTML", exact: true }).click();
  await panel(page).getByLabel("HTML", { exact: true }).fill('<b class="raw">Hi</b><script>window.rawRan = true</script>');
  await expect(frame().locator("[data-cms-raw-html]")).toHaveText("Raw HTML isn't shown on this site's pages, so it isn't drawn here.");
  await expect(frame().locator("b.raw")).toHaveCount(0);
  expect(await frame().evaluate(() => (window as { rawRan?: boolean }).rawRan)).toBeUndefined();

  // RT-5: a highlight theme, drawn with the token the site's config names for it.
  await (await showInsert(page)).getByRole("button", { name: "Add Rich text", exact: true }).click();
  await showOutline(page);
  await outlineRow(page, "Rich text").click();
  await panel(page).getByRole("textbox", { name: "Body" }).click();
  await page.keyboard.type("Noted");
  await page.keyboard.press("Shift+Home");
  await panel(page).getByRole("toolbar", { name: "Body formatting" }).getByRole("button", { name: "Highlight", exact: true }).click();
  await page.getByRole("menu", { name: "Highlight" }).getByRole("menuitemcheckbox", { name: "Theme: Mint" }).click();
  await expect(frame().locator('main mark[data-highlight-theme="MINT"]')).toHaveCSS("background-color", "rgb(187, 247, 208)");

  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.locator(".cms-publication")).toHaveText("Published");
  const html = await (await request.get(path)).text();
  expect(html).toContain('data-kinds="Chart Map"');
  expect(html).toContain(`href="${origin}/data/rain%20fall.csv"`);
  expect(html).toMatch(new RegExp(`href="/media/[^"]+/rain-${testInfo.project.name}\\.csv"`));
  // This site doesn't allow raw HTML, so none of it reaches the page.
  expect(html).not.toContain('<b class="raw">');
  expect(html).not.toContain("window.rawRan");
  expect(html).toContain('data-highlight-theme="MINT"');
  expect(html).toContain("--highlight-theme-mint:var(--highlight-mint)");
});

test("RT-6: paragraphs are set in and back out from the toolbar and the keyboard, and the page says how far", async ({ page, request }, testInfo) => {
  const path = `/indent-${testInfo.project.name}`;
  await page.goto("/admin");
  await page.getByRole("button", { name: "New page" }).click();
  const dialog = page.getByRole("dialog", { name: "New page" });
  await dialog.getByLabel("Type", { exact: true }).selectOption("landingPage");
  await dialog.getByLabel("Title", { exact: true }).fill("Indent");
  await dialog.getByLabel("Address", { exact: true }).fill(path);
  await dialog.getByRole("button", { name: "Create page" }).click();
  await expect(page).toHaveURL(/\/admin\/pages\/[\w-]{8,}(\?|$)/);
  await expect.poll(() => page.frames().some((candidate) => candidate.url().includes("/admin/preview"))).toBe(true);
  const frame = () => page.frames().find((candidate) => candidate.url().includes("/admin/preview"))!;
  await (await showInsert(page)).getByRole("button", { name: "Add Rich text", exact: true }).click();
  await showOutline(page);
  await outlineRow(page, "Rich text").click();
  const toolbar = panel(page).getByRole("toolbar", { name: "Body formatting" });
  await panel(page).getByRole("textbox", { name: "Body" }).click();
  await page.keyboard.type("Flush");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Set in");

  const indents = toolbar.getByRole("group", { name: "Indent" });
  await indents.getByRole("button", { name: "Indent" }).click();
  await page.keyboard.press("ControlOrMeta+]");
  await page.keyboard.press("ControlOrMeta+]");
  await expect(frame().locator('main p[data-indent="3"]')).toHaveText("Set in");
  await page.keyboard.press("ControlOrMeta+[");
  await expect(frame().locator('main p[data-indent="2"]')).toHaveText("Set in");
  await expect(frame().locator("main p", { hasText: "Flush" })).not.toHaveAttribute("data-indent");

  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.locator(".cms-publication")).toHaveText("Published");
  const html = (await (await request.get(path)).text()).replace(/<!--.*?-->/g, "");
  expect(html).toMatch(/<p data-indent="2" style="--cms-indent: ?2;?">Set in<\/p>/);
  expect(html).toContain("<p>Flush</p>");
});

test("RT-4: a table of a header row and rows of cells, its rows and columns added and removed from the keyboard", async ({ page, request }, testInfo) => {
  const path = `/table-${testInfo.project.name}`;
  await page.goto("/admin");
  await page.getByRole("button", { name: "New page" }).click();
  const dialog = page.getByRole("dialog", { name: "New page" });
  await dialog.getByLabel("Type", { exact: true }).selectOption("landingPage");
  await dialog.getByLabel("Title", { exact: true }).fill("Table");
  await dialog.getByLabel("Address", { exact: true }).fill(path);
  await dialog.getByRole("button", { name: "Create page" }).click();
  await expect(page).toHaveURL(/\/admin\/pages\/[\w-]{8,}(\?|$)/);
  await expect.poll(() => page.frames().some((candidate) => candidate.url().includes("/admin/preview"))).toBe(true);
  const frame = () => page.frames().find((candidate) => candidate.url().includes("/admin/preview"))!;
  await (await showInsert(page)).getByRole("button", { name: "Add Rich text", exact: true }).click();
  await showOutline(page);
  await outlineRow(page, "Rich text").click();
  const toolbar = panel(page).getByRole("toolbar", { name: "Body formatting" });
  await panel(page).getByRole("textbox", { name: "Body" }).click();
  await toolbar.getByRole("button", { name: "Insert table", exact: true }).click();
  await expect(toolbar.getByRole("group", { name: "Table" })).toBeVisible();

  // Tab goes from cell to cell, header first.
  for (const [index, value] of ["Month", "Rain", "", "Jan", "81 mm"].entries()) {
    if (index > 0) await page.keyboard.press("Tab");
    if (value) await page.keyboard.type(value);
  }
  const table = frame().locator("main table");
  await expect(table.locator("thead th")).toHaveText(["Month", "Rain", ""]);

  // Each key acts where the cursor is: the empty third column goes, a row and a column are added after "81 mm",
  // the new column goes, and the last row goes.
  const editing = panel(page).getByRole("textbox", { name: "Body" }).locator("tr");
  await editing.nth(0).locator("th").nth(2).click();
  await page.keyboard.press("ControlOrMeta+Alt+Shift+Backspace");
  await expect(table.locator("thead th")).toHaveText(["Month", "Rain"]);
  await editing.nth(1).getByText("81 mm").click();
  await page.keyboard.press("Alt+Shift+ArrowDown");
  await expect(table.locator("tbody tr")).toHaveCount(3);
  await page.keyboard.press("Alt+Shift+ArrowRight");
  await expect(table.locator("thead th")).toHaveCount(3);
  await editing.nth(0).locator("th").nth(2).click();
  await page.keyboard.press("ControlOrMeta+Alt+Shift+Backspace");
  await expect(table.locator("thead th")).toHaveText(["Month", "Rain"]);
  await editing.nth(3).locator("td").first().click();
  await page.keyboard.press("Alt+Shift+Backspace");
  await expect(table.locator("tbody tr")).toHaveCount(2);

  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.locator(".cms-publication")).toHaveText("Published");
  const html = (await (await request.get(path)).text()).replace(/<!--.*?-->/g, "");
  expect(/<table>[\s\S]*?<\/table>/.exec(html)?.[0]).toBe(
    '<table><thead><tr><th scope="col">Month</th><th scope="col">Rain</th></tr></thead><tbody><tr><td>Jan</td><td>81 mm</td></tr><tr><td></td><td></td></tr></tbody></table>',
  );
});
