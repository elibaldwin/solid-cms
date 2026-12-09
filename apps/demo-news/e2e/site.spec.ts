import { expect, test } from "@cms/e2e";

test("DEMO-NEWS-3: the breaking banner closes and stays closed; the share menu offers the story's address", { tag: "@smoke" }, async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/", { waitUntil: "networkidle" });
  const banner = page.getByRole("region", { name: "Latest" });
  await expect(banner).toBeVisible();
  await banner.getByRole("button", { name: /^Close:/ }).click();
  await expect(banner).toHaveCount(0);
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByRole("region", { name: "Latest" })).toHaveCount(0);

  await page.goto("/town-hall/dredging-deal-council-harbor-cooperative-split", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Share this story" }).click();
  await expect(page.getByLabel("This story's address")).toHaveValue(/\/town-hall\/dredging-deal-council-harbor-cooperative-split$/);
  await expect(page.getByRole("link", { name: "Send by email" })).toHaveAttribute("href", /^mailto:\?subject=.+&body=http/);
  await page.getByRole("button", { name: "Copy link" }).click();
  await expect(page.locator(".ledger-share-panel [role=status]")).toHaveText("Link copied.");
});

test("NAV-2 and NAV-4: a page's first frame has what it needs: its styles and the reader's scheme in the head, and the scheme switch drawn as it will be", { tag: "@smoke" }, async ({ page, request, browser }, testInfo) => {
  const html = await (await request.get("/coast")).text();
  const head = html.slice(0, html.indexOf("<body"));
  // The site's stylesheet is in the head, ahead of the body: in production a file linked as an ordinary, blocking
  // stylesheet (CSSFILE-4), in development inline. The scheme is applied before it paints.
  let sheetAt: number;
  if (testInfo.project.name === "prod") {
    const link = head.match(/<link rel="stylesheet" href="(\/_cms\/site\.[0-9a-f]+\.css)">/);
    expect(link, "the head links the site's stylesheet").not.toBeNull();
    expect(await (await request.get(link![1]!)).text()).toMatch(/--color-[a-z-]+:/);
    sheetAt = link!.index!;
  } else {
    expect(head).toMatch(/<style[^>]*>[^<]*--color-[a-z-]+:/);
    sheetAt = head.indexOf("<style>");
  }
  expect(head).toContain("cms-scheme");
  expect(head.indexOf("cms-scheme")).toBeLessThan(sheetAt);
  // The switch's pressed choice shows before its script runs, so hydrating it changes nothing on screen.
  const pressed = (on: typeof page) => on.locator(".ledger-scheme-choice").evaluateAll((buttons) => buttons.map((button) => getComputedStyle(button).backgroundColor));
  const scriptless = await browser.newContext({ javaScriptEnabled: false });
  const still = await scriptless.newPage();
  await still.goto("/coast");
  const before = await pressed(still);
  await scriptless.close();
  await page.goto("/coast", { waitUntil: "networkidle" });
  expect(await pressed(page)).toEqual(before);
  expect(new Set(before).size).toBe(2);
});

test("FRESH-1 and FRESH-3: a story carries its type's lifetimes over the site's, other pages the site's, and the editor and a preview are never kept", async ({ request }) => {
  const control = async (path: string) => (await request.get(path)).headers()["cache-control"];
  expect(await control("/town-hall/dredging-deal-council-harbor-cooperative-split")).toBe("s-maxage=3600, stale-while-revalidate=86400, stale-if-error=86400");
  expect(await control("/coast")).toBe("s-maxage=300, stale-if-error=86400");
  expect(await control("/town-hall/dredging-deal-council-harbor-cooperative-split?preview=unsigned")).toBe("no-store");
  expect(await control("/admin/login")).toBe("no-store");
  const signIn = await request.post("/admin/login", { form: { username: "admin", password: "admin" }, maxRedirects: 0 });
  expect(signIn.headers()["cache-control"]).toBe("no-store");
});
