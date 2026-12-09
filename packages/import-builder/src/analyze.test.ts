import { afterAll, beforeAll, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { EXPECTED, IDS, writeFixtureExport, zipFixtureExport } from "../fixtures/export";
import { analyze, type Analysis } from "./analyze";
import { run } from "./cli";
import { readReport } from "./report";
import { openExport } from "./source";

let dir: string;
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "import-builder-"));
  await writeFixtureExport(join(dir, "export"), { assets: join(dir, "assets") });
  await zipFixtureExport(dir, join(dir, "export.zip"));
});
afterAll(() => rm(dir, { recursive: true, force: true }));

const expectInventory = (a: Analysis) => {
  expect(a.totals).toMatchObject({ models: EXPECTED.models, emptyModels: EXPECTED.emptyModels, entries: EXPECTED.entries, pages: EXPECTED.pages });
  expect(a.blocks).toMatchObject({ layouts: EXPECTED.layouts, trackingPixels: EXPECTED.trackingPixels });
  expect(a.references).toMatchObject({ stored: EXPECTED.storedReferences, includingSnapshots: EXPECTED.referencesIncludingSnapshots });
  expect(a.references.dangling).toMatchObject({ count: EXPECTED.dangling, targets: EXPECTED.danglingTargets, samples: [IDS.answerValley] });
  expect(a.references.cycles.groups).toBe(EXPECTED.cycles);
  expect(a.references.cycles.samples[0]).toEqual([IDS.question, IDS.answer].sort());
  expect(a.localizedValues.count).toBe(EXPECTED.localizedValues);
  expect({ ...a.symbols, missing: a.symbols.missing.count }).toEqual(EXPECTED.symbols);
  expect(a.components.unregistered).toEqual(EXPECTED.unregistered);
  expect(a.assets).toMatchObject({ referencedUrls: EXPECTED.assetUrls, downloaded: EXPECTED.downloads.downloaded, failed: { notFound: EXPECTED.downloads.notFound, errors: EXPECTED.downloads.errors }, remoteImages: EXPECTED.remoteImages });
  expect(a.assets.notInManifest.count).toBe(EXPECTED.assetsNotInManifest);
  expect(a.richText.inlineColors.uses).toBe(EXPECTED.inlineColors);
  expect(Object.fromEntries(Object.entries(a.duplicatePaths).map(([path, ids]) => [path, ids.length]))).toEqual(EXPECTED.duplicatePaths);
  expect(a.undeclared).toEqual(EXPECTED.undeclared);
  expect(a.undeclaredOptions).toEqual(EXPECTED.undeclaredOptions);
  const targets = Object.fromEntries(Object.entries(a.referenceFields).flatMap(([model, fields]) => Object.entries(fields).map(([path, field]) => [`${model}.${path}`, field.targets])));
  expect(targets).toEqual(EXPECTED.referenceTargets);
};

test("IMP-2 and IMP-5: pass 1 over the fixture export, from its folder: the index, inferred reference targets, undeclared keys and every hard case, counted exactly", async () => {
  const { analysis, index } = await analyze(openExport(join(dir, "export")), { assets: openExport(join(dir, "assets")) });
  expectInventory(analysis);
  // The hill chart, and an editor thumbnail with its copy (UMODEL-5).
  expect(analysis.assets.files).toBe(3);
  expect(index).toHaveLength(EXPECTED.entries);
  expect(index.find((entry) => entry.id === IDS.answer)).toMatchObject({ id: IDS.answer, model: "answer-page", path: "/answers/rain-on-the-hill", lastUpdated: 1_710_000_000_006, published: true });
  expect(index.find((entry) => entry.id === IDS.station)).toEqual({ id: IDS.station, model: "station", lastUpdated: 1_710_000_000_005, published: true });
});

test("IMP-1: the same export read straight from its zip archive gives the same inventory", async () => {
  const { analysis } = await analyze(openExport(join(dir, "export.zip")));
  expectInventory(analysis);
});

test("IMP-1 and IMP-3: `cms import builder analyze` writes the report and the index beside the app, and `report` reads it back", async () => {
  const app = join(dir, "app");
  const log: string[] = [];
  const original = console.log;
  console.log = (...parts: unknown[]) => void log.push(parts.join(" "));
  try {
    expect(await run(["builder", "analyze", join(dir, "export.zip"), "--app", app])).toBe(0);
    expect(existsSync(join(app, ".import/index.ndjson.gz"))).toBe(true);
    const report = await readReport(join(app, ".import"), "analyze");
    expect(report.models["answer-page"]).toEqual({ kind: "page", read: 4, loaded: 0, skipped: 0 });
    expect(Object.keys(report.issues).sort()).toEqual(["asset.failed", "asset.not-in-manifest", "component.unregistered.LegacyBanner", "path.duplicate", "reference.dangling", "symbol.missing"]);
    expect(report.issues["reference.dangling"]).toMatchObject({ kind: "dangling", count: 1, samples: [IDS.answerValley] });
    expect(report.phases.analyze!.ms).toBeGreaterThanOrEqual(0);
    log.length = 0;
    expect(await run(["builder", "report", "--app", app])).toBe(0);
    expect(log.join("\n")).toContain("15 entries in 8 models (1 empty)");
  } finally {
    console.log = original;
  }
});

test("IMP-1: a missing export, and a load into an app that wasn't generated, say so plainly", async () => {
  const errors: string[] = [];
  const original = console.error;
  console.error = (...parts: unknown[]) => void errors.push(parts.join(" "));
  try {
    expect(await run(["builder", "analyze", join(dir, "nowhere.zip")])).toBe(1);
    expect(errors.at(-1)).toContain("No Builder export at");
    expect(await run(["builder", "load", join(dir, "export"), "--app", join(dir, "nowhere")])).toBe(1);
    expect(errors.at(-1)).toContain('"load" needs its cms.config.ts and src/generated/mapping.json. Run "generate" first.');
  } finally {
    console.error = original;
  }
});

test("ONE-4: the symbol model is the one import.config.ts names", async () => {
  const source = openExport(join(dir, "export"));
  expect((await analyze(source)).analysis.symbols.entries).toBe(1);
  expect((await analyze(source, { symbolModel: "empty-model" })).analysis.symbols.entries).toBe(0);
});
