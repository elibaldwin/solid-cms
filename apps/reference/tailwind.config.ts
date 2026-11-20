import { tailwindTheme } from "@cms/core";
import config from "./cms.config";

// Tailwind reads the same tokens the CMS does (STYLE-3; scripts/tailwind.test.ts compiles it with Tailwind 4).
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: { extend: tailwindTheme(config) },
};
