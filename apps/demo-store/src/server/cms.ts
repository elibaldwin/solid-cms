import { createSite } from "@cms/host/site";
import config from "../../cms.config";
import openDb, { usesPglite } from "../../cms.db";
import migrations from "../../migrations";
import { commerceSource } from "./commerce";
import { mediaDir } from "./media";

// Prices and stock come from the commerce platform: the CMS asks its "commerce" source once per page.
export const site = createSite({
  config,
  migrations,
  openDb,
  mediaDir,
  sources: { commerce: commerceSource },
  throwaway: usesPglite && !process.env.CMS_DATA_DIR,
  seed: async (cms, assets) => (await import("../seed")).seedStore(cms, assets),
});
