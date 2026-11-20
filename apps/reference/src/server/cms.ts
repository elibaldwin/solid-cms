import { createSite, mediaDirFor } from "@cms/host/site";
import config from "../../cms.config";
import openDb, { url, usesPglite } from "../../cms.db";
import migrations from "../../migrations";
import { seedDemo } from "../seed/demo";

// The zero-setup trial on in-memory PGlite starts empty every time, so it is migrated and seeded at startup.
export const site = createSite({ config, migrations, openDb, mediaDir: mediaDirFor(url, usesPglite), throwaway: usesPglite && !process.env.CMS_DATA_DIR, seed: seedDemo });
export const cms = site.cms;
/** Uploaded files: the library that stores them and the route that serves them. */
export const assets = site.assets;
