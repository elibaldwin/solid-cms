#!/usr/bin/env bun
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { Db } from "./db/types";
import { DestructiveChangeError, generateMigration, renderIndex } from "./migrate/generate";
import { check, checkContent, migrate, migrationStatus, type Migration } from "./migrate/index";
import type { CmsConfig } from "./schema/config";
import { refillRegions } from "./regions-refill";
import { createCms, ensureRegions } from "./server";
import { parseRedirectFile, redirectFileLine } from "./storage/redirects";
import { purgeCommand } from "./purge-command";
import { mediaSizesCommand, uploadCommand } from "./media-command";

/** Makes the layout regions' fragments a migration or a seed left missing (LAYOUT-1). */
async function regions(db: Db, config: CmsConfig, refill = false): Promise<void> {
  if (refill) {
    const filled = await refillRegions(createCms({ config, db }), config);
    if (filled.length > 0) console.log(`Filled the layout's ${filled.join(", ")} again from the content.`);
    return;
  }
  const made = await ensureRegions(createCms({ config, db }), config);
  if (made.length > 0) console.log(`Made the layout's ${made.join(", ")}.`);
}

const usage = `Usage: cms <command> [options]

Commands
  migrate:generate --name <name>   Diff cms.config.ts against the last migration and write the next one
  migrate                          Apply pending migrations, then rewrite stored content to match the config
  migrate:status                   Show applied and pending migrations
  regions [--refill]               Make the layout regions' fragments that are missing: empty and published.
                                   --refill fills each region from the content again, after an import
  check                            Validate every stored entry, block and version against the config
  check --content                  Count the rich text values that are in no design token, by entry
  redirects import <file>          Register the redirects in a file of "from, to" lines (CSV). The same file twice changes nothing
  redirects export [file]          Write every redirect as "from, to" lines, to the file or to the screen
  purge --everything               Purge every page: each server's cache, and the CDN's when a purge target is set. A deploy doesn't
  upload [--dir <dir>]             Put a build's files (default dist/client) in the store CMS_STATIC_URL reads. Nothing is deleted
  media sizes [--sample <n>]       Store the sizes of every image already held, as an upload does. --sample does the
                                   first n and says what all would take
  import builder <command> …       Import a Builder.io export (needs @cms/import-builder in the app; "cms import builder --help")
  db:prepare                       Create the app's database if it is missing, migrate it, and seed it if it is empty
  db:reset                         Drop and create the app's database, migrate it and seed it
  db:seed                          Run the app's seed (its "db:seed" script)
  db:copy --from <database>        Create the app's database as a copy of another on the same server (a branch's, from
                                   the snapshot). Nothing is copied when it is there already
  db:drop --confirm <database>     Drop the app's database, named again to confirm (a branch's, when it is removed)

Options
  --config <file>        Config module (default ./cms.config.ts)
  --db <file>            Module whose default export opens the database (default ./cms.db.ts)
  --migrations <dir>     Migrations folder (default ./migrations)
  --allow-destructive    Acknowledge that the generated migration loses data
  --check                With migrate:generate: write nothing, and fail if a migration is needed
`;

const args = process.argv.slice(2);
// "cms migrate status" and "cms migrate:status" are the same command.
const command = args[0] === "migrate" && args[1] && !args[1].startsWith("--") ? `migrate:${args[1]}` : args[0];
const flag = (name: string, fallback: string) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 && args[index + 1] ? args[index + 1]! : fallback;
};
const load = async <T,>(file: string): Promise<T> => ((await import(pathToFileURL(resolve(file)).href)) as { default: T }).default;

const migrationsDir = resolve(flag("migrations", "./migrations"));
const indexFile = resolve(migrationsDir, "index.ts");

