import { defineImport } from "@cms/import-builder";

/**
 * This site's choices for the Builder import, kept by hand: the generated files under src/generated are rewritten by
 * "cms import builder generate", and say so. Fields are keyed "model.field" or "Component.input".
 */
export default defineImport({
  // Keys most entries carry that the schema doesn't declare become fields in a "Legacy" group.
  legacyShare: 0.05,
});
