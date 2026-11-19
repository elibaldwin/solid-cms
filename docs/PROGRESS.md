# Progress

Updated at every verified chunk. A fresh session resumes from "Next step".

## Current milestone: M4 — Migrations

**Next step:** build M4 in this order. Tick items off here as they land.

1. **Config snapshot.** Besides the Drizzle snapshot, record a snapshot of the config itself (types and fields with kinds, components with versions and prop kinds). Renames and destructive changes are detected by diffing config snapshots, not SQL.
2. **Version history** (`cms_versions`: entry id, number, stored data, the schema version it was written under), written on publish. MIGRATE-5 and DATA-6 both need it.
3. **CLI** in `@cms/core` (`cms migrate:generate`, `cms migrate`, `cms migrate status`, `cms check`), run with Bun. `generate` writes `migrations/NNNN_name.ts` (SQL statements plus an optional TypeScript `transform(tx)`) and the new snapshot. `migrate` applies each pending file in one transaction and records it in `cms_migrations`.
4. **Renames** (`renamedFrom` on fields and types): rename in the previous Drizzle snapshot before diffing so drizzle-kit sees no drop, emit `ALTER ... RENAME`, and rewrite `cms_refs.site`/`path` and `cms_entries.type`.
5. **Destructive changes** (drop, narrowing type change) refuse to generate without an explicit acknowledgement, and need a transform when rows would fail.
6. **Block content**: component `version` + `migrations`, `renamedFrom`, removal strategy, tightened slots; `cms migrate` rewrites stored block trees in every stage and rebuilds `cms_refs`. Old versions migrate on read or restore; a restore that can't validate is refused with a report.
7. **Token renames** (needs a minimal token registry in config; full tokens are M5).
8. **`cms check`** over every entry, block and version; dev startup fails fast when the database and config disagree (and replaces the `globalThis` cache note below).
9. **MIGRATE-8 scenario** in `verify`: seed, then the eight changes one by one with `cms migrate` and `cms check` after each, and an old version restored at the end.

## Milestones

| # | Milestone | Status |
|---|---|---|
| M0 | Scaffolding & Solid 2.0 orientation | done |
| M1 | Q1 spike: config, registry, production rendering | done |
| M2 | Q2: storage, references, fetching | done |
| M3 | Q3 spike: editor shell and client preview | done |
| M4 | Migrations | todo |
| M5 | Styling & tokens | todo |
| M6 | Full editing | todo |
| M7 | Structured data UI & caching | todo |
| M8 | Extensibility | todo |
| M9 | Measurement & write-up | todo |
| M10 | Remaining SHOULD/COULD | todo |

## Requirements

Only requirements that have been started are listed. Everything else is todo. Core checks live under `packages/core/src`, app checks under `apps/reference`.

| ID | Status | Check in `verify` |
|---|---|---|
| MODEL-1 | in progress | types, page types and components are declared in `cms.config.ts`. Tokens are M5. The editor has no schema screens, but nothing asserts that yet |
| MODEL-2 | done | `packages/solid/src/component.types.tsx` and `schema/projection.types.ts` (tsc) |
| MODEL-3 | in progress | every field kind exists with validation and a storage mapping. Default editor inputs are M6, migration behavior M4. Polymorphic references aren't built |
| MODEL-4 | in progress | server side done: `storage/store.test.ts` ("MODEL-4"). The editor half is M6 |
| MODEL-5 | in progress | server validation of allowed components and slot limits: `storage/store.test.ts`. Editor enforcement is M6 |
| DATA-1 | done | `storage/store.test.ts` ("DATA-1") |
| DATA-2 | done | `storage/store.test.ts` ("DATA-2 and DATA-3") |
| DATA-3 | in progress | query and index: same test. Showing it in the editor is M6 |
| DATA-5 | done | `storage/store.test.ts` ("DATA-5"), `fetch/fetch.test.ts` (draft read) |
| FETCH-1 | done | projections are required by `f.ref`/`f.refs` (tsc) and checked at config load |
| FETCH-2 | done | `fetch/fetch.test.ts` ("FETCH-2") |
| FETCH-3 | done | `fetch/fetch.test.ts` ("FETCH-3") |
| FETCH-4 | done | `fetch/fetch.test.ts` ("FETCH-4") |
| FETCH-5 | done | `storage/store.test.ts` ("FETCH-5") |
| CACHE-1 | in progress | entry and asset ids: `fetch/fetch.test.ts`. Tags for query props wait for FETCH-6 |
| CACHE-3 | done | `fetch/fetch.test.ts` ("CACHE-1 and CACHE-3"). `webhook()` exists but has no test yet |
| EDIT-1 | done | `apps/reference/e2e/editor.spec.ts` (RENDER-8 runs through the iframe preview with the real components) |
| EDIT-2 | in progress | selection outline and no layout change: `editor.spec.ts` ("EDIT-2"). The hover outline exists but has no test |
| EDIT-4 | done | `packages/solid/src/preview/PreviewBlocks.test.tsx`, `editor.spec.ts` ("EDIT-4") |
| EDIT-5 | in progress | props panel from the schema for text, number, boolean and select. Other kinds are M6 |
| EDIT-10 | in progress | manual "Save draft" with validation issues shown: `editor.spec.ts`. Autosave, publish and preview tokens are M6 |
| EDIT-13 | in progress | the console guard covers every editor test so far |
| RENDER-8 | done | `apps/reference/e2e/editor.spec.ts` ("RENDER-8"), dev and prod |
| RENDER-1 | done | `apps/reference/src/components/purity.test.ts` |
| RENDER-2 | done | `mode` is required by `component()` (tsc) |
| RENDER-3 | done | `apps/reference/e2e/bundle.prod.spec.ts` (includes: nothing from the editor bundle is requested) |
| RENDER-4 | done | `apps/reference/e2e/smoke.spec.ts` ("static children of an island stay server HTML") |
| RENDER-5 | done | `e2e/bundle.prod.spec.ts` snapshots, `e2e/published.spec.ts` |
| RENDER-6 | done for the current pages | console guard in `e2e/fixtures.ts`, dev and prod. Every new page must be added to `e2e/pages.ts` |
| RENDER-7 | done | `e2e/bundle.prod.spec.ts` |

## Known gaps carried forward

- No server-Postgres adapter yet (DECISIONS 0003). Everything runs on PGlite.
- The invalidation `webhook()` listener is untested.
- Polymorphic references (several target types on one field) aren't built.
- `page.fields` and globals are typed loosely in host code (`Record<string, unknown>`); typed results come with `cms.find` (DATA-4, M7).
- Preloads of chunks shared only by static components aren't pruned on pages that have islands (FINDINGS Q1).
- An island whose root nodes are all removed and re-created is untested (FINDINGS Q1).
- The dev server holds its `Cms` on `globalThis`; a config change needs a dev-server restart until MIGRATE-7's startup check exists.
- The editor's server functions have no access control (EXT-4, M8).
- The preview applies prop defaults at the top level only (FINDINGS Q3).
- e2e editing tests write drafts to the `/sandbox` page; other tests must not depend on its draft content.
- The reference app has no LatestPosts (query prop, FETCH-6) yet.
