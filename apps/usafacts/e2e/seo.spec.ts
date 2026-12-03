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
      ogUrl: meta("og:url"),
      ogImage: meta("og:image"),
      card: meta("twitter:card"),
      site: meta("twitter:site"),
      twitterImage: meta("twitter:image"),
      jsonLd: [...document.head.querySelectorAll('script[type="application/ld+json"]')].map((script) => JSON.parse(script.textContent ?? "null")),
    };
  });
};

test("SEO-5: an answer's head is its title in the site's template, its first text, its chart's share image and its address with a closing slash", async ({ page }) => {
  const answer = await head(page, "/answers/cove-tide/port-cole");
  expect(answer).toMatchObject({ title: "How high is the tide in Port Cole? | USAFacts", description: "The tide rises three meters. See the coves.", ogTitle: "How high is the tide in Port Cole? | USAFacts", robots: null, card: "summary_large_image", site: "@USAFacts" });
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

test("SEO-5: a tag's index past its first page is listed with its page number, as live's; its first page and other pages aren't", async ({ page }) => {
  const second = await head(page, "/tags/sea-walls/index?page=2");
  expect(second.canonical).toMatch(/\/tags\/sea-walls\/index\/\?page=2$/);
  expect(second.ogUrl).toBe(second.canonical);
  expect((await head(page, "/tags/sea-walls/index?page=1")).canonical).toMatch(/\/tags\/sea-walls\/index\/$/);
  expect((await head(page, "/tags/sea-walls/index")).canonical).toMatch(/\/tags\/sea-walls\/index\/$/);
  expect((await head(page, "/quiet-harbor?page=2")).canonical).toMatch(/\/harbor$/);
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

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const types = (items: unknown[]) => items.map((item) => (item as Record<string, unknown>)["@type"]);

test("LD-1: an answer has live's FAQPage, QAPage and NewsArticle, from its first text, its dates, its update date and its first chart, and a VideoObject for its video", async ({ page }) => {
  const { jsonLd } = await head(page, "/answers/cove-tide/port-cole");
  expect(types(jsonLd)).toEqual(["VideoObject", "FAQPage", "QAPage", "NewsArticle"]);
  type Question = { acceptedAnswer: { text: string; datePublished: string; dateModified: string } };
  const [video, faq, qa, article] = jsonLd as [unknown, { mainEntity: [Question] }, { mainEntity: Question }, unknown];
  const question = faq.mainEntity[0];
  expect(question).toMatchObject({ "@type": "Question", name: "How high is the tide in Port Cole?", answerCount: 1, author: { "@type": "Organization", name: "USAFacts", legalName: "USAFacts Institute" } });
  expect(question.acceptedAnswer).toMatchObject({ "@type": "Answer", url: "/answers/cove-tide/port-cole" });
  expect(question.acceptedAnswer.text).toMatch(/^<span class="answer">The tide rises three meters\.<\/span> See <a href="http:\/\/[^"]+\/coves\/">the coves<\/a>\.$/);
  expect(question.acceptedAnswer.datePublished).toMatch(ISO);
  expect(question.acceptedAnswer.dateModified).toMatch(ISO);
  expect(qa.mainEntity).toEqual(question);
  expect(article).toMatchObject({
    headline: "How high is the tide in Port Cole?",
    datePublished: question.acceptedAnswer.datePublished,
    dateModified: question.acceptedAnswer.dateModified,
    effectiveDateUpdated: "2026-04-01T10:00:00.000Z",
    image: ["https://cdn.usafacts.org/invented/cove-tide-share.png"],
    author: { name: "USAFacts" },
    publisher: { name: "USAFacts" },
  });
  expect(video).toEqual({
    "@context": "https://schema.org",
    "@type": "VideoObject",
    "@id": "https://www.youtube.com/watch?v=c0vet1des01",
    name: "Tides on film",
    thumbnailUrl: "https://i.ytimg.com/vi/c0vet1des01/hqdefault.jpg",
    uploadDate: question.acceptedAnswer.datePublished,
    embedUrl: "https://www.youtube.com/embed/c0vet1des01",
  });
});

test("LD-1: an explainer has a NewsArticle, an article one with its own dates and image, by the Viz Lab on its pages, and a guide none", async ({ page }) => {
  const explainer = await head(page, "/explainers/cove-tides");
  expect(types(explainer.jsonLd)).toEqual(["NewsArticle"]);
  expect(explainer.jsonLd[0]).toMatchObject({ headline: "What moves the cove's tides?", image: ["https://cdn.usafacts.org/invented/cove-moon-share.png"] });
  const article = await head(page, "/articles/harbors-at-a-glance");
  expect(article.jsonLd).toEqual([expect.objectContaining({ "@type": "NewsArticle", datePublished: "2026-03-02T08:00:00.000Z", dateModified: "2026-03-02T08:00:00.000Z", image: ["https://cdn.usafacts.org/invented/harbors.png"], author: expect.objectContaining({ name: "USAFacts" }) })]);
  const vizLab = await head(page, "/articles/the-viz-lab/tide-charts");
  expect(vizLab.jsonLd).toEqual([expect.objectContaining({ datePublished: "2026-03-04T08:00:00.000Z", dateModified: "2026-03-05T08:00:00.000Z", author: expect.objectContaining({ name: "The USAFacts Viz Lab" }) })]);
  expect((await head(page, "/guides/coves")).jsonLd).toEqual([]);
});

test("LD-1: a basic page's video takes the place of the one its SEO field names; the rest is kept, and an item with no type is left out", async ({ page }) => {
  const { jsonLd } = await head(page, "/harbor-films");
  expect(types(jsonLd)).toEqual(["Dataset", "VideoObject"]);
  expect(jsonLd[1]).toMatchObject({ "@id": "https://www.youtube.com/watch?v=h4rb0rf1lm5", name: "Harbor films", description: "Every harbor, on film." });
  expect((jsonLd[1] as Record<string, unknown>).uploadDate).toMatch(ISO);
});

test("LD-3: a trail is written as a BreadcrumbList where it is drawn, and a chart given a CSV, with a title and subtitle of 50 characters or more, as a Dataset", async ({ page }) => {
  await page.goto("/articles/harbor-tides");
  const origin = new URL(page.url()).origin;
  const body = await page.evaluate(() => [...document.body.querySelectorAll('script[type="application/ld+json"]')].map((script) => JSON.parse(script.textContent ?? "null")));
  expect(body).toEqual([
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${origin}/` },
        { "@type": "ListItem", position: 2, name: "Coves", item: `${origin}/coves/` },
        { "@type": "ListItem", position: 3, name: "Harbor tides by month", item: `${origin}/articles/harbor-tides` },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "Dataset",
      name: "How high the tide rose in each harbor",
      description: "How high the tide rose in each harbor Meters above low water, month by month",
      distribution: { "@type": "DataDownload", contentUrl: "https://cdn.usafacts.org/invented/harbor-tides.csv", encodingFormat: "text/csv" },
      creator: [
        { "@type": "Organization", name: "Tide Office" },
        { "@type": "Organization", name: "Harbor Board" },
      ],
    },
  ]);
});
