import * as app from "@pulumi/azure-native/app";
import * as pulumi from "@pulumi/pulumi";
import { ADMISSION, PROBES, REPLICA, SCALE_AT_REQUESTS, STOPPING } from "./sizing";

/**
 * The app's definition, in one file (INFRA-2): Container Apps is the draft's choice for prod and App Service the owner's
 * open alternative, so changing platform means writing this component again with the same arguments.
 */
export interface CmsAppArgs {
  /** The app's name in Azure (at most 32 characters); its steps' names start with it. */
  appName: string;
  resourceGroupName: pulumi.Input<string>;
  /** The Container Apps environment the app and its steps run in. */
  environmentId: pulumi.Input<string>;
  /** The managed identity it pulls its image, reads its secrets and writes to Blob storage as. */
  identity: { id: pulumi.Input<string>; clientId: pulumi.Input<string> };
  registryServer: pulumi.Input<string>;
  image: pulumi.Input<string>;
  replicas: { min: number; max: number };
  /** Each process's database pool (CMS_DB_POOL), from the connection check. */
  pool: number;
  /** Plain settings. */
  env: Record<string, pulumi.Input<string>>;
  /** Settings kept in Key Vault, by variable: the secret's address, read by the identity when a revision starts. */
  secrets: Record<string, pulumi.Input<string>>;
  /** One-off commands run in the same image and settings, started by a deploy or by hand: name to "cms" arguments. */
  steps?: Record<string, string[]>;
}

const secretName = (variable: string) => variable.toLowerCase().replace(/_/g, "-");
const stepName = (app: string, step: string) => `${app.slice(0, 31 - step.length).replace(/-+$/, "")}-${step}`;

export class CmsApp extends pulumi.ComponentResource {
  readonly app: app.ContainerApp;
  readonly steps: Record<string, app.Job>;
  readonly url: pulumi.Output<string>;
  readonly name: pulumi.Output<string>;

  constructor(name: string, args: CmsAppArgs, opts?: pulumi.ComponentResourceOptions) {
    super("cms:app:CmsApp", name, {}, opts);
    if (!/^[a-z][a-z0-9-]{0,30}[a-z0-9]$/.test(args.appName) || args.appName.includes("--")) throw new Error(`"${args.appName}" can't name a Container App: use up to 32 lowercase letters, digits and single dashes.`);
    const env = [
      ...Object.entries({
        AZURE_CLIENT_ID: args.identity.clientId,
        CMS_DB_POOL: String(args.pool),
        CMS_DRAW_LIMIT: String(ADMISSION.drawLimit),
        CMS_DRAW_QUEUE: String(ADMISSION.queue),
        CMS_DRAW_WAIT_MS: String(ADMISSION.waitMs),
        CMS_STOP_GRACE_MS: String(STOPPING.graceMs),
        CMS_STOP_DRAIN_MS: String(STOPPING.drainMs),
        ...args.env,
      }).map(([key, value]) => ({ name: key, value })),
      ...Object.keys(args.secrets).map((key) => ({ name: key, secretRef: secretName(key) })),
    ];
    const secrets = Object.entries(args.secrets).map(([key, keyVaultUrl]) => ({ name: secretName(key), keyVaultUrl, identity: args.identity.id }));
    const registries = [{ server: args.registryServer, identity: args.identity.id }];
    const identity = { type: app.ManagedServiceIdentityType.UserAssigned, userAssignedIdentities: [args.identity.id] };
    const resources = { cpu: REPLICA.cpu, memory: REPLICA.memory };
    // A deploy sets the image (scripts/deploy.ts); the stack's imageTag is only the first one, so a later run of the
    // stack never takes a deploy back.
    const child = { parent: this, ignoreChanges: ["template.containers[0].image"] };

    this.app = new app.ContainerApp(
      name,
      {
        resourceGroupName: args.resourceGroupName,
        containerAppName: args.appName,
        environmentId: args.environmentId,
        identity,
        configuration: {
          activeRevisionsMode: app.ActiveRevisionsMode.Single,
          ingress: { external: true, targetPort: PROBES.port, transport: app.IngressTransportMethod.Auto, allowInsecure: false },
          registries,
          secrets,
        },
        template: {
          terminationGracePeriodSeconds: STOPPING.terminationSeconds,
          containers: [
            {
              name: "site",
              image: args.image,
              resources,
              env,
              probes: [
                // ADMIT-3: alive while it runs; ready once it can draw, and not while it is stopping or behind a migration.
                { type: app.Type.Startup, httpGet: { path: PROBES.live, port: PROBES.port }, periodSeconds: 1, failureThreshold: 30 },
                { type: app.Type.Liveness, httpGet: { path: PROBES.live, port: PROBES.port }, periodSeconds: 10, failureThreshold: 3 },
                { type: app.Type.Readiness, httpGet: { path: PROBES.ready, port: PROBES.port }, periodSeconds: 5, failureThreshold: 2, successThreshold: 1 },
              ],
            },
          ],
          scale: {
            minReplicas: args.replicas.min,
            maxReplicas: args.replicas.max,
            rules: [{ name: "requests-in-hand", http: { metadata: { concurrentRequests: String(SCALE_AT_REQUESTS) } } }],
          },
        },
      },
      child,
    );

    this.steps = Object.fromEntries(
      Object.entries(args.steps ?? {}).map(([step, command]) => [
        step,
        new app.Job(
          `${name}-${step}`,
          {
            resourceGroupName: args.resourceGroupName,
            jobName: stepName(args.appName, step),
            environmentId: args.environmentId,
            identity,
            configuration: {
              triggerType: app.TriggerType.Manual,
              replicaTimeout: 3600,
              replicaRetryLimit: 0,
              manualTriggerConfig: { parallelism: 1, replicaCompletionCount: 1 },
              registries,
              secrets,
            },
            template: { containers: [{ name: step, image: args.image, command: ["cms", ...command], resources, env }] },
          },
          child,
        ),
      ]),
    );

    this.name = this.app.name;
    this.url = pulumi.interpolate`https://${this.app.latestRevisionFqdn}`;
    this.registerOutputs({ name: this.name, url: this.url });
  }
}
