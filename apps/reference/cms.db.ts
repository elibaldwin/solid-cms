import { createPgliteDb } from "@cms/core/pglite";

/** Opens the database. With no CMS_DATA_DIR it is in memory and starts empty. */
export default () => createPgliteDb(process.env.CMS_DATA_DIR);
