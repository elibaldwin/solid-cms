/* oxlint-disable typescript/no-explicit-any -- Pulumi's mocks hand over each resource's inputs as untyped JSON. */
import * as pulumi from "@pulumi/pulumi";
import { beforeAll, describe, expect, test } from "vitest";

// INFRA-5: the program on Pulumi's mocks. No CLI, no state, no request to Azure or Cloudflare.
const SECRET_SIG = "4dabf18193072939515e22adb298388d";
const SECRET_VALUE = "1b47061264138c4ac30d75fd1eb44270";
const secretOf = (value: string) => ({ [SECRET_SIG]: SECRET_VALUE, value });
const MOCK_SECRET = /mock-secret|mock-token|mock-log-key/;

interface Made {
  stack: string;
  type: string;
  name: string;
  inputs: Record<string, any>;
}
const made: Made[] = [];
let stack = "";

await pulumi.runtime.setMocks(
  {
    newResource(args) {
      made.push({ stack, type: args.type, name: args.name, inputs: args.inputs });
      const extra: Record<string, unknown> = {};
      if (args.type === "random:index/randomPassword:RandomPassword") extra.result = secretOf(`mock-secret-${args.name}`);
      if (args.type.endsWith("UserAssignedIdentity")) Object.assign(extra, { clientId: `client-${args.name}`, principalId: `principal-${args.name}` });
      if (args.type.endsWith("keyvault:Vault")) extra.properties = { ...args.inputs.properties, vaultUri: `https://${args.name}.vault.example/` };
      if (args.type.endsWith("StorageAccount")) extra.primaryEndpoints = { blob: "https://files.blob.example/" };
      if (args.type.endsWith("Registry")) extra.loginServer = "registry.example";
      if (args.type.endsWith("dbforpostgresql:Server")) extra.fullyQualifiedDomainName = `${args.name}.postgres.example`;
      if (args.type.endsWith("ContainerApp")) extra.latestRevisionFqdn = `${args.inputs.containerAppName}.apps.example`;
      if (args.type.endsWith("Workspace")) extra.customerId = "logs-customer";
      if (args.type === "cloudflare:index/apiToken:ApiToken") extra.value = secretOf("mock-token");
      return { id: `${args.name}-id`, state: { ...args.inputs, name: args.inputs.containerAppName ?? args.inputs.jobName ?? args.inputs.databaseName ?? args.name, ...extra } };
    },
    call(args) {
      if (args.token.endsWith("getClientConfig")) return { tenantId: "tenant-placeholder", subscriptionId: "subscription-placeholder", clientId: "c", objectId: "o" };
      if (args.token.endsWith("getSharedKeys")) return { primarySharedKey: "mock-log-key" };
      if (args.token.includes("getApiTokenPermissionGroupsList")) return { results: [{ id: "purge-permission", name: "Cache Purge" }] };
      return {};
    },
  },
  "cms",
  "test",
  false,
);

/** Waits until the program has registered everything it is going to. */
async function settle() {
  let seen = -1;
  for (let quiet = 0; quiet < 10; ) {
    await new Promise((resolve) => setTimeout(resolve, 10));
    quiet = made.length === seen ? quiet + 1 : 0;
    seen = made.length;
  }
}
const value = (output: pulumi.Input<string>) => new Promise<string>((resolve) => pulumi.output(output).apply(resolve));
const of = (name: string, type?: string) => made.filter((each) => each.stack === name && (!type || each.type.endsWith(type)));
const one = (name: string, type: string, logical?: string) => {
  const found = of(name, type).filter((each) => !logical || each.name === logical);
  expect(found, `${name}: ${type} ${logical ?? ""}`).toHaveLength(1);
  return found[0]!;
};
/** Inputs with secrets left out, as text: what a plain-text value would show up in. */
const plain = (inputs: unknown): string =>
  JSON.stringify(inputs, (_, each) => (each && typeof each === "object" && SECRET_SIG in each ? "[secret]" : each));
const counts = (name: string) => {
  const byType: Record<string, number> = {};
  for (const each of of(name)) byType[each.type] = (byType[each.type] ?? 0) + 1;
  return byType;
};
const envOf = (resource: Made) => Object.fromEntries((resource.inputs.template.containers[0].env as { name: string; value?: string; secretRef?: string }[]).map((each) => [each.name, each.value ?? `secret:${each.secretRef}`]));

