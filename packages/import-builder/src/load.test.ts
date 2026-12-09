import { afterAll, beforeAll, expect, test } from "bun:test";
import { defineConfig, f, region, type Block, type CmsConfig } from "@cms/core";
import { createAssetLibrary, fileStorage, sharpTransformer } from "@cms/core/assets";
import { createCms, type Cms } from "@cms/core/server";
import { syncSchema } from "@cms/core/sync";
import { createTestDb, type TestDb, type TestDbOptions } from "@cms/core/testing";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { ASSETS, entries, ICON, IDS, writeFixtureExport } from "../fixtures/export";
import { analyze, type Analysis, type IndexEntry } from "./analyze";
import { generate, type GeneratedMapping } from "./generate";
import { ASSET_URL, type BuilderEntry } from "./builder";
import { emptyState, load, loadOrder, type LoadState } from "./load";
import { compareWithSource, type RoundTripContext } from "./roundtrip";
import { openExport, type ExportSource } from "./source";

let dir: string;
let app: string;
let source: ExportSource;
let assets: ExportSource;
let config: CmsConfig;
let mapping: GeneratedMapping;
let analysis: Analysis;
let index: IndexEntry[];
let db: TestDb;
let cms: Cms;
let state: LoadState;
/** The generated schema, synced once into a template that each database here is copied from: syncing it is DDL for every model, slow on a busy server. */
let schema: NonNullable<TestDbOptions["template"]>;
const library = () => createAssetLibrary({ cms, storage: fileStorage({ dir: join(dir, "media"), baseUrl: "/media" }), transformer: sharpTransformer() });

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "import-builder-load-"));
  await writeFixtureExport(join(dir, "export"), { assets: join(dir, "assets") });
  source = openExport(join(dir, "export"));
  assets = openExport(join(dir, "assets"));
  // The generated schema, written inside the package so that its imports resolve.
  app = join(import.meta.dir, "..", `.tmp-load-${process.pid}`);
  const generated = await generate(source);
  for (const [path, text] of Object.entries(generated.files)) {
    await mkdir(dirname(join(app, path)), { recursive: true });
    await writeFile(join(app, path), text);
  }
  await writeFile(join(app, "src/placeholder.ts"), "export const placeholder = (_label: string, _slots: readonly string[]) => () => null;\n");
  const module = (await import(join(app, "src/generated/config.ts"))) as Record<string, never>;
  config = defineConfig({ components: module.components, types: module.types, pages: module.pages, tokens: module.tokens, richText: { highlightThemes: module.highlightThemes } });
  mapping = generated.mapping;
  ({ analysis, index } = await analyze(source, { assets }));
  schema = { key: `import-builder-load ${new Bun.CryptoHasher("sha1").update(JSON.stringify(generated.files)).digest("hex")}`, build: (each) => syncSchema(each, config).then(() => undefined) };
  db = await createTestDb({ template: schema });
  cms = createCms({ config, db });
  state = emptyState();
});
afterAll(async () => {
  await db.close();
  await rm(app, { recursive: true, force: true });
  await rm(dir, { recursive: true, force: true });
});

test("LOAD-4: models load in the order they depend on each other, a cycle broken by name", () => {
  const order = loadOrder(config, mapping, ["answer-page", "question", "station", "topic"]);
  expect(order.toSorted()).toEqual(["answer-page", "question", "station", "topic"]);
  expect(order.indexOf("topic")).toBeLessThan(order.indexOf("question"));
  expect(order.indexOf("station")).toBeLessThan(order.indexOf("answer-page"));
});