async function main(): Promise<number> {
  if (!command || command === "help" || (args.includes("--help") && command !== "import")) {
    console.log(usage);
    return command ? 0 : 1;
  }
  // The importer is a package of its own, resolved from the app it imports into, so core doesn't depend on it.
  if (command === "import") {
    let entry: string;
    try {
      entry = Bun.resolveSync("@cms/import-builder/cli", process.cwd());
    } catch {
      console.error('"cms import" needs @cms/import-builder: add it to this app\'s dependencies.');
      return 1;
    }
    return ((await import(entry)) as { run(args: readonly string[]): Promise<number> }).run(args.slice(1));
  }
  const config = await load<CmsConfig>(flag("config", "./cms.config.ts"));
  const migrations = existsSync(indexFile) ? await load<Migration[]>(indexFile) : [];
  if (command === "db:prepare" || command === "db:reset" || command === "db:seed" || command === "db:copy" || command === "db:drop") return database(command, config, migrations);

  if (command === "migrate:generate") {
    const generated = await generateMigration(config, migrations, { name: flag("name", "migration"), allowDestructive: args.includes("--allow-destructive") });
    if (!generated) {
      console.log("No changes: the config matches the last migration.");
      return 0;
    }
    if (args.includes("--check")) {
      console.log(`The config has changes that no migration covers (${generated.plan.sql.length} statements). Run "cms migrate:generate".`);
      return 1;
    }
    await mkdir(migrationsDir, { recursive: true });
    await writeFile(resolve(migrationsDir, `${generated.id}.ts`), generated.source);
    await writeFile(indexFile, renderIndex([...migrations.map((migration) => migration.id), generated.id]));
    console.log(`Wrote ${generated.id}.ts (${generated.plan.sql.length} statements).`);
    for (const change of generated.plan.destructive) console.log(`  loses data: ${change}`);
    for (const [type, reasons] of Object.entries(generated.plan.needsTransform)) console.log(`  needs a transform for "${type}": ${reasons.join("; ")}`);
    return 0;
  }

  if (command === "upload") return uploadCommand(args.slice(1));

  const dbModule = (await import(pathToFileURL(resolve(flag("db", "./cms.db.ts"))).href)) as { default: () => Promise<Db>; url?: string; usesPglite?: boolean };
  const db = await dbModule.default();
  try {
    if (command === "migrate") {
      const result = await migrate(db, config, migrations);
      console.log(result.applied.length > 0 ? `Applied ${result.applied.join(", ")}.` : "No pending migrations.");
      // An empty database is the seed's to fill first: `db:prepare` and `cms regions` make its regions after that.
      if ((await db.query("select 1 from cms_entries limit 1")).rows.length > 0) await regions(db, config);
      console.log(`Rewrote ${result.rewritten} stored rows.`);
      return 0;
    }
    if (command === "regions") {
      await regions(db, config, args.includes("--refill"));
      return 0;
    }
    if (command === "migrate:status") {
      const status = await migrationStatus(db, config, migrations);
      console.log(`Applied: ${status.applied.join(", ") || "none"}`);
      console.log(`Pending: ${status.pending.join(", ") || "none"}`);
      if (status.needsGenerate) console.log('The config has changes that no migration covers. Run "cms migrate:generate".');
      return status.pending.length > 0 || status.needsGenerate ? 1 : 0;
    }
    if (command === "check" && args.includes("--content")) {
      const counts = await checkContent(db, config);
      for (const each of counts) console.log(`${each.type} "${each.entry}" (${each.where}): ${each.count} legacy value${each.count === 1 ? "" : "s"}: ${Object.entries(each.values).map(([value, times]) => `${value} ×${times}`).join(", ")}`);
      const total = counts.reduce((sum, each) => sum + each.count, 0);
      console.log(total === 0 ? "No legacy values: every color and size is a design token." : `${total} legacy values in ${counts.length} entries.`);
      return 0;
    }
    if (command === "redirects") return await redirects(db, config);
    if (command === "purge") return await purgeCommand(db, config, args.slice(1));
    if (command === "media" && args[1] === "sizes") {
      // The site's folder for this database, as the host names it (CMS_MEDIA_DIR, or one per database).
      const dir = flag("media", process.env.CMS_MEDIA_DIR ?? `.data/media/${dbModule.usesPglite || !dbModule.url ? "pglite" : new URL(dbModule.url).pathname.slice(1)}`);
      return await mediaSizesCommand(db, config, { dir }, args.slice(2));
    }
    if (command === "check") {
      const issues = await check(db, config, migrations);
      for (const issue of issues) console.log(`${issue.type} "${issue.entry}" (${issue.where}) ${issue.path}: ${issue.message}`);
      console.log(issues.length === 0 ? "All content is valid." : `${issues.length} problems.`);
      return issues.length === 0 ? 0 : 1;
    }
  } finally {
    await db.close();
  }
  console.error(`Unknown command "${command}".\n\n${usage}`);
  return 1;
}

/** REDIR-3: many redirects at once, from a file of "from, to" lines, and back to one. */
async function redirects(db: Db, config: CmsConfig): Promise<number> {
  const store = createCms({ config, db }).redirects;
  const [action, file] = [args[1], args[2] && !args[2].startsWith("--") ? args[2] : undefined];
  if (action === "import") {
    if (!file) {
      console.error('Name the file to import: "cms redirects import <file>".');
      return 1;
    }
    const source = Bun.file(resolve(file));
    if (!(await source.exists())) {
      console.error(`Couldn't find ${file}.`);
      return 1;
    }
    const { lines, problems } = parseRedirectFile(await source.text());
    const result = await store.importLines(lines);
    const skipped = [...problems.map((problem) => ({ line: problem.line, text: problem.text, reason: problem.reason })), ...result.skipped.map((line) => ({ line: line.line, text: `${line.from} → ${line.to}`, reason: line.reason }))].sort((a, b) => a.line - b.line);
    console.log(`Added ${result.added.length}, changed ${result.changed.length}, already there ${result.unchanged.length}.`);
    if (skipped.length > 0) {
      console.log(`Left out ${skipped.length}:`);
      for (const each of skipped) console.log(`  line ${each.line}: ${each.text}: ${each.reason.replace(/\.$/, "")}`);
    }
    return 0;
  }
  if (action === "export") {
    const { lines, skipped } = await store.exportLines();
    const text = ["from,to", ...lines.map((line) => redirectFileLine(line.from, line.to))].join("\n") + "\n";
    if (file) {
      await writeFile(resolve(file), text);
      console.log(`Wrote ${lines.length} redirects to ${file}.`);
    } else process.stdout.write(text);
    for (const each of skipped) console.error(`Left out ${each.from}: ${each.reason}.`);
    return 0;
  }
  console.error('Use "cms redirects import <file>" or "cms redirects export [file]".');
  return 1;
}

