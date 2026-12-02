import type { Page } from "@playwright/test";
import { expect, test } from "@cms/e2e";

// FILTER-4 and ED-1 at 1440 wide: a list's first column takes the width the others leave, so a row isn't cut while it
// has room. The list's own rows are served with long titles and addresses, as usafacts' answer pages have, and with every
// status. As the editor, so the columns chosen here aren't another spec's.
test.use({ viewport: { width: 1440, height: 900 } });

const asEditor = (page: Page) => page.context().request.post("/admin/login", { form: { username: "editor", password: "editor" } });
const savePreference = (page: Page, key: string, value: unknown) => page.request.post("/admin/api/savePreference", { headers: { "x-cms-editor": "1" }, data: { args: [key, value] } });
const PLACES = ["Alabama", "Alaska", "Arizona", "Arkansas", "California", "Colorado", "Connecticut", "Delaware", "Florida", "Georgia"];

/** The list's rows as served, each with a long first value and second value, and the statuses taking turns. */
async function lengthen(page: Page, first: string, second: string, long: (index: number) => [string, string]) {
  await page.route("**/admin/api/listView", async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as unknown;
    const rowsOf = (value: unknown): { values: Record<string, unknown>; published: boolean; draft: boolean }[] | undefined => {
      if (!value || typeof value !== "object") return undefined;
      if (Array.isArray((value as { rows?: unknown }).rows)) return (value as { rows: never[] }).rows;
      for (const inner of Object.values(value)) {
        const found = rowsOf(inner);
        if (found) return found;
      }
      return undefined;
    };
    rowsOf(body)?.forEach((row, index) => {
      [row.values[first], row.values[second]] = long(index);
      row.published = index % 3 !== 2;
      row.draft = index % 3 === 1;
    });
    await route.fulfill({ response, json: body });
  });
}

/** Free width in the columns that fit what they hold, and the rows whose first column is cut. */
const layout = (page: Page) =>
  page.locator("table.cms-table").evaluate((table: HTMLTableElement) => {
    const heads = [...table.tHead!.rows[0]!.cells];
    const rows = [...table.tBodies[0]!.rows].filter((row) => row.cells.length === heads.length);
    const extent = (cell: HTMLTableCellElement) => {
      const range = document.createRange();
      range.selectNodeContents(cell);
      const style = getComputedStyle(cell);
      return range.getBoundingClientRect().width + parseFloat(style.paddingInlineStart) + parseFloat(style.paddingInlineEnd);
    };
    const lead = heads.findIndex((head) => head.hasAttribute("data-fill"));
    const free = heads.reduce((sum, head, index) => {
      if (index === lead) return sum;
      const widest = Math.max(...[head, ...rows.map((row) => row.cells[index]!)].map(extent));
      return sum + Math.max(0, head.getBoundingClientRect().width - widest);
    }, 0);
    const textWidth = (cell: HTMLTableCellElement | undefined) => {
      const text = cell?.querySelector<HTMLElement>(".cms-truncate");
      if (!text) return 0;
      const range = document.createRange();
      range.selectNodeContents(text);
      return range.getBoundingClientRect().width + parseFloat(getComputedStyle(text).paddingInlineStart);
    };
    const leadCell = heads[lead]!;
    const leadPadding = parseFloat(getComputedStyle(leadCell).paddingInlineStart) + parseFloat(getComputedStyle(leadCell).paddingInlineEnd);
    // An address is cut in its middle: one of its two parts is what overflows.
    const cut = (cell: HTMLTableCellElement | undefined) => {
      const text = cell?.querySelector<HTMLElement>(".cms-truncate");
      return !!text && [text, ...text.querySelectorAll<HTMLElement>(".cms-truncate-head, .cms-truncate-tail")].some((each) => each.scrollWidth > each.clientWidth + 1);
    };
    return {
      rows: rows.length,
      free: Math.round(free),
      cut: rows.filter((row) => cut(row.cells[lead])).length,
      nextCut: rows.filter((row) => cut(row.cells[lead + 1])).length,
      // What the first column has beyond its longest value.
      leadSpare: Math.round(leadCell.getBoundingClientRect().width - leadPadding - Math.max(...rows.map((row) => textWidth(row.cells[lead])))),
      lead: Math.round(heads[lead]!.getBoundingClientRect().width),
      next: Math.round(heads[lead + 1]!.getBoundingClientRect().width),
    };
  });