test("LOAD-4 and MAP-1: a subset loads first, its references to models not loaded yet wait, and are filled in when those are", async () => {
  const first = await load(source, { cms, mapping, analysis, index, state, models: ["question"] });
  expect(first.models.question).toMatchObject({ read: 2, loaded: 2, skipped: 0 });
  expect((await cms.get(IDS.question))?.data).toEqual({ title: "How much rain fell on the hill?" });
  expect(Object.keys(state.waiting).sort()).toEqual([IDS.question, IDS.questionWithLegacy].sort());
  expect(first.issues["reference.waiting.question"]).toMatchObject({ kind: "dangling", count: 2 });
  // The references that wait are said, so the round trip counts them as covered. The symbol comes with every load.
  expect(first.roundTrip).toMatchObject({ entries: 3, differences: 0 });
  expect(first.roundTrip.covered).toBeGreaterThan(0);

  const all = await load(source, { cms, mapping, analysis, index, state, assets: { source: assets, library: library() } });
  // The cycle: the question names its default answer, which names the question.
  expect((await cms.get(IDS.question, "published"))?.data).toMatchObject({ topic: IDS.topicRain, defaultAnswer: IDS.answer });
  expect((await cms.get(IDS.answer, "published"))?.data).toMatchObject({ question: IDS.question, station: IDS.station, path: "/answers/rain-on-the-hill" });
  expect((await cms.get(IDS.answer, "published"))?.data.url).toBeUndefined();
  expect(state.waiting).toEqual({});
  expect(all.issues["reference.waiting.question"]).toBeUndefined();
  // LEGACY-1: undeclared keys import.config.ts doesn't keep are dropped and said; a localized value is its default; a
  // palette color is its token.
  expect((await cms.get(IDS.questionWithLegacy, "published"))?.data.legacyNote).toBeUndefined();
  expect(all.issues["field.dropped.question.legacyNote"]).toMatchObject({ kind: "legacy", count: 1 });
  expect((await cms.get(IDS.station, "published"))?.data).toMatchObject({ name: "Hilltop", elevation: 412, photo: { asset: ASSETS.ok } });
  const [moss] = (await cms.find("theme-color", { select: { 100: true, 500: true }, limit: 1 })) as Record<string, unknown>[];
  expect(moss).toMatchObject({ 100: { token: "palette.moss.100" } });
  // TEST-5: every value of every sampled source entry is where the mapping puts it, or covered by a note for its path.
  expect(all.roundTrip).toMatchObject({ entries: 15, differences: 0 });
  expect(all.roundTrip.carried).toBeGreaterThan(all.roundTrip.covered);
  expect(all.roundTrip.covered).toBeGreaterThan(0);
  expect(all.roundTrip.carried + all.roundTrip.covered).toBe(all.roundTrip.leaves);
});

test("IMP-4 and TEST-5: a value lost silently between the source and storage is a difference, by entry and path, unless a note covers that path", async () => {
  const source = entries()["answer-page"]!.find((each) => (each as BuilderEntry).id === IDS.answer) as BuilderEntry;
  const stored = (await cms.get(IDS.answer, "published"))!.data;
  const params = (await cms.get(IDS.symbol, "published"))!.data.params as { block: string; prop: string; label: string }[];
  const byState = new Map(params.map((param) => [param.label, params.filter((each) => each.label === param.label).map((each) => ({ ...each, type: "RichText" }))]));
  // What the schema doesn't declare is dropped with a note for its path, which covers it.
  const dropped = ["url", ...(stored.blocks as Block[]).filter((block) => block.type === "Chart wrapper" && block.id !== undefined).map((block) => `${block.id}.shareImage`)];
  const ctx: RoundTripContext = { config, mapping, palette: new Map(), symbol: (id) => (id === IDS.symbol ? { byState } : undefined), noted: new Set(dropped), waiting: new Set() };
  const intact = compareWithSource("answer-page", source, stored, ctx);
  expect(intact.differences).toEqual([]);
  expect(intact.carried + intact.covered).toBe(intact.leaves);
  // A prop gone from one block, and a block gone from inside another's slot.
  const blocks = structuredClone(stored.blocks) as Block[];
  const chart = blocks.find((block) => block.type === "Chart wrapper")!;
  delete chart.props.title;
  const box = blocks.find((block) => block.type === "Box")!;
  const spacer = box.slots!.children![0]!;
  box.slots!.children = [];
  const lost = compareWithSource("answer-page", source, { ...stored, blocks, station: undefined }, ctx);
  expect(lost.differences).toEqual([`station: "${IDS.station}" ≠ nothing`, `${chart.id}.title: "Rain by month" ≠ nothing`, `${spacer.id}: "Spacer" ≠ nothing`, `${spacer.id}.height: 8 ≠ nothing`]);
  expect(lost.leaves).toBe(intact.leaves);
  // A note for a path covers it, and everything under it.
  const noted = compareWithSource("answer-page", source, { ...stored, blocks, station: undefined }, { ...ctx, noted: new Set([...dropped, "station", `${chart.id}.title`, spacer.id]) });
  expect(noted).toMatchObject({ differences: [], covered: intact.covered + 4 });
});

