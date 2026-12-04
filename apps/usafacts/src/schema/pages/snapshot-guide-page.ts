import { page, f } from "@cms/core";
import { componentNames } from "../components";

export const snapshotGuidePage = page("snapshot-guide-page", {
  route: "/reports/*path",
  allow: componentNames,
  fields: {
    title: f.text({
      label: "Title/Name",
      help: "Specific title for this snapshot guide page. This will also be the Name of the page on Builder",
      required: true,
    }),
    description: f.text({
      label: "Subtitle",
      help: "Short description for this snapshot guide page. It will be placed under the title on the page hero. This will also be the Name of the page on Builder",
      required: true,
    }),
    image: f.image({ help: "Background image to display on the page hero", required: true }),
    mobileImage: f.image({
      help: "Background image to display on the page hero on mobile devices. If not specified, the main image will be used both on desktop and mobile devices",
    }),
    category: f.ref("category", {
      select: { name: true },
      help: "\"Internal Only\" category by default so we can add tags for internal classification. The category won’t be used for any user-facing feature",
    }),
    categoryTags: f.multiSelectFrom({ refs: ["category"], field: "tags", slug: true }),
    searchable: f.boolean({ default: true }),
  },
});
