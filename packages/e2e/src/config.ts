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
  /** The site-quality suite: these pages, in these color schemes, rendered clean and the same in the editor. */
  quality?: { pages: readonly QualityPage[]; schemes: readonly ("light" | "dark")[]; minDom?: number };
  /** Starting a server takes longer than Playwright's default. */
  serverTimeout?: number;
  use?: PlaywrightTestConfig["use"];
}

/** The database an e2e server of this app uses, for specs that load fixtures into it. */
export const e2eDatabase = (app: string, project: string) =>
  `${process.env.CMS_TEST_SERVER ?? "postgres://cms:cms@localhost:54329"}/cms_${app}_e2e_${project.replace(/^(quality|story)-/, "")}`;

/**
 * An app's Playwright config (ONE-3): a dev server and a production build, each with a database of its own, dropped
 * and seeded at the start of every run; the app's specs in both; the shared checks; and the app's stories after.
 */
export function defineCmsPlaywrightConfig(options: CmsPlaywrightOptions): PlaywrightTestConfig {
  const url = { dev: `http://localhost:${options.ports.dev}`, prod: `http://localhost:${options.ports.prod}` };
  const chrome = devices["Desktop Chrome"];
  const stories = options.stories ? [options.stories] : [];
  // The quality suite's pages travel to the workers in the environment: the spec is the package's, the pages the app's.
  if (options.quality) process.env.CMS_E2E_QUALITY = JSON.stringify(options.quality);
  const projects: Project[] = [
    // The quality suite only reads, so it goes first: the app's specs change what it compares.
    { name: "dev", testIgnore: [/\.prod\.spec\.ts$/, ...stories], dependencies: options.quality ? ["quality-dev"] : [], use: { ...chrome, baseURL: url.dev } },
    { name: "prod", testIgnore: stories, dependencies: options.quality ? ["quality-prod"] : [], use: { ...chrome, baseURL: url.prod } },
    { name: "shared", testDir: sharedSpecs, testMatch: /access\.spec\.ts$/, use: { baseURL: url.prod } },
    ...(options.quality
      ? [
          { name: "quality-dev", testDir: sharedSpecs, testMatch: /quality\.spec\.ts$/, use: { ...chrome, baseURL: url.dev } },
          { name: "quality-prod", testDir: sharedSpecs, testMatch: /quality\.spec\.ts$/, use: { ...chrome, baseURL: url.prod } },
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
  return defineConfig({
    testDir: "./e2e",
    snapshotPathTemplate: "{testDir}/__snapshots__/{arg}{ext}",
    fullyParallel: true,
    forbidOnly: true,
    reporter: [["list"]],
    ...(options.use ? { use: options.use } : {}),
    projects,
    webServer: [
      {
        command: `bun run db:reset && bun --bun vite --port ${options.ports.dev} --strictPort`,
        env: { DATABASE_URL: e2eDatabase(options.app, "dev"), ...options.env?.dev },
        port: options.ports.dev,
        reuseExistingServer: false,
        timeout,
      },
      {
        command: "bun run db:reset && bun run build && bun run start",
        env: { PORT: String(options.ports.prod), DATABASE_URL: e2eDatabase(options.app, "prod"), ...options.env?.prod },
        port: options.ports.prod,
        reuseExistingServer: false,
        timeout,
      },
    ],
  });
}