test.beforeEach(async ({ page }) => {
  await asEditor(page);
  await savePreference(page, "list.columns.$pages", null);
  await savePreference(page, "list.columns.product", null);
});

test("FILTER-4 and ED-1: at 1440 wide the page list gives the title the room the other columns leave, cut only when there is none, whole in a tooltip", async ({ page }) => {
  await lengthen(page, "title", "path", (index) => {
    const place = PLACES[index % PLACES.length]!;
    return [`How are schools in ${place} performing?`, `/answers/how-are-public-schools-performing/state/${place.toLowerCase()}`];
  });
  await page.goto("/admin");
  await expect(page.locator("tbody tr").first()).toBeVisible();
  const fitted = await layout(page);
  expect(fitted.rows).toBeGreaterThan(2);
  // No title is cut and nothing stands empty in the other columns; the address, cut, has what the titles don't need.
  expect(fitted).toMatchObject({ cut: 0 });
  expect(fitted.free).toBeLessThanOrEqual(2);
  expect(fitted.nextCut).toBeGreaterThan(0);
  expect(fitted.leadSpare).toBeLessThanOrEqual(2);
  await expect(page.getByRole("link", { name: "How are schools in Alabama performing?", exact: true }).first()).toBeVisible();
});

test("FILTER-4 and ED-1: a title longer than the room is cut only when the row has none left, takes more than the address, and is whole in its tooltip", async ({ page }) => {
  const title = (place: string) => `How are public schools in ${place} performing in reading, writing and mathematics, by grade, district and year since 2003?`;
  await lengthen(page, "title", "path", (index) => {
    const place = PLACES[index % PLACES.length]!;
    return [title(place), `/answers/how-are-public-schools-performing-in-reading-writing-and-mathematics/state/${place.toLowerCase()}`];
  });
  await page.goto("/admin");
  await expect(page.locator("tbody tr").first()).toBeVisible();
  const fitted = await layout(page);
  expect(fitted.cut).toBe(fitted.rows);
  expect(fitted.free).toBeLessThanOrEqual(2);
  expect(fitted.lead).toBeGreaterThan(fitted.next);
  await page.getByRole("link", { name: title("Alabama"), exact: true }).first().hover();
  await expect(page.getByRole("tooltip")).toHaveText(title("Alabama"));
});

test("FILTER-4 and ED-1: a type's list fits the same, with a column added or taken away", async ({ page }) => {
  await lengthen(page, "name", "slug", (index) => {
    const place = PLACES[index % PLACES.length]!;
    return [`A canvas tote for a week's shopping in ${place}`, `canvas-tote-${place.toLowerCase()}`];
  });
  await page.goto("/admin/content/product");
  const headers = page.locator("thead th");
  await expect(headers).toHaveCount(7);
  const check = async () => {
    await expect(page.locator("tbody tr").first()).toBeVisible();
    const fitted = await layout(page);
    expect(fitted).toMatchObject({ cut: 0 });
    expect(fitted.free).toBeLessThanOrEqual(2);
  };
  await check();
  await page.getByRole("button", { name: "Columns" }).click();
  await page.getByRole("menuitemcheckbox", { name: "Description" }).click();
  await expect(headers).toHaveCount(6);
  await page.keyboard.press("Escape");
  await check();
  await page.getByRole("button", { name: "Columns" }).click();
  await page.getByRole("menuitemcheckbox", { name: "Description" }).click();
  await expect(headers).toHaveCount(7);
  await page.keyboard.press("Escape");
  await check();
});

