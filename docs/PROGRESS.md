# Progress

Updated at every verified chunk. A fresh session resumes from "Next step".

## Current milestone: M6 — Full editing

**Next step:** build M6 in this order. Items 1 to 5 are done (`content/ops.ts`, `content/constraints.ts`, `packages/editor/src/session.ts`, `drag.ts` and `fields/`, `packages/solid/src/preview/dropTarget.ts` and `richtext.ts`; e2e "EDIT-9", "MODEL-5", "EDIT-3", "EDIT-5 and EDIT-8", "MODEL-4"). Where-used in the editor (DATA-3) moved to M7 with the entry forms. Item 6 is done too (`@cms/solid/edit`, inline handling in `mountPreview.tsx`; e2e "EDIT-6"). Continue with 7.

1. **Structural operations** in `@cms/core/content/ops.ts`: `insert`, `remove`, `move` (each returning its inverse), plus a `cloneBlock` helper that assigns fresh ids for duplicate and paste. New blocks must carry the component's current version in `v` and nested defaults written out (FINDINGS Q3 limit).
2. **Constraints (MODEL-5)**: one helper in core that answers "which components may go at this position, and is there room?", used by the palette, by drop targets and by server validation.
3. **Undo/redo (EDIT-9)**: a history of inverse operations in the editor; delete, duplicate, copy/paste; keyboard shortcuts.
4. **Drag and drop (EDIT-3)**: palette → canvas, within the canvas, within the outline. Pointer events; drop indicators drawn in the preview overlay from registry geometry; invalid targets refused.
5. **Props panel (EDIT-5)** for the remaining kinds: rich text, array/object, date, link, asset, token, json, and the **reference picker (EDIT-8)** with search and a preview of each result (needs a `searchEntries` API call). Show validation issues inline (MODEL-4) and where-used (DATA-3).
6. **Inline editing (EDIT-6)**: a helper from `@cms/solid` that marks the element rendering a prop and is inert in production; text props via `contenteditable`, rich text via a framework-agnostic editor core.
7. **Saving and publishing (EDIT-10)**: autosave, publish, unpublish, and draft viewing at the real URL through a signed preview token.
8. e2e for each, all under the console guard.

## Milestones

| # | Milestone | Status |
|---|---|---|
| M0 | Scaffolding & Solid 2.0 orientation | done |
| M1 | Q1 spike: config, registry, production rendering | done |
| M2 | Q2: storage, references, fetching | done |
| M3 | Q3 spike: editor shell and client preview | done |
| M4 | Migrations | done |
| M5 | Styling & tokens | done |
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
| MODEL-4 | done | server: `storage/store.test.ts` ("MODEL-4"). Editor, with the same validators: `editor.spec.ts` ("MODEL-4") |
| MODEL-5 | done | server validation: `storage/store.test.ts`. Shared rules: `content/ops.test.ts` ("MODEL-5"). Palette and limits in the editor: `editor.spec.ts` ("MODEL-5"); refused drops: `editor.spec.ts` ("EDIT-3") |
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
| MIGRATE-6 | done | `migrate/scenario.test.ts` (step 8: a typed column and a block prop), `style/styles.test.ts` (block styles) |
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
| EDIT-3 | done | `apps/reference/e2e/editor.spec.ts` ("EDIT-3"): palette to canvas, within the canvas, within the outline, drop indicators, a refused drop |
| EDIT-4 | done | `packages/solid/src/preview/PreviewBlocks.test.tsx`, `editor.spec.ts` ("EDIT-4") |
| EDIT-5 | done | inputs for every field kind, generated from the schema, for block props and page fields: `editor.spec.ts` ("EDIT-5 and EDIT-8"). Date, datetime, token and JSON inputs exist but aren't exercised by a test. Custom inputs are EXT-1 |
| EDIT-8 | done | `editor.spec.ts` ("EDIT-5 and EDIT-8"): search, a preview line per result, single and page-link picking; the preview resolves the new reference through `resolveRefs` |
| EDIT-6 | done | `editor.spec.ts` ("EDIT-6"): plain and rich text edited on the canvas; `packages/solid/src/edit.test.ts` and `e2e/published.spec.ts` (the marker renders nothing in production). Rich text uses `contenteditable` and a DOM reader, not an editor library |
| EDIT-7 | done | `apps/reference/e2e/editor.spec.ts` ("EDIT-7"): token picker, raw value, add and remove, breakpoint switch with the preview resized, persisted on save |
| EDIT-9 | in progress | undo/redo, delete, duplicate, copy/paste with shortcuts, in the editor and with focus in the preview: `editor.spec.ts` ("EDIT-9"). Pasting on another page uses localStorage and has no test |
| EDIT-10 | in progress | manual "Save draft" with validation issues shown: `editor.spec.ts`. Autosave, publish and preview tokens are M6 |
| EDIT-13 | in progress | the console guard covers every editor test so far |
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
- The invalidation `webhook()` listener is untested.
- Polymorphic references (several target types on one field) aren't built.
- `page.fields` and globals are typed loosely in host code (`Record<string, unknown>`); typed results come with `cms.find` (DATA-4, M7).
- Preloads of chunks shared only by static components aren't pruned on pages that have islands (FINDINGS Q1).
- An island whose root nodes are all removed and re-created is untested (FINDINGS Q1).
- The dev server holds its `Cms` on `globalThis`, so a config change still needs a dev-server restart to be picked up (startup then fails fast if the schema is out of sync).
- Migration transforms and the content pass run row by row in JavaScript (DECISIONS 0019).
- Tailwind isn't installed in the reference app; the adapter is unit-tested only (DECISIONS 0022).
- STYLE-5 (restricting properties and raw values per role or page type) isn't built.
- The editor's server functions have no access control (EXT-4, M8).
- The preview applies prop defaults at the top level only (FINDINGS Q3).
- e2e editing tests write drafts to the `/sandbox` page; other tests must not depend on its draft content.
- The reference app has no LatestPosts (query prop, FETCH-6) yet.
