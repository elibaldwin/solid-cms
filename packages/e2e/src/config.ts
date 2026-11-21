import { defineConfig, devices, type PlaywrightTestConfig, type Project } from "@playwright/test";
import { fileURLToPath } from "node:url";

/** The checks every app runs, from this package's specs (ACCESS-2, and the site-quality suite). */
export const sharedSpecs = fileURLToPath(new URL("../specs", import.meta.url));

/** One page of a page type, for the site-quality suite: where it is published and its id in the editor. */
export interface QualityPage {
  type: string;
  path: string;
  id: string;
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
   * Which tests also run against the production build (TEST-6): those of the published site, and an editor smoke test.
   * The editor's own specs run in dev only. Without it, every spec runs in both.
   */
  prodGrep?: RegExp;
  /**
   * The site-quality suite: these pages, in these color schemes, rendered clean and the same in the editor. The site
   * checks (contrast, spacing, alignment, the scheme switch) read them and the published paths in `visits` too.
   */
  quality?: { pages: readonly QualityPage[]; schemes: readonly ("light" | "dark")[]; minDom?: number; visits?: readonly string[] };
  /** Starting a server takes longer than Playwright's default. */
  serverTimeout?: number;
  use?: PlaywrightTestConfig["use"];
}

/** The database an e2e server of this app uses, for specs that load fixtures into it. A run of verify has its own (TEST-2). */
export const e2eDatabase = (app: string, project: string) =>
  `${process.env.CMS_TEST_SERVER ?? "postgres://cms:cms@localhost:54329"}/cms_${app}_e2e_${process.env.CMS_RUN_ID ? `${process.env.CMS_RUN_ID}_` : ""}${project.replace(/^(quality|story)-/, "")}`;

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
  const projects: Project[] = [
    // The quality suite only reads, so it goes first: the app's specs change what it compares.
    { name: "dev", testIgnore: [/\.prod\.spec\.ts$/, ...stories], dependencies: options.quality ? ["quality-dev"] : [], use: { ...chrome, baseURL: url.dev } },
    { name: "prod", testIgnore: stories, ...(options.prodGrep ? { grep: options.prodGrep } : {}), dependencies: options.quality ? ["quality-prod", "site-checks"] : [], use: { ...chrome, baseURL: url.prod } },
    { name: "shared", testDir: sharedSpecs, testMatch: /access\.spec\.ts$/, use: { baseURL: url.prod } },
    ...(options.quality
      ? [
          { name: "quality-dev", testDir: sharedSpecs, testMatch: /quality\.spec\.ts$/, use: { ...chrome, baseURL: url.dev } },
          { name: "quality-prod", testDir: sharedSpecs, testMatch: /quality\.spec\.ts$/, use: { ...chrome, baseURL: url.prod } },
          // What visitors get, in the production build only: the stylesheets are the same in development.
          { name: "site-checks", testDir: sharedSpecs, testMatch: /site-checks\.spec\.ts$/, use: { ...chrome, baseURL: url.prod } },
        ]
      : []),
    // A story changes what other specs read, so it waits for them, in its own mode only.
    ...(options.stories
      ? [
          { name: "story-dev", testMatch: options.stories, dependencies: ["dev"], use: { ...chrome, baseURL: url.dev } },
          { name: "story-prod", testMatch: options.stories, dependencies: ["prod"], use: { ...chrome, baseURL: url.prod } },
        ]
      : []),
  ];
  const timeout = options.serverTimeout ?? 180_000;
  const dist = process.env.CMS_RUN_ID ? `dist/e2e-${process.env.CMS_RUN_ID}` : "dist";
  // The specs that read the build find it here.
  process.env.CMS_E2E_DIST = dist;
  // What each test changed and read, checked after the run (TEST-7).
  process.env.CMS_E2E_AUDIT ??= `test-results/.data-audit-${process.env.CMS_RUN_ID ?? "solo"}`;
  return defineConfig({
    testDir: "./e2e",
    snapshotPathTemplate: "{testDir}/__snapshots__/{arg}{ext}",
    fullyParallel: true,
    forbidOnly: true,
    reporter: [["list"]],
    globalSetup: fileURLToPath(new URL("./setup.ts", import.meta.url)),
    globalTeardown: fileURLToPath(new URL("./teardown.ts", import.meta.url)),
    ...(options.use ? { use: options.use } : {}),
    projects,
    webServer: [
      {
        command: `bun run db:reset && bun --bun vite --port ${ports.dev} --strictPort`,
        env: { DATABASE_URL: e2eDatabase(options.app, "dev"), ...moved(options.env?.dev) },
        port: ports.dev,
        reuseExistingServer: false,
        timeout,
      },
      {
        // A run of verify builds into a directory of its own, and serves that build (TEST-2).
        command: `bun run db:reset && bun run build && bun ${dist}/server/node.js`,
        env: { PORT: String(ports.prod), DATABASE_URL: e2eDatabase(options.app, "prod"), ...moved(options.env?.prod) },
        port: ports.prod,
        reuseExistingServer: false,
        timeout,
      },
    ],
  });
}

/** Where the production build the specs run against is, inside the app: `dist`, or a run of verify's own. */
export const builtDir = () => process.env.CMS_E2E_DIST ?? "dist";