/** The script the app names "db:seed", run in it. */
async function seed(): Promise<void> {
  const code = await Bun.spawn(["bun", "run", "db:seed"], { stdin: "inherit", stdout: "inherit", stderr: "inherit" }).exited;
  if (code !== 0) throw new Error('The app\'s "db:seed" failed.');
}

/** Waits for the Postgres server at `url`, starting the compose.yaml found above the app if nothing answers. */
async function serverUp(url: string): Promise<void> {
  const { createPostgresDb, databaseOf } = await import("./db/postgres");
  const reachable = async () => {
    const db = createPostgresDb(databaseOf(url).admin, { max: 1 });
    try {
      await db.query("select 1");
      return true;
    } catch {
      return false;
    } finally {
      await db.close().catch(() => {});
    }
  };
  if (await reachable()) return;
  let dir = process.cwd();
  while (!existsSync(resolve(dir, "compose.yaml")) && resolve(dir, "..") !== dir) dir = resolve(dir, "..");
  if (!existsSync(resolve(dir, "compose.yaml"))) throw new Error(`Nothing is listening at ${new URL(url).host}. Start Postgres, or set DATABASE_URL.`);
  const code = await Bun.spawn(["docker", "compose", "up", "--detach", "--wait"], { cwd: dir, stdout: "inherit", stderr: "inherit" }).exited;
  if (code !== 0 || !(await reachable())) throw new Error(`Postgres didn't start from ${resolve(dir, "compose.yaml")}. Is Docker running?`);
}

/** ONE-2: the app's database, made ready from the app's own folder, as its dev server and tests need it. */
async function database(command: "db:prepare" | "db:reset" | "db:seed" | "db:copy" | "db:drop", config: CmsConfig, migrations: Migration[]): Promise<number> {
  const module = (await import(pathToFileURL(resolve(flag("db", "./cms.db.ts"))).href)) as { default: () => Promise<Db>; url?: string; usesPglite?: boolean };
  if (command === "db:seed") {
    await seed();
    return 0;
  }
  // A throwaway in-process database is migrated and seeded by the site itself when it starts.
  if (module.usesPglite || !module.url) return 0;
  const { createDatabase, databaseOf, dropDatabase } = await import("./db/postgres");
  const name = databaseOf(module.url).name;
  // INFRA-2: a branch's database, copied from the snapshot as a template and dropped with the branch.
  if (command === "db:copy") {
    const from = flag("from", "");
    if (!from) {
      console.log('Name the database to copy with --from, as in "cms db:copy --from snapshot".');
      return 1;
    }
    console.log((await createDatabase(module.url, { template: from })) ? `Copied ${from} to ${name}.` : `${name} is there already, so nothing was copied.`);
    return 0;
  }
  if (command === "db:drop") {
    if (flag("confirm", "") !== name) {
      console.log(`Couldn't drop ${name}: name it again with --confirm ${name}.`);
      return 1;
    }
    await dropDatabase(module.url);
    console.log(`Dropped ${name}.`);
    return 0;
  }
  await serverUp(module.url);
  if (command === "db:reset") await dropDatabase(module.url);
  await createDatabase(module.url);
  const db = await module.default();
  let empty: boolean;
  try {
    await migrate(db, config, migrations);
    empty = (await db.query("select 1 from cms_entries limit 1")).rows.length === 0;
  } finally {
    await db.close();
  }
  if (command === "db:reset" || empty) await seed();
  // After the seed, which may make the regions with content of its own, and which only runs on an empty database.
  const after = await module.default();
  try {
    await regions(after, config);
  } finally {
    await after.close();
  }
  console.log(`${command === "db:reset" ? "Reset" : "Ready:"} ${databaseOf(module.url).name}.`);
  return 0;
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error(error instanceof DestructiveChangeError ? `${error.message}\nRe-run with --allow-destructive to generate it anyway.` : error);
    process.exit(1);
  },
);
