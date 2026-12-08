# infra: the CMS on Azure, with Cloudflare in front

A first draft (v10's M90, INFRA-1 to INFRA-5), written and tested on one machine and **run against nothing**: no Pulumi CLI was installed, no account was signed in to, no state was stored, and no request went to Azure or Cloudflare. It is for the owner to read before setting up Azure's credentials. Its tests run the program on Pulumi's mocks (`bun run test` here; `check` runs them with the typecheck and lint).

## What it describes

One Pulumi project in TypeScript, on Azure's native provider and Cloudflare's, with four kinds of stack chosen by `cms:role`:

| Stack | What it makes |
|---|---|
| `shared` | A container registry (Basic); one Blob account with `media`, `build` and `kept` containers for each environment (M89's stores), and CORS for the sites' origins; a Log Analytics workspace; a Key Vault for each environment; for each environment an app identity and a deploy identity that GitHub's workflows sign in as (OIDC, the repository's environment of the same name). |
| `prod` | Its own network; its own Postgres flexible server (B2s, 2 burstable vCores, 14 days of point-in-time restore), reachable only from inside that network; the site on Container Apps; three steps as jobs (`upload`, `migrate`, `media-sizes`); Cloudflare's cache rules, tiered cache, serving stale, and a purge token for the zone alone. |
| `nonprod` | Its own network, never peered with prod's; one Postgres server (B1ms, 1 burstable vCore) with the `snapshot`, `dev` and `qa` databases and the branches'; dev and qa, scaling to zero. |
| `branch-<slug>` | Made by `scripts/branch.ts`: an app that scales to zero, in non-prod's environment, and steps that copy its database from `snapshot` as a template (`cms db:copy`) and drop it again (`cms db:drop`). |

Container Apps is the draft's choice for prod; App Service is the owner's open alternative. The app's definition is one component, `src/app.ts` (`CmsApp`): a change of platform rewrites that file with the same arguments.

| File | |
|---|---|
| `src/sizing.ts` | Every size and limit, each with the FINDINGS section it comes from |
| `src/connections.ts` | The connection check (INFRA-4) |
| `src/app.ts` | The app, its probes, scaling and steps |
| `src/shared.ts`, `src/environment.ts`, `src/prod.ts`, `src/nonprod.ts`, `src/branch.ts` | The stacks |
| `src/cloudflare.ts` | The edge |
| `src/index.ts`, `src/main.ts`, `Pulumi.yaml` | The program and its entry |
| `scripts/deploy.ts`, `scripts/branch.ts`, `scripts/azure.ts` | A deploy's steps and a branch's, on Pulumi's Automation API and the Azure CLI |
| `scripts/setup-once.sh` | The owner's one-time steps |
| `stacks/*.example.yaml` | Each stack's settings, with placeholders |

## Sizes, from what was measured (INFRA-4)

| What | Value | From |
|---|---|---|
| A replica | 1 vCPU, 2 GiB | FINDINGS' "v10 — M86", "Memory under load" and "What it comes to"; "v10 — M87", peak memory under overload: a process past its knee passes 1 GiB |
| Prod's replicas | at least 1, at most 8 | "v10 — M86", "What it comes to": 3x the newsletter's peak minute, with no CDN, at 1 vCPU kept under 70% |
| Scaling | a replica is added at 12 requests in hand each | M87's draw limit (4) and half its queue (16): "v10 — M87", "Calibration" |
| The draw limit | `CMS_DRAW_LIMIT` 4, `CMS_DRAW_QUEUE` 16, `CMS_DRAW_WAIT_MS` 500 | DECISIONS 0235 |
| Probes | startup and liveness on `/_cms/live`, readiness on `/_cms/ready`, port 3000 | ADMIT-3 (DECISIONS 0235), SHIP-1 |
| Stopping | `CMS_STOP_GRACE_MS` and `CMS_STOP_DRAIN_MS` 10 s; the platform waits 30 s | SHIP-2 (DECISIONS 0236) |
| Prod's database | B2s, 2 burstable vCores, 4 GiB | "v10 — M86", "The database": steady state and election night's sustained hours at 3x; the 937 MB copy fits its memory |
| Non-prod's database | B1ms, 1 burstable vCore | "v10 — M86", "The database": carries steady state |

**Connections.** A process opens its pool (`CMS_DB_POOL`, 10 by default), the page statement's pool (half of it) and one connection that listens for changes: 16 with the default, as M86's ramp saw. The program counts every process that may run at once on a server against its `max_connections`, with 15 kept back for Azure and an admin, and stops before anything is made when they don't fit:

- **Prod:** 8 replicas, 8 more while a deploy's new revision starts beside them, and one deploy step, each with a pool of 10: 17 × 16 = 272 of 414. Fits. B2s's 429 is Azure's documented default and was not read for M86: `setup-once.sh check` reads it from the server.
- **Non-prod:** B1ms allows 50, so 35. With M86's pool of 10, dev and qa during a deploy would need 64. The draft gives each non-prod process a pool of 2 (4 connections), which is plenty for a few readers. Dev, qa, one revision starting and one step make 16; that leaves room for 4 branches at once. The branch script refuses a fifth. Azure's documentation says its built-in pooler (PgBouncer) isn't offered on the burstable tier, which wasn't checked here; more branches need a larger tier (B2s: 429 connections, $0.068 an hour).

One deploy runs at a time in an environment (the workflows' concurrency group); the counts depend on it.

## Settings and secrets (INFRA-3)

Nothing in the code or the committed files names a real subscription, tenant, domain, zone, token, password or address. Each is a stack setting, kept in `infra/Pulumi.<stack>.yaml`, which git ignores. `stacks/*.example.yaml` shows each stack's settings with placeholders.

| Setting | Stacks | |
|---|---|---|
| `cms:role` | all | `shared`, `prod`, `nonprod` or `branch` |
| `cms:location` | all | The Azure region. Still open: the prices below were read for East US 2 |
| `cms:prefix` | all | A short lowercase name the resources' names start with |
| `cms:app` | all | The app in `apps/` the image carries; also its repository in the registry |
| `cms:imageTag` | all | The first image a stack runs; a deploy sets every later one |
| `cms:githubRepository` | shared | `owner/repository`, whose workflows sign in |
| `cms:origins` | shared | The sites' origins, for the Blob account's CORS |
| `cms:sharedStack` | prod, nonprod, branch | The shared stack's name |
| `cms:nonprodStack` | branch | Set by the branch script |
| `cms:branch` | branch | Set by the branch script |
| `cms:cloudflareZoneId` | prod | The zone the site is served through |
| `cms:env` | prod, nonprod | Plain settings an app needs of its own, as `CMS_PUBLIC_ORIGIN` |
| `azure-native:subscriptionId`, `azure-native:tenantId`, `azure-native:location` | all | Azure's provider |
| `cloudflare:apiToken` | prod | **Secret.** Cloudflare's provider; it needs to edit the zone's cache settings and to create API tokens |

What the stacks make that is secret, and where it goes:

- The database passwords and the preview secrets are generated (`random`), kept as Pulumi secrets, and written into the environment's Key Vault with the database addresses. The purge token goes there too.
- An app reads each one from the vault as its own identity when a revision starts (`DATABASE_URL`, `CMS_PREVIEW_SECRET`, `CMS_CLOUDFLARE_TOKEN`). Its plain settings hold none of them.
- The editors' accounts (`CMS_USERS`) are the one secret the owner writes: `setup-once.sh secrets` puts each environment's from a file kept outside the repository. Until then a revision doesn't start, because its secret is missing.
- Non-prod's identities can use only non-prod's vault and containers. Its network has no path to prod's: separate address spaces, no peering, and prod's server takes no public connections.

## State

The state would be kept in a Blob container (`azblob://state`) in a storage account of its own, versioned, with no account key. Each kind of stack encrypts its secrets with its own key in a Key Vault of its own (`azurekeyvault://…/keys/<shared|prod|nonprod>`), so non-prod's workflows can decrypt only non-prod's. `setup-once.sh state` makes both and prints the `pulumi login` and `pulumi stack init` commands.

## The owner's one-time steps

`scripts/setup-once.sh` holds them, for review. It has not been run.

1. **The subscription.** Made in the Azure portal, which needs the billing account. Then `az login` as its owner.
2. `setup-once.sh state`: the store for state and the keys for its secrets.
3. Fill in each stack's settings from `stacks/*.example.yaml`, and `pulumi up` on shared, then prod and nonprod. The owner runs these; the workflows don't change the stacks, except branch stacks.
4. `setup-once.sh trust`: GitHub's OIDC trust. It creates the repository's `prod` and `nonprod` environments and gives them their deploy identity's ids. Each deploy identity gets the state it reads; non-prod's also gets the branch stacks it writes.
5. `setup-once.sh secrets`: the editors' accounts.
6. `setup-once.sh check`: each server's `max_connections`, against what the connection check assumes.
7. After prod's first deploy, `setup-once.sh backfill`: M89's `cms media sizes`, once, for the images already there (about 9 minutes for 2,217 images, measured on this machine).

## A deploy

A workflow builds the image (`bun scripts/image.ts <app>`, SHIP-1), pushes it to the registry, then runs `bun infra/scripts/deploy.ts <stack> <image>`. For each app that does three things in order:

1. **upload:** `cms upload` puts the build's files in the `build` container (M89). Nothing is deleted, so pages an older revision draws keep their files.
2. **migrate:** `cms migrate` (SHIP-4). A new revision started early waits for it.
3. The new image on the app. Container Apps moves traffic once the new revision's readiness probe passes, and stops the old revision with SIGTERM.

Nothing a deploy runs purges Cloudflare (SHIP-5): the CMS purges on publish with the token.

## Branches

`bun infra/scripts/branch.ts up <branch> <image> <nonprod stack>` makes the branch's stack (`branch-<slug>`, with non-prod's settings), then copies `snapshot` into the branch's database and runs its migrations and its upload. `down <branch> <nonprod stack>` drops the database and removes the stack.

## Open

- **The region.** Prices were read for East US 2 only.
- **How `snapshot` is filled.** Non-prod has no path to prod's database, by design. A copy has to be dumped on prod's side and restored on non-prod's, by the owner or by a prod job writing where non-prod's identity may read. The media non-prod's pages name live in prod's container, so a copy of that is open too.
- **The site's hostname.** Its DNS record at Cloudflare, Container Apps' custom domain and its certificate aren't drawn.
- **Media and built files through Cloudflare.** Browsers read them from the Blob account's own address (`CMS_MEDIA_URL` and `CMS_STATIC_URL`), not through the CDN, so their egress is Azure's. A proxied hostname in front of the account would cache them at the edge; the address is a setting, so it changes no code.
- **The app's database user.** The draft connects as the server's admin; a role with only the site's database would be narrower.
- **The state container.** Non-prod's deploy identity may write it all (for branch stacks), so it could change prod's state file, though not read its secrets. An ABAC condition on the blob path would close that.
- **`Pulumi.yaml`'s runtime.** It says Node with Bun as the package manager. Whether Pulumi runs this ESM TypeScript entry as written is unchecked, as no CLI was installed.
