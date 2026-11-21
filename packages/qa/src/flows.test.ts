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

// The v5 requirements an owner can see on screen, each re-checked in round 2 from the comment it came from (QAT-4).
const VISIBLE_V5 = ["LAYOUT-1", "PREVIEW-1", "PREVIEW-2", "PREVIEW-3", "PREVIEW-4", "FIX-1", "A11Y-1", "A11Y-2", "SITE-1", "SITE-2", "SITE-3", "SITE-4", "SITE-5", "ED-1", "ED-2", "ED-3", "ED-4", "ED-5", "ED-6"];

test("QAT-4: every visible v5 requirement has a round 2 flow, naming the comment it came from", async () => {
  const { flows } = (await Bun.file(join(import.meta.dir, "..", "..", "..", "qa", "flows.json")).json()) as { flows: Flow[] };
  for (const id of VISIBLE_V5) {
    const found = flows.filter((flow) => covers(flow.title, id));
    expect(found.length, id).toBeGreaterThan(0);
    expect(found.some((flow) => flow.steps.some((step) => /\b(news|restaurant|store) \d+:/.test(step))), id).toBe(true);
  }
});

// The v6 requirements an owner can see on screen, each checked in round 2 (FLOW-1).
const VISIBLE_V6 = ["REGION-1", "REGION-3", "REGION-4", "REGION-5", "INLINE-1", "INLINE-2", "INLINE-3", "INLINE-4", "SCHED-1", "SCHED-2", "SCHED-3", "SCHED-4", "SCHED-5", "UNDO-1", "UNDO-2", "NAV-2", "NAV-2b", "NAV-3"];

test("FLOW-1: every visible v6 requirement has a round 2 flow", async () => {
  const { flows } = (await Bun.file(join(import.meta.dir, "..", "..", "..", "qa", "flows.json")).json()) as { flows: Flow[] };
  for (const id of VISIBLE_V6) expect(flows.some((flow) => covers(flow.title, id)), id).toBe(true);
});

/** Whether a title's ids, written as "ED-2 to ED-6" or "SITE-1, SITE-3", include one. */
function covers(title: string, id: string): boolean {
  // An id with a letter after its number ("NAV-2b") is named as it is.
  if (/\d[a-z]$/.test(id)) return new RegExp(`\\b${id}\\b`).test(title);
  const [prefix, number] = [id.replace(/-\d+$/, ""), Number(id.slice(id.lastIndexOf("-") + 1))];
  for (const match of title.matchAll(new RegExp(`${prefix}-(\\d+)(?: to ${prefix}-(\\d+))?`, "g"))) {
    const from = Number(match[1]);
    const to = Number(match[2] ?? match[1]);
    if (number >= from && number <= to) return true;
  }
  return false;
}
