import { f } from "@cms/core";
import { component, deferred } from "@cms/solid";

export const dataUpdateStatus = component(deferred(() => import("./DataUpdateStatus")), {
  name: "DataUpdateStatus",
  label: "Data Update Status",
  mode: "static",
  group: "Content",
  props: {
    dataUpdateStatusKey: f.select(
      [
        "UPDATING_WEEKLY",
        "UPDATING_MONTHLY",
        "UPDATING_QUARTERLY",
        "UPDATING_ANNUALLY",
        "UPDATING_INTERMITTENTLY",
        "NOT_UPDATING_GOVERNMENT_NOT_UPDATING",
        "NOT_UPDATING_ONE_SOURCE",
      ],
      { label: "Data update status", default: "UPDATING_MONTHLY" },
    ),
    dateUpdated: f.datetime({ label: "Date updated" }),
  },
});
