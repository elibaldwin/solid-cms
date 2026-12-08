import { defineConfig, devices, type PlaywrightTestConfig, type Project } from "@playwright/test";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/** The checks every app runs, from this package's specs (ACCESS-2, and the site-quality suite). */
export const sharedSpecs = fileURLToPath(new URL("../specs", import.meta.url));

/** One page of a page type, for the site-quality suite: where it is published and its id in the editor. */
export interface QualityPage {
  type: string;
  path: string;
  id: string;
  /** The islands the page loads, of the config's `islands` (RENDER-3). */
  interactive?: readonly string[];
}

export interface CmsPlaywrightOptions {
  /** The app's short name, in its test databases' names: "cms_<app>_e2e_dev". */
  app: string;
  ports: { dev: number; prod: number };
  /** More environment for the dev and prod servers: the ports of the app's mock services, say. */
  env?: { dev?: Record<string, string>; prod?: Record<string, string> };
  /** Specs that change what others read, run after the others in their mode. */
  stories?: RegExp;
  /**
   * The page sweep, on the production build (GATE-4): these pages, in these color schemes, rendered clean, with only
   * their islands, and the same in the editor. Its layout and contrast checks read the published paths in `visits` too.
   */
  quality?: { pages: readonly QualityPage[]; schemes: readonly ("light" | "dark")[]; minDom?: number; visits?: readonly string[]; islands?: readonly string[] };
  /** Starting a server takes longer than Playwright's default. */
  serverTimeout?: number;
  use?: PlaywrightTestConfig["use"];
  /** Hosts the app's pages may ask that a test must not: each answers a stand-in image (`standInHosts` in fixtures.ts). */
  standInHosts?: string[];
}

/** The database an e2e server of this app uses, for specs that load fixtures into it. A run of verify has its own (TEST-2). */
export const e2eDatabase = (app: string, project: string) =>
  `${process.env.CMS_TEST_SERVER ?? "postgres://cms:cms@localhost:54329"}/cms_${app}_e2e_${process.env.CMS_RUN_ID ? `${process.env.CMS_RUN_ID}_` : ""}${{ story: "dev", pages: "prod", shared: "prod" }[project] ?? project}`;

/**
 * CHART-8: a run's servers ask no remote host for data. A stand-in answers every address and writes it to `asked`, and
 * what is kept goes in `kept`, a folder of the run's own that its set-up empties (CMS_REMOTE_DIR, CMS_REMOTE_STANDIN in
 * @cms/host/remote).
 */
export const remoteRun = () => {
  const dir = join(process.cwd(), ".data", `e2e-remote-${process.env.CMS_RUN_ID ?? "solo"}`);
  return { dir, kept: join(dir, "kept"), asked: join(dir, "asked.log") };
};

/** How far this run of verify moves every port, so two runs on one machine don't meet (TEST-2). */
const portOffset = () => Number(process.env.CMS_PORT_OFFSET ?? 0);
/** The app's environment with every `*_PORT` moved too: the ports of its mock services. */
const moved = (env: Record<string, string> = {}) => Object.fromEntries(Object.entries(env).map(([name, value]) => [name, name.endsWith("_PORT") ? String(Number(value) + portOffset()) : value]));

/**
 * An app's Playwright config (ONE-3): a dev server and a production build, each with a database of its own, dropped
 * and seeded at the start of every run; the app's specs in both; the shared checks; and the app's stories after.
 */
