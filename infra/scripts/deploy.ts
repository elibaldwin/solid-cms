import { LocalWorkspace } from "@pulumi/pulumi/automation";
import { join } from "node:path";
import { runStep, setImage } from "./azure";

/**
 * A deploy of one environment's apps, run by its workflow after the image is built and pushed (SHIP-1):
 *   bun infra/scripts/deploy.ts <stack> <image>
 * For each app: its built files go up first (M89's "cms upload"), then its migrations (SHIP-4's "cms migrate"), then
 * its new image, so a page never names a file that isn't there and a server never waits long for a migration. The
 * workflow's concurrency group keeps one deploy per environment at a time, which the connection check counts on.
 */
const [stackName, image] = process.argv.slice(2);
if (!stackName || !image) {
  console.log("Usage: bun infra/scripts/deploy.ts <stack> <image>, as in: deploy.ts organization/cms/prod registry/site:sha");
  process.exit(1);
}
const stack = await LocalWorkspace.selectStack({ stackName, workDir: join(import.meta.dirname, "..") });
const outputs = await stack.outputs();
const group = String(outputs.resourceGroupName?.value);
const apps: { name: string; steps: Record<string, string> }[] = outputs.apps
  ? Object.values(outputs.apps.value as Record<string, { name: string; steps: Record<string, string> }>)
  : [{ name: String(outputs.appName?.value), steps: outputs.steps?.value as Record<string, string> }];
for (const app of apps) {
  for (const step of ["upload", "migrate"]) {
    const job = app.steps[step];
    if (job) await runStep(group, job, image);
  }
  setImage(group, app.name, image);
  console.log(`${app.name} runs ${image}.`);
}
