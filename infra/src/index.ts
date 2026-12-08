import * as pulumi from "@pulumi/pulumi";
import { branchStack } from "./branch";
import { nonprodExports, nonprodStack, type NonprodForBranch } from "./nonprod";
import { prodExports, prodStack } from "./prod";
import { readSettings, required, type Settings } from "./settings";
import { sharedStack, type SharedOutputs } from "./shared";

/** The program: one project, four kinds of stack, chosen by cms:role. */
export function program(settings: Settings, read: (stack: string) => pulumi.StackReference = (stack) => new pulumi.StackReference(stack)) {
  if (settings.role === "shared") {
    const shared = sharedStack(settings);
    return { ...shared, environments: pulumi.output(shared.environments), deployClientIds: pulumi.output(shared.deployClientIds) };
  }
  const sharedRef = read(required(settings, "sharedStack"));
  const shared: SharedOutputs = {
    resourceGroupName: sharedRef.requireOutput("resourceGroupName") as pulumi.Output<string>,
    location: sharedRef.requireOutput("location") as pulumi.Output<string>,
    registryServer: sharedRef.requireOutput("registryServer") as pulumi.Output<string>,
    blobEndpoint: sharedRef.requireOutput("blobEndpoint") as pulumi.Output<string>,
    logCustomerId: sharedRef.requireOutput("logCustomerId") as pulumi.Output<string>,
    logSharedKey: sharedRef.requireOutput("logSharedKey") as pulumi.Output<string>,
    environments: sharedRef.requireOutput("environments") as unknown as SharedOutputs["environments"],
  };
  if (settings.role === "prod") return prodExports(prodStack(settings, shared));
  if (settings.role === "nonprod") return nonprodExports(nonprodStack(settings, shared));
  const nonprodRef = read(required(settings, "nonprodStack"));
  const nonprod: NonprodForBranch = {
    resourceGroupName: nonprodRef.requireOutput("resourceGroupName") as pulumi.Output<string>,
    environmentId: nonprodRef.requireOutput("environmentId") as pulumi.Output<string>,
    previewUrl: nonprodRef.requireOutput("previewUrl") as pulumi.Output<string>,
    serverUrl: nonprodRef.requireOutput("serverUrl") as pulumi.Output<string>,
  };
  const branch = branchStack(settings, shared, nonprod);
  return { siteUrl: branch.siteUrl, appName: branch.appName, database: branch.database, steps: branch.steps };
}

export const run = () => program(readSettings());
