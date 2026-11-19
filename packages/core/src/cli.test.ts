import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

// The CLI as a host would use it: real files, a real database on disk, one process per command.
let host: string;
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
  await writeFile(
    join(host, "cms.db.ts"),
    `import { createPgliteDb } from "@cms/core/pglite";\nexport default () => createPgliteDb(new URL("./data", import.meta.url).pathname);\n`,
  );
});
afterAll(() => rm(host, { recursive: true, force: true }));

test("generate writes a migration file, migrate applies it, and status and check report on the database", async () => {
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
