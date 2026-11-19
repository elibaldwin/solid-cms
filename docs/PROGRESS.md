# Progress

Updated at every verified chunk. A fresh session resumes from "Next step".

## Current milestone: M8 — Extensibility

**Next step:** build M8 in this order. Tick items off here as they land.

1. **Plugin shape (EXT-5):** `defineConfig({ plugins })`, where a plugin is an object (or a function returning one) that can contribute content types, components, fields added to existing types (the SEO plugin adds fields to every page type), hooks, access rules, field inputs, panels and toolbar actions. Editor-side parts (inputs, panels) must be lazy imports so they stay out of the site bundle and the CLI (DECISIONS 0006).
2. **Lifecycle hooks (EXT-3)** per content type in `createCms`: `beforeValidate`, `beforeSave`, `afterSave`, `afterPublish`, `afterUnpublish`.
3. **Access control (EXT-4):** functions deciding read, create, update and publish per type, given the user and the entry, enforced in the store and the editor's server functions; one simple local auth provider in the reference app (a signed session cookie and a login form), which also closes the "no access control" gap.
4. **Custom field inputs (EXT-1):** by field kind or for one specific field; the input gets the value, a setter and the validation state.
5. **Custom panels and toolbar actions (EXT-2)** in the page editor.
6. **Reference plugins:** a color-swatch input for color token fields, and an SEO plugin (fields on every page type, a panel that previews the search snippet). e2e for both.

## Milestones

| # | Milestone | Status |
|---|---|---|
| M0 | Scaffolding & Solid 2.0 orientation | done |
| M1 | Q1 spike: config, registry, production rendering | done |
| M2 | Q2: storage, references, fetching | done |
| M3 | Q3 spike: editor shell and client preview | done |
| M4 | Migrations | done |
| M5 | Styling & tokens | done |
| M6 | Full editing | done |
| M7 | Structured data UI & caching | done |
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
| MODEL-4 | done | server: `storage/store.test.ts` ("MODEL-4"). Editor, with the same validators: `editor.spec.ts` ("MODEL-4") |
| MODEL-5 | done | server validation: `storage/store.test.ts`. Shared rules: `content/ops.test.ts` ("MODEL-5"). Palette and limits in the editor: `editor.spec.ts` ("MODEL-5"); refused drops: `editor.spec.ts` ("EDIT-3") |
| DATA-1 | done | `storage/store.test.ts` ("DATA-1") |
| DATA-2 | done | `storage/store.test.ts` ("DATA-2 and DATA-3") |
| DATA-3 | done | query and index: same test. In the editor: `apps/reference/e2e/content.spec.ts` ("EDIT-11 and DATA-3") |
| DATA-4 | done | `fetch/find.test.ts` ("DATA-4": one statement, inferred result type, filters through references, paging, draft stage); used by the editor's list views |
| DATA-6 | done | `apps/reference/e2e/content.spec.ts` ("DATA-6": list, view, restore in the editor), `migrate/scenario.test.ts` (restore across migrations) |
| DATA-5 | done | `storage/store.test.ts` ("DATA-5"), `fetch/fetch.test.ts` (draft read) |
| MIGRATE-1 | done | `migrate/migrate.test.ts` ("MIGRATE-1"), `cli.test.ts` (real files and database), and `migrations:check` on the reference app in `verify` |
| MIGRATE-2 | done | `migrate/migrate.test.ts` ("MIGRATE-2"), `cli.test.ts` |
| MIGRATE-3 | done | `migrate/migrate.test.ts` ("MIGRATE-3") |
| MIGRATE-4 | done | `migrate/content.test.ts`, `migrate/scenario.test.ts` (steps 5 to 7, reference index after a component rename) |
| MIGRATE-5 | done | `migrate/scenario.test.ts` (draft and published rows migrate; version 1 restores; an invalid one is refused) |
| MIGRATE-6 | done | `migrate/scenario.test.ts` (step 8: a typed column and a block prop), `style/styles.test.ts` (block styles) |
| MIGRATE-7 | done | `migrate/migrate.test.ts` ("MIGRATE-7", `assertInSync`), `cli.test.ts` (`migrate status`, `check`). The reference app calls `assertInSync` on startup |
| MIGRATE-8 | done | `migrate/scenario.test.ts` |
| FETCH-1 | done | projections are required by `f.ref`/`f.refs` (tsc) and checked at config load |
| FETCH-2 | done | `fetch/fetch.test.ts` ("FETCH-2") |
| FETCH-3 | done | `fetch/fetch.test.ts` ("FETCH-3") |
| FETCH-4 | done | `fetch/fetch.test.ts` ("FETCH-4") |
| FETCH-5 | done | `storage/store.test.ts` ("FETCH-5") |
| CACHE-1 | in progress | entry and asset ids: `fetch/fetch.test.ts`. Tags for query props wait for FETCH-6 |
| CACHE-2 | done | `cache/cache.test.ts` (headers; a tagged cache purged by invalidation), `apps/reference/e2e/cache.spec.ts` (the reference host) |
| CACHE-3 | done | `fetch/fetch.test.ts` ("CACHE-1 and CACHE-3"), `cache/cache.test.ts` (the webhook listener), `e2e/cache.spec.ts` |
| CACHE-4 | done | `e2e/cache.spec.ts`: page responses carry no `Cache-Control`; nothing in `@cms/core` sets one |
| EDIT-1 | done | `apps/reference/e2e/editor.spec.ts` (RENDER-8 runs through the iframe preview with the real components) |
| EDIT-2 | in progress | selection outline and no layout change: `editor.spec.ts` ("EDIT-2"). The hover outline exists but has no test |
| EDIT-3 | done | `apps/reference/e2e/editor.spec.ts` ("EDIT-3"): palette to canvas, within the canvas, within the outline, drop indicators, a refused drop |
| EDIT-4 | done | `packages/solid/src/preview/PreviewBlocks.test.tsx`, `editor.spec.ts` ("EDIT-4") |
| EDIT-5 | done | inputs for every field kind, generated from the schema, for block props and page fields: `editor.spec.ts` ("EDIT-5 and EDIT-8"). Date, datetime, token and JSON inputs exist but aren't exercised by a test. Custom inputs are EXT-1 |
| EDIT-8 | done | `editor.spec.ts` ("EDIT-5 and EDIT-8"): search, a preview line per result, single and page-link picking; the preview resolves the new reference through `resolveRefs` |
| EDIT-6 | done | `editor.spec.ts` ("EDIT-6"): plain and rich text edited on the canvas; `packages/solid/src/edit.test.ts` and `e2e/published.spec.ts` (the marker renders nothing in production). Rich text uses `contenteditable` and a DOM reader, not an editor library |
| EDIT-7 | done | `apps/reference/e2e/editor.spec.ts` ("EDIT-7"): token picker, raw value, add and remove, breakpoint switch with the preview resized, persisted on save |
| EDIT-9 | done | undo/redo, delete, duplicate, copy/paste with shortcuts, in the editor and with focus in the preview: `editor.spec.ts` ("EDIT-9"). Pasting on another page (SHOULD) uses localStorage and has no test |
| EDIT-10 | done | `editor.spec.ts` ("EDIT-10"): autosave, publish, unpublish, discard, and a draft at its real URL through a signed link; `packages/core/src/preview-token.test.ts` |
| EDIT-11 | done | `apps/reference/e2e/content.spec.ts` ("EDIT-11": search, sort, pagination; a schema-generated form that creates, validates, publishes and deletes) |
| EDIT-13 | in progress | the console guard covers every editor test so far (all of M3 to M6) |
| RENDER-8 | done | `apps/reference/e2e/editor.spec.ts` ("RENDER-8"), dev and prod. Also compares the compiled stylesheet |
| RENDER-9 | in progress | production renders nothing for an unknown component (`packages/solid/src/Blocks.server.test.tsx`). No preview placeholder or logging yet |
| STYLE-1 | done | tokens are declared once, in `apps/reference/src/design/tokens.ts`; `style/styles.test.ts` |
| STYLE-2 | done | `style/styles.test.ts` ("STYLE-2"), `e2e/published.spec.ts` ("STYLE-2 to 4") |
| STYLE-3 | done | `style/styles.test.ts` (custom properties, Tailwind adapter). Tailwind itself isn't run |
| STYLE-4 | done | `style/styles.test.ts`, `packages/solid/src/Blocks.server.test.tsx` and `preview/PreviewBlocks.test.tsx` (class on the root, wrapper only on request), `e2e/published.spec.ts` (breakpoints, islands) |
| RENDER-1 | done | `apps/reference/src/components/purity.test.ts` (the only CMS import allowed is `@cms/solid/edit`) |
| RENDER-2 | done | `mode` is required by `component()` (tsc) |
| RENDER-3 | done | `apps/reference/e2e/bundle.prod.spec.ts` (includes: nothing from the editor bundle is requested) |
| RENDER-4 | done | `apps/reference/e2e/smoke.spec.ts` ("static children of an island stay server HTML") |
| RENDER-5 | done | `e2e/bundle.prod.spec.ts` snapshots, `e2e/published.spec.ts` |
| RENDER-6 | done for the current pages | console guard in `e2e/fixtures.ts`, dev and prod. Every new page must be added to `e2e/pages.ts` |
| RENDER-7 | done | `e2e/bundle.prod.spec.ts` |

