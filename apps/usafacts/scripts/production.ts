import type { Page } from "@playwright/test";
import { resolve } from "node:path";
import { url as databaseUrl } from "../cms.db";

// What the measuring tools share (SIDE-2, COVER-4): this app's production build, started on a port of its own, and a
// page waited on until it has settled.

const app = resolve(import.meta.dir, "..");

export interface LogLine {
  at: number;
  stream: "stdout" | "stderr";
  text: string;
}

export interface Production {
  url: string;
  pid: number;
  log: LogLine[];
  stop(): Promise<void>;
}

/** A line of the server's output that reports a failure. */
export const isServerError = (line: LogLine) => line.stream === "stderr" || /\b(error|exception|unhandled|failed)\b/i.test(line.text);

/**
 * Builds the app into a directory named for the tool, and serves it on the content database. Scheduled publishing is
 * off, so the server writes nothing on its own; the tools only request pages.
 */
export async function startProduction(options: { name: string; port: number; build: boolean; env?: Record<string, string> }): Promise<Production> {
  const dist = `dist/e2e-${options.name}`;
  if (options.build) {
    console.error(`Building into ${dist}…`);
    const build = Bun.spawn(["bun", "run", "build"], { cwd: app, env: { ...process.env, CMS_RUN_ID: options.name }, stdout: "pipe", stderr: "pipe" });
    const [code, out, err] = await Promise.all([build.exited, new Response(build.stdout).text(), new Response(build.stderr).text()]);
    if (code !== 0) throw new Error(`The build failed:\n${out}${err}`);
  }
  const log: LogLine[] = [];
  const server = Bun.spawn(["bun", `${dist}/server/node.js`], {
    cwd: app,
    env: { ...process.env, ...options.env, PORT: String(options.port), DATABASE_URL: process.env.DATABASE_URL ?? databaseUrl, CMS_SCHEDULER_MS: "0", CMS_STOP_GRACE_MS: "0" },
    stdout: "pipe",
    stderr: "pipe",
  });
  const stop = async () => {
    if (server.exitCode !== null) return;
    server.kill("SIGTERM");
    const ended = await Promise.race([server.exited.then(() => true), Bun.sleep(5000).then(() => false)]);
    if (!ended) server.kill("SIGKILL");
  };
  process.once("exit", () => server.kill("SIGKILL"));
  const read = async (stream: ReadableStream<Uint8Array>, name: LogLine["stream"]) => {
    let rest = "";
    const decoder = new TextDecoder();
    for await (const chunk of stream) {
      const lines = (rest + decoder.decode(chunk, { stream: true })).split("\n");
      rest = lines.pop()!;
      for (const text of lines) if (text.trim()) log.push({ at: Date.now(), stream: name, text });
    }
    if (rest.trim()) log.push({ at: Date.now(), stream: name, text: rest });
  };
  void read(server.stdout, "stdout");
  void read(server.stderr, "stderr");
  const url = `http://localhost:${options.port}`;
  const deadline = Date.now() + 60_000;
  for (;;) {
    if (server.exitCode !== null) throw new Error(`The server stopped as it started (exit ${server.exitCode}):\n${log.map((line) => line.text).join("\n")}`);
    const answered = await fetch(`${url}/`, { redirect: "manual" }).then(() => true, () => false);
    if (answered) break;
    if (Date.now() > deadline) {
      await stop();
      throw new Error(`The server didn't answer on ${url} within a minute:\n${log.map((line) => line.text).join("\n")}`);
    }
    await Bun.sleep(250);
  }
  return { url, pid: server.pid, log, stop };
}

/** The port a tool uses: its own default, moved by CMS_PORT_OFFSET as the gates' runs are. */
export const toolPort = (base: number) => base + Number(process.env.CMS_PORT_OFFSET ?? 0);

/**
 * Waits for a page to settle, within a time limit: loaded, scrolled through so lazy images and islands start, its
 * images and fonts in, and the network quiet. With a dwell, it stays at each screenful until the network is quiet, so
 * what draws only in view (a chart in a frame of its own) has drawn. Ends back at the top. Says whether the limit was
 * reached.
 */
export async function settle(page: Page, limitMs: number, options: { dwellMs?: number; quietMs?: number } = {}): Promise<{ timedOut: boolean }> {
  const deadline = Date.now() + limitMs;
  const left = () => Math.max(0, deadline - Date.now());
  let timedOut = false;
  const pending = new Set<unknown>();
  let lastActivity = Date.now();
  const started = (request: unknown) => {
    pending.add(request);
    lastActivity = Date.now();
  };
  const ended = (request: unknown) => {
    pending.delete(request);
    lastActivity = Date.now();
  };
  page.on("request", started);
  page.on("requestfinished", ended);
  page.on("requestfailed", ended);
  const quiet = async (idleMs: number, capMs: number) => {
    const until = Date.now() + Math.min(capMs, left());
    while (Date.now() < until && (pending.size > 0 || Date.now() - lastActivity < idleMs)) await Bun.sleep(50);
  };
  const within = async (work: (ms: number) => Promise<unknown>) => {
    if (left() === 0) return void (timedOut = true);
    await work(left()).catch(() => void (timedOut = true));
  };
  try {
    await within((ms) => page.waitForLoadState("load", { timeout: ms }));
    const dwell = options.dwellMs ?? 0;
    await within(async () => {
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      // With no dwell (a replayed page, which has nothing to wait for), a screen at a time; else four fifths, so what
      // loads at an edge is seen loading.
      const step = await page.evaluate((whole) => Math.max(200, Math.round(innerHeight * (whole ? 1 : 0.8))), dwell === 0);
      for (let y = 0; y < height && left() > 0; y += step) {
        await page.evaluate((top) => scrollTo(0, top), y);
        await Bun.sleep(dwell > 0 ? dwell : 120);
        if (dwell > 0) await quiet(options.quietMs ?? 300, 3000);
      }
      await page.evaluate(() => scrollTo(0, 0));
    });
    // An image that isn't shown (a lazy one in a closed part), or that lies outside the viewport across (a carousel's
    // other slides), never loads, and is nothing to wait for.
    await within((ms) =>
      page.waitForFunction(
        () =>
          [...document.images].every((image) => {
            if (image.complete || !image.checkVisibility()) return true;
            const rect = image.getBoundingClientRect();
            return rect.right <= 0 || rect.left >= innerWidth;
          }) && document.fonts.status === "loaded",
        undefined,
        { timeout: ms },
      ),
    );
    await quiet(500, 5000);
    await page.evaluate(() => scrollTo(0, 0)).catch(() => {});
    if (left() === 0) timedOut = true;
  } finally {
    page.off("request", started);
    page.off("requestfinished", ended);
    page.off("requestfailed", ended);
  }
  return { timedOut };
}

export const hostOfUrl = (url: string) => {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.host : undefined;
  } catch {
    return undefined;
  }
};
