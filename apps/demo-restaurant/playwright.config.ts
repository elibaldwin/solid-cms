import { defineCmsPlaywrightConfig } from "@cms/e2e";
import { islands, pages, schemes, visits } from "./e2e/pages";

export default defineCmsPlaywrightConfig({
  app: "restaurant",
  ports: { dev: 4410, prod: 4411 },
  // Each server has its own mock reservation service.
  env: { dev: { RESERVATIONS_PORT: "4491" }, prod: { RESERVATIONS_PORT: "4492" } },
  // The editor story adds and publishes a page and changes a menu, so it runs once everything that reads them is done.
  stories: /story\.spec\.ts$/,
  quality: { pages, schemes, visits, islands },
});
