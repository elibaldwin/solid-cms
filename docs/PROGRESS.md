# Progress

Updated at every verified chunk. A fresh session resumes from "Next step".

## Current milestone: M2 — Q2 (storage, references, fetching)

**Next step:** pick the query layer (Drizzle or Kysely; record it in DECISIONS), then design the storage model in `@cms/core`: the `entries` base table, per-type tables generated from config, JSONB block trees, and the `content_refs` index with real FKs. Add `type()` and the remaining field kinds (date, asset, link, ref with projection, token, blocks) to `packages/core/src/schema`. Replace `apps/reference/src/seed/pages.ts` with a seed script that writes to PGlite.

## Milestones

| # | Milestone | Status |
|---|---|---|
| M0 | Scaffolding & Solid 2.0 orientation | done |
| M1 | Q1 spike: config, registry, production rendering | done |
| M2 | Q2: storage, references, fetching | todo |
| M3 | Q3 spike: editor shell and client preview | todo |
| M4 | Migrations | todo |
| M5 | Styling & tokens | todo |
| M6 | Full editing | todo |
| M7 | Structured data UI & caching | todo |
| M8 | Extensibility | todo |
| M9 | Measurement & write-up | todo |
| M10 | Remaining SHOULD/COULD | todo |

## Requirements

Only requirements that have been started are listed. Everything else is todo.

| ID | Status | Check in `verify` |
|---|---|---|
| MODEL-1 | in progress | components and page types are declared in `cms.config.ts`; content types and tokens are not yet |
| MODEL-2 | in progress | component props: `packages/solid/src/component.types.tsx` (tsc). Query result inference is not started |
| MODEL-3 | in progress | text, richText, number, boolean, select, array, object, json exist with inference and defaults. No validation or storage mapping yet |
| RENDER-1 | done | `apps/reference/src/components/purity.test.ts` |
| RENDER-2 | done | `mode` is required by `component()` (tsc) |
| RENDER-3 | done | `apps/reference/e2e/bundle.prod.spec.ts` |
| RENDER-4 | done | `apps/reference/e2e/smoke.spec.ts` ("static children of an island stay server HTML") |
| RENDER-5 | done | `e2e/bundle.prod.spec.ts` snapshots, `e2e/published.spec.ts` |
| RENDER-6 | done for the current pages | console guard in `e2e/fixtures.ts`, dev and prod. Every new page must be added to `e2e/pages.ts` |
| RENDER-7 | done | `e2e/bundle.prod.spec.ts` |

## Known gaps carried forward

- No server-Postgres adapter yet (DECISIONS 0003).
- Preloads of chunks shared only by static components aren't pruned on pages that have islands (FINDINGS Q1).
- An island whose root nodes are all removed and re-created is untested (FINDINGS Q1).
- The reference app has 12 components but no header/footer from `siteSettings`, no refs and no query props yet (M2).