test("MAP-6 and SAFE-10: a dangling reference is dropped and said; a path pages share, once normalized and across page models, gets the first free suffix", async () => {
  const valley = await cms.get(IDS.answerValley, "published");
  expect(valley?.data.station).toBeUndefined();
  const path = async (id: string) => (await cms.get(id, "published"))?.data.path;
  // "-2" is a how-to page's own path, so the valley's copy gets "-3".
  expect(await path(IDS.howToNumbered)).toBe("/answers/rain-in-the-valley-2");
  expect(await path(IDS.answerValleyCopy)).toBe("/answers/rain-in-the-valley-3");
  // A trailing slash is the same address, and so is the same path in another page model.
  expect(await path(IDS.answer)).toBe("/answers/rain-on-the-hill");
  expect(await path(IDS.answerSlash)).toBe("/answers/rain-on-the-hill-2");
  expect(await path(IDS.howToAtAnswer)).toBe("/answers/rain-on-the-hill-3");
  const again = await load(source, { cms, mapping, analysis, index, state });
  expect(again.issues["reference.dangling"]).toMatchObject({ kind: "dangling", count: 1 });
  expect(again.issues["path.renumbered"]?.samples?.toSorted()).toEqual(
    [
      `${IDS.answerValleyCopy}: /answers/rain-in-the-valley → /answers/rain-in-the-valley-3`,
      `${IDS.answerSlash}: /answers/rain-on-the-hill → /answers/rain-on-the-hill-2`,
      `${IDS.howToAtAnswer}: /answers/rain-on-the-hill → /answers/rain-on-the-hill-3`,
    ].toSorted(),
  );
  expect(again.models["answer-page"]!.skipped + again.models["how-to-page"]!.skipped).toBe(0);
});

test("SAFE-10: a page made in the CMS keeps its path, and an imported page that has it takes a free suffix", async () => {
  const fresh = await createTestDb({ template: schema });
  try {
    const other = createCms({ config, db: fresh });
    await other.create("how-to-page", { title: "Made here", path: "/how-to/measure-rain" }, { id: "made-here" });
    const loaded = await load(source, { cms: other, mapping, analysis, index, state: emptyState(), models: ["how-to-page"] });
    expect(loaded.models["how-to-page"]).toMatchObject({ skipped: 0 });
    expect((await other.get("made-here"))?.data.path).toBe("/how-to/measure-rain");
    expect((await other.get(IDS.howTo))?.data.path).toBe("/how-to/measure-rain-2");
  } finally {
    await fresh.close();
  }
});

test("LOAD-3: downloaded files are library assets with their names, folders and ids; the rest stay addresses", async () => {
  const asset = await cms.get(ASSETS.ok, "published");
  expect(asset?.data).toMatchObject({ filename: "hill-chart.png", folder: "Charts", mime: "image/png", width: 1, height: 1 });
  expect(await cms.get(ASSETS.gone)).toBeNull();
  // A picker's copy of an asset, with its SVG: one asset, however often it is used.
  expect((await cms.get(IDS.topicRain, "published"))?.data.icon).toEqual({ asset: ICON.id });
  expect((await cms.get(IDS.topicRivers, "published"))?.data.icon).toEqual({ asset: ICON.id });
  expect((await cms.get(ICON.id, "published"))?.data).toMatchObject({ mime: "image/svg+xml", folder: "Icons", filename: "Drop.svg" });
});