export function defineCmsPlaywrightConfig(options: CmsPlaywrightOptions): PlaywrightTestConfig {
  const ports = { dev: options.ports.dev + portOffset(), prod: options.ports.prod + portOffset() };
  const url = { dev: `http://localhost:${ports.dev}`, prod: `http://localhost:${ports.prod}` };
  const chrome = devices["Desktop Chrome"];
  const stories = options.stories ? [options.stories] : [];
  // The quality suite's pages travel to the workers in the environment: the spec is the package's, the pages the app's.
  if (options.quality) process.env.CMS_E2E_QUALITY = JSON.stringify(options.quality);
  // Which build a spec runs on (GATE-4): the dev build runs everything but `*.prod.spec.ts` and tests tagged @prod; the
  // production build runs those, the ones tagged @smoke, and the page sweep. `bun run check` runs the dev build only.
  const devOnly = process.env.CMS_E2E_SCOPE === "dev";
  const projects: Project[] = [
    { name: "dev", testIgnore: [/\.prod\.spec\.ts$/, ...stories], grepInvert: /@prod\b/, use: { ...chrome, baseURL: url.dev } },
    // A story changes what other specs read, so it waits for them.
    ...(options.stories ? [{ name: "story", testMatch: options.stories, dependencies: ["dev"], use: { ...chrome, baseURL: url.dev } }] : []),
    ...(devOnly
      ? []
      : [
          // The page sweep only reads, so it goes first: the specs change what it compares.
          ...(options.quality ? [{ name: "pages", testDir: sharedSpecs, testMatch: /(pages|site-checks)\.spec\.ts$/, use: { ...chrome, baseURL: url.prod } }] : []),
          { name: "prod", testIgnore: stories, grep: /@prod\b|@smoke\b|\.prod\.spec\.ts/, dependencies: options.quality ? ["pages"] : [], use: { ...chrome, baseURL: url.prod } },
          { name: "shared", testDir: sharedSpecs, testMatch: /access\.spec\.ts$/, use: { baseURL: url.prod } },
        ]),
  ];
  const timeout = options.serverTimeout ?? 180_000;
  const dist = process.env.CMS_RUN_ID ? `dist/e2e-${process.env.CMS_RUN_ID}` : "dist";
  // The specs that read the build find it here.
  process.env.CMS_E2E_DIST = dist;
  // The specs that keep a copy put it where the servers read it.
  const remote = remoteRun();
  process.env.CMS_REMOTE_DIR = remote.kept;
  process.env.CMS_REMOTE_STANDIN = remote.asked;
  const remoteEnv = { CMS_REMOTE_DIR: remote.kept, CMS_REMOTE_STANDIN: remote.asked };
  // What each test changed and read, checked after the run (TEST-7).
  process.env.CMS_E2E_AUDIT ??= `test-results/.data-audit-${process.env.CMS_RUN_ID ?? "solo"}`;
  return defineConfig({
    testDir: "./e2e",
    snapshotPathTemplate: "{testDir}/__snapshots__/{arg}{ext}",
    fullyParallel: true,
    forbidOnly: true,
    // verify gives a browser test one retry, and lists each test that needed it (GATE-2).
    retries: Number(process.env.CMS_E2E_RETRIES ?? 0),
    reporter: [["list"]],
    globalSetup: fileURLToPath(new URL("./setup.ts", import.meta.url)),
    globalTeardown: fileURLToPath(new URL("./teardown.ts", import.meta.url)),
    ...(options.use || options.standInHosts ? { use: { ...options.use, ...(options.standInHosts ? { standInHosts: options.standInHosts } : {}) } as PlaywrightTestConfig["use"] } : {}),
    projects,
    webServer: [
      {
        command: `bun run db:reset && bun --bun vite --port ${ports.dev} --strictPort`,
        // CMS_EXPLAIN_TAGS: responses say what each of their cache tags stands for (x-cms-tags), which the tests read.
        env: { DATABASE_URL: e2eDatabase(options.app, "dev"), CMS_EXPLAIN_TAGS: "1", ...remoteEnv, ...moved(options.env?.dev) },
        port: ports.dev,
        reuseExistingServer: false,
        timeout,
      },
      ...(devOnly
        ? []
        : [
            {
              // A run of verify builds into a directory of its own, and serves that build (TEST-2).
              command: `bun run db:reset && bun run build && bun ${dist}/server/node.js`,
              env: { PORT: String(ports.prod), DATABASE_URL: e2eDatabase(options.app, "prod"), CMS_EXPLAIN_TAGS: "1", CMS_STOP_GRACE_MS: "0", ...remoteEnv, ...moved(options.env?.prod) },
              port: ports.prod,
              reuseExistingServer: false,
              timeout,
            },
          ]),
    ],
  });
}

/** Where the production build the specs run against is, inside the app: `dist`, or a run of verify's own. */
export const builtDir = () => process.env.CMS_E2E_DIST ?? "dist";
