import { execFileSync } from "node:child_process";
import { e2eDatabase, expect, test } from "@cms/e2e";
import type { Page } from "@playwright/test";

// SEO-5: each page type's head, from the site's defaults, then what the type computes from its own fields, then the
// SEO plugin's fields, as the live site merges them.
test.describe.configure({ mode: "serial" });
// oxlint-disable-next-line no-empty-pattern
test.beforeAll(({}, testInfo) => {
  execFileSync("bun", ["e2e/seo-fixture.ts", e2eDatabase("usafacts", testInfo.project.name)], { cwd: process.cwd(), stdio: "pipe" });
});

const head = async (page: Page, path: string) => {
  await page.goto(path);
  return page.evaluate(() => {
    const meta = (key: string) => document.head.querySelector(`meta[name="${key}"], meta[property="${key}"]`)?.getAttribute("content") ?? null;
    return {
      title: document.title,
      description: meta("description"),
      robots: meta("robots"),
      canonical: document.head.querySelector('link[rel="canonical"]')?.getAttribute("href") ?? null,
      ogTitle: meta("og:title"),
      ogImage: meta("og:image"),
      card: meta("twitter:card"),
      site: meta("twitter:site"),
      twitterImage: meta("twitter:image"),
      jsonLd: [...document.querySelectorAll('script[type="application/ld+json"]')].map((script) => JSON.parse(script.textContent ?? "null")),
    };
  });
};

test("SEO-5: an answer's head is its title in the site's template, its first text, its chart's share image and its address with a closing slash", async ({ page }) => {
  const answer = await head(page, "/answers/cove-tide/port-cole");
  expect(answer).toMatchObject({ title: "How high is the tide in Port Cole? | USAFacts", description: "The tide rises three meters.", ogTitle: "How high is the tide in Port Cole? | USAFacts", robots: null, card: "summary_large_image", site: "@USAFacts" });
  expect(answer.ogImage).toBe("https://cdn.usafacts.org/invented/cove-tide-share.png");
  expect(answer.twitterImage).toBe(answer.ogImage);
  expect(answer.canonical).toMatch(/\/answers\/cove-tide\/port-cole\/$/);
});

test("SEO-5: an explainer takes its chart's share image and the site's description; an article its own description and image; a guide its description and thumbnail", async ({ page }) => {
  const explainer = await head(page, "/explainers/cove-tides");
  expect(explainer).toMatchObject({ title: "What moves the cove's tides? | USAFacts", description: "Our nation, in numbers. USAFacts provides a comprehensive, nonpartisan view of the state of our union.", ogImage: "https://cdn.usafacts.org/invented/cove-moon-share.png" });
  const article = await head(page, "/articles/harbors-at-a-glance");
  expect(article).toMatchObject({ description: "Every harbor on the coast, counted.", ogImage: "https://cdn.usafacts.org/invented/harbors.png" });
  const guide = await head(page, "/guides/coves");
  expect(guide).toMatchObject({ title: "Coves: a data-driven guide | USAFacts", description: "What the coves hold.", ogImage: "https://cdn.usafacts.org/invented/coves-guide.png" });
});

test("TOP-2: a report takes its own description, and a topic listing its category's, else the words live's give one", async ({ page }) => {
  expect(await head(page, "/reports/coves-in-numbers")).toMatchObject({ description: "Every cove, by the numbers." });
  expect(await head(page, "/inlets/index")).toMatchObject({ description: "Where the sea comes in." });
  expect(await head(page, "/coves/index")).toMatchObject({ description: "Fact-based answers to the questions we've all been asking and in depth analysis of trending topics" });
});

test("SEO-5: a tag's index is titled from its tag, whatever its entry is called, with its description or the words live's give one", async ({ page }) => {
  expect(await head(page, "/tags/sea-walls/index")).toMatchObject({ title: "US Sea walls articles | USAFacts", ogTitle: "US Sea walls articles | USAFacts", description: "Every wall that holds the sea back." });
  expect(await head(page, "/tags/tide-pools/index")).toMatchObject({ title: "US Tide pools articles | USAFacts", description: "Fact-based answers to the questions we've all been asking and in depth analysis of trending topics" });
});

test("SEO-6: the sitemap lists published pages at their canonical addresses, not those hidden from search, and robots.txt names it", async ({ request }) => {
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/answers/cove-tide/port-cole/</loc>");
  expect(sitemap).toContain("/guides/coves/</loc>");
  expect(sitemap).not.toContain("quiet-harbor");
  expect(await (await request.get("/robots.txt")).text()).toMatch(/Sitemap: \S+\/sitemap\.xml/);
});

test("SEO-2, SEO-5: a page's SEO fields win over its own: its title, description, canonical address, hidden from search, and its structured data as JSON-LD, which no value can break out of", async ({ page }) => {
  const quiet = await head(page, "/quiet-harbor");
  expect(quiet).toMatchObject({ title: "A harbor kept quiet | USAFacts", description: "Kept out of search.", robots: "noindex" });
  expect(quiet.canonical).toMatch(/\/harbor$/);
  // A page with no image of its own shows the site's.
  expect(quiet.ogImage).toMatch(/\/media\/fe61ae53697f4dc1a1ee15336f82cf29\/open-graph-1200x630\.png$/);
  expect(quiet.jsonLd).toEqual([{ "@context": "https://schema.org", "@type": "Dataset", name: "Harbor </script> tides" }]);
});
