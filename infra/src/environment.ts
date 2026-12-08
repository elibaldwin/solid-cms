import * as app from "@pulumi/azure-native/app";
import * as dbforpostgresql from "@pulumi/azure-native/dbforpostgresql";
import * as keyvault from "@pulumi/azure-native/keyvault";
import * as network from "@pulumi/azure-native/network";
import * as privatedns from "@pulumi/azure-native/privatedns";
import * as resources from "@pulumi/azure-native/resources";
import * as pulumi from "@pulumi/pulumi";
import * as random from "@pulumi/random";
import { grant } from "./roles";
import type { Settings } from "./settings";
import type { Environment, SharedOutputs } from "./shared";
import { DATABASES } from "./sizing";

/**
 * Each environment's network. Prod's and non-prod's don't overlap and are never peered, and each database is reachable
 * only from inside its own network (INFRA-3).
 */
export const NETWORKS: Record<Environment, { space: string; apps: string; database: string }> = {
  prod: { space: "10.10.0.0/16", apps: "10.10.0.0/23", database: "10.10.2.0/24" },
  nonprod: { space: "10.20.0.0/16", apps: "10.20.0.0/23", database: "10.20.2.0/24" },
};

const ADMIN = "cmsadmin";

/** Writes a secret into the environment's vault and gives back the address a Container App reads it from. */
export function vaultSecret(name: string, args: { shared: SharedOutputs; environment: Environment; value: pulumi.Input<string> }, opts?: pulumi.CustomResourceOptions) {
  const vault = args.shared.environments[args.environment];
  const secret = new keyvault.Secret(
    name,
    { resourceGroupName: args.shared.resourceGroupName, vaultName: vault.vaultName, secretName: name, properties: { value: pulumi.secret(args.value) } },
    opts,
  );
  return { secret, url: pulumi.interpolate`${vault.vaultUri}secrets/${secret.name}` };
}

/** The address of a secret the owner puts into the vault by hand, as CMS_USERS. */
export const ownerSecret = (shared: SharedOutputs, environment: Environment, name: string) => pulumi.interpolate`${shared.environments[environment].vaultUri}secrets/${name}`;

