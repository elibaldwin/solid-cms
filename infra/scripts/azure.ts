import { spawnSync } from "node:child_process";

/** Runs the Azure CLI, signed in as the workflow's identity, and gives back what it printed. */
export function az(...args: string[]): string {
  const result = spawnSync("az", [...args, "--only-show-errors", "--output", "json"], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
  if (result.status !== 0) throw new Error(`Couldn't run az ${args.slice(0, 3).join(" ")}: it exited with ${result.status}.`);
  return result.stdout;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Runs one of an app's steps (a Container Apps job), in a new image when one is given, and waits for it to finish. */
export async function runStep(resourceGroup: string, job: string, image?: string, timeoutMs = 60 * 60_000): Promise<void> {
  if (image) az("containerapp", "job", "update", "--resource-group", resourceGroup, "--name", job, "--image", image);
  const started = JSON.parse(az("containerapp", "job", "start", "--resource-group", resourceGroup, "--name", job)) as { name: string };
  console.log(`Started ${job} (${started.name}).`);
  for (const until = Date.now() + timeoutMs; Date.now() < until; await sleep(10_000)) {
    const execution = JSON.parse(az("containerapp", "job", "execution", "show", "--resource-group", resourceGroup, "--name", job, "--job-execution-name", started.name)) as { properties: { status: string } };
    if (execution.properties.status === "Succeeded") return console.log(`${job} finished.`);
    if (execution.properties.status === "Failed" || execution.properties.status === "Stopped") throw new Error(`${job} didn't finish: ${execution.properties.status}. Its log is in the environment's Log Analytics workspace.`);
  }
  throw new Error(`${job} is still running after ${timeoutMs / 60_000} minutes.`);
}

/** Puts a new image on an app; Container Apps starts a revision and moves traffic once its readiness probe passes. */
export const setImage = (resourceGroup: string, app: string, image: string) => az("containerapp", "update", "--resource-group", resourceGroup, "--name", app, "--image", image);
