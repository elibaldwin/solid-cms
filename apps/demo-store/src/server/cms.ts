import { createSite, mediaDirFor } from "@cms/host/site";
import config from "../../cms.config";
import openDb, { url, usesPglite } from "../../cms.db";
import migrations from "../../migrations";
import { commerceSource } from "./commerce";

// Prices and stock come from the commerce platform: the CMS asks its "commerce" source once per page.
export const site = createSite({
  config,
  migrations,
  openDb,
  mediaDir: mediaDirFor(url, usesPglite),
  sources: { commerce: commerceSource },
  throwaway: usesPglite && !process.env.CMS_DATA_DIR,
  seed: async (cms, assets) => (await import("../seed")).seedStore(cms, assets),
});
