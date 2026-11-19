import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export const root = join(import.meta.dir, "..");

/** The docker CLI. Non-interactive shells often don't have OrbStack's bin directory on the PATH. */
export function dockerBin(): string {
  const candidates = [process.env.DOCKER, Bun.which("docker"), join(homedir(), ".orbstack/bin/docker"), "/usr/local/bin/docker", "/opt/homebrew/bin/docker"];
  const found = candidates.find((candidate): candidate is string => !!candidate && existsSync(candidate));
  if (!found) throw new Error("No docker CLI found. Install OrbStack or Docker, or set DOCKER to the binary's path.");
  return found;
}

const run = (args: string[], stdio: "inherit" | "ignore" = "inherit") => Bun.spawn([dockerBin(), ...args], { cwd: root, stdin: stdio, stdout: stdio, stderr: stdio }).exited;

/** Waits for the Docker daemon, starting OrbStack if it is installed and not running. */
export async function ensureDaemon(): Promise<void> {
  if ((await run(["info"], "ignore")) === 0) return;
  if (process.platform === "darwin" && existsSync("/Applications/OrbStack.app")) {
    console.log("Docker isn't responding. Starting OrbStack…");
    await Bun.spawn(["open", "-a", "OrbStack"]).exited;
  }
  for (let attempt = 0; attempt < 60; attempt++) {
    await Bun.sleep(1000);
    if ((await run(["info"], "ignore")) === 0) return;
  }
  throw new Error("The Docker daemon didn't start within 60 seconds.");
}

export const compose = (...args: string[]) => run(["compose", "-f", join(root, "compose.yaml"), ...args]);

/** Runs a compose command silently, and shows its output only if it fails. */
export async function composeQuiet(...args: string[]): Promise<void> {
  const child = Bun.spawn([dockerBin(), "compose", "-f", join(root, "compose.yaml"), ...args], { cwd: root, stdin: "ignore", stdout: "pipe", stderr: "pipe" });
  const [out, err, code] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited]);
  if (code !== 0) throw new Error(`docker compose ${args.join(" ")} failed:\n${out}${err}`);
}

export function hasDocker(): boolean {
  try {
    dockerBin();
    return true;
  } catch {
    return false;
  }
}
