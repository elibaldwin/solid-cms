import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const sectionIntro = component(deferred(() => import("./SectionIntro")), {
  name: "SectionIntro",
  label: "Section Intro",
  mode: "static",
  group: "Layout",
  props: {
    preHeading: f.text({ label: "Pre Heading", required: true }),
    title: f.text({ label: "Title", required: true }),
    description: f.text({ label: "Description", required: true }),
    image: f.image({ required: true }),
    backgroundBannerConfig: f.select(["Automatic", "Background 1", "Background 2", "Background 3"], {
      required: true,
      default: "Automatic",
    }),
  },
});
