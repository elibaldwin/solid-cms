import { fileURLToPath } from "node:url";

/** The checks every app runs, as a Playwright project of each app's own (`testDir: sharedSpecs`). */
export const sharedSpecs = fileURLToPath(new URL("../specs", import.meta.url));
