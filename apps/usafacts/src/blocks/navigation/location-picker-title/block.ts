import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const geoPickerTitle = component(deferred(() => import("./GeoPickerTitle")), {
  name: "GeoPickerTitle",
  label: "Location Picker Title",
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
    siblings: f.pageQuery("siblings"),
    top: f.pageQuery("top"),
  },
});
