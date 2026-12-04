import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const geoPickerCard = component(deferred(() => import("./GeoPickerCard")), {
  name: "GeoPickerCard",
  label: "Location Picker Card",
  mode: "static",
  group: "Navigation",
  props: {
    siblings: f.pageQuery("siblings"),
    top: f.pageQuery("top"),
  },
});
