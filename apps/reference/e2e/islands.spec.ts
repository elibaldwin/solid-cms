import { expect, test } from "@cms/e2e";

const islandData = (html: string, id: string) => JSON.parse(new RegExp(`<script type="application/json" id="cms-islands-${id}"[^>]*>([^<]*)</script>`).exec(html)![1]!) as { props: Record<string, unknown>; slots: Record<string, number> }[];

test("ISLAND-1 and ISLAND-2: a page island keeps its static children as the server drew them, and two islands given one value read it from the page, which holds it once", async ({ page, request }) => {
  const html = await (await request.get("/island-lab")).text();
  // The names are written once, and each island's data points at them and holds no copy, nor any of the children.
  expect(html.match(/<script type="application\/json" id="cms-shared-lab-names-/g)).toHaveLength(1);
  const filter = islandData(html, "lab-filter")[0]!;
  const count = islandData(html, "lab-count")[0]!;
  expect(filter.props.names).toEqual({ "$cms-shared": expect.stringMatching(/^lab-names-/) });
  expect(count.props.names).toEqual(filter.props.names);
  expect(filter.slots).toEqual({ children: 1 });
  for (const data of [filter, count]) expect(JSON.stringify(data)).not.toMatch(/Alder|lab-static/);

  // The static list's elements are marked before any script runs, and are the same nodes once the island has hydrated.
  await page.addInitScript(() => {
    document.addEventListener("readystatechange", () => {
      if (document.readyState === "interactive") for (const item of document.querySelectorAll(".lab-static li")) (item as HTMLElement & { fromServer?: boolean }).fromServer = true;
    });
  });
  // Islands the route draws, on a page with no interactive block, load the client script (ISLAND-3).
  const scripts: string[] = [];
  page.on("request", (asked) => void (asked.resourceType() === "script" && scripts.push(asked.url())));
  await page.goto("/island-lab");
  await expect(page.locator(".lab-filter[data-ready]")).toBeVisible();
  expect(scripts.length).toBeGreaterThan(0);
  const fromServer = () => page.locator(".lab-static li").evaluateAll((items) => items.map((item) => (item as HTMLElement & { fromServer?: boolean }).fromServer === true));
  expect(await fromServer()).toEqual([true, true, true, true, true]);
  // Each island reads the value.
  await page.getByLabel("Filter the names").fill("ch");
  await expect(page.locator(".lab-matches")).toHaveText("5 match");
  await expect(page.locator(".lab-static")).toBeHidden();
  await page.getByLabel("Filter the names").fill("");
  await expect(page.locator(".lab-static")).toBeVisible();
  expect(await fromServer()).toEqual([true, true, true, true, true]);
  await page.getByRole("button", { name: "Count the names" }).click();
  await expect(page.locator(".lab-count output")).toHaveText("40 names");
});
