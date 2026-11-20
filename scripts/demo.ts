import { existsSync } from "node:fs";
import { join } from "node:path";
import { root } from "./docker";

// DEMO-5: brings up the demos.
//   bun run demo                 every demo there is
//   bun run demo news store      just these
// Each demo's database is created, migrated and seeded if it is empty, its site starts on a port of its own, and a
// page at http://localhost:4000 lists them with links to each site and its editor.
const DEMOS = [
  { name: "news", dir: "demo-news", port: 4200, title: "The Harbor Ledger", about: "A local newspaper: 152 stories, sections, authors, tags, search, section promos and an editorial workflow." },
  { name: "store", dir: "demo-store", port: 4300, title: "Fernhill Supply", about: "An outdoor gear store: products, collections, a cart and a mock commerce service." },
  { name: "restaurant", dir: "demo-restaurant", port: 4400, title: "Saltgrass Kitchen", about: "A restaurant group: three locations, menus, events and reservations." },
].filter((demo) => existsSync(join(root, "apps", demo.dir, "package.json")));

// DEMO_PORT_OFFSET moves every port, for running a second copy beside the first (the launcher's own test does).
const offset = Number(process.env.DEMO_PORT_OFFSET ?? 0);
for (const demo of DEMOS) demo.port += offset;
const asked = process.argv.slice(2);
const unknown = asked.filter((name) => !DEMOS.some((demo) => demo.name === name));
if (unknown.length > 0) {
  console.error(`No demo called ${unknown.join(", ")}. There is: ${DEMOS.map((demo) => demo.name).join(", ")}.`);
  process.exit(1);
}
const chosen = asked.length > 0 ? DEMOS.filter((demo) => asked.includes(demo.name)) : DEMOS;

const run = (command: string[], cwd: string) => Bun.spawn(command, { cwd, stdin: "inherit", stdout: "inherit", stderr: "inherit" });
if ((await run(["bun", "scripts/db.ts", "up"], root).exited) !== 0) process.exit(1);
// One at a time: each preparation runs migrations and maybe a seed against the shared server.
for (const demo of chosen) {
  if ((await run(["bun", "scripts/db.ts", "prepare", demo.dir], root).exited) !== 0) process.exit(1);
}
const servers = chosen.map((demo) => run(["bun", "--bun", "vite", "--port", String(demo.port), "--strictPort"], join(root, "apps", demo.dir)));

const escape = (text: string) => text.replace(/[<>&"]/g, (char) => `&#${char.charCodeAt(0)};`);
const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>CMS demos</title><style>body{font:16px/1.5 system-ui,sans-serif;max-width:44rem;margin:3rem auto;padding:0 1rem}li{margin-bottom:1.5rem}h2{margin:0;font-size:1.25rem}p{margin:.25rem 0}</style></head>
<body><h1>CMS demos</h1><p>Each demo is a site of its own, with its own content, design and editor. Sign in to an editor as admin / admin.</p><ul>
${chosen.map((demo) => `<li><h2>${escape(demo.title)}</h2><p>${escape(demo.about)}</p><p><a href="http://localhost:${demo.port}/">The site</a> · <a href="http://localhost:${demo.port}/admin">The editor</a></p></li>`).join("")}
</ul></body></html>`;
Bun.serve({ port: 4000 + offset, fetch: () => new Response(page, { headers: { "content-type": "text/html; charset=utf-8" } }) });
console.log(`\nThe demos are listed at http://localhost:${4000 + offset}\n${chosen.map((demo) => `  ${demo.title}: http://localhost:${demo.port}`).join("\n")}\n`);

const stop = () => {
  for (const server of servers) server.kill();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
await Promise.all(servers.map((server) => server.exited));
