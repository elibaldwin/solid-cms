import { existsSync, readdirSync } from "node:fs";
import { basename, join } from "node:path";
import { createDatabase, createPostgresDb, databaseOf, dropDatabase, listDatabases, LOCAL_SERVER } from "../packages/core/src/db/postgres";
import { compose, composeQuiet, ensureDaemon, hasDocker, root } from "./docker";
import { alive, otherRuns, staleTestDatabases } from "./run";

const usage = `Usage: bun scripts/db.ts <command>

  up [--clean-tests]   Start Postgres (Docker Compose) and wait until it accepts connections
  down                 Stop it. The data volume is kept
  psql [database]      Open psql in the container
  reset [app…]         Drop, create, migrate and seed an app's database
  prepare [app…]       Start Postgres, create the database if missing, migrate, and seed it if it is empty
  seed [app…]          Run the app's seed
  clean                Drop the databases left behind by test runs

An app is a folder under apps/ with a cms.db.ts. Inside an app folder the command applies to that app;
at the root it applies to the named apps, or to all of them.`;

const [command, ...rest] = process.argv.slice(2);
const flags = rest.filter((arg) => arg.startsWith("--"));
const names = rest.filter((arg) => !arg.startsWith("--"));
const server = `${LOCAL_SERVER}/postgres`;

async function reachable(): Promise<boolean> {
  const db = createPostgresDb(server, { max: 1 });
  try {
    await db.query("select 1");
    return true;
  } catch {
    return false;
  } finally {
    await db.close().catch(() => {});
  }
}

async function up(): Promise<void> {
  // Without Docker (a CI service container, say), a server already listening at the address is enough.
  if (!hasDocker()) {
    if (await reachable()) return;
    throw new Error(`No docker CLI, and nothing is listening at ${LOCAL_SERVER}.`);
  }
  // verify brings the server up once, then runs every app's tests at once: their resets needn't each ask Docker again.
  if (process.env.CMS_DB_READY && (await reachable())) return;
  await ensureDaemon();
  // Idempotent, and it recreates the container when compose.yaml has changed.
  await composeQuiet("up", "--detach", "--wait");
  for (let attempt = 0; attempt < 50 && !(await reachable()); attempt++) await Bun.sleep(200);
  if (!(await reachable())) throw new Error(`Postgres started but isn't accepting connections at ${LOCAL_SERVER}.`);
}

async function clean(): Promise<void> {
  // Another run of verify may be using its databases and the templates right now (TEST-2).
  const stale = staleTestDatabases([...(await listDatabases(server, "cms_test_")), ...(await listDatabases(server, "cms_tpl_"))], alive, otherRuns().length > 0);
  // A template is marked as one, which refuses a plain drop.
  const db = createPostgresDb(server, { max: 1 });
  for (const name of stale) await db.query(`alter database "${name}" is_template false`).catch(() => {});
  await db.close();
  for (const name of stale) await dropDatabase(`${LOCAL_SERVER}/${name}`);
  if (stale.length > 0) console.log(`Dropped ${stale.length} test databases.`);
}

function apps(): string[] {
  if (existsSync(join(process.cwd(), "cms.db.ts"))) return [process.cwd()];
  const all = readdirSync(join(root, "apps"))
    .map((name) => join(root, "apps", name))
    .filter((dir) => existsSync(join(dir, "cms.db.ts")));
  const chosen = names.length > 0 ? all.filter((dir) => names.includes(basename(dir))) : all;
  const unknown = names.filter((name) => !all.some((dir) => basename(dir) === name));
  if (unknown.length > 0) throw new Error(`No app named ${unknown.join(", ")}.`);
  return chosen;
}

const urlOf = async (app: string) => ((await import(join(app, "cms.db.ts"))) as { url: string }).url;

async function script(app: string, name: string): Promise<void> {
  const code = await Bun.spawn(["bun", "run", name], { cwd: app, stdin: "inherit", stdout: "inherit", stderr: "inherit" }).exited;
  if (code !== 0) throw new Error(`"${name}" failed in ${basename(app)}.`);
}

/** Makes the layout regions' fragments the seed left missing (LAYOUT-1). */
async function regions(app: string): Promise<void> {
  const code = await Bun.spawn(["bun", "x", "cms", "regions"], { cwd: app, stdin: "inherit", stdout: "inherit", stderr: "inherit" }).exited;
  if (code !== 0) throw new Error(`"cms regions" failed in ${basename(app)}.`);
}

async function isEmpty(url: string): Promise<boolean> {
  const db = createPostgresDb(url, { max: 1 });
  try {
    return (await db.query("select 1 from cms_entries limit 1")).rows.length === 0;
  } finally {
    await db.close();
  }
}

async function main(): Promise<void> {
  switch (command) {
    case "up":
      await up();
      if (flags.includes("--clean-tests")) await clean();
      return;
    case "down":
      await ensureDaemon();
      await compose("down");
      return;
    case "psql":
      await up();
      await compose("exec", ...(process.stdin.isTTY ? [] : ["--no-TTY"]), "postgres", "psql", "--username", "cms", "--dbname", names[0] ?? "postgres");
      return;
    case "clean":
      await up();
      return clean();
    case "reset":
      await up();
      for (const app of apps()) {
        const url = await urlOf(app);
        await dropDatabase(url);
        await createDatabase(url);
        await script(app, "db:migrate");
        await script(app, "db:seed");
        await regions(app);
        console.log(`Reset ${databaseOf(url).name}.`);
      }
      return;
    case "prepare":
      await up();
      for (const app of apps()) {
        const url = await urlOf(app);
        await createDatabase(url);
        await script(app, "db:migrate");
        if (await isEmpty(url)) await script(app, "db:seed");
        await regions(app);
      }
      return;
    case "seed":
      await up();
      for (const app of apps()) await script(app, "db:seed");
      return;
    default:
      console.log(usage);
      process.exitCode = command ? 1 : 0;
  }
}

await main();
