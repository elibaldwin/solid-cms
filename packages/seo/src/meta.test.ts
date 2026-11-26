import { expect, test } from "bun:test";
import { seoMeta } from "./meta";
import { feedXml, robotsTxt, sitemapXml } from "./xml";

const page = (fields: Record<string, unknown>, path = "/about") => ({ page: { type: "landing", path, fields } });
const request = { origin: "http://localhost:4000" };

test("PLAT-10: a page's head comes from its SEO fields, the site's own title and description otherwise", () => {
  const meta = seoMeta<ReturnType<typeof page> | { page: null }>({
    siteName: "Example",
    fallback: (result) => ({ title: result.page ? `${String(result.page.fields.title)} · Example` : "Not found", description: "The site." }),
  });
  expect(meta(page({ title: "About" }), request)).toEqual({
    title: "About · Example",
    description: "The site.",
    canonical: "http://localhost:4000/about",
    openGraph: { "og:type": "website", "og:title": "About · Example", "og:url": "http://localhost:4000/about", "og:description": "The site.", "og:site_name": "Example" },
  });
  const filled = meta(page({ title: "About", seoTitle: "Who we are", seoDescription: "A short history.", seoCanonical: "/story", seoNoindex: true }), request);
  expect(filled).toMatchObject({ title: "Who we are", description: "A short history.", canonical: "http://localhost:4000/story", robots: "noindex" });
  expect(filled.openGraph).toMatchObject({ "og:title": "Who we are", "og:description": "A short history.", "og:url": "http://localhost:4000/story" });
  // A canonical address elsewhere is kept as it is; a configured origin wins over the request's.
  expect(seoMeta({ origin: "https://example.com" })(page({ title: "About", seoCanonical: "https://other.example/about" }), request).canonical).toBe("https://other.example/about");
  expect(seoMeta({ origin: "https://example.com/" })(page({ title: "About" }), request).canonical).toBe("https://example.com/about");
  // A path with no page says only its title.
  expect(meta({ page: null }, request)).toEqual({ title: "Not found", description: "The site." });
});

test("SEO-2, SEO-5: a share image, Twitter's card when asked for, and structured data come from the SEO fields, the page type's own image otherwise", () => {
  const meta = seoMeta<ReturnType<typeof page>>({ twitter: true, fallback: (result) => ({ title: String(result.page.fields.title), image: "/charts/share.png" }) });
  const own = meta(page({ title: "Tides", seoImage: { url: "https://cdn.example/tides.png" }, seoJsonLd: [{ "@type": "Article" }, "not an item"] }), request);
  expect(own.openGraph?.["og:image"]).toBe("https://cdn.example/tides.png");
  expect(own.twitter).toEqual({ "twitter:card": "summary_large_image", "twitter:title": "Tides", "twitter:image": "https://cdn.example/tides.png" });
  expect(own.jsonLd).toEqual([{ "@type": "Article" }]);
  // As a page reads an image field: the asset, with its address.
  expect(meta(page({ title: "Tides", seoImage: { asset: { id: "a1", url: "/media/a1/tides.png" } } }), request).openGraph?.["og:image"]).toBe("http://localhost:4000/media/a1/tides.png");
  const fallback = meta(page({ title: "Tides" }), request);
  expect(fallback.openGraph?.["og:image"]).toBe("http://localhost:4000/charts/share.png");
  expect(fallback.jsonLd).toBeUndefined();
  // A title template, a canonical shape and the site's handles, when the site gives them.
  const shaped = seoMeta<ReturnType<typeof page>>({ title: (title) => `${title} | Example`, canonical: (path) => `${path}/`, twitter: { site: "@example", creator: "@example" } })(page({ title: "Tides" }), request);
  expect(shaped).toMatchObject({ title: "Tides | Example", canonical: "http://localhost:4000/about/" });
  expect(shaped.twitter).toMatchObject({ "twitter:site": "@example", "twitter:creator": "@example", "twitter:title": "Tides | Example" });
  // A site that doesn't ask for Twitter's tags gets none.
  expect(seoMeta({})(page({ title: "Tides" }), request).twitter).toBeUndefined();
});

test("PLAT-10: sitemaps and feeds are well-formed and escape what they carry", () => {
  expect(sitemapXml(["https://example.com/", "https://example.com/a?b=1&c=2"])).toBe(
    '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://example.com/</loc></url><url><loc>https://example.com/a?b=1&amp;c=2</loc></url></urlset>',
  );
  const channel = { title: "News & views", link: "https://example.com/", self: "https://example.com/feed.xml" };
  const items = [{ title: "Tides <rising>", link: "https://example.com/tides", date: new Date("2026-03-02T10:00:00Z"), summary: "Up \"a lot\"" }];
  const rss = feedXml("rss", channel, items);
  expect(rss).toContain("<title>News &amp; views</title>");
  expect(rss).toContain('<atom:link href="https://example.com/feed.xml" rel="self" type="application/rss+xml"/>');
  expect(rss).toContain("<item><title>Tides &lt;rising&gt;</title><link>https://example.com/tides</link><guid>https://example.com/tides</guid><pubDate>Mon, 02 Mar 2026 10:00:00 GMT</pubDate><description>Up &quot;a lot&quot;</description></item>");
  const atom = feedXml("atom", channel, items);
  expect(atom).toContain('<feed xmlns="http://www.w3.org/2005/Atom"><title>News &amp; views</title><id>https://example.com/feed.xml</id>');
  expect(atom).toContain("<updated>2026-03-02T10:00:00.000Z</updated><entry><title>Tides &lt;rising&gt;</title><id>https://example.com/tides</id>");
  expect(robotsTxt("https://example.com/sitemap.xml")).toBe("User-agent: *\nDisallow: /admin\nSitemap: https://example.com/sitemap.xml\n");
});
