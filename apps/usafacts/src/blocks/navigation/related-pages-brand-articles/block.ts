import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";
import { CARD_PICTURE, BANNER_PICTURE } from "../../../schema/pictures";

export const relatedPagesBrandArticles = component(deferred(() => import("./RelatedPagesBrandArticles")), {
  name: "RelatedPagesBrandArticles",
  label: "Related Pages Brand Articles",
  mode: "static",
  group: "Navigation",
  props: {
    headline: f.text({ label: "Headline", help: "Optional. Shown above the featured cards." }),
    sheetTitle: f.text({
      label: "Sheet title",
      help: "Optional. Title shown at the top of the \"See all\" sheet. Defaults to the headline.",
    }),
    sheetDescription: f.multiline({
      label: "Sheet description",
      help: "Optional. Description shown below the sheet title.",
    }),
    categories: f.array(f.text(), {
      label: "Categories",
      help: "Optional. Filters the featured cards, and each category becomes a collapsible section in the \"See all\" sheet (filtered to that category and the selected audiences).",
    }),
    audience: f.multiSelect(["press-and-media", "tech-and-ai", "gov-partners", "educators"], {
      label: "Audience",
      help: "Optional. Filters all content pulled by this component: the featured cards and every section in the \"See all\" sheet.",
      default: [],
    }),
    featuredUrl: f.text({ address: true,
      label: "Featured page",
      help: "Optional. The path of a brand content page to show first, for example /articles/some-page. The newest brand content fills the rest.",
    }),
    numberOfCards: f.number({
      label: "Number of cards",
      help: "How many cards to show in the featured row (1–3).",
      default: 3,
    }),
    seeAllButton: f.object(
      { isButtonHidden: f.boolean({ label: "Hide button", default: false }), text: f.text({ label: "Text" }) },
      { label: "See all button" },
    ),
    // LEGACY-2: the featured cards' and the "See all" button's background.
    background: f.select(["Grey", "White"], { label: "Background", default: "Grey" }),
    // REL-2: brand content for the audiences and categories, newest first, and the page picked to go first.
    articles: f.query("article-page", {
      select: { title: true, path: true, ...CARD_PICTURE, ...BANNER_PICTURE, publishedTimestamp: true, description: true },
      where: {
        contentFormat: "brand-content-page",
        audience: { hasAny: { prop: "audience" } },
        $or: [{ category: { in: { prop: "categories" } } }, { secondaryCategory: { in: { prop: "categories" } } }],
      },
      orderBy: { publishedTimestamp: "desc" },
      limit: 24,
    }),
    featured: f.query("article-page", { select: { title: true, path: true, ...CARD_PICTURE, ...BANNER_PICTURE, publishedTimestamp: true, description: true }, where: { path: { in: { prop: "featuredUrl" } } }, limit: 1 }),
  },
});
