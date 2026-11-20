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
