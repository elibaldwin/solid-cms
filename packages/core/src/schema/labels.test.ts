import { expect, test } from "bun:test";
import { f } from "./fields";
import { humanize, labelOf } from "./labels";
import { type } from "./types";

test("names become words, and a declared label wins", () => {
  expect(humanize("seoTitle")).toBe("Seo title");
  expect(humanize("ProductCard")).toBe("Product card");
  expect(humanize("blogPost")).toBe("Blog post");
  expect(humanize("HTMLEmbed")).toBe("Html embed");
  expect(humanize("site_settings")).toBe("Site settings");
  expect(labelOf(f.text({ label: "SEO title" }), "seoTitle")).toBe("SEO title");
  expect(labelOf(f.text(), "seoTitle")).toBe("Seo title");
  expect(labelOf(type("faq", {}, { label: "FAQ" }), "faq")).toBe("FAQ");
  expect(labelOf(undefined, "gone")).toBe("Gone");
});