/** INFRA-2: an environment's resource group, network, Postgres flexible server and Container Apps environment. */
export function environmentBase(settings: Settings, environment: Environment, shared: SharedOutputs) {
  const name = (part: string) => `${settings.prefix}-${environment}-${part}`;
  const size = DATABASES[environment];
  const group = new resources.ResourceGroup(environment, { resourceGroupName: `${settings.prefix}-${environment}`, location: settings.location });
  const resourceGroupName = group.name;

  const vnet = new network.VirtualNetwork(`${environment}-network`, {
    resourceGroupName,
    virtualNetworkName: name("network"),
    addressSpace: { addressPrefixes: [NETWORKS[environment].space] },
  });
  const appsSubnet = new network.Subnet(`${environment}-apps`, {
    resourceGroupName,
    virtualNetworkName: vnet.name,
    subnetName: "apps",
    addressPrefix: NETWORKS[environment].apps,
    delegations: [{ name: "apps", serviceName: "Microsoft.App/environments" }],
  });
  const databaseSubnet = new network.Subnet(
    `${environment}-database`,
    {
      resourceGroupName,
      virtualNetworkName: vnet.name,
      subnetName: "database",
      addressPrefix: NETWORKS[environment].database,
      delegations: [{ name: "postgres", serviceName: "Microsoft.DBforPostgreSQL/flexibleServers" }],
    },
    { dependsOn: [appsSubnet] },
  );
  const zone = new privatedns.PrivateZone(`${environment}-database-zone`, {
    resourceGroupName,
    privateZoneName: `${settings.prefix}-${environment}.private.postgres.database.azure.com`,
    location: "global",
  });
  const zoneLink = new privatedns.VirtualNetworkLink(`${environment}-database-zone-link`, {
    resourceGroupName,
    privateZoneName: zone.name,
    virtualNetworkLinkName: name("network"),
    location: "global",
    virtualNetwork: { id: vnet.id },
    registrationEnabled: false,
  });

  const password = new random.RandomPassword(`${environment}-database-password`, { length: 32, special: false });
  const server = new dbforpostgresql.Server(
    `${environment}-database`,
    {
      resourceGroupName,
      serverName: name("db"),
      version: dbforpostgresql.PostgresMajorVersion.PostgresMajorVersion_17,
      sku: { name: size.sku, tier: dbforpostgresql.SkuTier.Burstable },
      storage: { storageSizeGB: size.storageGB, autoGrow: dbforpostgresql.StorageAutoGrow.Enabled },
      // Point-in-time restore to any second within the retention.
      backup: { backupRetentionDays: size.backupDays, geoRedundantBackup: dbforpostgresql.GeoRedundantBackup.Disabled },
      highAvailability: { mode: dbforpostgresql.PostgreSqlFlexibleServerHighAvailabilityMode.Disabled },
      administratorLogin: ADMIN,
      administratorLoginPassword: password.result,
      authConfig: { passwordAuth: dbforpostgresql.PasswordBasedAuth.Enabled, activeDirectoryAuth: dbforpostgresql.MicrosoftEntraAuth.Disabled },
      network: {
        delegatedSubnetResourceId: databaseSubnet.id,
        privateDnsZoneArmResourceId: zone.id,
        publicNetworkAccess: dbforpostgresql.ServerPublicNetworkAccessState.Disabled,
      },
    },
    { dependsOn: [zoneLink], protect: environment === "prod" },
  );
  // CMS migrations add pg_trgm (packages/core/src/migrate/plan.ts); Azure allows only the extensions listed here.
  new dbforpostgresql.Configuration(`${environment}-extensions`, {
    resourceGroupName,
    serverName: server.name,
    configurationName: "azure.extensions",
    value: "PG_TRGM",
    source: "user-override",
  });

  const serverUrl = pulumi.secret(pulumi.interpolate`postgres://${ADMIN}:${password.result}@${server.fullyQualifiedDomainName}:5432/`);
  const databaseUrl = (database: pulumi.Input<string>) => pulumi.secret(pulumi.interpolate`${serverUrl}${database}?sslmode=require`);

  const containerEnvironment = new app.ManagedEnvironment(`${environment}-apps`, {
    resourceGroupName,
    environmentName: name("apps"),
    vnetConfiguration: { infrastructureSubnetId: appsSubnet.id, internal: false },
    workloadProfiles: [{ name: "Consumption", workloadProfileType: "Consumption" }],
    appLogsConfiguration: {
      destination: "log-analytics",
      logAnalyticsConfiguration: { customerId: shared.logCustomerId, sharedKey: shared.logSharedKey },
    },
  });

  const previewSecret = new random.RandomPassword(`${environment}-preview-secret`, { length: 48, special: false });
  const preview = vaultSecret(`${environment}-preview-secret`, { shared, environment, value: previewSecret.result });

  // A deploy updates its apps' images and starts their steps in this group, and nowhere else.
  grant(`${environment}-deploy-group`, { role: "contributor", scope: group.id, principalId: shared.environments[environment].deployPrincipalId });

  return { group, resourceGroupName, vnet, server, password, serverUrl, databaseUrl, containerEnvironment, previewUrl: preview.url };
}

/** The settings every app of an environment shares: where its files are kept and the address each is read from. */
export function storeSettings(shared: SharedOutputs, environment: Environment): Record<string, pulumi.Input<string>> {
  const containers = shared.environments[environment].containers;
  return {
    CMS_BLOB_ACCOUNT_URL: shared.blobEndpoint,
    CMS_BLOB_MEDIA_CONTAINER: containers.media,
    CMS_BLOB_BUILD_CONTAINER: containers.build,
    CMS_BLOB_KEPT_CONTAINER: containers.kept,
    CMS_MEDIA_URL: pulumi.interpolate`${shared.blobEndpoint}${containers.media}`,
    CMS_STATIC_URL: pulumi.interpolate`${shared.blobEndpoint}${containers.build}`,
  };
}

/** The image a deploy runs: the stack's imageTag, which the deploy sets before it starts the steps. */
export const imageOf = (settings: Settings, shared: SharedOutputs) => pulumi.interpolate`${shared.registryServer}/${settings.app}:${settings.imageTag}`;

/** A deploy's steps, in the order it starts them, and the one-time backfill (M89's "cms media sizes"). */
export const STEPS = { upload: ["upload"], migrate: ["migrate"], "media-sizes": ["media", "sizes"] } as const satisfies Record<string, readonly string[]>;
export const steps = () => Object.fromEntries(Object.entries(STEPS).map(([key, value]) => [key, [...value]]));
