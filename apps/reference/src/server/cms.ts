import { createSite } from "@cms/host/site";
import config from "../../cms.config";
import openDb, { usesPglite } from "../../cms.db";
import migrations from "../../migrations";
import { seedDemo } from "../seed/demo";
import { mediaDir } from "./media";

// The zero-setup trial on in-memory PGlite starts empty every time, so it is migrated and seeded at startup.
export const site = createSite({ config, migrations, openDb, mediaDir, throwaway: usesPglite && !process.env.CMS_DATA_DIR, seed: seedDemo });
export const cms = site.cms;
/** Uploaded files: the library that stores them and the route that serves them. */
export const assets = site.assets;
