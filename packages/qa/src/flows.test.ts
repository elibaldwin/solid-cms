import { expect, test } from "bun:test";
import { join } from "node:path";
import type { Flow } from "./types";

const DEMOS = ["news", "store", "restaurant"];

test("QA-4: the guided route has 20 to 40 flows, each on a demo, with a start address and one to three steps", async () => {
  const { flows } = (await Bun.file(join(import.meta.dir, "..", "..", "..", "qa", "flows.json")).json()) as { flows: Flow[] };
  expect(flows.length).toBeGreaterThanOrEqual(20);
  expect(flows.length).toBeLessThanOrEqual(40);
  expect(new Set(flows.map((flow) => flow.id)).size).toBe(flows.length);
  for (const flow of flows) {
    expect(flow.id).toMatch(/^[a-z0-9-]+$/);
    expect(DEMOS).toContain(flow.app);
    expect(flow.title.length).toBeGreaterThan(0);
    expect(flow.start).toMatch(/^\//);
    expect(flow.steps.length).toBeGreaterThanOrEqual(1);
    expect(flow.steps.length).toBeLessThanOrEqual(3);
  }
  // Each demo, and the editor's main tasks, have flows.
  for (const app of DEMOS) expect(flows.some((flow) => flow.app === app)).toBe(true);
  expect(flows.filter((flow) => flow.start.startsWith("/admin")).length).toBeGreaterThanOrEqual(10);
});
