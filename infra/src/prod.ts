import * as dbforpostgresql from "@pulumi/azure-native/dbforpostgresql";
import * as pulumi from "@pulumi/pulumi";
import { CmsApp } from "./app";
import { edge } from "./cloudflare";
import { prodBudget, requireConnections } from "./connections";
import { environmentBase, imageOf, ownerSecret, steps, storeSettings, vaultSecret } from "./environment";
import { required, type Settings } from "./settings";
import type { SharedOutputs } from "./shared";
import { DATABASES, PROD_REPLICAS } from "./sizing";

/** INFRA-2's prod: its own Postgres server, the site on Container Apps, and Cloudflare in front. */
export function prodStack(settings: Settings, shared: SharedOutputs) {
  const pool = DATABASES.prod.pool;
  const connections = requireConnections("Prod's database", prodBudget(PROD_REPLICAS.max, pool));
  const base = environmentBase(settings, "prod", shared);
  const database = new dbforpostgresql.Database("prod-site", { resourceGroupName: base.resourceGroupName, serverName: base.server.name, databaseName: "site", charset: "UTF8" });
  const databaseUrl = vaultSecret("prod-database-url", { shared, environment: "prod", value: base.databaseUrl(database.name) });
  const cdn = edge(required(settings, "cloudflareZoneId"), settings.prefix);
  const purgeToken = vaultSecret("prod-cloudflare-token", { shared, environment: "prod", value: cdn.tokenValue });

  const site = new CmsApp("prod-site", {
    appName: `${settings.prefix}-site`,
    resourceGroupName: base.resourceGroupName,
    environmentId: base.containerEnvironment.id,
    identity: shared.environments.prod.app,
    registryServer: shared.registryServer,
    image: imageOf(settings, shared),
    replicas: PROD_REPLICAS,
    pool,
    env: { ...storeSettings(shared, "prod"), CMS_CLOUDFLARE_ZONE: required(settings, "cloudflareZoneId"), ...settings.env },
    secrets: {
      DATABASE_URL: databaseUrl.url,
      CMS_PREVIEW_SECRET: base.previewUrl,
      CMS_CLOUDFLARE_TOKEN: purgeToken.url,
      // The editors' accounts, which the owner puts into the vault by hand (README).
      CMS_USERS: ownerSecret(shared, "prod", "cms-users"),
    },
    steps: steps(),
  });

  return {
    connections: connections.message,
    siteUrl: site.url,
    appName: site.name,
    resourceGroupName: base.resourceGroupName,
    databaseUrl: base.databaseUrl(database.name),
    purgeToken: cdn.tokenValue,
    server: base.server,
    site,
  };
}

export type ProdOutputs = ReturnType<typeof prodStack>;
export const prodExports = (outputs: ProdOutputs) => ({
  connections: outputs.connections,
  siteUrl: outputs.siteUrl,
  appName: outputs.appName,
  resourceGroupName: outputs.resourceGroupName,
  steps: pulumi.output(Object.fromEntries(Object.entries(outputs.site.steps).map(([step, job]) => [step, job.name]))),
});
