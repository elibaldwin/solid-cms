import { defineCmsPlaywrightConfig } from "@cms/e2e";
import { islands, pages, schemes, visits } from "./e2e/pages";

export default defineCmsPlaywrightConfig({
  app: "store",
  ports: { dev: 4310, prod: 4311 },
  // Each server has its own mock commerce platform.
  env: { dev: { COMMERCE_PORT: "4391" }, prod: { COMMERCE_PORT: "4392" } },
  quality: { pages, schemes, visits, islands },
});
