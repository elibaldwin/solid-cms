import { afterAll, beforeAll, expect, test } from "bun:test";
import { defineConfig, type CmsConfig } from "@cms/core";
import { snapshotOf } from "@cms/core/migrate";
import { createTestDb, type TestDb } from "@cms/core/testing";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { IDS, writeFixtureExport } from "../fixtures/export";
import { run } from "./cli";
import { EJECTED_MAPPING, GENERATED_MAPPING } from "./eject";
import { GENERATOR_VERSION, type GeneratedMapping } from "./generate";
import { readReport } from "./report";

// The app, inside the package so that its imports resolve; its steps that read its config run in a process of their
// own, since this one keeps the modules it imported.
const app = join(import.meta.dir, "..", `.tmp-eject-${process.pid}`);
const cli = join(import.meta.dir, "../../core/src/cli.ts");
let dir: string;
let db: TestDb;
let generated: GeneratedMapping;
let before: CmsConfig;
let firstLoad: { code: number; out: string };

const IMPORT_CONFIG = `import { f } from "@cms/core";
import type { ImportConfig } from "../src/config";

export const fields = {
  "Answer link.answerPage": { field: f.object({ label: f.text(), page: f.ref("answer-page", { select: { title: true } }) }) },
  "Station card.note": {
    field: f.object(
      {
        when: f.date({ label: "When", help: "The day it was read", group: "Reading" }),
        units: f.multiSelect(["mm", "in"], { default: ["mm"] }),
        remark: f.multiline({ default: "None" }),
        body: f.richText({ headings: [2, 3], colors: "palette", embeds: ["Spacer"] }),
        tint: f.color("palette", { showIf: { field: "units", set: true } }),
        photo: f.image({ required: true }),
        sheet: f.file({ accept: "application/pdf" }),
        topics: f.refs("topic", { select: { name: true }, max: 3 }),
        about: f.array(f.object({ page: f.refAny(["answer-page", "how-to-page"], { select: { "answer-page": { title: true }, "how-to-page": { path: true } } }) })),
        more: f.link(),
        kind: f.select(["gauge", "radar"]),
        raw: f.json(),
      },
      { label: "Note" },
    ),
  },
} satisfies ImportConfig["fields"];

export default {
  fields,
  routes: { "answer-page": "/*path" },
  colorAliases: { "#54555B": "palette.moss.500" },
  needs: { components: { "Answer link": { select: { "answerPage.page": { path: true } } } } },
  accept: { "unused:*": "the fixture's content uses a few components only" },
} satisfies ImportConfig;
`;

const APP: Record<string, string> = {
  "cms.config.ts": `import { defineConfig } from "@cms/core";
import { colorAliases, components, highlightThemes, pages, remoteHosts, tokens, types } from "./src/generated/config";

export default defineConfig({ components, types, pages, tokens, richText: { highlightThemes, colorAliases }, remoteHosts });
`,
  "cms.db.ts": 'import { createPostgresDb } from "@cms/core/postgres";\n\nexport default async () => createPostgresDb(process.env.DATABASE_URL!);\n',
  "migrations/index.ts": "export default [];\n",
  "src/placeholder.ts": "export const placeholder = (_label: string, _slots: readonly string[]) => () => null;\n",
  "import.config.ts": IMPORT_CONFIG,
  "import.ts": 'import { run } from "../src/cli";\n\nprocess.exitCode = await run(process.argv.slice(2));\n',
  // Entries' data as the app's own config reads them.
  "read.ts": `import { createCms } from "@cms/core/server";
import config from "./cms.config";
import openDb from "./cms.db";

const db = await openDb();
const cms = createCms({ config, db });
const out: Record<string, unknown> = {};
for (const id of process.argv.slice(2)) out[id] = (await cms.get(id, "published"))?.data ?? null;
console.log(JSON.stringify(out));
await db.close();
`,
};

/** A command in the app, in a process of its own. */
async function inApp(...args: string[]): Promise<{ code: number; out: string }> {
  const child = Bun.spawn(["bun", ...args], { cwd: app, env: { ...process.env, DATABASE_URL: db.url ?? "" }, stdout: "pipe", stderr: "pipe" });
  const [out, err, code] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited]);
  return { code, out: `${out}${err}` };
}
const load = () => inApp("import.ts", "builder", "load", join(dir, "export"), "--app", ".");
const read = async (...ids: string[]) => JSON.parse((await inApp("read.ts", ...ids)).out.trim().split("\n").at(-1)!) as Record<string, Record<string, unknown> | null>;

