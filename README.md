# cms

A prototype code-first visual CMS on Solid 2.0, Bun and Postgres. The schema is TypeScript in each site's config. Content lives in Postgres, pages are rendered on the server with islands, and a visual editor edits them in place.

- [Architecture](docs/ARCHITECTURE.md): the packages, a request's path, the page statement, the editor and preview, the import.
- [Getting started](docs/GETTING-STARTED.md): a first site, from nothing to an editable page.
- [Reference](docs/REFERENCE.md): the config, the field kinds, the query language. [Plugins](docs/PLUGINS.md).
- [Progress](docs/PROGRESS.md), [decisions](docs/DECISIONS.md), [findings](docs/FINDINGS.md).

## Run it

```sh
bun install
bun run db:up      # Postgres in Docker, on port 54329
bun run demo       # the three demo sites and their editors
bun run verify     # the one gate: typecheck, lint, every test, every app's browser tests
```

Each app in `apps/` runs on its own with `bun run dev`. The editor is at `/admin` (admin/admin).

## Deploy it

Each app is a container image, built by one Dockerfile from what git holds: `bun scripts/image.ts <app>` (or `docker build --build-arg APP=<app> .`). Its first layer is Bun and the app's production dependencies, and changes only when the lockfile or a package.json does; the second is the built app, a few MB, and is all a deploy of new code sends. It runs as the `bun` user and serves on `PORT` (3000 by default). Nothing git ignores is in it: no `.env`, no `.data`, and so none of the usafacts fonts.

A deploy runs these steps, in this order:

1. **Build the image.** Where the built files are served from a store (below), `cms upload` puts the image's in it, adding and never deleting.
2. **Migrate:** `cms migrate` (the image's `bun run db:migrate`), as a step of its own with the new image, before any new process starts. It exits with an error when it fails, and the deploy stops there. A server never migrates its database: one whose database lacks a migration its build has answers `/_cms/ready` with 503, `reason: "behind"` and the migrations it lacks, draws no page, and starts by itself once they are applied.
3. **Start the new processes and stop the old.** The platform asks `/_cms/live` (alive while the process runs) and `/_cms/ready` (503 while starting, behind, stopping or full). On SIGTERM a process fails `/_cms/ready` at once, answers everything for a grace (`CMS_STOP_GRACE_MS`, 10 s), then draws no new page and exits once the pages in hand are done, or at a bound (`CMS_STOP_DRAIN_MS`, 10 s). A platform's own grace before it kills is set above the two together.
4. **Nothing is purged.** Pages a CDN holds stay valid across a deploy, since the built files they link to are kept, and each is drawn again as its lifetime ends. `cms purge --everything` is there for when every page must go.

Processes of a site run side by side on one database: a scheduled change is done by one of them, once, and a publish in any of them clears the page every one holds.

`infra/` describes all of this on Azure, with Cloudflare in front, in Pulumi: a first draft that has not been run against any account. Its README has the stacks, their settings, the owner's one-time steps and what is still open. `CMS_DB_POOL` sets how many database connections each process opens (10 by default), for when many processes share a small server.

### Files in Blob storage

Unset, a site keeps its uploads, their sizes and the copies it keeps of remote data in folders under `.data`, and serves them and its built files itself. Set, these move to Azure Blob storage, through `@cms/azure-blob` (a dependency of the app; core and the host take none):

- `CMS_BLOB_ACCOUNT_URL`: the account's address. In Azure the app signs in with its managed identity (`AZURE_CLIENT_ID` names a user-assigned one). Elsewhere `CMS_BLOB_CONNECTION_STRING` is used instead, as with Azurite, the local emulator `bun run db:up` starts on port 10009.
- The containers are `media`, `build` and `kept`, unless `CMS_BLOB_MEDIA_CONTAINER`, `CMS_BLOB_BUILD_CONTAINER` or `CMS_BLOB_KEPT_CONTAINER` name others. Every process of a site reads the same ones.
- `CMS_MEDIA_URL`: where readers get the media, the media container's public address or a CDN's in front of it. Pages and the editor link files there. An image's sizes are made when it is uploaded or imported; `cms media sizes` makes them once for the images held before (`--sample <n>` says first what all would take), and servers started after it link them there too. A crop, or a size not stored, is made by the server once and kept.
- `CMS_STATIC_URL`: where readers get the built files, the build container's public address or a CDN's. `cms upload` puts them there; the server puts its stylesheet there itself. Fonts and files served by the app's own routes stay the server's. The account lets pages on the site's origin read the containers (CORS).

### Writing a migration

During a deploy the old processes run on the migrated database until they stop, and a rollback runs the old image on it. So a migration works with the code before it:

- **Add, then fill, then remove.** A new field or table is added by one release, filled and used by the code of that release, and only a later release removes what the old code read.
- **Never rename in place.** Add the new name, copy, move the code to it, and remove the old name a release later.
- **A process whose build is behind the database starts.** It takes a database with migrations it doesn't know, which is what makes a rollback possible; one whose database lacks a migration it has waits.
