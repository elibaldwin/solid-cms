import * as containerregistry from "@pulumi/azure-native/containerregistry";
import * as keyvault from "@pulumi/azure-native/keyvault";
import * as managedidentity from "@pulumi/azure-native/managedidentity";
import * as operationalinsights from "@pulumi/azure-native/operationalinsights";
import * as resources from "@pulumi/azure-native/resources";
import * as storage from "@pulumi/azure-native/storage";
import * as authorization from "@pulumi/azure-native/authorization";
import * as pulumi from "@pulumi/pulumi";
import { grant } from "./roles";
import { required, type Settings } from "./settings";
import { LOG_DAYS } from "./sizing";

export const ENVIRONMENTS = ["prod", "nonprod"] as const;
export type Environment = (typeof ENVIRONMENTS)[number];
/** M89's three stores: media, the built files and the kept copies. Media and built files are read by browsers. */
export const STORES = { media: storage.PublicAccess.Blob, build: storage.PublicAccess.Blob, kept: storage.PublicAccess.None } as const;
export type Store = keyof typeof STORES;

export interface Identity {
  id: pulumi.Output<string>;
  clientId: pulumi.Output<string>;
  principalId: pulumi.Output<string>;
}

/** What the environments' stacks take from the shared one. */
export interface SharedOutputs {
  location: pulumi.Input<string>;
  registryServer: pulumi.Input<string>;
  blobEndpoint: pulumi.Input<string>;
  logCustomerId: pulumi.Input<string>;
  logSharedKey: pulumi.Input<string>;
  resourceGroupName: pulumi.Input<string>;
  /** By environment: its Key Vault, its app's identity, its deploy's identity and its containers. */
  environments: Record<Environment, SharedEnvironment>;
}

export interface SharedEnvironment {
  vaultName: pulumi.Input<string>;
  vaultUri: pulumi.Input<string>;
  app: { id: pulumi.Input<string>; clientId: pulumi.Input<string>; principalId: pulumi.Input<string> };
  deployPrincipalId: pulumi.Input<string>;
  containers: Record<Store, pulumi.Input<string>>;
}

/**
 * INFRA-2's shared resources: the registry, the Blob account, logs, a Key Vault and two identities for each environment
 * (its app's and its deploy's, which GitHub signs in as). Each environment has its own vault and containers, and its
 * identities are given only those, so nothing non-prod runs as can read prod's secrets (INFRA-3).
 */
