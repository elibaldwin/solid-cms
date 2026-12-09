import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { alive, guard, type GuardOptions } from "./guard";

const dir = mkdtempSync(join(tmpdir(), "cms-guard-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

/** A run whose children write their pids to a file, so the test can see they are gone. */
const pidsFile = (name: string) => join(dir, `${name}.pids`);
const startsChildren = (name: string, then: string) => [
  "sh",
  "-c",
  // One child in the run's group, and one that leaves it for a session of its own.
  `sleep 60 & echo $! >> ${pidsFile(name)}; perl -e 'use POSIX; setsid(); exec "sleep", "60"' & echo $! >> ${pidsFile(name)}; ${then}`,
];
const started = (name: string) => readFileSync(pidsFile(name), "utf8").trim().split("\n").map(Number);
/** The children still alive, given a moment to be reaped: a killed child stays a zombie until its new parent waits on it. */
const survivors = async (name: string) => {
  for (let wait = 0; wait < 50 && started(name).some(alive); wait++) await new Promise((resolve) => setTimeout(resolve, 100));
  return started(name).filter(alive);
};

const run = (name: string, options: Partial<GuardOptions>) => {
  const lines: string[] = [];
  const progressFile = join(dir, `${name}.json`);
  return guard({ name, limits: { usualSeconds: 60 }, cmd: ["true"], progressFile, pollMs: 100, print: (line) => void lines.push(line), ...options }).then((result) => ({ result, lines, progressFile }));
};
const failed = (path: string) => JSON.parse(readFileSync(path, "utf8")) as { state: string; phase: string };

describe("GUARD-1: a long run stops itself", () => {
  test("a run that outlasts twice its usual time is ended, with everything it started", async () => {
    const { result, lines, progressFile } = await run("time", { limits: { usualSeconds: 0.5 }, cmd: startsChildren("time", "sleep 60") });
    expect(result).toMatchObject({ code: 1, stopped: "time" });
    expect(result.seconds).toBeLessThan(10);
    expect(lines.at(-1)).toMatch(/^guard: time was stopped after \d+s: ran \S+ \(usual \S+, limit twice that\)\. It had reached: no progress written\. Peak memory: \d+ MB\.$/);
    expect(failed(progressFile)).toMatchObject({ state: "failed", phase: expect.stringMatching(/^stopped by the guard: ran \S+ \(usual \S+, limit twice that\)$/) });
    expect(await survivors("time")).toEqual([]);
  });

  test("a run that holds more than its memory is ended", async () => {
    const hold = "bun -e 'const kept = Buffer.alloc(300 * 1024 * 1024, 1); setInterval(() => kept[0]++, 100)'";
    const { result, lines } = await run("memory", { limits: { usualSeconds: 60, memoryMb: 150 }, cmd: startsChildren("memory", hold) });
    expect(result).toMatchObject({ code: 1, stopped: "memory" });
    expect(result.peakMb).toBeGreaterThan(150);
    expect(lines.at(-1)).toMatch(/memory usage hit \d+ MB \(limit 150 MB\)/);
    expect(await survivors("memory")).toEqual([]);
  });

  test("a run that writes progress and goes quiet is ended, and its progress is marked failed where it was", async () => {
    const progressFile = join(dir, "quiet.json");
    const write = `echo '{"name":"quiet","done":3,"total":10,"startedAt":"2026-12-03T00:00:00.000Z","updatedAt":"2026-12-03T00:00:00.000Z","state":"running","pid":1}' > ${progressFile}; sleep 60`;
    const { result, lines } = await run("quiet", { limits: { usualSeconds: 60, progress: true }, quietMs: 1000, progressFile, cmd: startsChildren("quiet", write) });
    expect(result).toMatchObject({ code: 1, stopped: "quiet" });
    expect(lines.at(-1)).toMatch(/no progress for 1s\. It had reached: quiet: 3 of 10 \(30%\)/);
    expect(failed(progressFile)).toMatchObject({ state: "failed", phase: "stopped by the guard: no progress for 1s" });
    expect(await survivors("quiet")).toEqual([]);
  });

  test("a run that ends by itself keeps its exit code, and what it left running is ended", async () => {
    const { result, lines, progressFile } = await run("ends", { cmd: startsChildren("ends", "sleep 0.5; exit 3") });
    expect(result).toMatchObject({ code: 3 });
    expect(result.stopped).toBeUndefined();
    expect(lines.at(-1)).toMatch(/^guard: ends ended with 3 in \d+s/);
    expect(existsSync(progressFile)).toBe(false);
    expect(await survivors("ends")).toEqual([]);
  });
});
