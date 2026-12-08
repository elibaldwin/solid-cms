import { LocalWorkspace } from "@pulumi/pulumi/automation";
import { join } from "node:path";
import { branchSlug } from "../src/branch";
import { program } from "../src/index";
import { readSettings } from "../src/settings";
import { runStep, setImage } from "./azure";

/**
 * A branch's app and database (INFRA-2), made and removed on Pulumi's Automation API:
 *   bun infra/scripts/branch.ts up <branch> <image> <nonprod stack>
 *   bun infra/scripts/branch.ts down <branch> <nonprod stack>
 * Its stack is "branch-<slug>" beside non-prod's, with non-prod's settings. Up makes the app, copies the snapshot into
 * the branch's database, migrates it and uploads its built files; down drops the database and removes the stack.
 */
const [command, branch, ...rest] = process.argv.slice(2);
const usage = () => {
  console.log("Usage: bun infra/scripts/branch.ts up <branch> <image> <nonprod stack>, or down <branch> <nonprod stack>");
  process.exit(1);
};
if (!branch || (command !== "up" && command !== "down")) usage();
const [image, nonprodStack] = command === "up" ? [rest[0], rest[1]] : [undefined, rest[0]];
if (!nonprodStack || (command === "up" && !image)) usage();

const workDir = join(import.meta.dirname, "..");
const nonprod = await LocalWorkspace.selectStack({ stackName: nonprodStack!, workDir });
const nonprodConfig = await nonprod.getAllConfig();
const stackName = nonprodStack!.replace(/[^/]+$/, `branch-${branchSlug(branch!)}`);
const stack = await LocalWorkspace.createOrSelectStack({ stackName, projectName: "cms", program: async () => program(readSettings()) }, { workDir });
const group = String((await nonprod.outputs()).resourceGroupName?.value);

if (command === "up") {
  const limit = Number((await nonprod.outputs()).branchLimit?.value);
  const branches = (await stack.workspace.listStacks()).filter((each) => /\/?branch-[^/]+$/.test(each.name) && !each.name.endsWith(stackName));
  if (branches.length >= limit) {
    console.log(`Couldn't make ${branch}'s app: non-prod's database has room for ${limit} branches, and ${branches.length} are up. Remove one first.`);
    process.exit(1);
  }
  for (const key of ["cms:location", "cms:prefix", "cms:app", "cms:sharedStack", "cms:env"]) {
    const value = nonprodConfig[key];
    if (value) await stack.setConfig(key, value);
  }
  await stack.setAllConfig({
    "cms:role": { value: "branch" },
    "cms:branch": { value: branch! },
    "cms:nonprodStack": { value: nonprodStack! },
    "cms:imageTag": { value: image!.split(":").pop()! },
  });
  const result = await stack.up({ onOutput: (text) => process.stdout.write(text) });
  const steps = result.outputs.steps?.value as Record<string, string>;
  for (const step of ["db-copy", "migrate", "upload"]) await runStep(group, steps[step]!, image!);
  setImage(group, String(result.outputs.appName?.value), image!);
  console.log(`${branch} is at ${result.outputs.siteUrl?.value}.`);
} else {
  const steps = (await stack.outputs()).steps?.value as Record<string, string> | undefined;
  if (steps?.["db-drop"]) await runStep(group, steps["db-drop"]);
  await stack.destroy({ onOutput: (text) => process.stdout.write(text) });
  await stack.workspace.removeStack(stackName);
  console.log(`Removed ${branch}'s app and database.`);
}
