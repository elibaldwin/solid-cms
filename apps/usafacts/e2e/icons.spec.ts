import { execFileSync } from "node:child_process";
import { e2eDatabase, expect, openEditor, outline, test } from "@cms/e2e";
import type { Locator } from "@playwright/test";

// ICON-2 to ICON-4: icons come from the set, by name, in the text's color and at the size the name carries.
test.describe.configure({ mode: "serial" });
const fixture = (project: string) => execFileSync("bun", ["e2e/icons-fixture.ts", e2eDatabase("usafacts", project)], { cwd: process.cwd(), stdio: "pipe" });

/** The color each of an icon's drawn shapes is filled or stroked in, beside the icon's own text color. */
const paint = (icon: Locator) =>
  icon.evaluate((svg) => {
    const color = getComputedStyle(svg).color;
    const shapes = [...svg.querySelectorAll("path, circle, rect")].map((shape) => {
      const style = getComputedStyle(shape);
      return style.fill !== "none" ? style.fill : style.stroke;
    });
    return { color, shapes };
  });

test("ICON-2: an icon is drawn by name from the set, in the current text color, at the size its name carries", async ({ page }, testInfo) => {
  fixture(testInfo.project.name);
  await page.goto("/harbor/signals");
  const table = page.getByRole("link", { name: "Get the tide table" });
  const download = table.locator('svg[data-icon="download-16"]');
  await expect(download).toHaveAttribute("width", "16");
  await expect(download).toHaveAttribute("height", "17");
  await expect(download).toHaveAttribute("viewBox", "0 0 16 17");
  await expect(download).toHaveAttribute("aria-hidden", "true");
  const drawn = await paint(download);
  expect(drawn.shapes.length).toBeGreaterThan(0);
  for (const shape of drawn.shapes) expect(shape).toBe(drawn.color);
  // A larger button draws the same name's larger file.
  await expect(page.getByRole("link", { name: "Open the sea chart" }).locator('svg[data-icon="external-22"]')).toHaveAttribute("width", "22");
});

test("ICON-3: the header and footer draw the logo and the social links from the set", { tag: "@smoke" }, async ({ page }, testInfo) => {
  fixture(testInfo.project.name);
  await page.goto("/harbor/signals");
  const home = page.locator("header").getByRole("link", { name: "USAFacts home" });
  await expect(home.locator('svg[data-icon="usafacts-logo-basic"] :is(path, rect, circle)').first()).toBeAttached();
  await expect(home).not.toContainText("USAFacts");
  const footer = page.locator("footer#site-footer");
  await expect(footer.locator('svg[data-icon="usafacts-logo"]')).toBeVisible();
  const social = footer.getByRole("navigation", { name: "USAFacts elsewhere" });
  await expect(social.getByRole("link", { name: "Instagram" }).locator('svg[data-icon="instagram"]')).toBeVisible();
  await expect(social.getByRole("link", { name: "X", exact: true }).locator('svg[data-icon="twitter"]')).toBeVisible();
  await expect(social.getByRole("link", { name: "Reddit" }).locator('svg[data-icon="reddit"]')).toBeVisible();
  await expect(page.locator("header").getByRole("button", { name: "Search" }).first().locator("svg[data-icon]")).toHaveAttribute("data-icon", /^search-/);
});

test("ICON-4: a stored icon name draws its icon, and a name the set lacks draws nothing and is marked for the sweep", async ({ page }, testInfo) => {
  fixture(testInfo.project.name);
  await page.goto("/harbor/signals");
  const tap = page.locator(".uf-icon-title", { hasText: "Tap a buoy" });
  await expect(tap.locator('svg[data-icon="hand-tap-64"]')).toBeVisible();
  await expect(tap.locator('svg[data-icon="hand-tap-64"] :is(path, rect, circle)').first()).toBeAttached();
  const lighthouse = page.locator(".uf-icon-title", { hasText: "Find the lighthouse" });
  await expect(lighthouse.getByRole("heading", { name: "Find the lighthouse" })).toBeVisible();
  await expect(lighthouse.locator('[data-icon-missing="lighthouse-64"]')).toBeHidden();
  // A button whose icon the set lacks shows its words instead.
  const kelp = page.getByRole("link", { name: "Count the kelp" });
  await expect(kelp).toContainText("Count the kelp");
  await expect(kelp.locator('[data-icon-missing="kelp"]')).toBeHidden();
  expect(await page.locator("[data-icon-missing]").evaluateAll((marked) => marked.map((each) => each.getAttribute("data-icon-missing")))).toEqual(["lighthouse-64", "kelp"]);
});

