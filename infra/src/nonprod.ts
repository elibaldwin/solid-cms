import * as dbforpostgresql from "@pulumi/azure-native/dbforpostgresql";
import * as pulumi from "@pulumi/pulumi";
import { CmsApp } from "./app";
import { branchLimit, nonprodBudget, requireConnections } from "./connections";
import { environmentBase, imageOf, ownerSecret, STEPS, storeSettings, vaultSecret } from "./environment";
import type { Settings } from "./settings";
import type { SharedOutputs } from "./shared";
import { DATABASES } from "./sizing";

/** The non-prod apps that are always there. A branch's is made by the branch script. */
export const NONPROD_APPS = ["dev", "qa"] as const;
/** The database branches are copied from. */
export const SNAPSHOT = "snapshot";

/** INFRA-2's non-prod: one smaller Postgres server for the snapshot, dev, qa and the branches' databases, and dev and qa. */
export function nonprodStack(settings: Settings, shared: SharedOutputs) {
  const pool = DATABASES.nonprod.pool;
  const branches = branchLimit(pool);
  const connections = requireConnections("Non-prod's database", nonprodBudget(branches, pool));
  const base = environmentBase(settings, "nonprod", shared);
  const resourceGroupName = base.resourceGroupName;
  for (const name of [SNAPSHOT, ...NONPROD_APPS]) {
    new dbforpostgresql.Database(`nonprod-${name}`, { resourceGroupName, serverName: base.server.name, databaseName: name, charset: "UTF8" });
  }

  const apps = Object.fromEntries(
    NONPROD_APPS.map((name) => {
      const databaseUrl = vaultSecret(`nonprod-${name}-database-url`, { shared, environment: "nonprod", value: base.databaseUrl(name) });
      const site = new CmsApp(`nonprod-${name}`, {
        appName: `${settings.prefix}-${name}`,
        resourceGroupName,
        environmentId: base.containerEnvironment.id,
        identity: shared.environments.nonprod.app,
        registryServer: shared.registryServer,
        image: imageOf(settings, shared),
        replicas: { min: 0, max: 1 },
        pool,
        env: { ...storeSettings(shared, "nonprod"), ...settings.env },
        secrets: { DATABASE_URL: databaseUrl.url, CMS_PREVIEW_SECRET: base.previewUrl, CMS_USERS: ownerSecret(shared, "nonprod", "cms-users") },
        steps: { upload: [...STEPS.upload], migrate: [...STEPS.migrate] },
      });
      return [name, site] as const;
    }),
  ) as Record<(typeof NONPROD_APPS)[number], CmsApp>;

  return {
    connections: connections.message,
    branchLimit: branches,
    resourceGroupName,
    environmentId: base.containerEnvironment.id,
    previewUrl: base.previewUrl,
    // The server's address with the admin's password, for a branch's database address: a secret.
    serverUrl: base.serverUrl,
    server: base.server,
    apps,
  };
}

export type NonprodOutputs = ReturnType<typeof nonprodStack>;
/** What a branch's stack reads from non-prod's. */
export interface NonprodForBranch {
  resourceGroupName: pulumi.Input<string>;
  environmentId: pulumi.Input<string>;
  previewUrl: pulumi.Input<string>;
  serverUrl: pulumi.Input<string>;
}

export const nonprodExports = (outputs: NonprodOutputs) => ({
  connections: outputs.connections,
  branchLimit: outputs.branchLimit,
  resourceGroupName: outputs.resourceGroupName,
  environmentId: outputs.environmentId,
  previewUrl: outputs.previewUrl,
  serverUrl: outputs.serverUrl,
  apps: pulumi.output(
    Object.fromEntries(
      Object.entries(outputs.apps).map(([name, site]) => [name, { url: site.url, name: site.name, steps: Object.fromEntries(Object.entries(site.steps).map(([step, job]) => [step, job.name])) }]),
    ),
  ),
});
