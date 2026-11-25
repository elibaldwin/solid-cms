import { defineCmsPlaywrightConfig } from "@cms/e2e";

// The generated site: its schema and placeholders, and a small invented import loaded by the specs themselves. The
// servers run without the Flourish key, whatever .env holds: charts show what they show without it (CHART-3). YouTube's
// thumbnails answer a stand-in: no test asks YouTube. The dev server shows the parent guides (DECISIONS 0156), so SHELL-2's
// drawing of them is tested; the production build has them off, as the live site does.
const noKey = { FLOURISH_API_KEY: "" };
export default defineCmsPlaywrightConfig({ app: "usafacts", ports: { dev: 4620, prod: 4621 }, env: { dev: { ...noKey, VITE_USAFACTS_PARENT_GUIDES: "on", VITE_USAFACTS_PCM_ENTRY: "on" }, prod: noKey }, standInHosts: ["i.ytimg.com"] });
