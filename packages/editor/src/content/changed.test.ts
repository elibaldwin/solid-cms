import { expect, test } from "vitest";
import { canReview, hasChanges } from "./draft";
import { historyRows } from "./HistoryTable";

test("CHANGED-2, CHANGED-3, CHANGED-5: Publish is offered while there is something to publish, and Review changes while a published entry has some", () => {
  const at = (published: boolean, draft: boolean, save: "clean" | "dirty" | "saving" | "saved" | "failed" = "clean") => ({ published, draft, save });
  expect(hasChanges(at(true, false))).toBe(false);
  expect(hasChanges(at(true, false, "saved"))).toBe(false);
  expect(hasChanges(at(true, true))).toBe(true);
  expect(hasChanges(at(true, false, "dirty"))).toBe(true);
  expect(hasChanges(at(false, true))).toBe(true);
  expect(canReview(at(true, false))).toBe(false);
  expect(canReview(at(true, true))).toBe(true);
  expect(canReview(at(true, false, "dirty"))).toBe(true);
  expect(canReview(at(false, true))).toBe(false);
});

test("HIST-1: history always shows the published version: imported, published here, or none for an entry never published", () => {
  const imported = historyRows({ published: true, publishedAt: "2026-11-19T10:00:00.000Z", versions: [] });
  expect(imported).toEqual([{ at: "2026-11-19T10:00:00.000Z", what: "Current version · imported", current: true }]);

  const versions = [
    { version: 1, createdAt: "2026-12-01T09:00:00.000Z", kind: "published" as const },
    { version: 2, createdAt: "2026-12-01T10:00:00.000Z", kind: "discarded" as const },
    { version: 3, createdAt: "2026-12-01T11:00:00.000Z", kind: "published" as const },
  ];
  // Newest first; the last one published is the current one, and each compares with the one before it.
  expect(historyRows({ published: true, versions }).map((row) => [row.version, row.what, row.current, row.before])).toEqual([
    [3, "Current version", true, 2],
    [2, "Discarded draft", false, 1],
    [1, "Published", false, undefined],
  ]);
  // Unpublished since: no version is the current one.
  expect(historyRows({ published: false, versions }).some((row) => row.current)).toBe(false);
  expect(historyRows({ published: false, versions: [] })).toEqual([]);
});

test("HIST-3 and SMALL-17: an imported row is timed when its content last changed, as Last changed is, and once kept it is version 0, Imported", () => {
  const imported = { changedAt: "2026-11-18T18:05:00.000Z", importedAt: "2026-12-02T23:00:00.000Z", unrecorded: true };
  expect(historyRows({ published: true, publishedAt: "2026-11-18T01:04:00.000Z", versions: [], imported })).toEqual([
    { at: "2026-11-18T18:05:00.000Z", what: "Current version · imported", current: true, importedAt: "2026-12-02T23:00:00.000Z" },
  ]);
  const versions = [
    { version: 0, createdAt: "2026-11-18T18:05:00.000Z", kind: "imported" as const, importedAt: "2026-12-02T23:00:00.000Z" },
    { version: 1, createdAt: "2026-12-03T09:00:00.000Z", kind: "published" as const },
  ];
  expect(historyRows({ published: true, versions, imported: { ...imported, unrecorded: false } }).map((row) => [row.version, row.what, row.current, row.before, row.importedAt])).toEqual([
    [1, "Current version", true, 0, undefined],
    [0, "Imported", false, undefined, "2026-12-02T23:00:00.000Z"],
  ]);
  // Unpublished: the imported version stays, and is current once more if it is all there is.
  expect(historyRows({ published: true, versions: versions.slice(0, 1) })[0]).toMatchObject({ version: 0, what: "Current version · imported", current: true });
});