export function sharedStack(settings: Settings) {
  const name = (part: string) => `${settings.prefix}-${part}`;
  const compact = (part: string) => `${settings.prefix}${part}`.replace(/[^a-z0-9]/g, "").slice(0, 24);
  const client = authorization.getClientConfigOutput();
  const group = new resources.ResourceGroup("shared", { resourceGroupName: name("shared"), location: settings.location });
  const resourceGroupName = group.name;

  const logs = new operationalinsights.Workspace("logs", {
    resourceGroupName,
    workspaceName: name("logs"),
    sku: { name: operationalinsights.WorkspaceSkuNameEnum.PerGB2018 },
    retentionInDays: LOG_DAYS,
  });
  const logKeys = operationalinsights.getSharedKeysOutput({ resourceGroupName, workspaceName: logs.name });

  const registry = new containerregistry.Registry("registry", {
    resourceGroupName,
    registryName: compact("registry"),
    sku: { name: containerregistry.SkuName.Basic },
    adminUserEnabled: false,
  });

  const account = new storage.StorageAccount("files", {
    resourceGroupName,
    accountName: compact("files"),
    kind: storage.Kind.StorageV2,
    sku: { name: storage.SkuName.Standard_LRS },
    accessTier: storage.AccessTier.Hot,
    minimumTlsVersion: storage.MinimumTlsVersion.TLS1_2,
    enableHttpsTrafficOnly: true,
    allowBlobPublicAccess: true,
    // Every writer signs in with a managed identity; no account key is handed out.
    allowSharedKeyAccess: false,
  });
  // The site's pages load built scripts, styles and fonts from the account (M89's CMS_STATIC_URL), which a browser
  // checks with CORS.
  new storage.BlobServiceProperties("files-cors", {
    resourceGroupName,
    accountName: account.name,
    blobServicesName: "default",
    cors: {
      corsRules: [
        {
          allowedOrigins: required(settings, "origins"),
          allowedMethods: ["GET", "HEAD", "OPTIONS"],
          allowedHeaders: ["*"],
          exposedHeaders: ["*"],
          maxAgeInSeconds: 86400,
        },
      ],
    },
  });

  const githubRepository = required(settings, "githubRepository");
  const deployClientIds: Partial<Record<Environment, pulumi.Output<string>>> = {};
  const environments = Object.fromEntries(
    ENVIRONMENTS.map((environment) => {
      const containers = Object.fromEntries(
        (Object.keys(STORES) as Store[]).map((store) => {
          const container = new storage.BlobContainer(`${environment}-${store}`, {
            resourceGroupName,
            accountName: account.name,
            containerName: `${environment}-${store}`,
            publicAccess: STORES[store],
          });
          return [store, container] as const;
        }),
      ) as Record<Store, storage.BlobContainer>;

      const vault = new keyvault.Vault(`${environment}-vault`, {
        resourceGroupName,
        vaultName: compact(`${environment}vault`),
        properties: {
          tenantId: client.tenantId,
          sku: { family: keyvault.SkuFamily.A, name: keyvault.SkuName.Standard },
          enableRbacAuthorization: true,
          enableSoftDelete: true,
          softDeleteRetentionInDays: 30,
          enablePurgeProtection: environment === "prod" ? true : undefined,
        },
      });

      const appIdentity = new managedidentity.UserAssignedIdentity(`${environment}-app`, { resourceGroupName, resourceName: name(`${environment}-app`) });
      const deployIdentity = new managedidentity.UserAssignedIdentity(`${environment}-deploy`, { resourceGroupName, resourceName: name(`${environment}-deploy`) });
      // GitHub's sign-in: a workflow job in the repository's environment of the same name, and no other, is this identity.
      new managedidentity.FederatedIdentityCredential(`${environment}-github`, {
        resourceGroupName,
        resourceName: deployIdentity.name,
        federatedIdentityCredentialResourceName: "github",
        issuer: "https://token.actions.githubusercontent.com",
        audiences: ["api://AzureADTokenExchange"],
        subject: `repo:${githubRepository}:environment:${environment}`,
      });

      deployClientIds[environment] = deployIdentity.clientId;
      grant(`${environment}-app-pull`, { role: "acrPull", scope: registry.id, principalId: appIdentity.principalId });
      grant(`${environment}-app-secrets`, { role: "keyVaultSecretsUser", scope: vault.id, principalId: appIdentity.principalId });
      for (const store of Object.keys(STORES) as Store[]) {
        grant(`${environment}-app-${store}`, { role: "blobDataContributor", scope: containers[store].id, principalId: appIdentity.principalId });
      }
      grant(`${environment}-deploy-push`, { role: "acrPush", scope: registry.id, principalId: deployIdentity.principalId });
      if (environment === "nonprod") {
        // A branch's stack writes its database's address into non-prod's vault, which Azure takes as a change to the vault.
        grant(`${environment}-deploy-vault`, { role: "contributor", scope: vault.id, principalId: deployIdentity.principalId });
      }

      return [
        environment,
        {
          vaultName: vault.name,
          vaultUri: vault.properties.apply((properties) => properties.vaultUri ?? ""),
          app: { id: appIdentity.id, clientId: appIdentity.clientId, principalId: appIdentity.principalId },
          deployPrincipalId: deployIdentity.principalId,
          containers: Object.fromEntries((Object.keys(STORES) as Store[]).map((store) => [store, containers[store].name])) as Record<Store, pulumi.Output<string>>,
        } satisfies SharedEnvironment,
      ];
    }),
  ) as unknown as Record<Environment, SharedEnvironment>;

  const outputs: SharedOutputs & { deployClientIds: Record<Environment, pulumi.Output<string>> } = {
    resourceGroupName,
    location: group.location,
    registryServer: registry.loginServer,
    blobEndpoint: account.primaryEndpoints.apply((endpoints) => endpoints.blob),
    logCustomerId: logs.customerId,
    logSharedKey: pulumi.secret(logKeys.apply((keys) => keys.primarySharedKey ?? "")),
    environments,
    deployClientIds: deployClientIds as Record<Environment, pulumi.Output<string>>,
  };
  return outputs;
}
