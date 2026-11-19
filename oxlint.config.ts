import solidV2 from "eslint-plugin-solid/configs/v2";
import { defineConfig } from "oxlint";

export default defineConfig({
  jsPlugins: ["eslint-plugin-solid"],
  ignorePatterns: ["**/dist", "**/node_modules"],
  settings: solidV2.settings,
  rules: {
    ...solidV2.rules,
    // QUAL-3: no `any` in the packages or in host code. The few generic constraints that need it say why.
    "typescript/no-explicit-any": "error",
  },
});
