import type { Fill, Fold, ImportConfig } from "@cms/import-builder";
import { keptLength } from "./scripts/video-length";
import { legal, paragraphsOf, social } from "./src/components/site";

type Menu = { menuTitle?: string; menuItems?: unknown[] } | undefined;

// SEO-3, SEO-4: the SEO metadata object, and the fields that say the same, into the SEO plugin's fields. The SEO
// value wins where both are set; the report lists each page whose two differ.
const seoFold = (more: { title?: string[]; description?: string[]; image?: string[] } = {}) => ({
  fields: {
    seoTitle: { from: ["seoMetadata.title", ...(more.title ?? [])] },
    seoDescription: { from: ["seoMetadata.description", ...(more.description ?? [])] },
    seoImage: { from: ["seoMetadata.image", ...(more.image ?? [])] },
    seoCanonical: { from: ["seoMetadata.canonicalUrl"] },
    seoJsonLd: { from: ["seoMetadata.ldSchema"], each: "ldSchemaItem" },
    seoNoindex: { from: ["indexable"], not: true },
  } satisfies Record<string, Fold>,
  // No field keeps them: counted in the report where filled (none in the export of 2026-11-20).
  counted: ["seoMetadata.openGraph.title", "seoMetadata.openGraph.description", "seoMetadata.openGraph.image", "seoMetadata.twitter.title", "seoMetadata.twitter.description", "seoMetadata.twitter.image"],
});

// DUR-1: a video's length where the block stores none, as YouTube gave it (scripts/video-lengths.ts keeps the answers).
const fillLength = (video: string, length: string): Fill => (values) => {
  const stored = values[length];
  if (typeof stored === "string" && stored.trim() !== "") return undefined;
  const text = keptLength(values[video]);
  return text ? { props: { ...values, [length]: text }, filled: [length] } : undefined;
};

// The load's own settings: the schema is kept by hand (src/schema), so only what the load reads is here.
export default {
  // LINK-3: the site's hosts, and Builder's preview hosts, whose links an editor left by mistake.
  site: { hosts: ["usafacts.org", "www.usafacts.org"], previewHosts: ["builder.usafacts.org", "builder.qa.usafacts.org"], redirects: "redirects.csv" },
  // SEO-1, MODEL-1: models that are only a group of fields, kept as an object on the page types (live's
  // PageCardDataSchema, "formerly AnswerCardDataSchema", is the answer page's answerCard).
  fieldGroups: ["seo-metadata", "answer-card"],
  // MODEL-2: models with no entries that nothing here draws. An export that holds an entry of one stops the import.
  leaveOut: {
    banner: "live's sticky banner (sticky-banner.tsx); none is published and this site doesn't draw one",
    "search-experience-contact": "the partner contact box on live's search page; its model has no fields, so live shows its built-in text",
    "page-tags": "nothing in live's source or its Builder plugin reads it; a page's tags come from its category",
    "insights-dashboard": "nothing in live's source or its Builder plugin names it",
  },
  // MODEL-6: the scale process's templates, out of scope: discarded, and every reference to one dropped.
  discard: {
    "scale-content-template": "the scale process's templates, which only its own editor preview drew; the owner discards them for now",
  },
  // MODEL-4: the header and footer models fill the layout's regions, as their one entry each has them (SHELL-1).
  regions: {
    header: {
      model: "header",
      props: (header) => {
        const mobile = header.primaryMenuItemsMobile as Menu;
        return {
          topics: header.primaryMenuItemsDesktop ?? [],
          more: header.secondaryMenuItemsDesktop ?? [],
          newsletterText: header.newsletterText,
          newsletterSecondaryText: typeof header.newsletterSecondaryText === "string" ? paragraphsOf(header.newsletterSecondaryText) : undefined,
          mobileTopicsTitle: mobile?.menuTitle ?? "Topics",
          mobileTopics: mobile?.menuItems ?? [],
          mobileMore: header.secondaryMenuItemsMobile ?? [],
        };
      },
    },
    footer: {
      model: "footer",
      props: (footer) => {
        const button = footer.button as { buttonTitle?: string; buttonUrl?: string } | undefined;
        const browse = footer.primaryMenuItems as Menu;
        const more = footer.secondaryMenuItems as Menu;
        return {
          statement: footer.footerText,
          button: { title: button?.buttonTitle, url: button?.buttonUrl },
          newsletterText: footer.newsletterText,
          browseTitle: browse?.menuTitle ?? "Browse",
          browse: browse?.menuItems ?? [],
          moreTitle: more?.menuTitle ?? "More",
          more: more?.menuItems ?? [],
          social,
          legal,
        };
      },
    },
  },
  fold: {
    "answer-page": seoFold(),
    "article-page": seoFold(),
    "basic-page": seoFold({ description: ["shareDescription"], image: ["shareImage"] }),
    "explanser-page": seoFold(),
    "guide-page": seoFold({ title: ["browserTitle"] }),
    "tag-index-page": seoFold(),
  },
  fill: {
    FeaturedVideo: fillLength("youtubeUrlOrId", "duration"),
    VideoBanner: fillLength("videoUrl", "videoDuration"),
  },
  // REL-1: an answer's or explainer's update status, which its lists show ("Updates monthly"), lives in a block.
  fromBlocks: {
    // GRID-6: the title block's banner and picker are the page's fields, and the block is left out.
    "answer-page": { updateStatus: { component: "DataUpdateStatus", prop: "dataUpdateStatusKey" }, pageBanner: { component: "GeoPickerTitle", prop: "pageBanner", lift: true } },
    "explanser-page": {
      updateStatus: { component: "DataUpdateStatus", prop: "dataUpdateStatusKey" },
      pageBanner: { component: ["AgencyPickerTitle", "AnyPickerTitle"], prop: "pageBanner", lift: true },
      titlePicker: { component: ["AgencyPickerTitle", "AnyPickerTitle"], prop: "$component", values: { AgencyPickerTitle: "agency", AnyPickerTitle: "any" }, lift: true },
      pickerType: { component: "AnyPickerTitle", prop: "pickerType", lift: true },
    },
  },
} satisfies ImportConfig;
