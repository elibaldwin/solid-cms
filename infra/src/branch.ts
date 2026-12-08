import * as pulumi from "@pulumi/pulumi";
import { createHash } from "node:crypto";
import { CmsApp } from "./app";
import { imageOf, ownerSecret, STEPS, storeSettings, vaultSecret } from "./environment";
import { SNAPSHOT, type NonprodForBranch } from "./nonprod";
import { required, type Settings } from "./settings";
import type { SharedOutputs } from "./shared";
import { DATABASES } from "./sizing";

/** A branch's short name: lowercase letters, digits and dashes, with a hash of the whole name so two never meet. */
export function branchSlug(branch: string): string {
  const words = branch.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 10).replace(/-+$/, "");
  const hash = createHash("sha256").update(branch).digest("hex").slice(0, 5);
  return words ? `${words}-${hash}` : hash;
}

export const branchDatabase = (branch: string) => `branch_${branchSlug(branch).replace(/-/g, "_")}`;

/** INFRA-2's branch: an app that scales to zero, and steps that copy its database from the snapshot and drop it again. */
export function branchStack(settings: Settings, shared: SharedOutputs, nonprod: NonprodForBranch) {
  const branch = required(settings, "branch");
  const slug = branchSlug(branch);
  const database = branchDatabase(branch);
  const databaseUrl = vaultSecret(`branch-${slug}-database-url`, {
    shared,
    environment: "nonprod",
    value: pulumi.secret(pulumi.interpolate`${nonprod.serverUrl}${database}?sslmode=require`),
  });
  const site = new CmsApp(`branch-${slug}`, {
    appName: `${settings.prefix}-b-${slug}`,
    resourceGroupName: nonprod.resourceGroupName,
    environmentId: nonprod.environmentId,
    identity: shared.environments.nonprod.app,
    registryServer: shared.registryServer,
    image: imageOf(settings, shared),
    replicas: { min: 0, max: 1 },
    pool: DATABASES.nonprod.pool,
    env: { ...storeSettings(shared, "nonprod"), ...settings.env },
    secrets: { DATABASE_URL: databaseUrl.url, CMS_PREVIEW_SECRET: nonprod.previewUrl, CMS_USERS: ownerSecret(shared, "nonprod", "cms-users") },
    steps: {
      "db-copy": ["db:copy", "--from", SNAPSHOT],
      migrate: [...STEPS.migrate],
      upload: [...STEPS.upload],
      "db-drop": ["db:drop", "--confirm", database],
    },
  });
  return { branch, database, site, siteUrl: site.url, appName: site.name, steps: pulumi.output(Object.fromEntries(Object.entries(site.steps).map(([step, job]) => [step, job.name]))) };
}
