import { createSite } from "@cms/host/site";
import config from "../../cms.config";
import openDb from "../../cms.db";
import migrations from "../../migrations";

/** The site's connection to its database, its asset library and its page cache. */
export const site = createSite({ config, migrations, openDb, mediaDir: ".data/media" });
