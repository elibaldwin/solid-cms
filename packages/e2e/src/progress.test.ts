import { expect, test } from "bun:test";
import { describe as describeRun, duration, progressBar, progressLine, secondsLeft, type ProgressState } from "./progress";

const at = Date.parse("2026-11-26T00:00:00Z");
const state = (over: Partial<ProgressState> = {}): ProgressState => ({ name: "sweep", done: 100, total: 400, startedAt: new Date(at).toISOString(), updatedAt: new Date(at).toISOString(), state: "running", pid: 1, ...over });

test("progress: the time left is the rest at the rate so far", () => {
  expect(secondsLeft(100, 400, 60)).toBe(180);
  expect(secondsLeft(400, 400, 60)).toBe(0);
  expect(secondsLeft(0, 400, 60)).toBeUndefined();
  expect(duration(45)).toBe("45s");
  expect(duration(75)).toBe("1m15s");
  expect(duration(3700)).toBe("1h01m");
});

test("progress: a line says what, how far, the time so far and left, and what the last run took", () => {
  expect(progressLine(state({ usualSeconds: 286 }), at + 60_000)).toBe("sweep: 100 of 400 (25%), 1m00s so far, about 3m00s left, the last one took 4m46s");
  expect(progressLine(state({ phase: "live side" }), at + 60_000)).toBe("sweep [live side]: 100 of 400 (25%), 1m00s so far, about 3m00s left, no earlier run");
  expect(progressBar(state(), at + 60_000, 8).startsWith("[##------] sweep: 100 of 400")).toBe(true);
});

test("progress: nothing stale is shown as running", () => {
  expect(describeRun(undefined)).toBe("nothing running");
  expect(describeRun(state({ state: "done" }))).toStartWith("nothing running (the last, sweep, finished");
  expect(describeRun(state(), at, () => false)).toBe("nothing running (sweep stopped at 100 of 400 without finishing)");
  expect(describeRun(state(), at + 60_000, () => true)).toStartWith("[");
});
