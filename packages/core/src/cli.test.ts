import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createDatabase, createPostgresDb, databaseExists, databaseOf } from "./db/postgres";
import { createTestDb, usingPglite, type TestDb } from "./test/db";

// The CLI as a host would use it: real files, a real database, one process per command.
let host: string;
let database: TestDb;
const cli = join(import.meta.dir, "cli.ts");

const configSource = (noteFields: string) => `
import { defineConfig, f, type } from "@cms/core";
export default defineConfig({ types: [type("note", { ${noteFields} })] });
`;

async function cms(...args: string[]) {
  const child = Bun.spawn(["bun", cli, ...args], { cwd: host, stdout: "pipe", stderr: "pipe" });
  const [out, err, code] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited]);
  return { out: out + err, code };
}

beforeAll(async () => {
  // Inside the package, so the generated files can resolve "@cms/core".
  host = await mkdtemp(join(import.meta.dir, "..", ".tmp-cli-"));
  await writeFile(join(host, "cms.config.ts"), configSource('title: f.text({ required: true }), body: f.text()'));
  database = await createTestDb();
  await writeFile(
    join(host, "cms.db.ts"),
    usingPglite
      ? `import { createPgliteDb } from "@cms/core/pglite";\nexport default () => createPgliteDb(new URL("./data", import.meta.url).pathname);\n`
      : `import { createPostgresDb } from "@cms/core/postgres";\nexport default () => createPostgresDb(${JSON.stringify(database.url)});\n`,
  );
});
afterAll(async () => {
  await database.close();
  await rm(host, { recursive: true, force: true });
});

test("PG-5: generate writes a migration file, migrate applies it, and status and check report on the database", async () => {
  expect((await cms("migrate:generate", "--name", "init")).out).toContain("Wrote 0001_init.ts");
  expect((await readdir(join(host, "migrations"))).sort()).toEqual(["0001_init.ts", "index.ts"]);
  expect((await cms("migrate:generate", "--name", "again")).out).toContain("No changes");

  const pending = await cms("migrate", "status");
  expect(pending).toMatchObject({ code: 1 });
  expect(pending.out).toContain("Pending: 0001_init");

  expect((await cms("migrate")).out).toContain("Applied 0001_init.");
  expect(await cms("migrate:status")).toMatchObject({ code: 0 });
  expect((await cms("check")).out).toContain("All content is valid.");

  await writeFile(join(host, "cms.config.ts"), configSource('title: f.text({ required: true }), text: f.text({ renamedFrom: "body" })'));
  expect((await cms("migrate:status")).out).toContain("no migration covers");
  expect((await cms("migrate:generate", "--name", "rename body")).out).toContain("Wrote 0002_rename_body.ts");
  expect(await readFile(join(host, "migrations", "0002_rename_body.ts"), "utf8")).toContain('RENAME COLUMN \\"body\\" TO \\"text\\"');
  expect((await cms("migrate")).out).toContain("Applied 0002_rename_body.");

  await writeFile(join(host, "cms.config.ts"), configSource('title: f.text({ required: true })'));
  const refused = await cms("migrate:generate", "--name", "drop text");
  expect(refused.code).toBe(1);
  expect(refused.out).toContain('field "note.text" is removed');
  expect(refused.out).toContain("--allow-destructive");
  expect((await cms("migrate:generate", "--name", "drop text", "--allow-destructive")).out).toContain("loses data");
}, 120_000);

