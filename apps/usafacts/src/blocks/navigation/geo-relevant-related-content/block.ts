import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const geoRelevantRelatedContent = component(deferred(() => import("./GeoRelevantRelatedContent")), {
  name: "GeoRelevantRelatedContent",
  label: "Geo Relevant Related Content",
  mode: "static",
  group: "Navigation",
  props: {
    prePickerTitle: f.text({
      label: "Title before location",
      help: "Text before the location control. Use Intl MessageFormat with {location} when you need conditional copy.",
      default: "What the data helps answer in ",
    }),
    postPickerTitle: f.text({
      label: "Title after location",
      help: "Optional text after the location control. Use Intl MessageFormat with {location}.",
    }),
    locationsCsvFile: f.file({
      accept: "text/csv",
      label: "Locations (CSV file)",
      help: "Upload a CSV with columns: name, displayName, displayNameAbbreviated, slug (header row optional). Slug is used as /state/{slug} for answer cards and geolocation matching.",
    }),
    tabs: f.array(
      f.object({
        tabLabel: f.text({ label: "Tab label", required: true }),
        featuredImageUrl: f.image({ label: "Featured image" }),
        cards: f.array(
          f.object({
            url: f.text({ address: true,
              label: "Page address",
              help: "The path of the page to show, for example /articles/some-page. For an answer, use the address of its national page.",
              required: true,
            }),
            updatedCadenceOverride: f.richText({
              headings: [1, 2, 3, 4, 5, 6],
              colors: "palette",
              highlights: "highlight",
              sizes: "text",
              tables: true,
              indent: true,
              label: "Updated line",
              help: "Shown under the card's title, for example \"Updates monthly\".",
            }),
          }),
          { label: "Cards" },
        ),
      }),
      {
        label: "Topics",
        help: "Each topic has its own image and its pages: answers, articles, explainers or basic pages.",
      },
    ),
    // REL-2: the pages the topics' cards name, read with the page.
    pages: f.queryAny(["answer-page", "article-page", "basic-page", "explanser-page"], {
      select: { title: true, path: true },
      selectByType: { "answer-page": { updateStatus: true }, "explanser-page": { updateStatus: true } },
      where: { path: { in: { prop: "tabs", key: "cards.url" } } },
      limit: 60,
    }),
  },
  slots: { children: {} },
});
