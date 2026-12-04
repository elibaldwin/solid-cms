import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const anyPickerTitle = component(deferred(() => import("./AnyPickerTitle")), {
  name: "AnyPickerTitle",
  label: "Any Picker Title",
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
    pickerType: f.text({ label: "What the list is of", help: "As readers see it, such as Visa or Amendments." }),
    options: f.pageQuery("pickerOptions"),
  },
});
