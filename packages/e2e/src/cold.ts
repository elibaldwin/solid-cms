import { dropDatabase } from "@cms/core/postgres";
import { chromium, type BrowserContext } from "@playwright/test";
import { rmSync } from "node:fs";
import { basename, join } from "node:path";

export interface ColdStart {
  /** Each response of 504: a page asked for a dependency the server had optimized again since it loaded. */
  outdated: string[];
  /** Each line where the server optimized a dependency it hadn't found as it started. */
  late: string[];
}

/**
 * OPTDEP-1: the app's dev server started on a dependency cache of its own, empty (never the one the owner's server
 * serves from: DEV-1), and on a database of its own, reset and then given what `prepare` adds. `visit` asks it for
 * pages; what came back outdated, and what the server found only then, is returned. Everything it made is removed.
 */
export async function coldStart(options: {
  app: string;
  port: number;
  env?: Record<string, string>;
  prepare?: (database: string) => Promise<void>;
  visit: (context: BrowserContext) => Promise<void>;
}): Promise<ColdStart> {
  const run = `${process.env.CMS_RUN_ID ?? "solo"}_optdep`;
  const database = `${process.env.CMS_TEST_SERVER ?? "postgres://cms:cms@localhost:54329"}/cms_${basename(options.app)}_e2e_${run}`;
  const cache = join(options.app, "node_modules", `.vite-${run}`);
  // As the owner starts it, but with the run id that gives it its own cache, and no scheduler.
  const { CMS_PORT_OFFSET: _offset, NODE_ENV: _mode, ...inherited } = process.env;
  const env = { ...inherited, ...options.env, CMS_RUN_ID: run, DATABASE_URL: database, CMS_SCHEDULER_MS: "0" };
  rmSync(cache, { recursive: true, force: true });
  const reset = Bun.spawn(["bun", "run", "db:reset"], { cwd: options.app, env, stdout: "ignore", stderr: "pipe" });
  if ((await reset.exited) !== 0) throw new Error(`Couldn't reset the test's database: ${await new Response(reset.stderr).text()}`);
  await options.prepare?.(database);
  const server = Bun.spawn(["bun", "--bun", "vite", "--port", String(options.port), "--strictPort"], { cwd: options.app, env, stdout: "pipe", stderr: "pipe" });
  let log = "";
  const read = async (stream: ReadableStream<Uint8Array>) => {
    const decoder = new TextDecoder();
    for await (const chunk of stream) log += decoder.decode(chunk, { stream: true });
  };
  const reading = Promise.all([read(server.stdout), read(server.stderr)]);
  const browser = await chromium.launch();
  try {
    const base = `http://localhost:${options.port}`;
    // Vite says it is ready once it listens.
    for (let tries = 0; !/ready in/.test(log); tries++) {
      if (tries === 120 || server.exitCode !== null) throw new Error(`The dev server didn't start: ${log}`);
      await Bun.sleep(250);
    }
    const context = await browser.newContext({ baseURL: base });
    const outdated: string[] = [];
    context.on("response", (response) => void (response.status() === 504 && outdated.push(new URL(response.url()).pathname)));
    await options.visit(context);
    // Vite reports what it optimized late a moment after it has.
    await Bun.sleep(1000);
    return { outdated, late: log.split("\n").filter((line) => /dependenc(y|ies) optimized:|optimized dependencies changed/.test(line)) };
  } finally {
    await browser.close();
    server.kill();
    await server.exited;
    await reading;
    rmSync(cache, { recursive: true, force: true });
    await dropDatabase(database);
  }
}
