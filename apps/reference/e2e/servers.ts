import { builtDir } from "@cms/e2e";
import { spawn, type ChildProcess } from "node:child_process";

// Production servers of the reference app started by a test, on ports of their own, and what the tests ask of them.

export const port = (base: number) => base + Number(process.env.CMS_PORT_OFFSET ?? 0);

export interface Served {
  origin: string;
  process: ChildProcess;
  /** The exit code, once the process ends. */
  exited: Promise<number | null>;
  stop(): Promise<void>;
}

/** Starts the built server and waits for its liveness check. Scheduling is off and it stops at once unless `env` says. */
export async function serve(at: number, env: Record<string, string>): Promise<Served> {
  const server = spawn("bun", [`${builtDir()}/server/node.js`], { env: { ...process.env, PORT: String(at), CMS_SCHEDULER_MS: "0", CMS_STOP_GRACE_MS: "0", ...env }, stdio: "ignore" });
  const exited = new Promise<number | null>((done) => server.once("exit", (code) => done(code)));
  const origin = `http://localhost:${at}`;
  const stop = async () => {
    if (server.exitCode !== null || server.signalCode !== null) return;
    server.kill("SIGKILL");
    await exited;
  };
  for (const until = Date.now() + 30_000; Date.now() < until; ) {
    if (await fetch(`${origin}/_cms/live`).then((response) => response.ok, () => false)) return { origin, process: server, exited, stop };
    await new Promise((done) => setTimeout(done, 100));
  }
  await stop();
  throw new Error(`The server on ${origin} didn't start`);
}

export const timed = async (url: string, init?: RequestInit) => {
  const at = performance.now();
  const response = await fetch(url, { redirect: "manual", ...init });
  const body = await response.text();
  return { status: response.status, headers: Object.fromEntries(response.headers), body, ms: performance.now() - at };
};

export const counts = async (origin: string) => (await (await fetch(`${origin}/_cms/live`)).json()) as { drawing: number; waiting: number };

export async function until(check: () => Promise<boolean>, ms = 10_000) {
  for (const end = Date.now() + ms; Date.now() < end; ) {
    if (await check()) return;
    await new Promise((done) => setTimeout(done, 25));
  }
  throw new Error("Never came to pass");
}
