import { defineCmsPlaywrightConfig } from "@cms/e2e";

// The generated site: its schema and placeholders, and a small invented import loaded by the specs themselves.
export default defineCmsPlaywrightConfig({ app: "usafacts", ports: { dev: 4620, prod: 4621 } });