test("FILTER-4: a long address is cut in its middle, so the last parts that tell answers apart show, and is whole in its tooltip", async ({ page }) => {
  const path = (place: string) => `/answers/how-are-public-schools-in-the-us-funded-and-how-has-that-changed/state/${place.toLowerCase()}`;
  await lengthen(page, "title", "path", (index) => {
    const place = PLACES[index % PLACES.length]!;
    return [`How are schools funded in ${place}?`, path(place)];
  });
  await page.goto("/admin");
  await expect(page.locator("tbody tr").first()).toBeVisible();
  const address = page.locator("tbody tr").first().locator(".cms-truncate-middle");
  const parts = await address.evaluate((element) => {
    const [head, tail] = [...element.children] as HTMLElement[];
    return { head: head!.textContent, cut: head!.scrollWidth > head!.clientWidth, tail: tail!.textContent, tailWhole: tail!.scrollWidth <= tail!.clientWidth };
  });
  expect(parts).toEqual({ head: "/answers/how-are-public-schools-in-the-us-funded-and-how-has-that-changed", cut: true, tail: "/state/alabama", tailWhole: true });
  await address.hover();
  await expect(page.getByRole("tooltip")).toHaveText(path("Alabama"));
});

test("SMALL-13: the title keeps a readable width at 1024, 1280 and 1440; the times and the status give way first, then the list scrolls", async ({ page }) => {
  await lengthen(page, "title", "path", (index) => {
    const place = PLACES[index % PLACES.length]!;
    return [`How are public schools in ${place} performing?`, `/answers/how-are-public-schools-performing/state/${place.toLowerCase()}`];
  });
  for (const width of [1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/admin");
    await expect(page.locator("tbody tr").first()).toBeVisible();
    const columns = page.locator("thead th");
    const title = columns.filter({ hasText: "Title" });
    const changed = page.locator("tbody tr").nth(1);
    const scrolls = () => page.locator(".cms-table-wrap").evaluate((wrap) => wrap.scrollWidth > wrap.clientWidth);
    await expect.poll(async () => (await title.boundingBox())!.width).toBeGreaterThanOrEqual(192);
    if (width === 1024) {
      // The others give way first: the date without its hour, the status in a word, and nothing to scroll yet.
      await expect(changed.locator("td").nth(3)).toHaveText(/^[A-Z][a-z]{2} \d{1,2}$/);
      await expect(changed.locator(".cms-badge")).toHaveText("ChangedPublished · unpublished changes");
      await expect(changed.locator(".cms-badge [aria-hidden]")).toHaveText("Changed");
      expect(await scrolls()).toBe(false);
    } else {
      await expect(changed.locator("td").nth(3)).toHaveText(/\d{1,2}:\d{2}/);
      await expect(changed.locator(".cms-badge")).toHaveText("Published · unpublished changes");
      expect(await scrolls()).toBe(false);
    }
  }
  // Narrowed and widened again on the same screen, the short forms come and go with the room.
  const changed = page.locator("tbody tr").nth(1);
  await page.setViewportSize({ width: 1024, height: 900 });
  await expect(changed.locator(".cms-badge [aria-hidden]")).toHaveText("Changed");
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(changed.locator(".cms-badge")).toHaveText("Published · unpublished changes");
  await expect(changed.locator("td").nth(3)).toHaveText(/\d{1,2}:\d{2}/);
  // Narrower still, the title keeps its width and the list scrolls sideways.
  await page.setViewportSize({ width: 800, height: 900 });
  await expect.poll(() => page.locator(".cms-table-wrap").evaluate((wrap) => wrap.scrollWidth > wrap.clientWidth)).toBe(true);
  expect((await page.locator("thead th").filter({ hasText: "Title" }).boundingBox())!.width).toBeGreaterThanOrEqual(192);
});
