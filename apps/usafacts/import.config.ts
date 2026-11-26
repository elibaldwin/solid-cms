import type { Fill, Fold, ImportConfig } from "@cms/import-builder";
import { keptLength } from "./scripts/video-length";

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
  // SEO-1: a model that is only the SEO metadata's fields, kept as an object on the page types.
  fieldGroups: ["seo-metadata"],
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