test.skipIf(usingPglite)("REDIR-3: cms redirects import reads a file of lines, twice without change, reports what it leaves out, and export writes them back", async () => {
  const site = await mkdtemp(join(import.meta.dir, "..", ".tmp-cli-redirects-"));
  const db = await createTestDb();
  try {
    const config = `
import { defineConfig, f, page } from "@cms/core";
const Text = { name: "Text", mode: "static", props: { body: f.text() }, slots: {}, impl: null } as const;
export default defineConfig({ pages: [page("landing", { route: "/*path", fields: { title: f.text({ required: true }) }, allow: [Text] })], components: [Text] });
`;
    await writeFile(join(site, "cms.config.ts"), config);
    await writeFile(join(site, "cms.db.ts"), `import { createPostgresDb } from "@cms/core/postgres";\nexport default () => createPostgresDb(${JSON.stringify(db.url)});\n`);
    const run = async (...args: string[]) => {
      const child = Bun.spawn(["bun", cli, ...args], { cwd: site, stdout: "pipe", stderr: "pipe" });
      const [out, err, code] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited]);
      return { out, err, code };
    };
    expect((await run("migrate:generate", "--name", "init")).code).toBe(0);
    expect((await run("migrate")).code).toBe(0);
    const { createCms } = await import("./server");
    const { defineConfig } = await import("./config/define");
    const { page } = await import("./schema/config");
    const { f } = await import("./schema/fields");
    const Text = { name: "Text", mode: "static" as const, props: { body: f.text() }, slots: {}, impl: null };
    const cms = createCms({ config: defineConfig({ pages: [page("landing", { route: "/*path", fields: { title: f.text({ required: true }) }, allow: [Text] })], components: [Text] }), db });
    for (const path of ["/guide", "/home-page"]) await cms.publish(await cms.create("landing", { title: path, path, blocks: [] }));

    await writeFile(join(site, "redirects.csv"), ["from,to", "/old-guide,/guide", "/old-guide-2/,/old-guide", "/away,https://example.org/a", "/home-page,/guide", "/gone,/not-a-page", "just one value"].join("\n"));
    const first = await run("redirects", "import", "redirects.csv");
    expect(first.code).toBe(0);
    expect(first.out).toBe(
      [
        "Added 3, changed 0, already there 0.",
        "Left out 3:",
        "  line 5: /home-page → /guide: /home-page is the address of a published page, which always comes first",
        "  line 6: /gone → /not-a-page: Nothing is published at /not-a-page",
        "  line 7: just one value: isn't two values, from and to",
        "",
      ].join("\n"),
    );
    expect((await run("redirects", "import", "redirects.csv")).out).toStartWith("Added 0, changed 0, already there 3.");
    expect(await cms.redirects.resolve("/old-guide-2")).toBe("/guide");

    const exported = await run("redirects", "export");
    expect(exported.out).toBe("from,to\n/away,https://example.org/a\n/old-guide,/guide\n/old-guide-2,/guide\n");
    expect((await run("redirects", "export", "out.csv")).out).toBe("Wrote 3 redirects to out.csv.\n");
    expect((await run("redirects", "import", "out.csv")).out).toStartWith("Added 0, changed 0, already there 3.");
    const missing = await run("redirects", "import", "nothing-here.csv");
    expect(missing).toMatchObject({ code: 1, err: "Couldn't find nothing-here.csv.\n" });
  } finally {
    await db.close();
    await rm(site, { recursive: true, force: true });
  }
}, 120_000);

test.skipIf(usingPglite)("INFRA-2: db:copy makes a branch's database from another as a template, once, and db:drop drops it only when named again", async () => {
  const server = databaseOf(database.url!).admin.replace(/\/postgres$/, "");
  const source = `${databaseOf(database.url!).name}_snapshot`;
  const branch = `${databaseOf(database.url!).name}_branch`;
  await createDatabase(`${server}/${source}`);
  const seeded = createPostgresDb(`${server}/${source}`);
  await seeded.query("create table kept (value text)");
  await seeded.query("insert into kept values ('from the snapshot')");
  await seeded.close();
  await writeFile(join(host, "branch.db.ts"), `export const url = ${JSON.stringify(`${server}/${branch}`)};\nexport default async () => { throw new Error("not opened"); };\n`);

  expect(await cms("db:copy", "--db", "branch.db.ts")).toMatchObject({ code: 1 });
  expect((await cms("db:copy", "--from", source, "--db", "branch.db.ts")).out).toContain(`Copied ${source} to ${branch}.`);
  const copy = createPostgresDb(`${server}/${branch}`);
  expect((await copy.query<{ value: string }>("select value from kept")).rows).toEqual([{ value: "from the snapshot" }]);
  await copy.close();
  expect((await cms("db:copy", "--from", source, "--db", "branch.db.ts")).out).toContain("is there already");

  const refused = await cms("db:drop", "--db", "branch.db.ts", "--confirm", source);
  expect(refused.code).toBe(1);
  expect(await databaseExists(`${server}/${branch}`)).toBe(true);
  expect((await cms("db:drop", "--db", "branch.db.ts", "--confirm", branch)).out).toContain(`Dropped ${branch}.`);
  expect(await databaseExists(`${server}/${branch}`)).toBe(false);
  await cms("db:drop", "--db", "branch.db.ts", "--confirm", branch);
  await (await import("./db/postgres")).dropDatabase(`${server}/${source}`);
});