async function quietly<T>(work: () => Promise<T>): Promise<{ result: T; errors: string[] }> {
  const saved = { log: console.log, error: console.error };
  const errors: string[] = [];
  console.log = () => {};
  console.error = (line: string) => void errors.push(line);
  try {
    return { result: await work(), errors };
  } finally {
    Object.assign(console, saved);
  }
}

const configOf = (module: Record<string, never>) =>
  defineConfig({ components: module.components, types: module.types, pages: module.pages, tokens: module.tokens, richText: { highlightThemes: module.highlightThemes, colorAliases: module.colorAliases }, remoteHosts: module.remoteHosts });
/** Everything a config declares, functions aside. */
const declared = (config: CmsConfig) => JSON.parse(JSON.stringify({ types: [...config.types.values()], components: [...config.components.values()], pages: [...config.pages.values()], tokens: config.tokens, richText: config.richText })) as unknown;

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "import-builder-eject-"));
  await writeFixtureExport(join(dir, "export"));
  for (const [path, text] of Object.entries(APP)) {
    await mkdir(join(app, path, ".."), { recursive: true });
    await writeFile(join(app, path), text);
  }
  expect((await quietly(() => run(["builder", "generate", join(dir, "export"), "--app", app]))).result).toBe(0);
  generated = (await Bun.file(join(app, GENERATED_MAPPING)).json()) as GeneratedMapping;
  before = configOf((await import(join(app, "src/generated/config.ts"))) as Record<string, never>);
  db = await createTestDb();
  // The app as it is before the eject: its first migration, and the content loaded.
  expect((await inApp(cli, "migrate:generate", "--name", "init")).code).toBe(0);
  const first = (firstLoad = await load());
  expect(first.code, first.out).toBe(0);
}, 60_000);
afterAll(async () => {
  await db?.close();
  await rm(app, { recursive: true, force: true });
  await rm(dir, { recursive: true, force: true });
});

