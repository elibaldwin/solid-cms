# Progress

Updated at every verified chunk. A fresh session resumes from "Next step".

## Current milestone: M5 — Styling & tokens

**Next step:** build M5 in this order. Tick items off here as they land.

1. **Tokens (STYLE-1).** `defineConfig({ tokens })` already takes nested groups with `$value` leaves and flattens them to dotted names. Add breakpoints (a `breakpoint` group whose values are min-widths) and move the reference app's tokens into `apps/reference/src/design/tokens.ts`.
2. **Stored styles (STYLE-2).** `Block.styles`: per breakpoint and state, a map of CSS property to `{ token: "color.brand" }` or `{ raw: "12px" }`. Validate it (known tokens, known breakpoints). Extend the content pass so `tokenAliases` also rewrites styles.
3. **Compiler (STYLE-3/4)** in `@cms/core`: tokens to CSS custom properties; block styles to static CSS with a deterministic class per block (from the block id), media queries per breakpoint, `:hover`/`:focus`. `PublishedBlocks` and `PreviewBlocks` pass `class` to the component; production emits one `<style>` with the page; the preview applies the same compiler output live.
4. **Tailwind adapter (STYLE-3):** a function that turns the token source into a Tailwind theme, used by the reference app.
5. **Style panel (EDIT-7)** in the editor: per-block CSS properties, token picker or raw value, breakpoint switcher. New operation `setStyle`.
6. Checks: change a token's value in config and the published page reflects it with no content change (STYLE-2); class names agree between server and preview; RENDER-8 still passes with styled blocks; e2e for the style panel.

## Milestones

| # | Milestone | Status |
|---|---|---|
| M0 | Scaffolding & Solid 2.0 orientation | done |
| M1 | Q1 spike: config, registry, production rendering | done |
| M2 | Q2: storage, references, fetching | done |
| M3 | Q3 spike: editor shell and client preview | done |
| M4 | Migrations | done |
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
| DATA-6 | in progress | versions are recorded on publish and can be listed and restored (`migrate/scenario.test.ts`). Viewing one, and the editor UI, are not built |
| DATA-5 | done | `storage/store.test.ts` ("DATA-5"), `fetch/fetch.test.ts` (draft read) |
| MIGRATE-1 | done | `migrate/migrate.test.ts` ("MIGRATE-1"), `cli.test.ts` (real files and database), and `migrations:check` on the reference app in `verify` |
| MIGRATE-2 | done | `migrate/migrate.test.ts` ("MIGRATE-2"), `cli.test.ts` |
| MIGRATE-3 | done | `migrate/migrate.test.ts` ("MIGRATE-3") |
| MIGRATE-4 | done | `migrate/content.test.ts`, `migrate/scenario.test.ts` (steps 5 to 7, reference index after a component rename) |
| MIGRATE-5 | done | `migrate/scenario.test.ts` (draft and published rows migrate; version 1 restores; an invalid one is refused) |
| MIGRATE-6 | done for fields and props | `migrate/scenario.test.ts` (step 8). Block styles don't exist until M5 and must join the rewrite then |
| MIGRATE-7 | done | `migrate/migrate.test.ts` ("MIGRATE-7", `assertInSync`), `cli.test.ts` (`migrate status`, `check`). The reference app calls `assertInSync` on startup |
| MIGRATE-8 | done | `migrate/scenario.test.ts` |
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
- The dev server holds its `Cms` on `globalThis`, so a config change still needs a dev-server restart to be picked up (startup then fails fast if the schema is out of sync).
- Migration transforms and the content pass run row by row in JavaScript (DECISIONS 0019).
- The editor's server functions have no access control (EXT-4, M8).
- The preview applies prop defaults at the top level only (FINDINGS Q3).
- e2e editing tests write drafts to the `/sandbox` page; other tests must not depend on its draft content.
- The reference app has no LatestPosts (query prop, FETCH-6) yet.