const base = { location: "region-placeholder", prefix: "cms", app: "site", imageTag: "abc123" };
const sharedFake = {
  resourceGroupName: "shared-group",
  location: "region-placeholder",
  registryServer: "registry.example",
  blobEndpoint: "https://files.blob.example/",
  logCustomerId: "logs-customer",
  logSharedKey: pulumi.secret("mock-log-key"),
  environments: Object.fromEntries(
    (["prod", "nonprod"] as const).map((environment) => [
      environment,
      {
        vaultName: `${environment}-vault`,
        vaultUri: `https://${environment}-vault.vault.example/`,
        app: { id: `${environment}-app-id`, clientId: `client-${environment}-app`, principalId: `principal-${environment}-app` },
        deployPrincipalId: `principal-${environment}-deploy`,
        containers: { media: `${environment}-media`, build: `${environment}-build`, kept: `${environment}-kept` },
      },
    ]),
  ) as any,
};

let outputs: Record<string, any> = {};

beforeAll(async () => {
  const { sharedStack } = await import("./shared");
  const { prodStack } = await import("./prod");
  const { nonprodStack } = await import("./nonprod");
  const { branchStack } = await import("./branch");
  stack = "shared";
  outputs.shared = sharedStack({ ...base, role: "shared", githubRepository: "owner/repository", origins: ["https://site.example", "https://dev.site.example"] });
  await settle();
  stack = "prod";
  outputs.prod = prodStack({ ...base, role: "prod", cloudflareZoneId: "zone-placeholder", env: { CMS_PUBLIC_ORIGIN: "https://site.example" } }, sharedFake);
  await settle();
  stack = "nonprod";
  outputs.nonprod = nonprodStack({ ...base, role: "nonprod" }, sharedFake);
  await settle();
  stack = "branch";
  outputs.branch = branchStack({ ...base, role: "branch", branch: "feature/Faster Pages" }, sharedFake, {
    resourceGroupName: "cms-nonprod",
    environmentId: "nonprod-apps-id",
    previewUrl: "https://nonprod-vault.vault.example/secrets/nonprod-preview-secret",
    serverUrl: pulumi.secret("postgres://cmsadmin:mock-secret-nonprod@nonprod-database.postgres.example:5432/"),
  });
  await settle();
});

