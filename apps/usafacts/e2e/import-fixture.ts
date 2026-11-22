// A small Builder export, invented and shaped like this site's models, imported into a test database by the real
// loader (IMP-6). Nothing here comes from the export. "bun e2e/import-fixture.ts <database url>"
import { analyze, emptyState, load, openExport, type GeneratedMapping } from "@cms/import-builder";
import { migrate } from "@cms/core/migrate";
import { createPostgresDb } from "@cms/core/postgres";
import { createCms } from "@cms/core/server";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import config from "../cms.config";
import migrations from "../migrations";
import mapping from "../src/schema/mapping.json";

const id = (n: number) => `f${String(n).padStart(31, "0")}`;
const element = (n: number, name: string, options: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ "@type": "@builder.io/sdk:Element", id: `builder-f${n}`, component: { name, options }, ...extra });
const entry = (n: number, data: Record<string, unknown>, path?: string, name = "") => ({
  id: id(n),
  name,
  published: "published",
  createdDate: 1_700_000_000_000 + n,
  lastUpdated: 1_710_000_000_000 + n,
  query: path ? [{ property: "urlPath", operator: "is", value: path }] : [],
  data,
});
const content: Record<string, unknown[]> = {
  category: [entry(1, { name: "Weather", url: "/topics/weather" })],
  question: [entry(2, { shortName: "Rain", question: "How much rain falls here?", category: { "@type": "@builder.io/core:Reference", id: id(1), model: "category" } })],
  symbol: [entry(3, { blocks: [element(1, "Text", { text: "<h3>A heading of its own</h3>" }, { bindings: { "component.options.text": "state.title" } })] }, undefined, "Rain callout")],
  "answer-page": [
    entry(
      4,
      {
        title: "Rain at the fixture",
        question: { "@type": "@builder.io/core:Reference", id: id(2), model: "question" },
        category: { "@type": "@builder.io/core:Reference", id: id(1), model: "category" },
        indexable: true,
        blocks: [
          { "@type": "@builder.io/sdk:Element", id: "builder-pixel-f1", tagName: "img", properties: { src: "https://example.org/pixel" } },
          element(2, "Text", { text: '<p>Rain is <span style="color: #00ff00;">bright green</span> here.</p>' }),
          element(3, "Symbol", { symbol: { entry: id(3), data: { title: "<h3>Rain facts</h3>" } } }),
          element(4, "RecentArticles", { buttonText: "Rain falls" }),
        ],
      },
      "/answers/fixture/rain",
    ),
  ],
};

const dir = await mkdtemp(join(tmpdir(), "usafacts-fixture-"));
try {
  await mkdir(join(dir, "schema"), { recursive: true });
  await mkdir(join(dir, "content"), { recursive: true });
  const models = Object.keys(content).map((name) => ({ id: name, name, kind: name === "answer-page" ? "page" : name === "symbol" ? "component" : "data", fields: [] }));
  await writeFile(join(dir, "schema/models.json"), JSON.stringify(models));
  for (const [name, list] of Object.entries(content)) await writeFile(join(dir, `content/${name}.ndjson.gz`), Bun.gzipSync(new TextEncoder().encode(list.map((each) => JSON.stringify(each)).join("\n"))));
  const db = createPostgresDb(process.argv[2]!, { max: 2 });
  await migrate(db, config, migrations);
  const cms = createCms({ config, db, shareInvalidations: true });
  await cms.listening;
  const source = openExport(dir);
  const { analysis, index } = await analyze(source);
  // A fresh start each run: a re-sync keeps the edits the test made last time (SAFE-1), so they go first.
  await cms.removeEntries(Object.values(content).flatMap((list) => list.map((each) => (each as { id: string }).id)));
  await load(source, { cms, mapping: mapping as GeneratedMapping, analysis, index, state: emptyState() });
  await Bun.sleep(200);
  await db.close();
} finally {
  await rm(dir, { recursive: true, force: true });
}
