import { starterBlocks } from "@cms/blocks";
import { defineConfig, f, page } from "@cms/core";
import { readingTime } from "./src/plugins/readingTime";

const blocks = Object.values(starterBlocks());

export default defineConfig({
  // The generic blocks: layout, heading, text, image, button and the rest. Add components of your own beside them.
  components: blocks,
  // One page type: any address, a title, and blocks.
  pages: [page("page", { route: "/*path", fields: { title: f.text({ required: true }) }, allow: blocks })],
  // The values the style editor offers first. Breakpoints are tokens too.
  tokens: {
    color: { ink: { $value: "#1d2433" }, accent: { $value: "#2f6f5e" }, paper: { $value: "#fbfaf7" } },
    spacing: { 2: { $value: "0.5rem" }, 4: { $value: "1rem" }, 8: { $value: "2rem" } },
    breakpoint: { md: { $value: "768px" } },
  },
  plugins: [readingTime()],
});