test("FILES-3: a folder of files fetched since, laid out as the archive, adds what the archive lacked; a file's /o/ address is one too", async () => {
  const fresh = await createTestDb({ template: schema });
  try {
    const other = createCms({ config, db: fresh });
    const manifest = JSON.parse(await assets.text("assets/download-manifest.json")) as Record<string, { status: number | string }>;
    const goneUrl = Object.keys(manifest).find((url) => url.endsWith(ASSETS.gone))!;
    const fetched = join(dir, "fetched");
    await mkdir(join(fetched, "assets/files"), { recursive: true });
    // The archive's one-pixel image, as the file fetched for the asset it lacked.
    const pixel = Object.values(manifest as Record<string, { file?: string | null }>).find((record) => record.file)!.file!;
    await writeFile(join(fetched, "assets/files", `${ASSETS.gone}.png`), await assets.bytes(`assets/files/${pixel}`));
    // A file fetched from an address with no extension is saved as ".bin", and named by the type it was served as.
    const sheet = "a0000000000000000000000000000007";
    await writeFile(join(fetched, "assets/files", `${sheet}.bin`), new TextEncoder().encode("year,rain\n2025,31\n"));
    await writeFile(join(fetched, "assets/download-manifest.json"), JSON.stringify({ [goneUrl]: { file: `${ASSETS.gone}.png`, status: 200 }, [goneUrl.replace(ASSETS.gone, sheet)]: { file: `${sheet}.bin`, contentType: "text/csv; charset=utf-8", status: 200 } }));
    const otherLibrary = createAssetLibrary({ cms: other, storage: fileStorage({ dir: join(dir, "media-fetched"), baseUrl: "/media" }), transformer: sharpTransformer() });
    const loaded = await load(source, { cms: other, mapping, analysis, index, state: emptyState(), models: ["station"], assets: { source: assets, library: otherLibrary, more: [openExport(fetched)] } });
    expect(loaded.assets).toMatchObject({ uploaded: 3, refused: 0 });
    expect((await other.get(ASSETS.gone, "published"))?.data).toMatchObject({ mime: "image/png" });
    expect((await other.get(sheet, "published"))?.data).toMatchObject({ mime: "text/csv", filename: `${sheet}.csv` });
  } finally {
    await fresh.close();
  }
  const id = "b0000000000000000000000000000009";
  expect(new RegExp(ASSET_URL.source).exec(`https://cdn.builder.io/o/assets%2F0b9e002c2ba04655a10a2d191e448df9%2F${id}?alt=media&token=t`)?.[1]).toBe(id);
});

test("LOAD-2: a second run changes nothing, and an entry the export no longer has is removed", async () => {
  const again = await load(source, { cms, mapping, analysis, index, state, assets: { source: assets, library: library() } });
  expect(Object.values(again.models).every((counts) => counts.loaded === 0)).toBe(true);
  expect(again.assets).toMatchObject({ uploaded: 0, existing: 1 });
  const moss = index.find((entry) => entry.model === "theme-color")!;
  const fewer = await load(source, { cms, mapping, analysis, index: index.filter((entry) => entry !== moss), state, models: ["theme-color"] });
  expect(fewer.models["theme-color"]).toMatchObject({ removed: 1 });
  expect(await cms.get(moss.id)).toBeNull();
});

test("LOAD-2: an entry made in the CMS, never in the export, stays through a re-sync, whatever the load state says", async () => {
  const type = mapping.models["theme-color"]!;
  const made = await cms.create(type, {});
  const resync = await load(source, { cms, mapping, analysis, index, state, models: ["theme-color"] });
  expect(resync.models["theme-color"]).toMatchObject({ removed: 0 });
  expect(await cms.get(made)).not.toBeNull();
  const fresh = await load(source, { cms, mapping, analysis, index, state: emptyState(), models: ["theme-color"] });
  expect(fresh.models["theme-color"]).toMatchObject({ removed: 0 });
  expect(await cms.get(made)).not.toBeNull();
});

