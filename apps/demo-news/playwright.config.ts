import { defineCmsPlaywrightConfig } from "@cms/e2e";
import { islands, pages, schemes, visits } from "./e2e/pages";

export default defineCmsPlaywrightConfig({
  app: "news",
  ports: { dev: 4210, prod: 4211 },
  quality: { pages, schemes, minDom: 200, visits, islands },
});
