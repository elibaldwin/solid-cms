import { defineCmsPlaywrightConfig } from "@cms/e2e";

export default defineCmsPlaywrightConfig({
  app: "reference",
  ports: { dev: 4100, prod: 4101 },
  // Scheduled publishing looks every second, so a test can see a change happen.
  env: { dev: { CMS_SCHEDULER_MS: "1000" }, prod: { CMS_SCHEDULER_MS: "1000" } },
  serverTimeout: 120_000,
  // The published site's tests (tagged @site) and one editor smoke test run on the production build too.
  prodGrep: /@site|@smoke/,
  // CMS_E2E_TRACE=1 keeps a trace of each failing test, to see what a flaky one sent and got back.
  use: { trace: process.env.CMS_E2E_TRACE ? "retain-on-failure" : "off" },
});
