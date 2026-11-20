import { createSite, mediaDirFor } from "@cms/host/site";
import config from "../../cms.config";
import openDb, { url, usesPglite } from "../../cms.db";
import migrations from "../../migrations";
import { reservationsSource } from "./reservations";

// Free tables come from the reservation service: the CMS asks its "reservations" source once per page.
export const site = createSite({
  config,
  migrations,
  openDb,
  mediaDir: mediaDirFor(url, usesPglite),
  sources: { reservations: reservationsSource },
  throwaway: usesPglite && !process.env.CMS_DATA_DIR,
  seed: async (cms, assets) => (await import("../seed")).seedRestaurants(cms, assets),
});
