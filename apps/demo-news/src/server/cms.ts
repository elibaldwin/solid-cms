import { createSite, mediaDirFor } from "@cms/host/site";
import config from "../../cms.config";
import openDb, { url, usesPglite } from "../../cms.db";
import migrations from "../../migrations";

// The zero-setup trial on in-memory PGlite starts empty every time, so it is migrated and seeded at startup.
export const site = createSite({ config, migrations, openDb, mediaDir: mediaDirFor(url, usesPglite), throwaway: usesPglite && !process.env.CMS_DATA_DIR,
  // Loaded only for that trial: the content is a large module the running site doesn't otherwise need.
  seed: async (cms, assets) => (await import("../seed")).seedNews(cms, assets),
});
