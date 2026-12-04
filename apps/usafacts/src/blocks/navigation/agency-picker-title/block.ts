import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const agencyPickerTitle = component(deferred(() => import("./AgencyPickerTitle")), {
  name: "AgencyPickerTitle",
  label: "Agency Picker Title",
  mode: "static",
  group: "Navigation",
  props: {
    pageBanner: f.object(
      {
        pageBannerIcon: f.image({ label: "Page Icon" }),
        pageBannerTheme: f.select(
          ["INDIGO", "GREEN", "PURPLE", "LAVENDER", "BLUE", "DARK_MAGENTA", "BRAND_CONTENT"],
          { label: "Page Color Theme", default: "INDIGO" },
        ),
      },
      { label: "Page Theme", help: "Page banner settings. When blank, no page banner will be displayed." },
    ),
    options: f.pageQuery("pickerOptions"),
  },
});
