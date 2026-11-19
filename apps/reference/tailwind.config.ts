import { tailwindTheme } from "@cms/core";
import config from "./cms.config";

// Tailwind reads the same tokens the CMS does. Tailwind itself is not installed in this app yet.
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: { extend: tailwindTheme(config) },
};
