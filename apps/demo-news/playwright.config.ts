import { defineCmsPlaywrightConfig } from "@cms/e2e";
import { islands, pages, schemes, visits } from "./e2e/pages";

export default defineCmsPlaywrightConfig({
  app: "news",
  ports: { dev: 4210, prod: 4211 },
  // The editor story changes the front page and adds a story, so it runs once everything that reads them is done.
  stories: /story\.spec\.ts$/,
  quality: { pages, schemes, minDom: 200, visits, islands },
});
