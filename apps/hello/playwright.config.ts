import { defineCmsPlaywrightConfig } from "@cms/e2e";

export default defineCmsPlaywrightConfig({ app: "hello", ports: { dev: 4520, prod: 4521 } });
