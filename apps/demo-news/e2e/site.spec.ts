import { colorContrast, expect, misalignedLists, test } from "@cms/e2e";

test("DEMO-NEWS-2, DEMO-NEWS-4 and LAYOUT-3 (replacing DEMO-6): the front page is composed of picked stories, section promos, the latest list and a sign-up, inside the header and footer regions", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Top stories" })).toBeVisible();
  // DEMO-NEWS-4: the "Section promo" fragment, placed six times, each with its own section and link.
  const promos = page.locator("main .ledger-section-stories > h2");
  await expect(promos).toHaveText(["Town Hall", "Coast & Climate", "Business", "Sports", "Schools", "Arts & Culture"]);
  await expect(page.getByRole("link", { name: "More from Coast & Climate" })).toHaveAttribute("href", "/coast");
  // Schools' promo asks for two stories; the others for the fragment's three.
  await expect(page.locator("main .ledger-section-stories").nth(4).locator("li")).toHaveCount(2);
  await expect(page.locator("main .ledger-section-stories").nth(0).locator("li")).toHaveCount(3);
  await expect(page.locator(".ledger-timeline li")).toHaveCount(10);
  // LAYOUT-3: the header and footer are the layout's regions, read with the page.
  await expect(page.getByRole("navigation", { name: "sections" }).getByRole("link")).toHaveText(["Local News", "Town Hall", "Business", "Coast & Climate", "Schools", "Sports", "Arts & Culture", "Opinion", "Search"]);
  await expect(page.locator(".ledger-footer").getByRole("link", { name: "Send us a tip" })).toHaveAttribute("href", "/tips");
});

test("DEMO-NEWS-1 and DEMO-NEWS-2: section fronts, author pages and tag archives are paged lists of their stories", async ({ page }) => {
  await page.goto("/coast");
  await expect(page.getByRole("heading", { name: "Coast & Climate", level: 1 })).toBeVisible();
  const stories = page.locator("main .ledger-archive .ledger-stories > li");
  await expect(stories).toHaveCount(12);
  const first = await stories.first().textContent();
  await page.getByRole("link", { name: "Older" }).click();
  await expect(page).toHaveURL(/\/coast\?page=2$/);
  await expect(page.getByText("Page 2 of 2")).toBeVisible();
  await expect(stories).toHaveCount(7);
  expect(await stories.first().textContent()).not.toBe(first);

  await page.goto("/authors/owen-salt");
  await expect(page.getByRole("heading", { name: "Owen Salt", level: 1 })).toBeVisible();
  await expect(page.locator("main .ledger-archive .ledger-stories > li").first()).toBeVisible();
  await page.goto("/tags/regatta");
  await expect(page.getByRole("heading", { name: "Regatta", level: 1 })).toBeVisible();
  await expect(page.locator("main .ledger-archive .ledger-stories > li").first()).toContainText(/regatta/i);
});

test("DEMO-NEWS-2: an article has its byline, photo, text with a pull quote and links, related stories and a bio", async ({ page }) => {
  await page.goto("/town-hall/dredging-deal-council-harbor-cooperative-split");
  const article = page.locator("main article.ledger-article");
  await expect(article.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(article.locator(".ledger-hero img")).toHaveAttribute("srcset", /w=640/);
  await expect(article.locator(".ledger-body figure.ledger-quote blockquote")).toBeVisible();
  await expect(article.locator(".ledger-body a[href^='/town-hall/']").first()).toBeVisible();
  await expect(article.getByRole("heading", { name: "Related stories" })).toBeVisible();
  await expect(article.locator(".ledger-bio").first()).toContainText("covers");
});

test("DEMO-NEWS-2 and PG-7: search finds stories by the words of their headline and text, and keeps the words across pages", async ({ page }) => {
  await page.goto("/search");
  await page.getByLabel("Search the Ledger").fill("seawall");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page).toHaveURL(/\/search\?q=seawall$/);
  // Nine headlines say "seawall"; the stories that only mention it in their text are found too.
  await expect(page.getByRole("status")).toHaveText("31 stories about “seawall”");
  await expect(page.getByLabel("Search the Ledger")).toHaveValue("seawall");
  const results = page.locator("main .ledger-search .ledger-stories > li");
  await expect(results).toHaveCount(12);
  // Kept across pages.
  await page.locator("main .ledger-search a[rel=next]").click();
  await expect(page).toHaveURL(/\?q=seawall&page=2$/);
  await expect(page.getByLabel("Search the Ledger")).toHaveValue("seawall");
  // A word only in stories' text, and stemmed: "outpatients" finds "outpatient".
  await page.goto("/search?q=outpatients");
  await expect(page.getByRole("status")).toHaveText("3 stories about “outpatients”");
  for (const title of await results.locator("h3").allTextContents()) expect(title.toLowerCase()).not.toContain("outpatient");
});

