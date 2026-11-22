// COVER-1: "bun run coverage". For each public page type: its published pages, those fully drawn (no placeholder
// anywhere, its fragments followed), and each undrawn component with the pages it blocks. Component names come from
// the schema. Read only; never part of verify. Writes .data/coverage.json and .data/coverage.md.
import { FRAGMENT_TYPE } from "@cms/core";
import { createPostgresDb } from "@cms/core/postgres";
import { mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import config from "../cms.config";
import { url } from "../cms.db";
import { placeholders } from "../src/placeholder";
import { isExcludedComponent, privatePageTypes } from "../src/scope";
import { coverage, type StoredPage } from "./coverage-count";

const app = resolve(import.meta.dir, "..");
const table = (type: string) => `"cms_t_${type.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)}"`;
const components = new Set(config.components.keys());
const undrawn = (name: string) => {
  const def = config.components.get(name);
  return def !== undefined && placeholders.has(def.impl as object) && !isExcludedComponent(name);
};

const db = createPostgresDb(process.env.DATABASE_URL ?? url, { max: 2 });
const read = async (type: string): Promise<StoredPage[]> => {
  const { rows } = await db.query<{ id: string; path: string | null; types: string[] | null; fragments: string[] | null }>(
    `select entry_id as id, ${config.pages.has(type) ? "path" : "entry_id"} as path,
       (select array_agg(distinct t #>> '{}') from jsonb_path_query(coalesce(blocks, '[]'), 'strict $.**.type') t) as types,
       (select array_agg(distinct f #>> '{}') from jsonb_path_query(coalesce(blocks, '[]'), 'strict $.**? (@.type == "Fragment").props.fragment') f) as fragments
     from ${table(type)} where stage = 'published'`,
  );
  return rows.map((row) => ({ id: row.id, path: row.path ?? row.id, components: (row.types ?? []).filter((name) => components.has(name)), fragments: row.fragments ?? [] }));
};

try {
  const fragments = new Map((await read(FRAGMENT_TYPE)).map((page) => [page.id, page]));
  const types: Record<string, ReturnType<typeof coverage>> = {};
  for (const def of config.pages.values()) {
    if (privatePageTypes.has(def.name)) continue;
    types[def.name] = coverage(await read(def.name), fragments, undrawn);
  }
  const all = Object.values(types).reduce((sum, each) => ({ pages: sum.pages + each.pages, drawn: sum.drawn + each.drawn }), { pages: 0, drawn: 0 });
  const totals = new Map<string, { pages: number; only: number }>();
  for (const each of Object.values(types))
    for (const blocker of each.blockers) {
      const total = totals.get(blocker.name) ?? { pages: 0, only: 0 };
      totals.set(blocker.name, { pages: total.pages + blocker.pages, only: total.only + blocker.only });
    }
  const pct = (drawn: number, pages: number) => (pages === 0 ? "–" : `${((100 * drawn) / pages).toFixed(1)}%`);
  const lines = [
    `Coverage on ${new Date().toISOString().slice(0, 10)}: ${all.drawn.toLocaleString("en-US")} of ${all.pages.toLocaleString("en-US")} published pages fully drawn (${pct(all.drawn, all.pages)}). ${[...privatePageTypes].join(", ")} excluded (BASE-2).`,
    "",
    "| Page type | Published | Fully drawn | | Top blockers (pages; pages it alone blocks) |",
    "|---|--:|--:|--:|---|",
    ...Object.entries(types).map(([name, each]) => `| ${name} | ${each.pages.toLocaleString("en-US")} | ${each.drawn.toLocaleString("en-US")} | ${pct(each.drawn, each.pages)} | ${each.blockers.slice(0, 4).map((blocker) => `${blocker.name} (${blocker.pages.toLocaleString("en-US")}; ${blocker.only.toLocaleString("en-US")})`).join(", ")} |`),
    "",
    "Undrawn components, by the pages they appear on (and the pages each alone blocks):",
    "",
    ...[...totals].sort((a, b) => b[1].pages - a[1].pages).map(([name, total]) => `- ${name}: ${total.pages.toLocaleString("en-US")} (${total.only.toLocaleString("en-US")})`),
  ];
  await mkdir(join(app, ".data"), { recursive: true });
  await Bun.write(join(app, ".data/coverage.json"), JSON.stringify({ at: new Date().toISOString(), total: all, types }, null, 2));
  await Bun.write(join(app, ".data/coverage.md"), `${lines.join("\n")}\n`);
  console.log(lines.join("\n"));
} finally {
  await db.close();
}