test("ICON-2: an interactive block keeps the icons it was drawn with, and draws the ones it shows later", { tag: "@smoke" }, async ({ page }, testInfo) => {
  fixture(testInfo.project.name);
  await page.goto("/harbor/signals");
  const rotation = page.locator(".uf-headline");
  await expect(rotation.locator('a svg[data-icon="arrow-right-16"] :is(path, rect, circle)').first()).toBeAttached();
  const pause = rotation.getByRole("button", { name: "Pause rotation" });
  await expect(pause.locator('svg[data-icon="pause-16"] :is(path, rect, circle)').first()).toBeAttached();
  await pause.click();
  const resume = rotation.getByRole("button", { name: "Resume rotation" });
  await expect(resume.locator('svg[data-icon="play-16"] :is(path, rect, circle)').first()).toBeAttached();
  await expect(resume.locator('svg[data-icon="play-16"]')).toHaveAttribute("width", "16");
  await expect(rotation.getByRole("button", { name: "Previous headline" }).locator('svg[data-icon="arrow-left-16"] :is(path, rect, circle)').first()).toBeAttached();
  await expect(rotation.getByRole("button", { name: "Next headline" }).locator('svg[data-icon="arrow-right-16"] :is(path, rect, circle)').first()).toBeAttached();
});

test.describe("in the editor", () => {
  test.use({ javaScriptEnabled: true });
  test("ICON-5: an icon field is chosen from the set, each icon by its name and its picture", async ({ page }, testInfo) => {
    fixture(testInfo.project.name);
    const frame = await openEditor(page, `i${"1".padStart(31, "0")}`, { fresh: true });
    await outline(page).getByRole("treeitem", { name: /Button/ }).first().click();
    const field = page.getByRole("combobox", { name: "Icon choice" });
    await expect(field).toHaveValue("download");
    await field.fill("arrow-right");
    const option = page.getByRole("option", { name: "arrow-right-full", exact: true });
    await expect(option.locator(".cms-option-picture")).toBeVisible();
    await option.click();
    await expect(field).toHaveValue("arrow-right-full");
    await expect(frame.getByRole("link", { name: "Get the tide table" }).locator("svg")).toHaveAttribute("data-icon", "arrow-right-full");
  });
});

test("ICON-2: an icon drawn more than once is defined once, before its first drawing, and each drawing looks as the icon drawn in full, in the text's color", { tag: "@smoke" }, async ({ page }, testInfo) => {
  execFileSync("bun", ["e2e/shell-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
  await page.goto("/answers/tide/port-wren");
  const placed = await page.locator("svg[data-icon] use").evaluateAll((uses) =>
    uses.map((use) => {
      const id = use.getAttribute("href")!.slice(1);
      const symbol = document.getElementById(id);
      return { id, found: symbol?.tagName === "symbol", before: Boolean(symbol && symbol.compareDocumentPosition(use) & Node.DOCUMENT_POSITION_FOLLOWING), shapes: symbol?.querySelectorAll("path, circle, rect, polygon, line").length ?? 0 };
    }),
  );
  expect(placed.length).toBeGreaterThan(1);
  for (const each of placed) expect(each).toMatchObject({ found: true, before: true });
  for (const each of placed) expect(each.shapes).toBeGreaterThan(0);

  // One drawing, through its symbol and then with the symbol's shapes in place, in two colors: the same pixels each time.
  const icon = page.locator("svg[data-icon]:has(use)").filter({ visible: true }).first();
  await icon.evaluate((svg) => {
    svg.id = "fid-icon-check";
    (svg as SVGSVGElement).style.color = "rgb(20, 20, 20)";
    (svg as SVGSVGElement).style.background = "white";
  });
  const shot = () => page.locator("#fid-icon-check").screenshot({ animations: "disabled" });
  const inline = () => page.locator("#fid-icon-check").evaluate((svg) => {
    const use = svg.querySelector("use")!;
    svg.innerHTML = document.getElementById(use.getAttribute("href")!.slice(1))!.innerHTML;
  });
  const recolor = () => page.locator("#fid-icon-check").evaluate((svg) => ((svg as SVGSVGElement).style.color = "rgb(200, 30, 30)"));
  const used = await shot();
  await recolor();
  const usedRed = await shot();
  expect(usedRed.equals(used)).toBe(false);
  await page.locator("#fid-icon-check").evaluate((svg) => ((svg as SVGSVGElement).style.color = "rgb(20, 20, 20)"));
  await inline();
  expect((await shot()).equals(used)).toBe(true);
  await recolor();
  expect((await shot()).equals(usedRed)).toBe(true);
});