test("DEMO-NEWS-3: the breaking banner closes and stays closed; the share menu offers the story's address", async ({ page, context }) => {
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

test("DEMO-NEWS-3: the newsletter sign-up says what each edition is, and is received by the site", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const form = page.locator("form.ledger-newsletter");
  await expect(form).toContainText("every Thursday at 7am");
  await form.getByRole("radio", { name: "Morning briefing" }).check();
  await expect(form).toContainText("every weekday at 6:30am");
  await form.getByLabel("Email address").fill("reader@example.com");
  await form.getByRole("button", { name: "Sign up" }).click();
  await expect(page).toHaveURL(/#form-newsletter-sent$/);
  await expect(page.getByText("You're on the list.")).toBeVisible();
  const received = (await (await page.request.get("/admin/forms.json")).json()) as Record<string, string>[];
  expect(received).toContainEqual(expect.objectContaining({ form: "newsletter", edition: "daily", email: "reader@example.com" }));
});

test("DEMO-NEWS-5: an RSS feed of the newest stories and a sitemap of every page", async ({ request }) => {
  const feed = await request.get("/feed.xml");
  expect(feed.headers()["content-type"]).toContain("application/rss+xml");
  const xml = await feed.text();
  expect(xml.match(/<item>/g)).toHaveLength(30);
  expect(xml).toContain("<title>The Harbor Ledger</title>");
  const sitemap = await (await request.get("/sitemap.xml")).text();
  // 152 stories, 8 sections, 20 authors, 24 tags, the front page, search, about and tips.
  expect(sitemap.match(/<url>/g)).toHaveLength(152 + 8 + 20 + 24 + 4);
  // Both come from the SEO plugin (PLAT-10), which also writes a story's head for link previews.
  const story = new URL(xml.match(/<item><title>[^<]*<\/title><link>([^<]+)<\/link>/)![1]!);
  const head = await (await request.get(story.pathname)).text();
  expect(head).toContain(`<link rel="canonical" href="${story.href}">`);
  expect(head).toContain('<meta property="og:type" content="article">');
  expect(head).toContain('<meta property="og:site_name" content="The Harbor Ledger">');
});

test("FIX-1: the about page's tip button has a readable label in both schemes, is as wide as its label, and sits in the page's column, spaced as its paragraphs are", async ({ browser }) => {
  for (const colorScheme of ["light", "dark"] as const) {
    const context = await browser.newContext({ colorScheme });
    const page = await context.newPage();
    await page.goto("/about", { waitUntil: "networkidle" });
    const button = page.locator("main a.cms-button");
    await expect(button).toHaveText("Send us a tip");
    const colors = await button.evaluate((element) => [getComputedStyle(element).color, getComputedStyle(element).backgroundColor] as const);
    expect(await page.evaluate(colorContrast, colors), colorScheme).toBeGreaterThanOrEqual(4.5);
    const [first, second] = await page.locator("main .ledger-page > p").evaluateAll((paragraphs) => paragraphs.map((paragraph) => paragraph.getBoundingClientRect().toJSON() as DOMRect));
    const box = (await button.boundingBox())!;
    expect(box.width).toBeLessThan(first!.width / 2);
    expect(Math.abs(box.x - first!.x)).toBeLessThan(1);
    expect(Math.abs(box.y - second!.bottom - (second!.y - first!.bottom))).toBeLessThan(1);
    await context.close();
  }
});

test("SITE-1: in a list of stories with and without photos, every headline in a row starts on one line, a story without a photo showing the paper's mark in its place", async ({ page }) => {
  await page.goto("/town-hall", { waitUntil: "networkidle" });
  const list = page.locator("main .ledger-archive .ledger-stories");
  await expect(list.locator("li img").first()).toBeVisible();
  const placeholder = list.locator("li .ledger-teaser-placeholder").first();
  await expect(placeholder).toBeVisible();
  const photo = (await list.locator("li img").first().boundingBox())!;
  expect(Math.abs((await placeholder.boundingBox())!.height - photo.height)).toBeLessThan(1);
  expect(await list.evaluate(misalignedLists)).toEqual({ mixed: 1, found: [] });
});

test("SITE-3: an entry in the numbered list is set in three type styles, its section, its headline and its date, with no summary", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const entry = page.locator('section[data-look="numbered"] li').first();
  await expect(entry.locator(".ledger-dek")).toHaveCount(0);
  const styles = await entry.evaluate((item) => {
    const type = (style: CSSStyleDeclaration) => [style.fontFamily, style.fontSize, style.fontWeight, style.fontStyle, style.textTransform, style.letterSpacing].join(" ");
    const texts = [...item.querySelectorAll("*")].filter((element) => [...element.childNodes].some((node) => node.nodeType === 3 && node.nodeValue?.trim()));
    return [...new Set([type(getComputedStyle(item, "::before")), ...texts.map((element) => type(getComputedStyle(element)))])];
  });
  expect(styles.length, styles.join("\n")).toBeLessThanOrEqual(3);
});