## Known gaps carried forward

- No server-Postgres adapter yet (DECISIONS 0003). Everything runs on PGlite.
- Polymorphic references (several target types on one field) aren't built.
- `page.fields` and globals from `fetchPage` are typed loosely in host code (`Record<string, unknown>`). `cms.find` results are typed.
- Query props (FETCH-6) and LatestPosts in the reference app aren't built (M10).
- `cms.find` has no cursor pagination and can't filter or sort on JSON-stored fields (DECISIONS 0027).
- Preloads of chunks shared only by static components aren't pruned on pages that have islands (FINDINGS Q1).
- An island whose root nodes are all removed and re-created is untested (FINDINGS Q1).
- The dev server holds its `Cms` on `globalThis`, so a config change still needs a dev-server restart to be picked up (startup then fails fast if the schema is out of sync).
- Migration transforms and the content pass run row by row in JavaScript (DECISIONS 0019).
- Tailwind isn't installed in the reference app; the adapter is unit-tested only (DECISIONS 0022).
- STYLE-5 (restricting properties and raw values per role or page type) isn't built.
- The editor's server functions have no access control (EXT-4, M8).
- The preview applies prop defaults at the top level only (FINDINGS Q3).
- e2e editing tests write drafts to the `/sandbox` page and start by discarding any draft (`openEditor(..., { fresh: true })`). Other tests must not depend on its draft content.
- Rich text editing is `contenteditable` plus a DOM reader, not an editor library (DECISIONS 0025).
- Blocks can't be dragged from the canvas to the outline, and touch dragging is untested (DECISIONS 0024).
- The reference app has no LatestPosts (query prop, FETCH-6) yet.
