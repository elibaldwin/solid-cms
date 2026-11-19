# Progress

Updated at every verified chunk. A fresh session resumes from "Next step".

## Current milestone: M3 — Q3 spike (editor shell and client preview)

**Next step:** choose a router (DECISIONS 0008 deferred it) and mount editor routes under `/admin` in `apps/reference`, loaded only on those routes. Then build the preview: an iframe running a client-rendered app that keeps the page document in a Solid store and renders it with the same components, plus `getDraftPage`/`saveDraft` server functions over `cms.fetchPage(path, { stage: "draft" })` and `cms.save`. First acceptance targets: EDIT-4 (node identity after a prop edit) and RENDER-8 (preview DOM equals production DOM after stripping comments, `_hk` and editor annotations).

## Milestones

| # | Milestone | Status |
|---|---|---|
| M0 | Scaffolding & Solid 2.0 orientation | done |
| M1 | Q1 spike: config, registry, production rendering | done |
| M2 | Q2: storage, references, fetching | done |
| M3 | Q3 spike: editor shell and client preview | todo |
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
| MODEL-1 | in progress | types, page types and components are declared in `cms.config.ts`. Tokens are M5. The "no schema screens" half waits for the editor |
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
| RENDER-1 | done | `apps/reference/src/components/purity.test.ts` |
| RENDER-2 | done | `mode` is required by `component()` (tsc) |
| RENDER-3 | done | `apps/reference/e2e/bundle.prod.spec.ts` |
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
- The reference app has no LatestPosts (query prop, FETCH-6) yet.
