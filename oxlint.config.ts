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
    // TEST-3: a promise is awaited, returned, or marked `void` on purpose, and never handed where a plain function goes.
    "typescript/no-floating-promises": "error",
    "typescript/no-misused-promises": "error",
    // Type-aware mode turns these on as well. They weren't asked for, and their findings are style, not bugs.
    "typescript/await-thenable": "off",
    "typescript/no-base-to-string": "off",
    "typescript/no-meaningless-void-operator": "off",
    "typescript/no-misused-spread": "off",
    "typescript/no-redundant-type-constituents": "off",
    "typescript/require-array-sort-compare": "off",
    "typescript/restrict-template-expressions": "off",
    "typescript/unbound-method": "off",
  },
});