test("SAFE-1: an entry edited in the CMS since its import is kept on a re-sync and reported; --overwrite-edits replaces it", async () => {
  const station = (await cms.get(IDS.station))!;
  await cms.save(IDS.station, { ...station.data, name: "Hilltop, as an editor named it" });
  const resync = await load(source, { cms, mapping, analysis, index, state, models: ["station"] });
  expect(resync.models.station).toMatchObject({ conflicts: 1, loaded: 0 });
  expect(resync.issues["entry.conflict.station"]).toMatchObject({ kind: "conflict", count: 1, samples: [expect.stringContaining(IDS.station)] });
  expect((await cms.get(IDS.station))?.data.name).toBe("Hilltop, as an editor named it");
  const overwritten = await load(source, { cms, mapping, analysis, index, state, models: ["station"], overwriteEdits: true });
  expect(overwritten.models.station).toMatchObject({ conflicts: 0, loaded: 1 });
  expect((await cms.get(IDS.station))?.data.name).toBe("Hilltop");
});

test("SAFE-1: an entry whose source time is the same, but which the import now makes differently (its asset loaded later), is rewritten", async () => {
  const fresh = await createTestDb({ template: schema });
  try {
    const other = createCms({ config, db: fresh });
    const without = await load(source, { cms: other, mapping, analysis, index, state: emptyState(), models: ["station"] });
    expect(without.models.station).toMatchObject({ loaded: 1 });
    expect((await other.get(IDS.station))?.data.photo).not.toEqual({ asset: ASSETS.ok });
    const otherLibrary = createAssetLibrary({ cms: other, storage: fileStorage({ dir: join(dir, "media-later"), baseUrl: "/media" }), transformer: sharpTransformer() });
    const later = await load(source, { cms: other, mapping, analysis, index, state: emptyState(), models: ["station"], assets: { source: assets, library: otherLibrary } });
    expect(later.models.station).toMatchObject({ loaded: 1, unchanged: 0 });
    expect((await other.get(IDS.station))?.data.photo).toEqual({ asset: ASSETS.ok });
  } finally {
    await fresh.close();
  }
});

test("SAFE-3: an entry the export no longer has but something references stays, and goes on the next sync once nothing does", async () => {
  const withoutStation = index.filter((entry) => entry.model !== "station");
  const refused = await load(source, { cms, mapping, analysis, index: withoutStation, state, models: ["station"] });
  expect(refused.models.station).toMatchObject({ removed: 0 });
  expect(refused.issues["removal.refused"]).toMatchObject({ kind: "dangling", count: 1, samples: [expect.stringContaining(IDS.answer)] });
  expect(await cms.get(IDS.station)).not.toBeNull();
  // The answer page stops pointing at it, here in the CMS.
  const answer = (await cms.get(IDS.answer))!;
  const { station: _dropped, ...rest } = answer.data;
  await cms.save(IDS.answer, rest);
  await cms.publish(IDS.answer);
  const retried = await load(source, { cms, mapping, analysis, index: withoutStation, state, models: ["station"] });
  expect(retried.models.station).toMatchObject({ removed: 1 });
  expect(await cms.get(IDS.station)).toBeNull();
});

test("MAP-6: with --dangling=stub, a reference to an entry the export doesn't have points at a stub instead", async () => {
  const fresh = await createTestDb({ template: schema });
  try {
    const other = createCms({ config, db: fresh });
    const stubbed = await load(source, { cms: other, mapping, analysis, index, state: emptyState(), models: ["answer-page", "question", "station", "topic"], dangling: "stub" });
    expect(stubbed.issues["reference.stub"]).toMatchObject({ count: 1, samples: [IDS.missingStation] });
    expect((await other.get(IDS.answerValley))?.data.station).toBe(IDS.missingStation);
    expect((await other.get(IDS.missingStation))?.published).toBe(false);
  } finally {
    await fresh.close();
  }
  // A database of its own and the whole schema: slow when verify runs every suite on the server at once.
}, 30_000);

