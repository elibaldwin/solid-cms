import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";
import { CARD_PICTURE, BANNER_PICTURE } from "../../../schema/pictures";

export const manualRelatedCards = component(deferred(() => import("./ManualRelatedCards")), {
  name: "ManualRelatedCards",
  label: "Manual Related Cards",
  mode: "static",
  group: "Custom components",
  props: {
    title: f.text({
      label: "Title",
      help: "Optional. Leave blank to hide the section title.",
      default: "Related articles",
    }),
    description: f.text({ label: "Subtitle", help: "Optional. Shown below the title when set." }),
    locationType: f.select(
      [
        "country",
        "state",
        "metro-area",
        "county",
        "city",
        "census-region",
        "congressional-district",
        "metropolitan-statistical-area",
        "school-district",
      ],
      {
        label: "Answer location type",
        help: "Optional. Geo segment in the answer URL (e.g. state). Use together with “Answer location slug” for a direct lookup.",
      },
    ),
    location: f.text({
      label: "Answer location slug",
      help: "Optional. For answer URLs: URL segment for the place (e.g. california) when “Answer location type” is set, so paths become …/state/california. If type is empty, this is matched against geo data instead (legacy).",
    }),
    cards: f.array(
      f.object({
        url: f.text({ address: true,
          label: "Page address",
          help: "The path of the page to show, for example /articles/some-page.",
        }),
      }),
      { label: "Cards" },
    ),
    // REL-2: the pages the cards' addresses name, read with the page.
    pages: f.queryAny(["answer-page", "article-page", "basic-page", "explanser-page"], {
      select: { title: true, path: true, ...CARD_PICTURE },
      selectByType: {
        "article-page": { publishedTimestamp: true, ...BANNER_PICTURE },
        "answer-page": { updateStatus: true, ...BANNER_PICTURE, geoLocation: { name: true, displayName: true, displayNameAbbreviated: true, alternateNames: true } },
        "explanser-page": { updateStatus: true, ...BANNER_PICTURE },
      },
      where: { path: { in: { prop: "cards", key: "url" } } },
      limit: 24,
    }),
  },
  slots: { children: {} },
});
