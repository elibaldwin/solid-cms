import { createDatabase, dropDatabase, LOCAL_SERVER } from "@cms/core/postgres";

// SCALE-3's editor measurements change what they measure (a saved search, a thousand drafts published), so they run
// on a copy of the import, which is left as the import made it (TEST-4).
const copy = `${LOCAL_SERVER}/cms_usafacts_measure`;
await dropDatabase(copy);
await createDatabase(copy, { template: "cms_usafacts" });
console.log("Copied cms_usafacts to cms_usafacts_measure.");