test("AUDIT-2: generate and load end with the audit's count of differences not accepted, its list beside the import's reports", async () => {
  const generated = await readReport(join(app, ".import"), "generate");
  expect(generated.audit).toMatchObject({ file: join(app, ".import", "audit.md") });
  const loaded = await readReport(join(app, ".import"), "load");
  expect(loaded.audit?.accepted).toBeGreaterThan(0);
  expect(loaded.audit!.differences).toBe(loaded.audit!.accepted + loaded.audit!.notAccepted);
  expect(firstLoad.out).toContain(`Checked against Builder: ${loaded.audit!.differences} differences, ${loaded.audit!.notAccepted} not accepted, ${loaded.audit!.accepted} accepted.`);
  const list = await Bun.file(join(app, ".import", "audit.md")).text();
  expect(list).toContain("the fixture's content uses a few components only");
  // The components no block uses were read from the database, and accepted by the config's pattern.
  expect(list).toMatch(/`unused:[^`]+` [^\n]+no block in the content uses it\. Accepted: the fixture's content/);
});

test("OWN-6: eject makes the generated schema source kept by hand, split into files, with import.config.ts's choices in it, and the same schema", async () => {
  const { result } = await quietly(() => run(["builder", "eject", join(dir, "export"), "--app", app]));
  expect(result).toBe(0);
  const files = ["index.ts", "types.ts", "pages.ts", "components.ts", "tokens.ts"].map((name) => join(app, "src/schema", name));
  for (const file of files) {
    const text = await Bun.file(file).text();
    expect(text).not.toMatch(/Generated by|Don't edit|import\.config|override\(|withNeeds\(/);
  }
  expect(existsSync(join(app, "src/generated"))).toBe(false);
  expect(existsSync(join(app, "import.config.ts"))).toBe(false);
  expect(await Bun.file(join(app, "cms.config.ts")).text()).toContain('from "./src/schema";');
  // The choices import.config.ts made: the field it gave written out, with the data need merged in; a route; a retired color.
  const source = Object.fromEntries(await Promise.all(["components", "pages", "tokens"].map(async (name) => [name, await Bun.file(join(app, `src/schema/${name}.ts`)).text()] as const)));
  expect(source.components).toContain('answerPage: f.object({ label: f.text(), page: f.ref("answer-page", { select: { title: true, path: true } }) }),');
  expect(source.pages).toContain('page("answer-page", {\n    route: "/*path",');
  expect(source.tokens).toContain('export const colorAliases: Record<string, string> = { "#54555b": "palette.moss.500" };');
  // The same schema, and the same mapping, which is now marked ejected.
  const after = configOf((await import(join(app, "src/schema/index.ts"))) as Record<string, never>);
  expect(snapshotOf(after)).toEqual(snapshotOf(before));
  expect(declared(after)).toEqual(declared(before));
  const mapping = (await Bun.file(join(app, EJECTED_MAPPING)).json()) as GeneratedMapping;
  expect(mapping.stamp).toEqual({ exportedAt: "2026-01-01T00:00:00+00:00", configHash: null, generator: GENERATOR_VERSION, ejected: true });
  expect({ ...mapping, stamp: undefined }).toEqual({ ...generated, stamp: undefined });
});

test("OWN-6: once ejected, generate refuses, and leaves every file as it is", async () => {
  const paths = ["cms.config.ts", "src/schema/types.ts", "src/schema/components.ts", EJECTED_MAPPING];
  const texts = await Promise.all(paths.map((path) => Bun.file(join(app, path)).text()));
  const { result, errors } = await quietly(() => run(["builder", "generate", join(dir, "export"), "--app", app]));
  expect(result).toBe(1);
  expect(errors.join("\n")).toContain("is ejected");
  expect(await Promise.all(paths.map((path) => Bun.file(join(app, path)).text()))).toEqual(texts);
  expect(existsSync(join(app, "src/generated"))).toBe(false);
});

test("OWN-6: a field added to the ejected schema by hand, with its migration, and a re-sync: the content loads, and the field is empty", async () => {
  const types = join(app, "src/schema/types.ts");
  const text = await Bun.file(types).text();
  expect(text).toContain('  type("station", {\n');
  await writeFile(types, text.replace('  type("station", {\n', '  type("station", {\n    nickname: f.text({ label: "Nickname" }),\n'));
  const migration = await inApp(cli, "migrate:generate", "--name", "station-nickname");
  expect(migration.out).toContain("0002_station_nickname");
  const resync = await load();
  expect(resync.code, resync.out).toBe(0);
  const report = await readReport(join(app, ".import"), "load");
  expect(report.models.station).toMatchObject({ read: 1, skipped: 0 });
  const { [IDS.station]: station, [IDS.answer]: answer } = await read(IDS.station, IDS.answer);
  expect(station).toMatchObject({ name: "Hilltop", elevation: 412 });
  expect(station).not.toHaveProperty("nickname");
  expect(answer).toMatchObject({ path: "/answers/rain-on-the-hill" });
}, 60_000);

test("OWN-6: a type and a component gone from the ejected schema are reported by the re-sync, and their content left out", async () => {
  const cut = async (path: string, start: string) => {
    const text = await Bun.file(join(app, path)).text();
    const from = text.indexOf(start);
    expect(from).toBeGreaterThan(0);
    const to = text.indexOf("\n  }),\n", from) + "\n  }),\n".length;
    await writeFile(join(app, path), text.slice(0, from) + text.slice(to));
  };
  await cut("src/schema/types.ts", '  type("theme-color", {');
  await cut("src/schema/components.ts", '  component(placeholder("Callout", ["body"]), {');
  expect((await inApp(cli, "migrate:generate", "--name", "without-theme-color", "--allow-destructive")).code).toBe(0);
  const resync = await load();
  expect(resync.code, resync.out).toBe(0);
  const report = await readReport(join(app, ".import"), "load");
  expect(report.issues["schema.type-gone"]).toMatchObject({ kind: "unmapped", count: 2, samples: ['theme-color (type "theme-color"): 2 entries'] });
  expect(report.issues["component.gone.Callout"]).toMatchObject({ kind: "unmapped", count: 2, samples: [expect.stringContaining(IDS.howTo), expect.stringContaining(IDS.howTo)] });
  expect(report.models["theme-color"]).toMatchObject({ read: 2, loaded: 0 });
  expect(report.models["how-to-page"]).toMatchObject({ skipped: 0 });
  const { [IDS.howTo]: howTo } = await read(IDS.howTo);
  expect(JSON.stringify(howTo?.blocks)).not.toContain('"Callout"');
  expect(JSON.stringify(howTo?.blocks)).toContain('"Answer link"');
}, 60_000);
