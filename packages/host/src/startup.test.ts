import type { MigrationStatus } from "@cms/core/migrate";
import { expect, test } from "vitest";
import { stopSettings } from "./admit";
import { awaitMigrations } from "./site";

const status = (applied: string[], pending: string[], inSync: boolean): MigrationStatus => ({ applied, pending, inSync, needsGenerate: false });

test("SHIP-4: a database behind the build is waited on, saying what it lacks, until it has every migration", async () => {
  const seen = [status(["0001"], ["0002", "0003"], false), status(["0001", "0002"], ["0003"], false), status(["0001", "0002", "0003"], [], true)];
  const told: string[][] = [];
  await awaitMigrations(async () => seen.shift()!, ["0001", "0002", "0003"], (pending) => void told.push(pending), 1);
  expect(told).toEqual([["0002", "0003"], ["0003"]]);
  expect(seen).toHaveLength(0);
});

test("SHIP-4: a database ahead of the build is taken, so a rollback runs; a config no migration describes fails", async () => {
  await expect(awaitMigrations(async () => status(["0001", "0002"], [], false), ["0001"], () => undefined, 1)).resolves.toBeUndefined();
  await expect(awaitMigrations(async () => status(["0001"], [], false), ["0001"], () => undefined, 1)).rejects.toThrow(/out of sync/);
});

test("SHIP-2: the grace and the bound of a stop come from the environment, and a dev server keeps Vite's", () => {
  expect(stopSettings({})).toEqual({ graceMs: 10_000, drainMs: 10_000 });
  expect(stopSettings({ CMS_STOP_GRACE_MS: "0", CMS_STOP_DRAIN_MS: "2500" })).toEqual({ graceMs: 0, drainMs: 2500 });
  expect(stopSettings({}, true)).toBeUndefined();
  expect(() => stopSettings({ CMS_STOP_GRACE_MS: "soon" })).toThrow(/CMS_STOP_GRACE_MS must be a whole number/);
});