test("UMODEL-5: an entry's editor thumbnail isn't an asset, nor a file of its bytes that nothing names; the report counts both", async () => {
  const fresh = await createTestDb({ template: schema });
  try {
    const other = createCms({ config, db: fresh });
    const otherLibrary = createAssetLibrary({ cms: other, storage: fileStorage({ dir: join(dir, "media-thumbnails"), baseUrl: "/media" }), transformer: sharpTransformer() });
    const loaded = await load(source, { cms: other, mapping, analysis, index, state: emptyState(), models: ["station"], assets: { source: assets, library: otherLibrary } });
    expect(await other.get(ASSETS.thumbnail)).toBeNull();
    expect(await other.get(ASSETS.thumbnailCopy)).toBeNull();
    expect((await other.get(ASSETS.ok, "published"))?.data).toMatchObject({ mime: "image/png" });
    expect(loaded.issues["asset.thumbnail"]?.count).toBe(1);
    expect(loaded.issues["asset.thumbnail-copy"]?.count).toBe(1);
  } finally {
    await fresh.close();
  }
});

test("UMODEL-6: a discarded model's entries aren't loaded, and a reference to one is dropped and counted", async () => {
  const fresh = await createTestDb({ template: schema });
  try {
    const other = createCms({ config, db: fresh });
    const loaded = await load(source, { cms: other, mapping, analysis, index, state: emptyState(), discard: { station: "a test" } });
    expect(loaded.issues["schema.discarded"]).toMatchObject({ count: 1, samples: ["station (1 entries): a test"] });
    expect(loaded.models.station).toBeUndefined();
    expect(await other.get(IDS.station, "published")).toBeNull();
    const answer = await other.get(IDS.answer, "published");
    expect(answer?.data).toMatchObject({ question: IDS.question });
    expect(answer?.data.station).toBeUndefined();
    // Both answers' station references: one to the station, one naming a station the export doesn't have.
    expect(loaded.issues["reference.discarded"]?.count).toBe(2);
    expect(loaded.issues["reference.dangling"]).toBeUndefined();
    expect(loaded.roundTrip.differences).toBe(0);
  } finally {
    await fresh.close();
  }
});

test("IMP-7, IMP-8: entries merged into one aren't loaded and their references lead to the kept one; one nothing refers to is left out", async () => {
  const fresh = await createTestDb({ template: schema });
  try {
    const other = createCms({ config, db: fresh });
    const loaded = await load(source, { cms: other, mapping, analysis, index, state: emptyState(), merge: { topic: { key: () => "one" } }, dropUnreferenced: { "theme-color": (color) => color["500"] === "#d4a72c" } });
    // Rainfall is used by more published entries than Rivers, so it is kept.
    expect(loaded.issues["merge.topic"]).toMatchObject({ count: 1, samples: [`${IDS.topicRain} ← ${IDS.topicRivers} (1)`] });
    expect(await other.get(IDS.topicRivers, "published")).toBeNull();
    expect((await other.get(IDS.questionWithLegacy, "published"))?.data).toMatchObject({ topic: IDS.topicRain });
    expect(loaded.issues["reference.dangling"]?.samples.join()).not.toContain(IDS.topicRivers);
    expect(loaded.issues["dropped.theme-color"]?.count).toBe(1);
    const [moss, yellow] = index.filter((entry) => entry.model === "theme-color");
    expect(await other.get(yellow!.id, "published")).toBeNull();
    expect(await other.get(moss!.id, "published")).not.toBeNull();
  } finally {
    await fresh.close();
  }
});

