import { basename, join, relative, resolve } from "node:path";
import { buildOverlay, startProxy } from "../proxy/proxy";
import { writeReport } from "./report";
import { openStore } from "./store";

// QA-1 and QA-5:
//   bun packages/qa/src/cli.ts [--round 1] [news store restaurant]   the demos, each behind a proxy on its usual port
//   bun packages/qa/src/cli.ts [--round 1] --app <dir> --port <n>     an app already running on n, proxied on n + 1
//   bun packages/qa/src/cli.ts report --round 1                       writes qa/round-1/report.md
const ROOT = resolve(import.meta.dir, "../../..");
const QA_DIR = join(ROOT, "qa");
const OFFSET = 10_000;
const LIST_PORT = 4000;
const DEMOS: Record<string, number> = { news: 4200, store: 4300, restaurant: 4400 };

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

const args = process.argv.slice(2);
const report = args[0] === "report";
const options: Record<string, string> = {};
const names: string[] = [];
for (let i = report ? 1 : 0; i < args.length; i++) {
  const arg = args[i]!;
  if (arg.startsWith("--")) {
    const value = args[++i];
    if (!["--round", "--app", "--port"].includes(arg) || value === undefined) fail(`Unknown option or missing value: ${arg}`);
    options[arg.slice(2)] = value;
  } else names.push(arg);
}
const round = Number(options.round ?? 1);
if (!Number.isInteger(round) || round < 1) fail("--round is a whole number from 1.");

if (report) {
  const path = await writeReport(QA_DIR, round);
  console.log(`Wrote ${relative(process.cwd(), path)}`);
  process.exit(0);
}

const overlay = await buildOverlay();
const store = openStore(join(QA_DIR, `round-${round}`));
const flowsFile = join(QA_DIR, "flows.json");
const ports = new Map<number, number>();
const origin = (port: number) => `http://localhost:${port}`;

/** Each proxy: [app name, its port, the upstream's]. */
let plan: [string, number, number][];
if (options.app !== undefined || options.port !== undefined) {
  const port = Number(options.port);
  if (options.app === undefined || !Number.isInteger(port) || port < 1 || port > 65534) fail("--app <dir> goes with --port <n>, the port the app runs on.");
  if (names.length > 0) fail("--app proxies one app: leave out the demo names.");
  // demo-news is "news" in the flows, as the launcher names it.
  plan = [[basename(options.app).replace(/^demo-/, ""), port + 1, port]];
} else {
  const unknown = names.filter((name) => !(name in DEMOS));
  if (unknown.length > 0) fail(`No demo called ${unknown.join(", ")}. There is: ${Object.keys(DEMOS).join(", ")}.`);
  const chosen = names.length > 0 ? names : Object.keys(DEMOS);
  plan = [["demos", LIST_PORT, LIST_PORT + OFFSET], ...chosen.map((name): [string, number, number] => [name, DEMOS[name]!, DEMOS[name]! + OFFSET])];
}
for (const [, port, upstream] of plan) ports.set(upstream, port);
const apps = Object.fromEntries(plan.filter(([name]) => name !== "demos").map(([name, port]) => [name, origin(port)]));

// A server on either loopback address would take some of the browser's requests, so a port in use stops the round.
const LOOPBACK = ["127.0.0.1", "::1"];
const answers = async (hostname: string, port: number) => {
  try {
    const socket = await Bun.connect({ hostname, port, socket: { data() {} } });
    socket.end();
    return true;
  } catch {
    return false;
  }
};
for (const [app, port] of plan) {
  if ((await Promise.all(LOOPBACK.map((hostname) => answers(hostname, port)))).some(Boolean)) fail(`Port ${port}, for ${app}, is in use already. Is the demo running? Stop it first.`);
}
const servers = plan.flatMap(([app, port, upstream]) =>
  LOOPBACK.flatMap((hostname) => {
    try {
      return [startProxy({ app, round, port, upstream: { port: upstream }, store, flowsFile, ports, apps, overlay, hostname })];
    } catch (error) {
      if (hostname === "::1") return [];
      return fail(`The proxy for ${app} can't listen on ${port}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }),
);

// The demos run as they always do, only moved aside, so the proxies can have their ports.
const demos = options.app === undefined ? Bun.spawn(["bun", "scripts/demo.ts", ...names], { cwd: ROOT, env: { ...process.env, DEMO_PORT_OFFSET: String(OFFSET) }, stdio: ["inherit", "inherit", "inherit"] }) : undefined;

console.log(`\nQA round ${round}: comments go to ${relative(process.cwd(), store.dir)}/. Alt+Shift+Q opens the overlay.`);
for (const [app, port, upstream] of plan) console.log(`  ${app === "demos" ? "The demos" : app}: ${origin(port)}  (proxying ${upstream})`);
console.log("Ctrl-C stops everything.\n");

let stopping = false;
async function stop(code: number) {
  if (stopping) return;
  stopping = true;
  demos?.kill("SIGTERM");
  try {
    await Promise.all(servers.map((server) => server.stop(true)));
    if (demos) await Promise.race([demos.exited, Bun.sleep(5000)]);
  } finally {
    process.exit(code);
  }
}
process.on("SIGINT", () => void stop(0));
process.on("SIGTERM", () => void stop(0));
if (demos) void demos.exited.then((code) => stop(code ?? 1));
