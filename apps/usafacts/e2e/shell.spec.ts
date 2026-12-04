import { execFileSync } from "node:child_process";
import { e2eDatabase, expect, outline, outlineRow, test } from "@cms/e2e";

// SHELL-2: an answer page's shell draws what isn't a block, from the page's fields and its queries, in one read.
// One after another: both make the same invented content.
test.describe.configure({ mode: "serial" });
test("SHELL-2: an answer page has its banner and trail, its update status beside it, its sources, and the guides that include it", async ({ page }, testInfo) => {
  execFileSync("bun", ["e2e/shell-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
  await page.goto("/answers/tide/port-wren");
  const banner = page.locator(".uf-banner");
  await expect(banner).toHaveAttribute("data-theme", "green");
  await expect(banner.getByRole("heading", { level: 1 })).toHaveAccessibleName("How high is the tide in Port Wren?");
  await expect(banner.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link")).toHaveText(["Tides", "The coast"]);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);

  // The first update status stands beside the page on a wide screen, and the Spacer after it is left out.
  const status = page.locator(".uf-status").first();
  await expect(status).toContainText("Updated Mar. 2, 2026");
  await expect(status).toContainText("Refreshed weekly");
  await page.setViewportSize({ width: 1280, height: 900 });
  const [asideBox, numberBox] = [await status.boundingBox(), await page.locator(".uf-big-number").boundingBox()];
  expect(asideBox!.x + asideBox!.width).toBeLessThan(numberBox!.x);
  await expect(page.locator('.uf-status + .uf-spacer[data-size="XL"]')).toBeHidden();
  await expect(page.locator(".uf-big-number-value")).toHaveText("4.2m");

  const sources = page.getByRole("region", { name: "Sources", exact: true });
  await expect(sources.getByRole("link", { name: "Bureau of Tides" })).toHaveAttribute("href", "https://tides.example.org");
  await expect(sources).toContainText("Harbor gauges");
  await expect(sources).toContainText("Gauge readings, averaged by day.");
  await expect(page.getByRole("navigation", { name: "Appears in" }).getByRole("link")).toContainText("A guide to the coast");
});

test("SHELL-2: with the parent guides setting off, as the live site has its flag, an answer page draws no Appears in and no guide in its trail @prod", async ({ page }, testInfo) => {
  execFileSync("bun", ["e2e/shell-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
  await page.goto("/answers/tide/port-wren");
  await expect(page.locator(".uf-banner").getByRole("navigation", { name: "Breadcrumb" }).getByRole("link")).toHaveText(["Tides"]);
  await expect(page.getByRole("region", { name: "Sources", exact: true })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Appears in" })).toHaveCount(0);
});

test("QUIET-3: the footer's and the header's sign-up forms are drawn as the live ones, send nothing, and say sign-up is off", async ({ page }, testInfo) => {
  execFileSync("bun", ["e2e/shell-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/answers/tide/port-wren");
  const sent: string[] = [];
  page.on("request", (request) => void (request.method() !== "GET" && sent.push(request.url())));
  const footer = page.locator("footer");
  await footer.getByRole("textbox", { name: "Email" }).fill("reader@example.org");
  await footer.getByRole("button", { name: "Sign up for newsletter" }).click();
  await expect(footer.getByText("Sign-up is off in this demo. Nothing was sent.")).toBeVisible();
  await page.keyboard.press("Escape");
  // Down at the footer the header has slid away, as the live one does; scrolling up brings it back.
  await page.mouse.wheel(0, -300);
  await page.locator("header").getByRole("button", { name: "Subscribe" }).click();
  const sheet = page.getByRole("dialog", { name: "Subscribe" });
  await expect(sheet.getByRole("textbox", { name: "Email" })).toBeVisible();
  await sheet.getByRole("button", { name: "Sign up for newsletter" }).click();
  await expect(sheet.getByText("Sign-up is off in this demo. Nothing was sent.")).toBeVisible();
  expect(sent).toEqual([]);
  expect(new URL(page.url()).pathname).toBe("/answers/tide/port-wren");
});

test("LINK-1: a link in the Subscribe sheet's text is drawn as a rich text link, at rest, under the pointer and with focus, not as the header's own", async ({ page }, testInfo) => {
  execFileSync("bun", ["e2e/shell-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
  // The header offers the sheet from lg up, and draws it the same at xl.
  for (const width of [1280, 1600]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/answers/tide/port-wren");
    await page.locator("header").getByRole("button", { name: "Subscribe" }).click();
    const link = page.getByRole("dialog", { name: "Subscribe" }).getByRole("link", { name: "tide letter archive" });
    const look = () => link.evaluate((a) => { const s = getComputedStyle(a); return { line: s.textDecorationLine, color: s.textDecorationColor, thickness: s.textDecorationThickness, text: s.color, margin: s.margin }; });
    // Live's .link: a magenta underline 1.5 px thick, the text in the secondary color, its padding taken back by its margin.
    expect(await look()).toEqual({ line: "underline", color: "rgb(225, 25, 122)", thickness: "1.5px", text: "rgb(78, 78, 78)", margin: "0px -4px -4px" });
    // Under the pointer and with focus the text turns magenta and the underline stays.
    await link.hover();
    await expect.poll(look).toMatchObject({ line: "underline", text: "rgb(225, 25, 122)" });
    await page.keyboard.press("Escape");
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.locator("header").getByRole("button", { name: "Subscribe" }).click();
  const link = page.getByRole("dialog", { name: "Subscribe" }).getByRole("link", { name: "tide letter archive" });
  await link.focus();
  expect(await link.evaluate((a) => { const s = getComputedStyle(a); return [s.textDecorationLine, s.color, s.borderTopStyle]; })).toEqual(["underline", "rgb(225, 25, 122)", "dashed"]);
});

test("PICK-1: the place in an answer page's title lists the other places the question is answered for, by kind, and goes to the one chosen", async ({ page }, testInfo) => {
  execFileSync("bun", ["e2e/shell-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
  await page.goto("/answers/tide/port-wren");
  const title = page.getByRole("heading", { level: 1 });
  await title.getByRole("button", { name: /^Choose/ }).click();
  const places = title.getByRole("navigation", { name: "Choose a location" });
  await expect(places.locator("summary", { hasText: /^State$/ })).toBeVisible();
  await expect(places.getByRole("link")).toHaveText(["Gull Bay", "Port Wren"]);
  await places.getByRole("link", { name: "Gull Bay" }).click();
  await expect(page).toHaveURL(/\/answers\/tide\/gull-bay$/);
});

test("MATCH-8: what the header and the title open closes as the live ones do: Escape, a press outside, its close button, and focus goes back to what opened it", async ({ page }, testInfo) => {
  execFileSync("bun", ["e2e/shell-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/answers/tide/port-wren");
  const header = page.locator("header");

  // The dropdown: under the pointer, and on a press.
  const more = header.locator(".uf-nav-more");
  const card = more.locator(".uf-popover");
  await more.locator("summary").hover();
  await expect(card).toBeVisible();
  await page.mouse.move(640, 600);
  await expect(card).toBeHidden();
  await more.locator("summary").click();
  await page.mouse.move(640, 600);
  await expect(card).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();
  await expect(more.locator("summary")).toBeFocused();
  await more.locator("summary").click();
  await page.mouse.click(640, 600);
  await expect(card).toBeHidden();

  // The side panel.
  const subscribe = header.getByRole("button", { name: "Subscribe" });
  const sheet = page.getByRole("dialog", { name: "Subscribe" });
  await subscribe.click();
  await expect(sheet).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(subscribe).toBeFocused();
  await subscribe.click();
  await sheet.getByRole("button", { name: "Close" }).click();
  await expect(sheet).toBeHidden();
  await subscribe.click();
  await page.mouse.click(100, 450);
  await expect(sheet).toBeHidden();

  // The title's picker, from the other side.
  const choose = page.getByRole("heading", { level: 1 }).getByRole("button", { name: /^Choose/ });
  await choose.click();
  const picker = page.getByRole("dialog", { name: "Choose a location" });
  await expect(picker).toBeVisible();
  await page.mouse.click(1100, 450);
  await expect(picker).toBeHidden();
  await choose.click();
  await page.keyboard.press("Escape");
  await expect(choose).toBeFocused();

  // The phone menu, over the whole screen.
  await page.setViewportSize({ width: 390, height: 844 });
  const menu = header.getByRole("button", { name: "Menu" });
  const sheetMenu = page.getByRole("dialog", { name: /Topics|Menu/ });
  await menu.click();
  await expect(sheetMenu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sheetMenu).toBeHidden();
  await expect(menu).toBeFocused();
  await menu.click();
  await sheetMenu.getByRole("button", { name: "Close" }).click();
  await expect(sheetMenu).toBeHidden();
});

test("MATCH-8: the header slides away as the reader scrolls down past 80 px, and comes back on the way up and at the top", async ({ page }, testInfo) => {
  execFileSync("bun", ["e2e/shell-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/answers/tide/port-wren");
  // Room to scroll on an invented page with little on it.
  await page.addStyleTag({ content: "body { min-height: 4000px; }" });
  const header = page.locator("header.uf-header");
  const top = () => header.evaluate((element) => Math.round(element.getBoundingClientRect().top));
  await page.mouse.wheel(0, 60);
  await expect(header).not.toHaveAttribute("data-hidden");
  await page.mouse.wheel(0, 600);
  await expect(header).toHaveAttribute("data-hidden", "");
  await expect.poll(top).toBeLessThan(0);
  expect(await header.evaluate((element) => (element as HTMLElement).inert)).toBe(true);
  await page.mouse.wheel(0, -200);
  await expect(header).not.toHaveAttribute("data-hidden");
  await expect.poll(top).toBe(0);
  await page.mouse.wheel(0, 800);
  await expect(header).toHaveAttribute("data-hidden", "");
  await page.evaluate(() => scrollTo(0, 0));
  await expect(header).not.toHaveAttribute("data-hidden");
});

test("TYPED-1: the not-found page, with no island of its own, loads the client script: its header slides away and back, and its More closes on Escape", { tag: "@prod" }, async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const missing = await page.request.get("/typed-no-such-page");
  expect(missing.status()).toBe(404);
  expect(await missing.text()).toContain('id="cms-entry"');
  // The browser is handed the same page as a 200, so its console doesn't log the 404 checked above.
  await page.route("**/typed-no-such-page", async (route) => route.fulfill({ response: await route.fetch(), status: 200 }));
  await page.goto("/typed-no-such-page");
  await expect(page.locator("h1")).toBeVisible();
  const header = page.locator("header.uf-header");
  const more = header.locator(".uf-nav-more");
  await more.locator("summary").click();
  await expect(more).toHaveAttribute("open", "");
  await page.keyboard.press("Escape");
  await expect(more).not.toHaveAttribute("open");
  await page.addStyleTag({ content: "body { min-height: 4000px; }" });
  await page.mouse.move(640, 600);
  await page.mouse.wheel(0, 600);
  await expect(header).toHaveAttribute("data-hidden", "");
  await page.mouse.wheel(0, -200);
  await expect(header).not.toHaveAttribute("data-hidden");
});

test("BRAND-2: the editor carries USAFacts' name, mark and magenta in both themes, with readable text on the accent, and so does the sign-in screen", async ({ browser, baseURL, page }) => {
  const luminance = (color: string) => {
    const hex = color.trim().replace("#", "");
    const [r, g, b] = [0, 2, 4].map((at) => {
      const channel = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
      return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a: string, b: string) => {
    const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
    return (high + 0.05) / (low + 0.05);
  };
  for (const [theme, accent] of [["light", "#E1197A"], ["dark", "#F03E94"]] as const) {
    await page.addInitScript((chosen) => localStorage.setItem("cms-theme", chosen), theme);
    await page.goto("/admin");
    await expect(page.locator(".cms-brand-name").first()).toHaveText("USAFacts");
    await expect(page.locator(".cms-brand-logo").first()).toHaveAttribute("src", "/brand/mark.svg");
    const read = (name: string) => page.locator("html").evaluate((html, property) => getComputedStyle(html).getPropertyValue(property).trim(), name);
    expect([theme, await read("--cms-accent")]).toEqual([theme, accent]);
    expect(contrast(accent, await read("--cms-accent-contrast"))).toBeGreaterThanOrEqual(4.5);
  }
  const signedOut = await browser.newContext({ baseURL });
  try {
    const signIn = await signedOut.newPage();
    await signIn.goto("/admin/login");
    await expect(signIn).toHaveTitle("Sign in · USAFacts");
    await expect(signIn.locator(".cms-signin .cms-brand-name")).toHaveText("USAFacts");
    await expect(signIn.locator(".cms-signin .cms-brand-logo")).toHaveAttribute("src", "/brand/mark.svg");
    expect(await signIn.locator(".cms-signin .cms-brand-logo").evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
  } finally {
    await signedOut.close();
  }
});

test("BRAND-2: the preview outlines a selected block in the editor's blue, its label too, while the editor's own buttons stay magenta", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto(`/admin/fragments/s${"30".padStart(31, "0")}`);
  await expect(outlineRow(page, "Box")).toBeVisible();
  const frame = page.frames().find((candidate) => candidate.url().includes("/admin/preview"))!;
  await frame.locator(".uf-big-number").click();
  await expect(outline(page).getByRole("treeitem", { selected: true })).toHaveCount(1);
  const label = frame.locator('[data-cms-overlay] [data-cms-overlay-label="block"]').first();
  await expect(label).toBeVisible();
  await expect(label.locator("..")).toHaveCSS("outline-color", "rgb(47, 95, 224)");
  await expect(label).toHaveCSS("background-color", "rgb(47, 95, 224)");
  await expect(label).toHaveCSS("color", "rgb(255, 255, 255)");
  await page.goto("/admin");
  await expect(page.locator('.cms-button[data-variant="primary"]:enabled').first()).toHaveCSS("background-color", "rgb(225, 25, 122)");
});

test("BRAND-1: USAFacts' icon links are on its pages and on the editor's tabs in live's order, each file answers from this host, and no icon is asked from another", async ({ browser, baseURL, page }) => {
  const live = [
    "icon image/png 32x32 /favicon-32x32.png",
    "icon image/png 16x16 /favicon-16x16.png",
    "apple-touch-icon - 180x180 /apple-touch-icon.png",
    "apple-touch-icon-precomposed - - /apple-touch-icon-precomposed.png",
    "apple-touch-icon-precomposed - 152x152 /apple-touch-icon-152x152-precomposed.png",
    "mask-icon - - /safari-pinned-tab.svg #E1197A",
    "icon image/png 192x192 /android-chrome-192x192.png",
    "icon image/png 512x512 /android-chrome-512x512.png",
    "msapplication-TileImage - - /mstile-150x150.png",
  ];
  const icons = (html: string) =>
    [...html.matchAll(/<link\b[^>]*>/g)]
      .map(([tag]) => Object.fromEntries([...tag.matchAll(/([a-z-]+)="([^"]*)"/g)].map(([, name, value]) => [name, value])) as Record<string, string | undefined>)
      .filter((link) => /icon|TileImage/.test(link.rel ?? ""))
      .map((link) => [link.rel, link.type ?? "-", link.sizes ?? "-", link.href, link.color].filter(Boolean).join(" "));
  const elsewhere: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.origin !== new URL(baseURL!).origin && /favicon|touch-icon|android-chrome|mstile|pinned-tab|browserconfig/.test(url.pathname)) elsewhere.push(url.pathname);
  });
  await page.goto("/answers/tide/port-wren");
  for (const path of ["/answers/tide/port-wren", "/admin", "/admin/opening"]) expect([path, icons(await (await page.request.get(path)).text())]).toEqual([path, live]);
  await page.goto("/admin");
  const signedOut = await browser.newContext({ baseURL });
  try {
    const signIn = await signedOut.request.get("/admin/login");
    expect(icons(await signIn.text())).toEqual(live);
  } finally {
    await signedOut.close();
  }
  for (const line of live) {
    const href = line.split(" ").find((part) => part.startsWith("/"))!;
    const answer = await page.request.get(href);
    expect([href, answer.status(), answer.headers()["content-type"]]).toEqual([href, 200, expect.stringMatching(href.endsWith(".svg") ? /^image\/svg\+xml/ : /^image\/png/)]);
  }
  expect(elsewhere).toEqual([]);
});

test("PROTO-4: in each of the fragment preview's views a click outside the fragment selects nothing and changes nothing else, and then nothing of the editor's is drawn on it until the pointer is over it", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto(`/admin/fragments/s${"30".padStart(31, "0")}`);
  await expect(outlineRow(page, "Box")).toBeVisible();
  const frame = page.frames().find((candidate) => candidate.url().includes("/admin/preview"))!;
  const drawn = frame.locator("[data-cms-overlay] [data-cms-overlay-label]");
  const number = frame.locator(".uf-big-number");
  const away = async () => {
    const panel = await page.getByRole("tab", { name: "Outline" }).boundingBox();
    await page.mouse.move(panel!.x + 4, panel!.y + 4);
  };
  const check = async (view: string, outside: () => Promise<void>) => {
    await number.click();
    await expect(outline(page).getByRole("treeitem", { selected: true }), view).toHaveCount(1);
    await expect(drawn.first(), view).toBeVisible();
    const url = page.url();
    await outside();
    await expect(outline(page).getByRole("treeitem", { selected: true }), view).toHaveCount(0);
    await away();
    await expect(drawn, view).toHaveCount(0);
    // The fragment is still what is edited, and the page around it is as it was.
    expect(page.url(), view).toBe(url);
    await expect(outlineRow(page, "Box"), view).toBeVisible();
    await expect(number, view).toBeVisible();
    // Over the fragment, its outline shows again.
    await number.hover();
    await expect(drawn.first(), view).toBeVisible();
    await away();
  };
  // On its own the fragment fills the preview, so outside it is the canvas around the preview.
  const stage = page.locator(".cms-canvas-stage");
  const corner = async () => {
    const box = await stage.boundingBox();
    await stage.click({ position: { x: 8, y: box!.height - 8 } });
  };
  await check("on its own", corner);
  const preview = page.getByRole("group", { name: "Fragment preview" });
  await preview.getByLabel("Parent width").fill("400");
  await expect.poll(() => number.evaluate((element) => Math.round(element.getBoundingClientRect().width))).toBeLessThanOrEqual(400);
  await check("in a box", corner);
  // In a box, the space beside the box is the preview's page.
  await check("beside its box", async () => {
    // The preview is scaled to fit: a position is in the editor's pixels.
    const body = await frame.locator("body").boundingBox();
    await frame.locator("body").click({ position: { x: body!.width - 40, y: 8 } });
  });
  await preview.getByRole("combobox", { name: "Show the fragment" }).selectOption({ label: "Among cards" });
  // A made-up card around the fragment: a block of the page around it, by the id the scene gives it.
  const card = frame.locator(".c-scene-cards-card-1");
  await expect(card).toBeVisible();
  // Its top edge at mid-width is the card at any scale; a corner is rounded off.
  const pressCard = async () => card.click({ position: { x: (await card.boundingBox())!.width / 2, y: 2 } });
  await check("among cards", pressCard);
  // With a fragment in scope its boundary shows while something in it is selected, and the boundary is gone with the selection.
  await number.click();
  await expect(frame.locator('[data-cms-overlay] [data-cms-overlay-label="fragment"]')).toHaveText("Fragment: Tide tile");
  await pressCard();
  await away();
  await expect(frame.locator('[data-cms-overlay] [data-cms-overlay-label="fragment"]')).toHaveCount(0);
});