test("UNIQUE-1: a value a unique field holds in two entries is loaded as Builder has it, and each is said in the report", async () => {
  const module = (await import(join(app, "src/generated/config.ts"))) as Record<string, never>;
  const types = (module.types as unknown as { name: string; fields: Record<string, { options: object }> }[]).map((def) =>
    def.name === "question" ? { ...def, fields: { ...def.fields, title: { ...def.fields.title!, options: { ...def.fields.title!.options, unique: true } } } } : def,
  );
  const marked = defineConfig({ components: module.components, types: types as never, pages: module.pages, tokens: module.tokens, richText: { highlightThemes: module.highlightThemes } });
  const fresh = await createTestDb({ template: schema });
  try {
    const other = createCms({ config: marked, db: fresh });
    const ours = await other.create("question", { title: "Do rivers rise in spring?" });
    const loaded = await load(source, { cms: other, mapping, analysis, index, state: emptyState(), models: ["topic", "question"] });
    expect(await other.get(IDS.questionWithLegacy)).not.toBeNull();
    expect(loaded.issues["value.not-unique.question.title"]?.count).toBe(1);
    expect(loaded.issues["value.not-unique.question.title"]?.samples[0]).toBe(`Do rivers rise in spring?: ${[ours, IDS.questionWithLegacy].sort().join(", ")}`);
    // A save here is refused, naming the entry that holds the value.
    const refused = await other.save(ours, { title: "Do rivers rise in spring?" }).then(() => undefined, (error: { issues?: unknown[] }) => error.issues);
    expect(refused).toEqual([{ path: "title", message: "is already used by “Do rivers rise in spring?”", entry: { id: IDS.questionWithLegacy, type: "question", label: "Do rivers rise in spring?" } }]);
  } finally {
    await fresh.close();
  }
});

test("UMODEL-2, UMODEL-3: a model left out by name is listed with why, and one holding entries stops the load", async () => {
  const listed = await load(source, { cms, mapping, analysis, index, state, models: ["theme-color"], leaveOut: { "empty-model": "nothing reads it" } });
  expect(listed.issues["schema.left-out"]?.samples).toEqual(["empty-model: nothing reads it"]);
  expect(load(source, { cms, mapping, analysis, index, state, leaveOut: { station: "a test" } })).rejects.toThrow('The export holds entries of "station" (1)');
});

test("UMODEL-4: a region is filled from its model's entry through its component's fields, and kept once edited in the CMS", async () => {
  const hill = { name: "HillBanner", mode: "static" as const, props: { name: f.text(), elevation: f.number() }, slots: {}, impl: null };
  const module = (await import(join(app, "src/generated/config.ts"))) as Record<string, never>;
  const withRegion = defineConfig({ components: [...(module.components as unknown as readonly never[]), hill], types: module.types, pages: module.pages, tokens: module.tokens, richText: { highlightThemes: module.highlightThemes }, layout: { regions: { banner: region({ label: "Site banner", component: hill }) } } });
  const fresh = await createTestDb({ template: { key: `${schema.key} with a region`, build: (each) => syncSchema(each, withRegion).then(() => undefined) } });
  try {
    const other = createCms({ config: withRegion, db: fresh });
    const regions = { banner: { model: "station", props: (data: Readonly<Record<string, unknown>>) => ({ name: data.name, elevation: data.elevation }) } };
    await load(source, { cms: other, mapping, analysis, index, state: emptyState(), models: ["theme-color"], regions });
    const fragment = withRegion.regions.get("banner")!.fragment;
    expect(((await other.get(fragment, "published"))!.data.blocks as Block[])[0]?.props).toEqual({ name: "Hilltop", elevation: 412 });
    await other.save(fragment, { name: "Site banner", blocks: [{ id: "banner", type: "HillBanner", props: { name: "Edited", elevation: 412 } }], params: [] });
    await other.publish(fragment);
    const again = await load(source, { cms: other, mapping, analysis, index, state: emptyState(), models: ["theme-color"], regions });
    expect(((await other.get(fragment, "published"))!.data.blocks as Block[])[0]?.props).toEqual({ name: "Edited", elevation: 412 });
    expect(again.issues["region.kept.banner"]?.count).toBe(1);
  } finally {
    await fresh.close();
  }
});

