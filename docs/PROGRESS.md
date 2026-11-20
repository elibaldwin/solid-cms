# Progress

Updated at every verified chunk. A fresh session resumes from "Next step".

## Current milestone: M30 — Quality pass (v4)

v4 (`docs/REQUIREMENTS-v4.md`) is one milestone, M30, from `docs/REVIEW-v3.md`, worked in the order of its section 5 (parts A to F). Baseline before M30: `verify` green in 169 s.

| Requirement | Status | Check |
|---|---|---|
| SAFE-1 | done | `core/src/storage/provenance.test.ts` (an edit kept and reported, `overwriteEdits`, same source time with new data rewritten, a CMS-made id), `import-builder/src/load.test.ts` ("SAFE-1": kept and reported, `--overwrite-edits`, an asset loaded later). DECISIONS 0097 |
| SAFE-2 | done | `provenance.test.ts` ("SAFE-2": the reviewer's probe finishes; two imports at once) |
| SAFE-3 | done | `provenance.test.ts` ("SAFE-3": one referenced entry doesn't block the others), `load.test.ts` ("SAFE-3": refused, then removed on the next sync) |
| OWN-5 | done (time and size re-measured with part E's full import) | `core/src/storage/import.test.ts` ("LOAD-1 and OWN-5": no versions written) |
| SAFE-4 | done | `editor/src/session.test.ts` (a fake API: an edit during a save, a conflict then an edit, discard during an autosave, network errors, save then publish, a refused publish's revision, undo coalescing). DECISIONS 0098 |
| SAFE-5 | done | `apps/reference/e2e/leave.spec.ts` (with a failed save: the breadcrumb, the command palette, Back; the shell's nav, the back link, Back; `beforeunload` while unsaved) |

| SAFE-6 | done | `core/src/migrate/transform-refs.test.ts` (a transform that moves references over 300 posts: where-used and a page's projection follow). DECISIONS 0099 |
| SAFE-7 | done | `core/src/storage/schedule.test.ts` ("SAFE-7": the database goes away after the claim; the item stays and the next run publishes it) |
| SAFE-8 | done | `core/src/storage/paths.test.ts` (two creates, and a save and a create, racing for one path: one wins) |
| SAFE-9 | done | `core/src/schema/sqlnames.test.ts` (each collision refused with both names; a quoted component name's query runs). The generator renaming such names gets its fixture case with SAFE-12 |

| SAFE-10 | done | `import-builder/src/load.test.ts` ("MAP-6 and SAFE-10": a trailing slash, the same path in two models, a suffix already taken; "SAFE-10": a CMS page keeps its path), fixture cases in `fixtures/export.ts`. DECISIONS 0100 |

| ACCESS-1 | done | `core/src/access.test.ts` (get, list, search, status, find and count filtered, paged after filtering; a page, a draft and resolved content refused), `extensibility.test.ts` corrected to assert the rule. DECISIONS 0101 |
| ACCESS-2 | done | `packages/e2e/specs/access.spec.ts` (every editor call with no session, in every app's "shared" project), `host/src/editor-api.test.ts` (every call refuses; the route's refusals; the call list is complete) |
| TEST-1 | done | `editor/src/session.test.ts` (SAFE-4), `host/src/editor-api.test.ts` (a stale save, a blocked publish, pages and assets), `passWithNoTests` removed everywhere |

| ACCESS-3 | done | `core/src/cache/cache.test.ts` ("ACCESS-3": under the cap whatever the keys, least recently used out), `host/src/site.test.ts` (5,000 distinct `?q=` pages). DECISIONS 0102 |
| ACCESS-4 | done | `core/src/storage/picker.test.ts` (one statement, a limit, any text field, `%` and `_` literal, drafts) |

Part A (safety and access) is done.

| OWN-1 | done | `core/src/fetch/drafts.test.ts` (a draft-only entry absent, an edited entry published, the page's own draft, unsaved content), `fetch/fragments.test.ts` ("OWN-1": a fragment's draft only in its own preview), `fetch/queries.test.ts`, `menus.test.ts`; the reference app's fragment specs. DECISIONS 0103 |

| OWN-2 | done | `apps/reference/e2e/multiline.spec.ts` (typed over lines, saved, read back), `import-builder/src/generate.test.ts` ("OWN-2": longText → multiline). DECISIONS 0104 |
| OWN-3 | done (125 kept, 59 dropped on the real export) | `generate.test.ts` ("OWN-3": kept and dropped, an input and a nested field, counted) |
| OWN-4 | done; legacy colors re-measured with part E's import | `core/src/style/color.test.ts` ("OWN-4"), `import-builder/src/richtext.test.ts` ("OWN-4"), `generate.test.ts` ("OWN-4"); `apps/usafacts/import.config.ts` has the retired palette |

Part B (owner decisions) is done but for OWN-4's re-measure, which needs part E's full import.

| ONE-1 | done | `core/src/fetch/find.test.ts` ("ONE-1": every operator in find; old forms refused), `fetch/queries.test.ts` ("ONE-1": find's operators in a query prop), and every find and query test in the one syntax. DECISIONS 0105 |

| ONE-2 | done (`hello`: 379 lines before M30, 157 after) | `packages/e2e/src/apps.test.ts` (no byte-identical source across apps; nothing resolves outside its app), `apps/hello/scripts/guide.test.ts`, every app's e2e on `cmsHost()`. DECISIONS 0106 |
| ONE-3 | done | `packages/e2e`: fixtures, editor helpers, `defineCmsPlaywrightConfig`, the shared access and site-quality suites, which every app's Playwright config uses; `apps.test.ts` (no app imports another). DECISIONS 0107 |

| ONE-5 | done | `core/src/layers.test.ts` (runtime imports go downward only; the editor's import reaches no SQL; the entry points export what is used), `db/postgres.test.ts` ("ONE-5": generic plans for the page statement only, on both adapters). DECISIONS 0108 |

| ONE-6 | done (`PageEditor.tsx` 806 → 509 lines) | `editor/src/page-editor/session.test.ts` ("ONE-6": one key registry for the session and `?`), `solid/src/Blocks.server.test.tsx` ("ONE-6": the published guard), the reference app's editor specs over the split editor. DECISIONS 0109 |

Part C (consolidation) is done.

| TEST-2 | done | `packages/e2e/src/run.test.ts` (two runs at once get different ids and ports; clean drops only dead runs' databases), `apps/demo-store/scripts/mock.test.ts` (a taken port fails). DECISIONS 0110 |
| TEST-3 | done | `packages/e2e/src/apps.test.ts` ("TEST-3": every app's migrations checked), `seo/src/routes.test.ts` keyed by the schema, `bun run lint` type-aware with the two promise rules. DECISIONS 0110 |

| TEST-6 | done (reference suite 318 → 232 tests) | `apps/reference/playwright.config.ts` (`prodGrep: /@site|@smoke/`), the tags in its specs. DECISIONS 0111 |
| TEST-7 | done | `packages/e2e/src/audit.ts` (the fixture's record and the teardown's check, in every app's run), `audit.test.ts`. DECISIONS 0111 |

| TEST-4 | done; SCALE-3's numbers come with part E's import | `apps/reference/scripts/tailwind.test.ts` (STYLE-3), `e2e/inputs.spec.ts` (MODEL-3, EDIT-5), `e2e/richstyle.spec.ts` (RT-2's nearest token), `packages/e2e/src/apps.test.ts` (RENDER-1 in every app), `ui/src/tokens.test.ts` (every app's plugins, TSX literals), `apps/usafacts/scripts/measure-editor.ts` (SCALE-3). DECISIONS 0112 |

Part D is done but for TEST-5, which is in part E.

| SAFE-11 | done | `import-builder/src/generate.test.ts` ("SAFE-11"), `apps/usafacts/import.config.ts` (real fields), regenerated config. DECISIONS 0113 |

| SAFE-12 | done | the fixture export's new cases; `blocks.test.ts` ("SAFE-12", MAP-2's image, MAP-5's two bindings), `generate.test.ts` (references, `refAny`, lists of references in JSON, nested blocks), `load.test.ts` (MAP-6's stub with a required number). DECISIONS 0114 |

| ONE-4 | done | `import-builder/src/print.test.ts`, `generate.test.ts` ("ONE-4": the printer's layout; the stamp, and load refusing a stale one; a report per phase), `analyze.test.ts` ("ONE-4": `symbolModel`). DECISIONS 0115 |

**Next step:** TEST-5, the full re-import, then OWN-6.

## v3 — Importer (M21 to M29, finished)

v2 is finished (its final report is below, under M20). v3 (`docs/REQUIREMENTS-v3.md`) imports the USAFacts Builder.io export. The archives stay out of git; `verify` runs on the synthetic fixtures in `packages/import-builder/fixtures`.

**M21 so far:** `@cms/import-builder` with `cms import builder analyze|report` (IMP-1), pass 1's index, inferred reference targets and undeclared keys (IMP-2), the report skeleton (IMP-3) and the fixture export (IMP-5). DECISIONS 0082. On the real export, `analyze` takes about 8 s and peaks at about 520 MB. Its numbers match the scoping doc, except where the export was re-synced since (DECISIONS 0082 has the comparison). M21 changes no screen, so its gallery would repeat M20's and isn't regenerated. **M22 (content model gaps) is done**: RT-1 to RT-5, MEDIA-1 to 4, FIELD-1 to 4 (DECISIONS 0083 to 0085). The picked-asset preview bug it turned up is fixed and noted in SOLID-NOTES. Review gallery: `docs/gallery/M22` (322 screenshots; the new inputs are under "Content kinds"). **M23 (generated schema) is done**: GEN-1 to GEN-7 (DECISIONS 0086). `cms import builder generate` writes `apps/usafacts/src/generated` from the export: 9 page types, 24 types, 127 registered and 7 unregistered components as placeholders, 4 built-ins as placeholders, and 6 built-ins as `@cms/blocks`. M23 has no gallery (DECISIONS 0086). **M24 (data, fragments and assets) is done**: LOAD-1 (DECISIONS 0087); MAP-1, MAP-6, LOAD-2 to LOAD-4 and IMP-4 (0088); MAP-5, with MAP-2 to MAP-4 built early (0089). The real export's 22 data models, 66 symbols (as fragments) and 3,958 assets are loaded; 6 entries are refused for missing data, and reported. M24 has no gallery: no screen changed. **M25 (data needs) is done**: NEEDS-1 to NEEDS-5 and MAP-7 (DECISIONS 0090, 0091). M25 has no gallery: its one screen change is the usafacts placeholders, and the gallery never shows the export's material. **M26 (page types, phase 1) is done**: MAP-2 to MAP-4 on the real export's page, basic, guide, snapshot guide, tag index, article and explainer pages, all of which load, and IMP-6 (DECISIONS 0092). FINDINGS "v3 — Page types, phase 1 (M26)". M26 has no gallery: the gallery never shows the export's material, and no other screen changed. **M27 (page types, phase 2) is done**: the 192 templates and 36,148 answer pages load, and the full import completes unattended in 196 s with 6 entries refused for missing data (SCALE-1, DECISIONS 0093, FINDINGS M27). **M28 (scale) is done**: SCALE-2 to SCALE-6 measured with `bun run measure` on the full import (DECISIONS 0094, FINDINGS "v3 — Scale (M28)"). Three things didn't scale and are fixed with tests: the editor's pages list (96 s down to 0.35 s), the content pass's memory (2.4 GB down to 230 MB), and the pass running with nothing to do. M28 has no gallery: the pages list's pager shows only past 100 pages, which no gallery site has, and the gallery never shows the export's material. **M29 (stretch) is done**: RT-6, indentation of paragraphs and headings (DECISIONS 0095). Every v3 SHOULD was already done. Review gallery: `docs/gallery/M29` (the rich text toolbar's Indent group). **v3 is finished.** **Next step:** none planned. v3's requirements are all done; FINDINGS "What M28 says" lists what was left as it is.

### v3 requirements

| Requirement | Status | Check |
|---|---|---|
| IMP-1 | done (analyze, report; generate and load come with M23 and M24) | `packages/import-builder/src/analyze.test.ts` ("IMP-1": the zip read directly; the command writes and reads the report; a missing export and the later commands say so) |
| IMP-2 | done | `analyze.test.ts` ("IMP-2 and IMP-5": the index, reference targets per field inferred from values, undeclared keys) |
| IMP-3 | skeleton (counts per model, issues by kind with samples, phases; filled in by later milestones) | `analyze.test.ts` ("IMP-1 and IMP-3") |
| RT-1 | done | `core/src/content/richmarks.test.ts`, `richtext/src/design.test.ts` (each mark and heading level round-trips), `apps/reference/e2e/richstyle.spec.ts` (the toolbar offers only the field's levels and tokens; the published text has no literal colors or sizes). DECISIONS 0083 |
| RT-2 | done | `richstyle.spec.ts` (a pasted off-palette color flagged, snapped, and the count drops), `core/src/migrate/content-check.test.ts` (`cms check --content` by entry) |
| RT-3 | done | `core/src/style/color.test.ts` (residue, palette tokens, legacy), `richtext/src/design.test.ts` (a Google Docs paste keeps bold, links and lists and drops residue) |
| MEDIA-1 | done | `core/src/schema/fieldkinds.test.ts` ("MEDIA-1"), `apps/reference/e2e/media.spec.ts` (each kind set, saved and published). DECISIONS 0084 |
| MEDIA-2 | done | `packages/solid/src/Image.server.test.tsx` (both kinds rendered on the server), `media.spec.ts` |
| FIELD-1 | done | `fieldkinds.test.ts` ("FIELD-1"), `media.spec.ts` (a token, a color of its own flagged, snapped back) |
| FIELD-2 | done | `fieldkinds.test.ts` ("FIELD-2": names with dashes, spaces and digits stored, found and read back) |
| RT-4 | done | `richmarks.test.ts` ("RT-4": shape and opt-in), `apps/reference/e2e/fields.spec.ts` ("RT-4": built, then rows and columns added and removed from the keyboard, published as thead/tbody). DECISIONS 0085 |
| RT-5 | done | `richmarks.test.ts` ("RT-5"), `fields.spec.ts` (a theme chosen from the Highlight menu, drawn with its token, published) |
| MEDIA-3 | done | `fieldkinds.test.ts` ("MEDIA-3"), `fields.spec.ts` (refused with the reason shown, publish refused). Adding hosts an import meets: GEN, M23 |
| MEDIA-4 | done | `fieldkinds.test.ts` ("MEDIA-4"), `assets.test.ts` (CSV upload), `fields.spec.ts` (a file by address and a CSV uploaded from the picker, linked on the published page) |
| FIELD-3 | done | `fieldkinds.test.ts` ("FIELD-3"), `fields.spec.ts` (checkboxes, stored in the choices' order) |
| FIELD-4 | done | `packages/blocks/src/blocks.test.tsx` ("FIELD-4": written only when allowed), `fields.spec.ts` (source shown, script not run in the preview, nothing on the published page) |
| IMP-5 | done | `packages/import-builder/fixtures/export.ts`: an invented export with every hard case of section 5.2, and its exact expected counts |
| GEN-1 | done | `packages/import-builder/src/generate.test.ts` ("GEN-1": routes, embedded and listed fields, inferred reference targets, Legacy keys, odd names), `apps/usafacts/scripts/generated.test.ts`. DECISIONS 0086 |
| GEN-2 | done | `generate.test.ts` ("GEN-2 and GEN-3": placeholders, slots, built-ins as blocks, reserved and repeated names), `apps/usafacts/e2e/generated.spec.ts` (a placeholder drawn in the preview) |
| GEN-3 | done | `generate.test.ts` (the mapping, its table at the top of the file, and overrides from `import.config.ts`) |
| GEN-4 | done | `generate.test.ts` ("GEN-4"), `generated.test.ts` (breakpoints, 15 ramps, sizes, highlight themes) |
| GEN-5 | done | `generated.test.ts` (the config loads, 140+ components), `generated.spec.ts` (the editor offers 140+ components, dev and prod builds); `tsc` and build size against the reference app in DECISIONS 0086 |
| GEN-6 | done | `generate.test.ts` ("GEN-6": each simple pattern, and what is left out); 107 of 191 on the real export |
| GEN-7 | done | `generate.test.ts` ("GEN-7"); byte-identical on the real export too |
| LOAD-1 | done | `packages/core/src/storage/import.test.ts` (identical rows to per-entry saves; times kept; versions marked imported; refused entries never half-loaded; system only). DECISIONS 0087 |
| MAP-1 | done (data models; pages in M26) | `packages/import-builder/src/load.test.ts` (localized values, references without snapshots, assets or addresses, palette colors as tokens, Legacy keys; round trip clean). DECISIONS 0088 |
| LOAD-2 | done | `load.test.ts` ("LOAD-2": a second run writes nothing; a removed entry goes), `packages/core/src/storage/import.test.ts` (interrupted import resumes) |
| LOAD-3 | done | `load.test.ts` ("LOAD-3": ids, names, folders; a failed download stays an address; an inline SVG icon is one asset) |
| LOAD-4 | done | `load.test.ts` ("LOAD-4": dependency order; a subset first, its waiting references filled in later) |
| IMP-4 | done (data models) | `load.test.ts` (round trip on every sampled entry); 235 entries, no differences, on the real export's data models |
| MAP-5 | done | `packages/import-builder/src/blocks.test.ts` ("MAP-5": a symbol as a fragment with its parameter; uses as instances with overrides, read back in place; a missing symbol kept as a block). DECISIONS 0089 |
| MAP-6 | done | `load.test.ts` (dangling dropped or stubbed, duplicate paths numbered), `blocks.test.ts` (block-level code, animations and the like counted) |
| MAP-2 | done | `blocks.test.ts` ("MAP-2 and MAP-4") |
| MAP-3 | done | `blocks.test.ts` ("MAP-3") |
| MAP-4 | done | `packages/import-builder/src/richtext.test.ts`, `blocks.test.ts` |
| NEEDS-1 | done | `apps/usafacts/import.config.ts` (the catalogue), generated into `src/generated/config.ts`; `packages/import-builder/src/generate.test.ts` (default projection), `apps/usafacts/scripts/needs.test.ts`. DECISIONS 0091 |
| NEEDS-2 | done | `packages/core/src/fetch/needs.test.ts` (page-level queries, `in`, `$or`, conditions through a reference, a two-hop `$references`, `$count`, `hasAny`/`hasAll`, all in one statement; mistakes refused at load). DECISIONS 0090 |
| NEEDS-3 | done | `apps/usafacts/e2e/needs.spec.ts` (projections and query results on the page and in the editor's preview; a re-published title shows), dev and prod |
| NEEDS-4 | done | `apps/usafacts/scripts/needs.test.ts` (one statement for the busiest page shape; cycle ends; depth bounded) |
| NEEDS-5 | done | `docs/usafacts-data-needs.md` section 5 |
| MAP-7 | done | `packages/import-builder/src/blocks.test.ts` ("MAP-7": pointer, copy and path as references; unmatched and wrong-type reported; in where-used) |
| IMP-6 | done | `apps/usafacts/e2e/import.spec.ts` (a fixture import opens in the editor; placeholders; a fragment parameter and a prop edited; a legacy color flagged; published without console errors), dev and prod. DECISIONS 0092 |
| SCALE-1 | done | `bun run import:full` (`apps/usafacts/scripts/import-full.ts`), outside verify; FINDINGS "v3 — Page types, phase 2, and the full import (M27, SCALE-1)". DECISIONS 0093 |
| SCALE-2 | done | `bun run measure` (`apps/usafacts/scripts/measure.ts`), outside verify; FINDINGS "v3 — Scale (M28)" |
| SCALE-3 | done | `apps/usafacts/scripts/measure-editor.ts` plus the bulk publish in `measure.ts`. The pages list fix is tested in `packages/editor/src/pages.test.ts` and `packages/core/src/storage/import.test.ts`. DECISIONS 0094 |
| SCALE-4 | done | Measured on a copy of the database. The batched content pass is tested in `packages/core/src/migrate/batch.test.ts`, and MIGRATE-1 to 8 are green. DECISIONS 0094 |
| SCALE-5 | done | `tsc` and language-server timings in `measure.ts`; no fix needed (DECISIONS 0094) |
| SCALE-6 | done | A re-sync of 1,000 changed answer pages in `measure.ts` loads only those 1,000 |
| RT-6 | done | `packages/core/src/content/richmarks.test.ts`, `packages/richtext/src/design.test.ts`, `packages/solid/src/RichText.server.test.tsx`, `packages/import-builder/src/richtext.test.ts`, `apps/reference/e2e/fields.spec.ts` ("RT-6"). DECISIONS 0095 |

## v2 history

v1 (M0 to M9) is done. v2: M11 (Postgres), M12 (`@cms/ui` and the editor shell) and M13 (viewport and style editor) are done, except two SHOULDs of M13 deferred to M19 (STYLEUI-8 and 9, DECISIONS 0048). Review galleries: `docs/gallery/M12` and `docs/gallery/M13`.

**M14 (content platform) is done**: PLAT-1 to PLAT-9. Each has a row under Requirements and a decision record (0049 to 0056). PLAT-10 and PLAT-12 (SEO and feeds, scheduled publishing), SHOULDs, are deferred to M19 (DECISIONS 0057); PLAT-11 (accounts in the database) was removed from v2 by the owner (DECISIONS 0067). Review gallery: `docs/gallery/M14` (82 screenshots). Findings: FINDINGS "v2 — The content platform (M14)".

**M16 (the newspaper) is done**: `apps/demo-news`, with DEMO-1 to DEMO-6 for it and DEMO-NEWS-1 to 4 and 6; DEMO-NEWS-5 has its feed and sitemap but not scheduled publishing (PLAT-12, deferred to M19). Decisions 0061 (`@cms/host`) and 0062. Findings: FINDINGS "v2 — Demo A, the newspaper (M16)". Gallery: `docs/gallery/M16` (the reference editor, and every newspaper page type at three widths in both schemes).

**M17 (the store) is done**: `apps/demo-store`, DEMO-STORE-1 to 5, and DEMO-1 to 6 for it. Core gained external fields resolved once per source per page (DECISIONS 0063) and URL-chosen sort orders (0064); the demo is 0065. Findings: FINDINGS "v2 — Demo B, the store (M17)". Gallery: `docs/gallery/M17`.

**M18 (the restaurants) is done**: `apps/demo-restaurant`, DEMO-FOOD-1 to 6 and 8, and DEMO-1 to 6 for it; DEMO-FOOD-7 (SHOULD) waits for PLAT-12. Decision 0066. Findings: FINDINGS "v2 — Demo C, the restaurants (M18)". Gallery: `docs/gallery/M18`.

**M19 (polish pass) is done**: PG-8 (DECISIONS 0068), PLAT-12 with DEMO-NEWS-5 and DEMO-FOOD-7 (0070), PG-7 (0071), UI-9 (0072), UI-7 (0073), UI-8 (0074), STYLEUI-8 and 9 (0075), PLAT-10 (0076), REVIEW-5 (0077), a faster verify (0069), and the fixes from reading the gallery against section 4 (0078). PLAT-11 and PLAT-13 are removed (DECISIONS 0067). Review gallery: `docs/gallery/M19` (308 screenshots; the new screens are under "Polish"). Findings: FINDINGS "v2 summary" and "v2 — The polish pass (M19)". **M20 so far:** per-scheme raw overrides (VIEW-7, DECISIONS 0079), style values as fragment parameters (FRAG-4, 0080). The `aria-label` override (STYLEUI-9's COULD) is declined, DECISIONS 0081. **Next step:** the M20 gallery and FINDINGS.

## Working with the database

- `bun run db:up` starts Postgres 17 (Docker Compose, port 54329). Docker comes from OrbStack; the scripts find the CLI themselves.
- `bun run dev` in an app prepares its database first (create, migrate, seed if empty). `bun run db:reset [app]` starts one over. `bun run db:psql [database]` opens psql.
- `bun run verify` runs the unit tests and every app's browser tests at once after typecheck and lint (DECISIONS 0069). `bun run e2e` is every app's browser tests in parallel; `bun scripts/e2e.ts demo-news` is some of them; `bunx playwright test e2e/x.spec.ts` in an app is one spec.
- Tests get a database each (`createTestDb`, DECISIONS 0034). `CMS_TEST_DB=pglite` runs a core test file on PGlite instead.
- A change to the built-in tables bumps `SYSTEM_VERSION` and needs `cms migrate:generate` in every app (DECISIONS 0040). It is 3 now: redirects, and an index on each page type's path.

## Working on a site

- Interactive components are `lazy(() => import(…))` entries in the app's `src/islands.ts`, which both `cms.config.ts` and `entry-client.tsx` import. Static components are registered with `deferred(() => import(…))`. Neither may be imported into the config directly: the CLI loads the config without a JSX compiler (DECISIONS 0050).
- Uploaded files live in `.data/media/<database name>` in the app, one folder per database (`CMS_MEDIA_DIR` overrides it). Seeding an empty database empties its folder first.
- `@cms/blocks/styles.css` is the reference site's only stylesheet. It is inlined into published pages and the preview (`entry-server.tsx`, `?inline`), since nothing else links a stylesheet for static components.
- A static component's CSS belongs in the site's stylesheet. Nothing links a stylesheet imported by a component that never reaches the client.
- Tests that publish or delete entries use entries of their own (`cat-cache`, `cat-list`, `page-query-lab`), because the HTML snapshots and the fidelity checks read the other seeded pages in parallel. A page added to `e2e/pages.ts` must not be edited by any test.

## Working on the editor

- `@cms/ui` (`packages/ui`) is the design system; `/admin/_ui` shows every component. Read `docs/SOLID-NOTES.md` ("UI libraries" and "More gotchas") before adding a component.
- e2e helpers for the new shell are in `apps/reference/e2e/editor.ts`: `outlineRow`, `showInsert`, `showOutline`, `pageAction`.
- After a deliberate visual change: `bunx playwright test --project=prod e2e/ui.spec.ts --update-snapshots` in `apps/reference`, and look at the diff of the PNGs before committing.
- `bun run screenshots <milestone>` regenerates the review gallery (DECISIONS 0042).
- Measurements: `bun run seed:large && bun run measure` in `apps/reference`, and `bun scripts/bench-fetch.ts` in `packages/core`. They are not in `verify`, and the large dataset is the only place a slow page statement shows (FINDINGS M14 and M15): run them after any change to `fetch/plan.ts`. The large seed also holds the fragments comparison (`/fragments-nested` against `/fragments-inlined`). Prefix with `MEASURE_DB=pglite` / `CMS_TEST_DB=pglite` for the PGlite side.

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
| M8 | Extensibility | done |
| M9 | Measurement & write-up | done |
| M10 | Remaining SHOULD/COULD | folded into v2 (M12 to M19) |
| M11 | Postgres for real | done |
| M12 | `@cms/ui` and the editor shell | done |
| M13 | Viewport and style editor | done (STYLEUI-8 and 9 deferred, done in M19) |
| M14 | Content platform | done (PLAT-10 and 12 deferred, both done in M19; PLAT-11 removed) |
| M15 | Fragments | done |
| M16 | Demo A: newspaper | done (DEMO-NEWS-5's scheduling done in M19) |
| M17 | Demo B: store | done |
| M18 | Demo C: restaurant | done (DEMO-FOOD-7: scheduling deferred) |
| M19 | Polish pass | done |
| M20 | Stretch | done (the `aria-label` override declined, DECISIONS 0081) |

## Requirements

Only requirements that have been started are listed. Everything else is todo. Core checks live under `packages/core/src`, app checks under `apps/reference`.

| ID | Status | Check in `verify` |
|---|---|---|
| PLAT-9 | done | `packages/solid/src/Blocks.server.test.tsx` ("PLAT-9": blocks of an unregistered component are left out, the rest renders, one error is logged per render however many there are), `preview/PreviewBlocks.test.tsx` ("PLAT-9": a placeholder in the block's place that the editor can select and remove) |
| PLAT-10 | done | `packages/seo/src/routes.test.ts` (the sitemap lists published pages of every page type but not drafts or hidden ones; RSS and Atom feeds of a page type and of a plain type, newest first), `packages/seo/src/meta.test.ts` (the head from the SEO fields, the site's own otherwise; escaping), `apps/reference/e2e/seo.spec.ts` (canonical and Open Graph tags on a published page, hiding it from search, the journal's Atom feed, robots.txt), `apps/demo-news/e2e/site.spec.ts` ("DEMO-NEWS-5"). DECISIONS 0076 |
| FRAG-5 | done | `packages/core/src/fetch/fragments.test.ts` ("FRAG-5": a fragment a global points at comes with the page, also when no page matches), `apps/reference/e2e/fragments.spec.ts` ("FRAG-5": the footer fragment on every page) |
| FRAG-6 | done | `fragments.test.ts` ("FETCH-2": three deep, with parameters and a query inside, one round trip; the editor's read too), `packages/solid/src/Blocks.server.test.tsx` ("FRAG-6"), `e2e/fragments.spec.ts` ("FRAG-6": islands in a twice-placed fragment), and `/fragments` in the page list that RENDER-3, 5, 6, 7 and 8 run over |
| FRAG-7 | done | `fragments.test.ts` ("FRAG-7": self-containment refused, in use can't be deleted, "CACHE-3" invalidation through nesting) |
| FRAG-8 | done | `fragments.test.ts` ("FRAG-8": placement by what is at the fragment's top, on save), `e2e/fragments.spec.ts` ("FRAG-8": the palette offers only fragments that fit, and a drop elsewhere is refused with the reason) |
| FRAG-10 | done | `fragments.test.ts` ("FRAG-10": parameters and instance values follow renamed components and props) |
| FRAG-2 | done | `e2e/fragments.spec.ts` ("FRAG-2": sibling blocks become a fragment with an instance in their place; the fragment has drafts, history and where-used, and can't be deleted in use) |
| FRAG-3 | done | `e2e/fragments.spec.ts` ("FRAG-3": Insert panel group with search, one outline row, its own look on the canvas; edited in place inside a boundary with the "used on N pages" bar; opened by itself with the viewport controls), `packages/solid/src/preview/PreviewBlocks.test.tsx` ("FRAG-3 and FRAG-4"), `e2e/ui.spec.ts` (the fragment screens in the accessibility run) |
| FRAG-4 | done | `e2e/fragments.spec.ts` ("FRAG-4": parameters set per instance with the field's own input, cleared ones fall back; props offered as parameters while editing the fragment), `fragments.test.ts` ("FRAG-4": values checked and indexed like props). Style values as parameters (its COULD, M20): `e2e/fragment-styles.spec.ts` (a style offered from the Fragment tab, set per place from the site's tokens, in the preview and the published CSS) and `core/src/style/styles.test.ts` ("FRAG-4's COULD"). DECISIONS 0080 |
| FRAG-9 | done | `e2e/fragments.spec.ts` ("FRAG-9": detach, then undo) |
| DEMO-1 to 6 (news) | done | `apps/demo-news`: README, ASSETS.md, tokens with dark values, fonts; `e2e/quality.spec.ts` (every page type, both schemes, dev and prod: clean console, axe, RENDER-8), `e2e/bundle.prod.spec.ts` (RENDER-3), `e2e/story.spec.ts`; `scripts/launcher.test.ts` (DEMO-5); header and footer fragments (DEMO-6) |
| DEMO-NEWS-1 to 4 | done | `apps/demo-news/e2e/site.spec.ts` (model, front page, archives with paging, search, islands, the section promo fragment) |
| DEMO-NEWS-5 | done | `site.spec.ts` ("DEMO-NEWS-5": feed and sitemap); `apps/demo-news/scripts/schedule.test.ts` (an update written ahead publishes itself at its time) |
| DEMO-NEWS-6 | done | `apps/demo-news/e2e/story.spec.ts` |
| DEMO-1 to 6 (store) | done | `apps/demo-store`: README, ASSETS.md, tokens with dark values, fonts; `e2e/quality.spec.ts`, `e2e/bundle.prod.spec.ts`; header, footer and feature band fragments |
| DEMO-STORE-1 | done | `apps/demo-store/scripts/commerce.test.ts` (64 products, 8 collections, each with an offer) |
| DEMO-STORE-2 | done | `apps/demo-store/e2e/site.spec.ts` (filter and sort in the URL, variant, basket, checkout to confirmation) |
| DEMO-STORE-3 | done | `scripts/commerce.test.ts` (one round trip and one platform call per page); `site.spec.ts` (external cache tags); core `fetch/external.test.ts` |
| DEMO-STORE-4 | done | `site.spec.ts` (variant picker, add to basket, basket drawer and count across pages, zoom) |
| DEMO-STORE-5 | done | `apps/demo-store/e2e/story.spec.ts` |
| DEMO-1 to 6 (restaurants) | done | `apps/demo-restaurant`: README, ASSETS.md, tokens with dark values, fonts; `e2e/quality.spec.ts`, `e2e/bundle.prod.spec.ts`; header, footer and seasonal promo fragments |
| DEMO-FOOD-1 | done | `apps/demo-restaurant/scripts/reservations.test.ts` (3 locations, 6 menus, 80 dishes, events, press) |
| DEMO-FOOD-2 | done | `e2e/site.spec.ts` (location hours and map, menu from sections and dishes); home and story built from layout blocks with breakpoint styles (`src/seed/index.ts`), checked by `quality.spec.ts` |
| DEMO-FOOD-3 | done | `site.spec.ts` (four pages, choices kept, booking to confirmation); `scripts/reservations.test.ts` (one call per page) |
| DEMO-FOOD-4 | done | `site.spec.ts` (both forms stored as submissions, listed and opened in the editor) |
| DEMO-FOOD-5 | done | `site.spec.ts` (open now, lightbox, dietary filter); `scripts/hours.test.ts` (open now at fixed instants, holidays) |
| DEMO-FOOD-6 | done | `site.spec.ts` (one fragment, a different headline, photo and link on three pages) |
| DEMO-FOOD-7 | done | `apps/demo-restaurant/scripts/seasonal.test.ts` (spring menu up, winter menu down at the equinox; the menus page follows) |
| DEMO-FOOD-8 | done | `apps/demo-restaurant/e2e/story.spec.ts` |
| PLAT-7 | done | `fetch/menus.test.ts` (a menu's page links are reference rows that protect their targets and block publication; a menu read with a page has every address filled in at three depths, in the one round trip, and is picked by name; a page that moves reaches every page showing the menu; links and references nested in any field of a referenced entry resolve the same way), `apps/reference/e2e/menus.spec.ts` (the site header rendered from the menu, nested, with page and web addresses; a menu reordered by dragging and from the keyboard, an item added with a page link and one under it, published and shown in its new order; a page in a menu can't be deleted) |
| PLAT-6 | done | `storage/pages.test.ts` (templates give each page its own block ids, and a template naming an unknown component fails at config load; a path's shape, its fit to the type's route, and uniqueness across page types and stages; the path index; a redirect follows a page through several moves and back, yields to a page published in its place, and goes when its page is unpublished or deleted; a duplicate is a draft with new block ids, its own references and an address beside the original's), `packages/editor/src/pages.test.ts` (suggested addresses, tree order and depth), `apps/reference/e2e/pages.spec.ts` (New page from a type and a template with the address following the title; a refused address; moving a published page and the 301 from its old address; the list as a tree, filtered and searched; duplicate; delete refused with where-used, then allowed, from the list and from the editor) |
| PLAT-5 | done | `packages/blocks/src/blocks.test.tsx` (all fourteen are ordinary static components, valid as inserted; the server HTML of each; gaps and sizes as custom properties; only listed sites are framed, each provider's address rewriting, and what is refused; the form's markup and its handler, honeypot and redirect included), `apps/reference/e2e/starter.spec.ts` (a page of starter blocks laid out from tokens, three columns to one with no media query and no script; the form posting to the site's handler and showing its thanks; in the editor: frames, the palette, props, and the style editor overriding a block's default), and the `/starter` page in every per-page check (`e2e/pages.ts`) |
| PLAT-4 | done | `content/richtext.test.ts` (links to pages, images and embedded blocks' references in the reference index; a page, its text and the text of what it references resolved in one round trip; published and draft reads; invalidation through embedded blocks; unsaved content; deep validation; what may be embedded), `packages/richtext/src/richtext.test.ts` (every toolbar command to the stored document; links by URL and by page id; image and embed nodes; paste from Google Docs and from Word, from real clipboard markup; pasted script, unsafe links and foreign embeds dropped), `apps/reference/e2e/richtext.spec.ts` (the panel's editor end to end and the published HTML it produces; the same editor in place on the canvas, driven by the panel's toolbar, with a dialog, a paste and one undo step; an entry's rich text field), `e2e/editor.spec.ts` ("EDIT-5 and EDIT-8", "EDIT-6"), `e2e/bundle.prod.spec.ts` and `e2e/editor.spec.ts` RENDER-8 (the blog page: production and preview render the same rich text), `e2e/ui.spec.ts` (axe on a form with rich text and on the link dialog) |
| PLAT-2 | done (S3 storage, a SHOULD, not built) | `assets/assets.test.ts` ("PLAT-2": an upload is typed by its bytes, measured and published; refused kinds, empty and oversized files; SVG served sandboxed; descriptive fields; an asset in use can't be deleted, and deleting removes the file and its copies), `apps/reference/e2e/assets.spec.ts` (upload by file dialog and by dropping; search and folder; alt, credit, license, folder and focal point by mouse and keyboard; the picker in an asset field, with upload in place; where used; deletion blocked, then allowed), `e2e/ui.spec.ts` (axe on the library, one asset and the picker, both themes) |
| PLAT-3 | done | `assets/assets.test.ts` ("PLAT-3": variants made on first request and kept, one resize for concurrent requests, crops that follow the asset's focal point, never enlarged, only the listed widths, crops and formats, nothing outside the storage), `packages/solid/src/Image.test.tsx` (`srcset`, `sizes`, width and height, crops, assets that can't be resized), `e2e/assets.spec.ts` ("PLAT-3": the published page's `<img>`, a variant's real size and headers, what a narrow screen downloads), `e2e/bundle.prod.spec.ts` (the journal page's HTML snapshot) |
| PLAT-8 | done | `apps/reference/e2e/bundle.prod.spec.ts` ("PLAT-8": the entry and everything it imports hold the five interactive loaders and no type names, token names or values, plugin code, editor settings, static components or schema builders; only interactive components have a chunk in the public build; under 60 kB). The server refuses to start if an interactive component is missing from the islands map (`missingIslands`) |
| PLAT-1 | done | `fetch/queries.test.ts` ("PLAT-1": every query on a page, nested or not, in the page's one round trip; limit from a prop; filters and paging from the URL, mangled values included; filtering by the page; draft and published; unsaved content; config errors. "CACHE-1": query tags in the dependency set, and publish, unpublish and delete naming them), `apps/reference/e2e/queries.spec.ts` (the `/journal` list paged through the URL, each page of it cached apart; the editor preview re-runs a query when the props it reads change), `e2e/content.spec.ts` ("CACHE-1": a product published into a listed category purges the page that lists it, and deleting it does again) |
| STYLEUI-1 | done | `apps/reference/e2e/style.spec.ts`: five tests drive Layout and Size, Spacing, Position and Typography, Background, Border and Effects, and Visibility, asserting the compiled CSS and the preview's computed styles. A background image is typed as a URL or chosen from the asset library (`e2e/assets.spec.ts` "STYLEUI-1"); gradients (SHOULD) are custom CSS |
| STYLEUI-2 | done | `style.spec.ts` ("STYLEUI-2": tokens listed by name with swatches, both scheme values, the scale's values, one click to a raw value with a unit picker and back), `packages/editor/src/style/model.test.ts` |
| STYLEUI-3 | done | `style.spec.ts` ("STYLEUI-3 and STYLEUI-4": unset shows the computed value, 0 is set, inherited says where from and overrides in place, the section dot), `style/model.test.ts` |
| STYLEUI-4 | done | same test (hover, focus-visible and active at one breakpoint only), `core/src/style/styles.test.ts` ("STYLEUI-4": cascade order of states) |
| STYLEUI-5 | done | `style.spec.ts` ("STYLEUI-5": a component's own sections; an editor limited to tokens), `core/src/style/styles.test.ts` and `core/src/extensibility.test.ts` ("STYLEUI-5": the same rule enforced on save). This is also v1's STYLE-5 |
| STYLEUI-6 | done | `style.spec.ts` ("STYLEUI-6": completion, value validation, a property with its own control is never listed and opens that control) |
| STYLEUI-7 | done | `style.spec.ts` ("STYLEUI-7": copy and paste styles between blocks, clear a breakpoint, each one undo step) |
| STYLEUI-8 | done | `apps/reference/e2e/style.spec.ts` ("STYLEUI-8": variants first in the panel, the preview's computed styles, a block's own style over its variant, undo), `core/src/style/styles.test.ts` ("STYLEUI-8": compiled once each before the blocks' rules, checked at config time and on save), `solid/src/Blocks.server.test.tsx`. DECISIONS 0075 |
| STYLEUI-9 | done | `apps/reference/e2e/html.spec.ts` (an element from the component's list, an anchor per block, a clash refused, a published in-page link that lands on it), `apps/reference/src/anchors.test.tsx` (every component of the four sites puts the anchor beside its class), `core/src/style/styles.test.ts` ("STYLEUI-9"). DECISIONS 0075 |
| STYLEUI-10 | done | `style.spec.ts` as a whole (10 tests), in dev and prod |
| VIEW-7 | done | `style/styles.test.ts` ("VIEW-7"), and the style panel's swatches show both values (`style.spec.ts` "STYLEUI-2"); per-scheme overrides of raw values (its COULD, M20): a "Dark" state, `style.spec.ts` ("VIEW-7": set in the panel, compiled on the site's theme attribute, shown in the dark preview and not the light one) and `core/src/style/styles.test.ts` ("VIEW-7"). DECISIONS 0079 |
| VIEW-1 | done | `packages/editor/src/viewport.test.ts` (presets placed by breakpoints), `e2e/viewport.spec.ts` ("VIEW-1 and VIEW-3": choosing one sets the frame's width and height, and the page's media queries follow) |
| VIEW-2 | done | `e2e/viewport.spec.ts` ("VIEW-2 and VIEW-5": typed width and height, dragging the edges, keyboard, the ruler's breakpoint marks, snapping) |
| VIEW-3 | done | `viewport.test.ts` (host presets extend or replace), `e2e/viewport.spec.ts` (the reference app's "Small phone"; saving and removing a preset of the user's own, kept across sessions) |
| VIEW-4 | done | `e2e/viewport.spec.ts` ("VIEW-4": zoom changes the drawn size, not the CSS width or the media queries; the block toolbar follows; fit never enlarges), `viewport.test.ts` |
| VIEW-5 | done | `e2e/viewport.spec.ts` ("VIEW-2 and VIEW-5": the style panel's breakpoint follows the width, and choosing one resizes the preview), `viewport.test.ts` |
| VIEW-6 | done | `e2e/viewport.spec.ts` ("VIEW-6": `prefers-color-scheme` and the host's attribute inside the preview, the site's colors change, the editor's don't, kept per user). Browser check in DECISIONS 0043 |
| VIEW-8 | done | all of the above, plus "RENDER-8 …, dark" for the six reference pages: canonical DOM, compiled CSS and every element's computed colors equal production under dark emulation |
| VIEW-9 | done | `e2e/viewport.spec.ts` ("VIEW-9 and VIEW-3": size, zoom and scheme in the editor URL; a draft link carries the scheme), `viewport.test.ts` |
| UI-1 | done | tokens and every component UI-1 lists (about 30 exports) in `packages/ui`. `packages/ui/src/tokens.test.ts`: no literal color, length or duration outside `tokens.css` (the editor's CSS included); every token used is defined; dark values exist. Behavior: `apps/reference/e2e/ui.spec.ts` |
| UI-2 | done | `e2e/ui.spec.ts` ("UI-2": the reference app's accent, logo and name; both plugins and the preview's outlines follow them in both themes; the theme is kept per user across sessions), `tokens.test.ts` (overrides per scheme, contrast color), `storage/store.test.ts` ("UI-2": preferences) |
| UI-3 | done | `e2e/ui.spec.ts`: five keyboard tests over the gallery (choice controls, inputs, overlays, structure, color picker) and axe on the gallery, every editor screen and the sign-in page, in both themes, failing on serious or critical violations |
| UI-4 | done | every screen is built from `@cms/ui`; `styles.ts` is deleted. The whole editor suite runs on the new screens, and `tokens.test.ts` holds the editor's CSS to tokens |
| UI-5 | done | `e2e/editor.spec.ts` ("UI-5": breadcrumb and state, tabs on both sides, palette search and groups including Fragments, panels that resize by drag and keyboard, remember their size and collapse). The viewport switch is the interim breakpoint one until VIEW-1 |
| UI-6 | done | `e2e/editor.spec.ts` ("UI-6": outline in the host's accent, toolbar at the block with parent, move, duplicate, delete and more, the context menu on the canvas and the outline, the ancestor path) |
| UI-7 | done | `apps/reference/e2e/palette.spec.ts` (⌘K: a preview size, a block inserted and saved before leaving, a panel, keyboard choice among matches, going to another page; from a list, to a screen and a page; `?` lists the shortcuts); `feedback.spec.ts` (an unsaveable draft is not left) |
| UI-8 | done | `apps/reference/e2e/lists.spec.ts` (columns chosen and kept, a saved search, two entries published and unpublished together; a form's group, a field shown only once it applies, actions in view at the bottom of a long form); `content.spec.ts` ("DATA-6": history in a drawer); `core/src/schema/showif.test.ts` (showIf, and hidden fields not required) |
| UI-9 | done | `apps/reference/e2e/feedback.spec.ts` (a form's problems linked to their fields and shown beside them, a page field's problem leading to the Page tab and the field, toasts for save and publish); `ui.spec.ts` (toasts in the notifications region) |
| REVIEW-1 | done | `bun run screenshots M12` wrote `docs/gallery/M12/` (52 pictures and `index.html`). Not in `verify`. Demo pages, style sections and viewport presets join as those milestones land |
| REVIEW-2 | done | `e2e/ui.spec.ts` ("REVIEW-2"): 16 baselines in `e2e/__snapshots__/ui-*.png`, compared in the production project |
| REVIEW-3 | done | `ui.spec.ts` imports the same console-guard fixture as every other spec, in dev (Solid diagnostics on) and prod |
| REVIEW-4 | done | `/admin/_ui` (`packages/ui/src/gallery/Gallery.tsx`), a lazy chunk; also reachable from the account menu ("Design system") |
| REVIEW-5 | done | `docs/GETTING-STARTED.md` and `docs/PLUGINS.md`, which show `apps/hello` file for file: `apps/hello/scripts/guide.test.ts` (every file shown, and as it is), `apps/hello/e2e/getting-started.spec.ts` (the guide's last step: the page served, edited, the plugin's panel and action, published), in dev and prod. Also v1's QUAL-4. DECISIONS 0077 |
| PG-1 | done | the whole core suite runs on `createPostgresDb` (`bun test` in `packages/core`); `db/postgres.test.ts` checks the pool, value types through both adapters, concurrent transactions and persistence across connections |
| PG-2 | done | `compose.yaml` (pinned `postgres:17.12-alpine`, named volume, healthcheck) and `scripts/db.ts`. `verify` itself runs `db up`; `db:reset` runs before every e2e server start. `db:down` and `db:psql` were run by hand |
| PG-3 | done | the `verify` script: `db up --clean-tests`, then typecheck, lint, the core and app suites and e2e on Postgres, plus `test:pglite` (adapter, storage, fetch, migrations and the CLI on PGlite) |
| PG-4 | done | `apps/reference/scripts/persistence.test.ts`: an unmigrated database stops startup; content written by one process is read by the next; only `db:seed` seeds, and only once |
| PG-5 | done | `cli.test.ts` (`cms migrate`, `migrate status`, `check` as real processes), `migrate/migrate.test.ts` and `migrate/scenario.test.ts` (MIGRATE-8), all on Postgres |
| PG-6 | done | measured, not gated: FINDINGS "v2 — Postgres for real", from `packages/core/measurements/fetch.*.json` and `apps/reference/measurements/*.postgres.json` against `*.pglite.json` |
| PG-7 | done | `core/src/fetch/search.test.ts` (stemmed search over text and rich text, phrases and exclusions, ranking, counts, a query prop from the address in one statement); `core/src/cache/share.test.ts` (a publish heard by another process through NOTIFY); `apps/demo-news/e2e/site.spec.ts` ("DEMO-NEWS-2 and PG-7": search by text) |
| PG-8 | done | `core/src/storage/store.test.ts` ("PG-8": stale saves refused, reload, publish counts as a change); `apps/reference/e2e/concurrency.spec.ts` (two editors on a form and on a page: refused, told, reloaded) |
| PLAT-12 | done | `core/src/storage/schedule.test.ts` (due and not yet due, invalidation, failure kept with the reason, cancel); `apps/reference/e2e/schedule.spec.ts` (scheduled from the page menu, listed and cancelled on the Scheduled screen, published by the server when due) |
| MODEL-1 | done | types, page types, components, tokens and plugins are all declared in `cms.config.ts`; `migrations:check` in `verify` fails if the stored structure drifts from it. The editor has no schema screens (its only routes are pages, entries of a type, and one entry) |
| MODEL-2 | done | `packages/solid/src/component.types.tsx` and `schema/projection.types.ts` (tsc) |
| MODEL-3 | done | every field kind has validation (`storage/store.test.ts`, `style/styles.test.ts`), a storage mapping (`storage/store.test.ts` "DATA-1"), a default editor input (`apps/reference/e2e/editor.spec.ts` "EDIT-5 and EDIT-8"; the date, datetime, token and JSON inputs exist but no test drives them) and a migration path (`migrate/scenario.test.ts`). References to several types: `fetch/fetch.test.ts` ("MODEL-3"), `schema/projection.types.ts` |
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
| EXT-1 | done | `apps/reference/e2e/editor.spec.ts` ("EXT-1": the swatch input gets the value, sets it, and replaces the default input for color tokens) |
| EXT-2 | done | `editor.spec.ts` ("EXT-2 and EXT-5": a panel and a toolbar action registered by a plugin) |
| EXT-3 | done | `packages/core/src/extensibility.test.ts` ("EXT-3") |
| EXT-4 | done | `extensibility.test.ts` ("EXT-4"), `apps/reference/e2e/auth.spec.ts` (sign-in, refusal without a session, an editor who may not publish) |
| EXT-5 | done | `extensibility.test.ts` ("EXT-5"), `editor.spec.ts` (the two reference plugins: `apps/reference/src/plugins`) |
| FETCH-1 | done | projections are required by `f.ref`/`f.refs` (tsc) and checked at config load |
| FETCH-2 | done | `fetch/fetch.test.ts` ("FETCH-2") |
| FETCH-3 | done | `fetch/fetch.test.ts` ("FETCH-3") |
| FETCH-4 | done | `fetch/fetch.test.ts` ("FETCH-4") |
| FETCH-5 | done | `storage/store.test.ts` ("FETCH-5") |
| CACHE-1 | done | entry and asset ids: `fetch/fetch.test.ts`, `e2e/cache.spec.ts`. Query tags: `fetch/queries.test.ts` ("CACHE-1"), `e2e/queries.spec.ts` |
| CACHE-2 | done | `cache/cache.test.ts` (headers; a tagged cache purged by invalidation), `apps/reference/e2e/cache.spec.ts` (the reference host) |
| CACHE-3 | done | `fetch/fetch.test.ts` ("CACHE-1 and CACHE-3"), `cache/cache.test.ts` (the webhook listener), `e2e/cache.spec.ts` |
| CACHE-4 | done | `e2e/cache.spec.ts`: page responses carry no `Cache-Control`; nothing in `@cms/core` sets one |
| EDIT-1 | done | `apps/reference/e2e/editor.spec.ts` (RENDER-8 runs through the iframe preview with the real components) |
| EDIT-2 | done | `editor.spec.ts` ("EDIT-2"): hovering and selecting each outline and label the block; the canonical `<main>` and a sibling's bounding box are unchanged |
| EDIT-3 | done | `apps/reference/e2e/editor.spec.ts` ("EDIT-3"): palette to canvas, within the canvas, within the outline, drop indicators, a refused drop |
| EDIT-4 | done | `packages/solid/src/preview/PreviewBlocks.test.tsx`, `editor.spec.ts` ("EDIT-4") |
| EDIT-5 | done | inputs for every field kind, generated from the schema, for block props and page fields: `editor.spec.ts` ("EDIT-5 and EDIT-8"). Date, datetime, token and JSON inputs exist but aren't exercised by a test. Custom inputs are EXT-1 |
| EDIT-8 | done | `editor.spec.ts` ("EDIT-5 and EDIT-8"): search, a preview line per result, single and page-link picking; the preview resolves the new reference through `resolveRefs` |
| EDIT-6 | done | `editor.spec.ts` ("EDIT-6"): plain and rich text edited on the canvas; `packages/solid/src/edit.test.ts` and `e2e/published.spec.ts` (the marker renders nothing in production). Rich text uses `contenteditable` and a DOM reader, not an editor library |
| EDIT-7 | done | `apps/reference/e2e/editor.spec.ts` ("EDIT-7"): token picker, raw value, add and remove, breakpoint switch with the preview resized, persisted on save |
| EDIT-9 | done | undo/redo, delete, duplicate, copy/paste with shortcuts, in the editor and with focus in the preview: `editor.spec.ts` ("EDIT-9"), and pasting on another page ("EDIT-9: a block copied on one page…") |
| EDIT-10 | done | `editor.spec.ts` ("EDIT-10"): autosave, publish, unpublish, discard, and a draft at its real URL through a signed link; `packages/core/src/preview-token.test.ts` |
| EDIT-11 | done | `apps/reference/e2e/content.spec.ts` ("EDIT-11": search, sort, pagination; a schema-generated form that creates, validates, publishes and deletes) |
| EDIT-13 | done | every e2e test imports `test` from `e2e/fixtures.ts`, whose console guard fails on any warning, error or page error. That covers the whole editor suite (`editor.spec.ts`, `content.spec.ts`, `auth.spec.ts`, `cache.spec.ts`), in dev builds with Solid's diagnostics on and in prod builds |
| QUAL-1 | done | measured and recorded in FINDINGS.md from `apps/reference/scripts/measure.ts` and `measure-editor.ts` (`bun run measure`; not part of `verify`, which has no numeric targets) |
| QUAL-2 | done | `packages/core/src/quality.test.ts` ("QUAL-2": no tracking code, one configured outbound call), `e2e/bundle.prod.spec.ts` (published pages request nothing off their own origin) |
| QUAL-3 | done | `oxlint` rule `typescript/no-explicit-any`, `quality.test.ts` ("QUAL-3"), and `apps/reference/src/public-api.types.ts` (tsc: nothing host code receives is `any`) |
| DATA-7 | done | `apps/reference/scripts/large-seed.test.ts` (the generator at small scale); `bun run seed:large` for the full dataset |
| FRAG-1 | done (constraint) | DECISIONS 0013 explains how fragments would plug in. `blocks` is a field kind on any type, and reference extraction, validation, resolution and the content pass all walk it wherever it is (`migrate/scenario.test.ts`, `fetch/fetch.test.ts`) |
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
| RENDER-6 | done | console guard in `e2e/fixtures.ts`, dev and prod, over every page in `e2e/pages.ts` plus `/sandbox`. A new reference page must be added to that list |
| RENDER-7 | done | `e2e/bundle.prod.spec.ts` |

## Known gaps carried forward

- Opening the editor on a 500-block page takes about three times as long as before M12 (FINDINGS "v2 — The editor on its own design system"). Editing speed is unchanged.
- The palette can't be dragged into the outline any more: they are tabs of one panel (DECISIONS 0038).
- The where-used list still shows entry ids rather than labels (DECISIONS 0039, UI-8).
- Visual baselines are recorded on macOS and are specific to it (DECISIONS 0042).
- Styles are min-width rules, so the editor opens editing the widest breakpoint (DECISIONS 0044 says why that may surprise, and what the alternative is).
- Menus (DECISIONS 0055): three levels, declared, not arbitrary depth; a drag doesn't scroll the page or move an item between levels; an item links to a page or a web address, so an entry that isn't a page is reached through its page.
- Rich text (DECISIONS 0052): only static components with props can be embedded; text shown inside an interactive component draws no embedded blocks; the text of what an embedded block references comes back with its own references unresolved (one level is resolved, not two); an embedded block is not reached by component migrations; there are no tables.
- Query props (DECISIONS 0049): two paged lists of one component on a page share their URL parameter; a query's sort column has no index of its own; the editor preview shows a list's first page and re-runs a query only when the props it reads change, not when a listed entry is edited elsewhere.
- Assets (DECISIONS 0051): storage is the local filesystem only (S3 is a SHOULD); folders are one level of names, with no tags; a file can't be replaced in place; resized copies are only removed with their asset; an image used as a CSS background isn't in "where used", because a raw style value isn't a reference; and there is no per-request size limit below the library's own 25 MB.
- A dev database made before a seed change keeps its old content: `bun run dev` migrates it but seeds only an empty one. `bun run db:reset reference` starts it over with the `/journal` page.

- v1 SHOULDs not built, each now owned by a v2 requirement: unknown-component placeholder RENDER-9 (PLAT-9), getting-started doc QUAL-4 (REVIEW-5, done), `showIf` and grouping MODEL-6 (UI-8, done). (STYLE-5 is done, as STYLEUI-5.)
- A test-database template is reused until the next `verify` or `bun scripts/db.ts clean` (DECISIONS 0034).
- The e2e editing tests share the `/sandbox` page across parallel workers. On a connection pool their timing is less forgiving than it was on PGlite; one test needed a real wait (FINDINGS v2). If flakes appear, give each editing test its own page.

- `page.fields` and globals from `fetchPage` are typed loosely in host code (`Record<string, unknown>`). `cms.find` results are typed.
- `cms.find` has no cursor pagination and can't filter or sort on JSON-stored fields (DECISIONS 0027).
- An island whose root nodes are all removed and re-created is untested (FINDINGS Q1).
- The dev server holds its `Cms` on `globalThis`, so a config change still needs a dev-server restart to be picked up (startup then fails fast if the schema is out of sync).
- Migration transforms and the content pass run row by row in JavaScript (DECISIONS 0019).
- Tailwind isn't installed in the reference app; the adapter is unit-tested only (DECISIONS 0022).
- STYLE-5 (restricting properties and raw values per role or page type) isn't built.
- Access rules that depend on an entry's data don't filter lists and queries (DECISIONS 0030).
- The reference app's auth is a demo: plain-text passwords in a fixed list (DECISIONS 0031).
- The preview applies prop defaults at the top level only (FINDINGS Q3).
- e2e editing tests write drafts to the `/sandbox` page and start by discarding any draft (`openEditor(..., { fresh: true })`). Other tests must not depend on its draft content.
- Blocks can't be dragged from the canvas to the outline, and touch dragging is untested (DECISIONS 0024).