describe("INFRA-2 and INFRA-5", () => {
  test("each stack's resources", () => {
    // Printed into FINDINGS' table of resources and costs.
    expect(counts("shared")).toMatchSnapshot();
    expect(counts("prod")).toMatchSnapshot();
    expect(counts("nonprod")).toMatchSnapshot();
    expect(counts("branch")).toMatchSnapshot();
  });

  test("shared: the Blob account takes the sites' origins for CORS and no account key, and keeps its copies private", () => {
    const cors = one("shared", "BlobServiceProperties").inputs.cors.corsRules[0];
    expect(cors.allowedOrigins).toEqual(["https://site.example", "https://dev.site.example"]);
    expect(cors.allowedMethods).toEqual(["GET", "HEAD", "OPTIONS"]);
    expect(one("shared", "StorageAccount").inputs).toMatchObject({ allowSharedKeyAccess: false, minimumTlsVersion: "TLS1_2" });
    const access = Object.fromEntries(of("shared", "BlobContainer").map((each) => [each.inputs.containerName, each.inputs.publicAccess]));
    expect(access).toEqual({ "prod-media": "Blob", "prod-build": "Blob", "prod-kept": "None", "nonprod-media": "Blob", "nonprod-build": "Blob", "nonprod-kept": "None" });
    expect(of("shared", "FederatedIdentityCredential").map((each) => each.inputs.subject).sort()).toEqual(["repo:owner/repository:environment:nonprod", "repo:owner/repository:environment:prod"]);
  });

  test("INFRA-3: nothing non-prod runs as is given anything of prod's", () => {
    const grants = of("shared", "RoleAssignment");
    const nonprod = grants.filter((each) => String(each.inputs.principalId).includes("nonprod"));
    expect(nonprod.length).toBeGreaterThan(0);
    for (const grant of nonprod) expect(grant.inputs.scope).not.toMatch(/(?<!non)prod/);
    expect(grants.filter((each) => /(?<!non)prod-(vault|media|build|kept)/.test(each.inputs.scope)).every((each) => /(?<!non)prod-app/.test(each.inputs.principalId))).toBe(true);
  });

  test("prod: its own server with point-in-time restore, reachable only inside prod's network", () => {
    const server = one("prod", "dbforpostgresql:Server").inputs;
    expect(server).toMatchObject({ version: "17", sku: { name: "Standard_B2s", tier: "Burstable" }, backup: { backupRetentionDays: 14 } });
    expect(server.network).toEqual({ delegatedSubnetResourceId: "prod-database-id", privateDnsZoneArmResourceId: "prod-database-zone-id", publicNetworkAccess: "Disabled" });
    expect(one("prod", "VirtualNetworkLink").inputs.virtualNetwork).toEqual({ id: "prod-network-id" });
  });

  test("prod: replicas of 1 vCPU and 2 GiB, at least one, scaled on requests in hand, ADMIT-3's probes and M87's limits", () => {
    const site = one("prod", "ContainerApp");
    const container = site.inputs.template.containers[0];
    expect(container.resources).toEqual({ cpu: 1, memory: "2Gi" });
    expect(site.inputs.template.scale).toEqual({ minReplicas: 1, maxReplicas: 8, rules: [{ name: "requests-in-hand", http: { metadata: { concurrentRequests: "12" } } }] });
    expect(container.probes.map((probe: any) => [probe.type, probe.httpGet.path, probe.httpGet.port])).toEqual([
      ["Startup", "/_cms/live", 3000],
      ["Liveness", "/_cms/live", 3000],
      ["Readiness", "/_cms/ready", 3000],
    ]);
    expect(site.inputs.template.terminationGracePeriodSeconds).toBeGreaterThan(20);
    expect(site.inputs.configuration.ingress).toMatchObject({ external: true, targetPort: 3000, allowInsecure: false });
    expect(envOf(site)).toMatchObject({
      CMS_DRAW_LIMIT: "4",
      CMS_DRAW_QUEUE: "16",
      CMS_DRAW_WAIT_MS: "500",
      CMS_STOP_GRACE_MS: "10000",
      CMS_STOP_DRAIN_MS: "10000",
      CMS_DB_POOL: "10",
      CMS_PUBLIC_ORIGIN: "https://site.example",
    });
  });

  test("prod: M89's three addresses and stores, and the deploy's steps and the backfill as jobs in the same image", () => {
    const site = one("prod", "ContainerApp");
    expect(envOf(site)).toMatchObject({
      CMS_BLOB_ACCOUNT_URL: "https://files.blob.example/",
      AZURE_CLIENT_ID: "client-prod-app",
      CMS_MEDIA_URL: "https://files.blob.example/prod-media",
      CMS_STATIC_URL: "https://files.blob.example/prod-build",
      CMS_BLOB_MEDIA_CONTAINER: "prod-media",
      CMS_BLOB_BUILD_CONTAINER: "prod-build",
      CMS_BLOB_KEPT_CONTAINER: "prod-kept",
    });
    const jobs = Object.fromEntries(of("prod", "app:Job").map((job) => [job.inputs.jobName, job.inputs.template.containers[0]]));
    expect(Object.fromEntries(Object.entries(jobs).map(([name, container]: [string, any]) => [name, container.command]))).toEqual({
      "cms-site-upload": ["cms", "upload"],
      "cms-site-migrate": ["cms", "migrate"],
      "cms-site-media-sizes": ["cms", "media", "sizes"],
    });
    for (const container of Object.values(jobs) as any[]) expect(container.image).toBe("registry.example/site:abc123");
    expect(of("prod", "app:Job").every((job) => job.inputs.configuration.triggerType === "Manual")).toBe(true);
  });

  test("prod: Cloudflare caches as the origin says, serves stale, skips the editor, and its purge token reaches one zone", () => {
    expect(one("prod", "TieredCache").inputs).toEqual({ zoneId: "zone-placeholder", value: "on" });
    const rules = one("prod", "Ruleset").inputs;
    expect(rules.phase).toBe("http_request_cache_settings");
    expect(rules.rules[0].actionParameters).toMatchObject({ cache: true, originCacheControl: true, edgeTtl: { mode: "respect_origin" }, serveStale: { disableStaleWhileUpdating: false } });
    expect(rules.rules[1]).toMatchObject({ actionParameters: { cache: false } });
    expect(rules.rules[1].expression).toContain('"/admin"');
    const policy = one("prod", "ApiToken").inputs.policies[0];
    expect(policy.permissionGroups).toEqual([{ id: "purge-permission" }]);
    expect(JSON.parse(policy.resources)).toEqual({ "com.cloudflare.api.account.zone.zone-placeholder": "*" });
  });

  test("INFRA-4: each server's connections fit replicas × each process's pool", async () => {
    const { checkConnections, nonprodBudget, prodBudget, requireConnections } = await import("./connections");
    expect(outputs.prod.connections).toBe("8 × 16 (the site's replicas) + 8 × 16 (a new revision's, beside them during a deploy) + 1 × 16 (a deploy step) = 272 connections, of the 414 the server allows.");
    expect(outputs.nonprod.branchLimit).toBe(4);
    expect(checkConnections(nonprodBudget(4, 2))).toMatchObject({ needed: 32, available: 35, fits: true });
    // With M86's pool of 10, non-prod's B1ms couldn't take dev and qa during a deploy.
    expect(checkConnections(nonprodBudget(0, 10)).fits).toBe(false);
    expect(() => requireConnections("Prod's database", prodBudget(14, 10))).toThrow("Use a smaller CMS_DB_POOL, fewer replicas, or a tier with more connections.");
  });

  test("non-prod: one smaller server for the snapshot, dev, qa and branches, its own network, and dev and qa scaling to zero", () => {
    const server = one("nonprod", "dbforpostgresql:Server").inputs;
    expect(server.sku).toEqual({ name: "Standard_B1ms", tier: "Burstable" });
    expect(server.network.delegatedSubnetResourceId).toBe("nonprod-database-id");
    expect(of("nonprod", "dbforpostgresql:Database").map((each) => each.inputs.databaseName).sort()).toEqual(["dev", "qa", "snapshot"]);
    for (const site of of("nonprod", "ContainerApp")) {
      expect(site.inputs.template.scale).toMatchObject({ minReplicas: 0, maxReplicas: 1 });
      expect(envOf(site).CMS_DB_POOL).toBe("2");
    }
  });

  test("INFRA-3: no path from non-prod to prod's database: separate address spaces, no peering, and no prod secret or address", async () => {
    const { NETWORKS } = await import("./environment");
    expect(one("prod", "VirtualNetwork").inputs.addressSpace.addressPrefixes).toEqual([NETWORKS.prod.space]);
    expect(one("nonprod", "VirtualNetwork").inputs.addressSpace.addressPrefixes).toEqual([NETWORKS.nonprod.space]);
    expect(NETWORKS.prod.space.split(".").slice(0, 2)).not.toEqual(NETWORKS.nonprod.space.split(".").slice(0, 2));
    expect(made.filter((each) => /Peering/i.test(each.type))).toEqual([]);
    expect(one("nonprod", "VirtualNetworkLink").inputs.virtualNetwork).toEqual({ id: "nonprod-network-id" });
    for (const each of [...of("nonprod"), ...of("branch")]) expect(plain(each.inputs), `${each.type} ${each.name}`).not.toMatch(/(?<!non)prod/);
  });

  test("a branch: an app that scales to zero, a database copied from the snapshot as a template, and dropped by name", async () => {
    const { branchDatabase, branchSlug } = await import("./branch");
    const site = one("branch", "ContainerApp");
    expect(site.inputs.template.scale).toMatchObject({ minReplicas: 0, maxReplicas: 1 });
    expect(site.inputs.containerAppName.length).toBeLessThanOrEqual(32);
    const database = branchDatabase("feature/Faster Pages");
    expect(outputs.branch.database).toBe(database);
    const commands = Object.fromEntries(of("branch", "app:Job").map((job) => [job.inputs.jobName.replace(`${site.inputs.containerAppName}-`, ""), job.inputs.template.containers[0].command]));
    expect(commands).toEqual({
      "db-copy": ["cms", "db:copy", "--from", "snapshot"],
      migrate: ["cms", "migrate"],
      upload: ["cms", "upload"],
      "db-drop": ["cms", "db:drop", "--confirm", database],
    });
    expect(of("branch", "app:Job").every((job) => job.inputs.jobName.length <= 32)).toBe(true);
    expect(branchSlug("feature/Faster Pages")).not.toBe(branchSlug("feature/faster-pages"));
    expect(branchSlug("feature/Faster Pages")).toMatch(/^[a-z0-9-]+$/);
  });

  test("INFRA-3: no secret in plain text: every password, key and token goes in as a secret, and the apps read theirs from Key Vault", async () => {
    for (const each of made) expect(plain(each.inputs), `${each.stack}: ${each.type} ${each.name}`).not.toMatch(MOCK_SECRET);
    for (const each of made.filter((resource) => /ContainerApp$|app:Job$/.test(resource.type))) {
      for (const secret of each.inputs.configuration.secrets) {
        expect(secret.keyVaultUrl, each.name).toMatch(/^https:\/\/[a-z]+-vault\.vault\.example\/secrets\//);
        expect(secret.value).toBeUndefined();
      }
      const env = envOf(each);
      expect(env.DATABASE_URL).toBe("secret:database-url");
      expect(env.CMS_PREVIEW_SECRET).toBe("secret:cms-preview-secret");
      expect(env.CMS_USERS).toBe("secret:cms-users");
    }
    expect(envOf(one("prod", "ContainerApp")).CMS_CLOUDFLARE_TOKEN).toBe("secret:cms-cloudflare-token");
    for (const each of of("nonprod", "keyvault:Secret")) expect(each.inputs.vaultName).toBe("nonprod-vault");
    expect(await pulumi.isSecret(pulumi.output(outputs.prod.databaseUrl))).toBe(true);
    expect(await pulumi.isSecret(pulumi.output(outputs.prod.purgeToken))).toBe(true);
    expect(await pulumi.isSecret(pulumi.output(outputs.nonprod.serverUrl))).toBe(true);
    expect(await pulumi.isSecret(outputs.shared.logSharedKey)).toBe(true);
    expect(await value(outputs.prod.databaseUrl)).toBe("postgres://cmsadmin:mock-secret-prod-database-password@prod-database.postgres.example:5432/site?sslmode=require");
  });
});
