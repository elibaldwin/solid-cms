import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const mediaMentionCard = component(deferred(() => import("./MediaMentionCard")), {
  name: "MediaMentionCard",
  mode: "static",
  group: "Content",
  props: {
    newsOutletName: f.text({ help: "Name of the news outlet", required: true }),
    newsOutletIcon: f.image({ help: "Icon of the news outlet" }),
    headline: f.text({ help: "Headline or title of the media mention", required: true }),
    quote: f.richText({
      headings: [1, 2, 3, 4, 5, 6],
      colors: "palette",
      highlights: "highlight",
      sizes: "text",
      tables: true,
      indent: true,
      help: "Optional quote or excerpt from the article. Wrap any portion of the quote in double curly braces ({{text}}) to style it as highlighted text.",
    }),
    newsArticleUrl: f.text({ address: true, help: "Link to the full news article", required: true }),
    usafactsArticleUrl: f.text({ address: true,
      help: "Link to the USAFacts article. It can be a relative or absolute URL. Example: /articles/usafacts-article",
      required: true,
    }),
    ctaButtonText: f.text({ help: "Text for the CTA button", required: true, default: "See our data" }),
  },
});
