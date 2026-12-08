// SHIP-1: builds an app's container image from what git holds (its tracked files, and new files it doesn't ignore),
// never from .data, .env or anything else git ignores, and only the parts an image is built from. "bun scripts/image.ts <app> [--tag <name>] [--no-cache]".
import { existsSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dir, "..");
const args = process.argv.slice(2);
const app = args.find((arg, at) => !arg.startsWith("--") && args[at - 1] !== "--tag");
const tag = args.includes("--tag") ? args[args.indexOf("--tag") + 1]! : `cms-${app}`;
if (!app || !existsSync(join(root, "apps", app, "package.json"))) {
  console.error(`Name an app in apps/: "bun scripts/image.ts <app>".`);
  process.exit(1);
}

const listed = Bun.spawnSync(["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: root });
// The build reads the root's files, the packages, each app's package.json (the lockfile names them all) and the app.
const wanted = (name: string) => !name.includes("/") || name.startsWith("packages/") || /^apps\/[^/]+\/package\.json$/.test(name) || name.startsWith(`apps/${app}/`);
const files = listed.stdout.toString().split("\0").filter((name) => name && wanted(name) && existsSync(join(root, name)));
const dir = await mkdtemp(join(tmpdir(), "cms-image-"));
try {
  const list = join(dir, "files");
  await writeFile(list, files.join("\0"));
  const started = performance.now();
  const build = Bun.spawn(["sh", "-c", 'tar --null -cf - -T "$0" | docker build --progress=plain "$@" -', list, "--build-arg", `APP=${app}`, "-t", tag, ...(args.includes("--no-cache") ? ["--no-cache"] : [])], { cwd: root, stdout: "inherit", stderr: "inherit", stdin: "ignore" });
  const code = await build.exited;
  console.log(code === 0 ? `Built ${tag} from ${files.length} files in ${((performance.now() - started) / 1000).toFixed(1)} s.` : `Couldn't build ${tag}.`);
  process.exitCode = code;
} finally {
  await rm(dir, { recursive: true, force: true });
}
