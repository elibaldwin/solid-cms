import { defineCmsPlaywrightConfig } from "@cms/e2e";

// The generated site: its schema and placeholders, and a small invented import loaded by the specs themselves. The
// servers run without the Flourish key, whatever .env holds: charts show what they show without it (CHART-3). YouTube's
// thumbnails answer a stand-in: no test asks YouTube.
const noKey = { FLOURISH_API_KEY: "" };
export default defineCmsPlaywrightConfig({ app: "usafacts", ports: { dev: 4620, prod: 4621 }, env: { dev: noKey, prod: noKey }, standInHosts: ["i.ytimg.com"] });