test("DRAFT-1 to DRAFT-3: drafts load as drafts, a rewrite as its entry's changes, a draft symbol a published entry places as published; the rest are named", async () => {
  const fresh = await createTestDb({ template: schema });
  const at = join(dir, "with-drafts");
  try {
    await writeFixtureExport(at);
    const topic = (n: number, data: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ id: `d${String(n).padStart(31, "0")}`, modelId: "m1", published: "draft", lastUpdated: 1_800_000_000_000, data, ...extra });
    const [rain, rivers] = entries().topic as BuilderEntry[];
    const drafts = {
      topic: [
        topic(1, { name: "Snowfall", slug: "snow" }),
        topic(2, { slug: "unnamed" }),
        topic(3, { name: "Rainfall, revised", slug: rain!.data!.slug }, { _draftReplacesPublishedId: IDS.topicRain }),
        topic(4, { name: "Rivers, older", slug: "rivers" }, { _draftReplacesPublishedId: IDS.topicRivers, lastUpdated: 1 }),
      ],
      symbol: [{ id: IDS.missingSymbol, modelId: "m6", published: "draft", name: "Late symbol", data: { blocks: [] } }],
      "how-to-page": [{ id: `d${"5".padStart(31, "0")}`, modelId: "m5", published: "draft", query: [{ property: "urlPath", operator: "is", value: "/old-how" }], data: { title: "Moved how-to" } }],
    };
    await mkdir(join(at, "drafts"), { recursive: true });
    for (const [model, list] of Object.entries(drafts)) await writeFile(join(at, `drafts/${model}.ndjson.gz`), Bun.gzipSync(new TextEncoder().encode(list.map((each) => JSON.stringify(each)).join("\n"))));
    const withDrafts = openExport(at);
    const found = await analyze(withDrafts);
    expect(found.analysis.drafts).toMatchObject({ entries: { topic: 4, symbol: 1, "how-to-page": 1 }, placedSymbols: [IDS.missingSymbol] });
    expect(found.analysis.symbols.missing.count).toBe(0);
    const other = createCms({ config, db: fresh });
    const loaded = await load(withDrafts, { cms: other, mapping, analysis: found.analysis, index: found.index, state: emptyState(), site: { hosts: ["example.org"], redirects: new Map([["/old-how", "/how-to"]]) } });

    const snow = await other.get(drafts.topic[0]!.id);
    expect(snow?.data.name).toBe("Snowfall");
    expect(await other.get(drafts.topic[0]!.id, "published")).toBeNull();
    expect(loaded.issues["draft.refused.topic"]?.samples).toEqual([`${drafts.topic[1]!.id}: name is required`]);
    // The rewrite saved after its entry is that entry's unpublished changes; the one saved before it isn't loaded.
    expect((await other.get(IDS.topicRain, "published"))?.data.name).toBe(rain!.data!.name);
    expect((await other.get(IDS.topicRain, "draft"))?.data.name).toBe("Rainfall, revised");
    expect(await other.get(drafts.topic[2]!.id)).toBeNull();
    expect(loaded.issues["draft.rewrite-older.topic"]?.samples).toEqual([`${drafts.topic[3]!.id} → ${IDS.topicRivers}`]);
    expect((await other.get(IDS.topicRivers, "draft"))?.data.name).toBe(rivers!.data!.name);
    // DRAFT-3: published, so the published page that places it no longer misses it.
    expect((await other.get(IDS.missingSymbol, "published"))?.data.name).toBe("Late symbol");
    expect(loaded.issues["draft.symbol-published.symbol"]?.samples).toEqual([IDS.missingSymbol]);
    expect(loaded.issues["draft.redirect.how-to-page"]?.samples).toEqual([`${drafts["how-to-page"][0]!.id} /old-how`]);
    expect(loaded.drafts).toMatchObject({ topic: { read: 4, drafts: 1, changes: 1, published: 0, leftOut: 2 }, symbol: { read: 1, published: 1 }, "how-to-page": { read: 1, drafts: 1 } });
    // A second run changes nothing.
    const again = await load(withDrafts, { cms: other, mapping, analysis: found.analysis, index: found.index, state: emptyState() });
    expect(Object.values(again.models).reduce((sum, each) => sum + each.loaded, 0)).toBe(0);
  } finally {
    await fresh.close();
  }
});
