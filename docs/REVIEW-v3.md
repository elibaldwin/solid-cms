# Review after v3

This is a review of everything built through v3 (M0 to M29). It covers decisions, architecture, code, tests and docs, and it looks for what would most improve quality across the project.

**How it was done.** Five reviewers each read one area in full:
- `packages/core`;
- the editor and frontend packages;
- the importer and `apps/usafacts`;
- the apps, scripts and tests;
- the decisions and docs, checked against the code.

The findings marked ✔ were also re-read in the code for this document. The rest are as the reviewers reported them, with their own CONFIRMED or SUSPECTED status. Effort is S (hours), M (a day or two) or L (more). Line numbers are as of commit `399e239`.

## Summary

The architecture is sound and worth keeping:
- one compiled statement per page over real tables and a reference index;
- an operation model shared by undo, the preview and autosave;
- styles stored as token names;
- islands in a document that isn't hydrated;
- template databases per test file.

Section 9 lists what to keep.

The weaknesses cluster in five places:

1. **Stateful and concurrent paths.**
   - The editor's save state;
   - the importer's finish loop and re-sync;
   - the scheduler's claim;
   - page path uniqueness.

   Each works on the happy path, and has a concrete failure under an edit during a save, a second process, or a crash. These are the bugs to fix first. Several mean silent data loss.
2. **Access checks are uneven.**
   - Some read paths skip the access rules entirely.
   - Two editor server functions skip the session check.
   - A test asserts one of the leaks as intended behavior.
3. **Duplication from accretion across milestones.**
   - Two query languages with two compilers.
   - The same 135-line server module in every app.
   - Every app's e2e importing helpers from `apps/reference`.
   - Two draft lifecycles in the editor.
   - Two command palettes.
4. **Evidence that's weaker than the docs say.**
   - The import's round trip checks storage, not the transform.
   - The most bug-prone module (the editor session) has no unit tests.
   - A few acceptance checks test less than their requirement.
5. **Docs that drifted.**
   - PROGRESS contradicts itself and the code.
   - DECISIONS has no way to mark an entry superseded.
   - Owner questions sit unasked in FINDINGS and DECISIONS.

None of this argues for a rewrite. It argues for a quality milestone before v4's features: fix sections 1 and 2, consolidate the duplicated pieces in section 3, and add the tests that would have caught the bugs in section 1.

## 1. Fix first: correctness and data loss

1. **A re-sync overwrites edits made in the CMS.** ✔ Found independently by two reviewers. Effort M.
   - `importEntries` treats an entry as unchanged only when `cms_entries.updated_at` equals Builder's `lastUpdated` (`packages/core/src/storage/store.ts:673`).
   - Every CMS save or publish sets `updated_at = now()` (`store.ts:279`, `:491`). So the next `load` rewrites every imported entry an editor has touched back to Builder's version, without a word.
   - The usafacts e2e relies on exactly this to reset its page (`apps/usafacts/e2e/import-fixture.ts:62`).
   - The root cause: `updated_at` means three things at once: the sync marker, the optimistic-concurrency revision (DECISIONS 0068), and the time shown in the UI.
   - **Fix:** keep the source's revision, and a hash of the transformed data, in a provenance record per imported entry. On re-sync, skip and report entries edited since their import, unless `--overwrite-edits` is given.
   - The hash also fixes the next item: an entry whose transform output changed (assets loaded later, a target that now exists, an importer fix) but whose Builder timestamp didn't is never rewritten today.
2. **An import can loop forever.** ✔ The core reviewer's probe test hung. Effort S–M.
   - `finishImport` (`store.ts:372`) repeats until no parked reference is bad.
   - When a refused entry can't be removed because something already references it, `unload` (`store.ts:349`) catches the foreign-key error. But the transaction has rolled back, so the parked rows survive and the loop never ends.
   - A LOAD-2 re-run of a referenced entry with a now-dangling reference triggers it.
   - The staging tables are also shared, and emptied with `truncate`, so two imports at once corrupt each other.
   - **Fix:**
     - delete the parked rows outside the failed transaction, and record the entry as kept-with-warning;
     - take an advisory lock around `importEntries`;
     - add a regression test.
3. **The editor's save state can lose edits.** ✔ Effort M. All four of these are in `packages/editor/src/session.ts`:
   - `saveNow` (`:287`) sets `"saved"` unconditionally. An edit made while the save is in flight is shown as saved, `settle()` then skips it, and leaving the page drops it to an unowned timer.
   - An edit while in conflict sets `"dirty"`, which hides the conflict callout. `leaveFor` (`PageEditor.tsx:286`) only guards `"failed"`, so leaving drops the edits.
   - `discard()` (`:375`) doesn't go through `inTurn`, so an in-flight autosave can bring the draft back.
   - Network errors are never caught. The status sticks at "Saving…", and `resolveSoon` leaves an unhandled rejection.
   - **Fix:** an explicit state machine with an edit generation, so "saved" is set only if nothing changed since the save began. Every write goes through `inTurn`, errors become `"failed"`, and the conflict state is a flag apart from dirty.
   - `EntryForm.tsx` has its own copy of the draft lifecycle, and likely the stale-read bug that SOLID-NOTES records for M22 (`snapshot(state.data)` at `:99`). Extract one `createDraft(api, id)` for both.
4. **Most ways out of the editor don't guard unsaved changes.** Effort S–M.
   - There is no `beforeunload` anywhere.
   - These all skip `leaveFor`: the breadcrumb (`PageEditor.tsx:513`), the shell's nav links (`AppShell.tsx:70,87,127`) and browser Back (`router.ts:14`).
   - `EntryForm` has no guard at all.
   - **Fix:** a `beforeLeave` hook in the router, plus `beforeunload` while dirty.
5. **LOAD-2's removal bookkeeping forgets entries.** Effort S.
   - `state.loaded[name].ids` is replaced by the ids present (`packages/import-builder/src/load.ts:416`), so ids whose removal was refused are never retried.
   - `removeEntries` is all-or-nothing per model (`store.ts:711`).
   - The real import's `.import/load-state.json` has no `ids` for any model, so anything Builder deletes before the next sync is orphaned for good.
   - **Fix:** derive "brought in by import" from the provenance in item 1 rather than a side file, and remove per entry.
6. **A migration's data transform leaves the reference index stale.** Effort M.
   - `applyMigration` rewrites rows without rebuilding `cms_refs` (`packages/core/src/migrate/runner.ts:108`).
   - `migrateContent` returns early when components are unchanged, so nothing else rebuilds it (`migrate/content.ts:188`).
   - Where-used, publish blocking, invalidation and projected references then go wrong.
   - `readRows` also reads whole tables, missing SCALE-4's batching.
   - **Fix:** run transforms through `migrateContent`'s batched loop, which already rebuilds references.
7. **A scheduled publish can be lost.** Effort S.
   - The scheduler claims an item by deleting it, then publishes, then re-inserts it on failure (`packages/core/src/server.ts:279`). A crash in between loses it.
   - **Fix:** claim with `for update skip locked`, or a `claimed_at` column, inside a transaction.
8. **Two saves can claim the same page path.** Effort M.
   - `pathTaken` (`store.ts:242`) checks before writing, with no lock or constraint.
   - The page plan then serves whichever row `limit 1` returns (`fetch/plan.ts:271`).
   - **Fix:** a `cms_paths(path, stage)` table with a unique key, or an advisory lock on the path's hash.
9. **Names can collide in SQL.** Effort S–M.
   - `defineConfig` doesn't check the mapped names (`packages/core/src/storage/names.ts:18`, `schema/config.ts:455`):
     - `fooBar` and `foo_bar` become the same column;
     - `blogPost` and `blog_post` become the same table;
     - fields named `entryId`, `stage` or `cmsSearch` hit system columns;
     - a field name with a `.` is read as a path through a reference;
     - component names go into jsonpath unescaped (`plan.ts:130`).
   - FIELD-2 accepts names as they are, so these now arrive from imports and fail late as SQL errors.
   - **Fix:** check every mapped name once in `defineConfig`. Route all column names through one function: there are about 15 scattered `quote(snake(x))` calls, and `fetch/search.ts:39` has its own `snake`.
10. **Duplicate page paths across models refuse whole pages.** Effort S.
    - The importer finds duplicates per model and before normalizing (`analyze.ts:197`), while core enforces one path across all page tables. So `/a` and `/a/`, or the same path in two page models, refuse a page instead of renumbering it.
    - The `-2` suffix isn't checked against existing paths.
    - **Fix:** normalize once in analyze, check duplicates across all page models, and pick a free suffix.

## 2. Access and security

Real authentication is out of scope (PLAT-11 removed). The access rules, though, are a platform feature (EXT), and these gaps hold whatever authentication sits in front of them.

1. **Some reads skip the access rules.** ✔ Effort M.
   - `as(user)` spreads `...reads` unwrapped (`packages/core/src/server.ts:141`), so `fetchPage`, `resolveContent`, `resolveRefs` and `status` never check access. `as(null).fetchPage(path, { stage: "draft" })` reads drafts.
   - `list`, `search`, `find` and `count` call the rule without the entry's data, so a rule based on the data can't filter rows. `get` refuses an entry that `find` then returns.
   - `packages/core/src/extensibility.test.ts:101` asserts that leak: anonymous `find` at stage draft returns both notes, one of which `get` refuses.
   - **Fix:**
     - wrap every read;
     - either filter rows by the rule, or refuse rules that depend on data where they can't apply;
     - correct the test.
2. **`updateAsset` and `deleteAsset` don't require a session.** ✔ Effort S.
   - Every other editor server function goes through `editorCms()`, which refuses a caller with no user. These two don't (`packages/host/src/editor-api.ts:281-297`).
   - With no access rules, `as(null)` allows everything. That's `apps/hello`, the app GETTING-STARTED teaches.
   - The test titled "the editor's server functions refuse a caller with no session" only checks that `/admin` redirects (`apps/reference/e2e/auth.spec.ts:29`).
   - **Fix:** require the session. Add a shared e2e check that calls every editor server function anonymously and expects a refusal in every app.
3. **The page cache has no bound.** Effort S.
   - DECISIONS 0029 called the per-process unbounded cache "not for production". 0061 then moved it into `@cms/host` for every site (`host/src/site.ts:72`).
   - Its key includes the URL parameters that queries read (`?q=`, `?page=`), so arbitrary values grow it without limit.
   - **Fix:** an LRU with a byte cap.
4. **Picker search reads the whole table on every keystroke.** Effort S.
   - `store.ts:603` lists the type, then filters in JavaScript. At 37k pages that's a full scan per keystroke.
   - **Fix:** use the full-text column, or `ilike … limit`.

No SQL injection was found. `find` passes values as parameters, field names are checked against the schema before quoting, and query props read values from JSON instead of splicing them in.

## 3. Architecture and consolidation

1. **One query language, not two.** Effort L. Found independently by two reviewers.
   - `cms.find` (`fetch/find.ts`, DECISIONS 0027) has `and`/`or`, nested objects through references and `contains`.
   - Query props (`fetch/queries.ts`, 0049 and 0090) have `$or`, dotted paths, `has`/`hasAny`/`hasAll`, `$references` and `$count`.
   - Each can do things the other can't. `stageSql` and the `operators` map are copied between them.
   - **Fix:** one condition type (a discriminated union, which also removes most of the casts in `queries.ts`) and one compiler. NEEDS-2's operators then come to `find` for free.
2. **Make an app small.** Effort M–L.
   - `src/server/editor.ts` (135 lines) is byte-identical in five apps and in GETTING-STARTED. Every new editor API method has meant editing six files.
   - The upload client, the preview entry, the auth glue and `cms.db.ts` are copied too, and apps reach into `../../scripts/db.ts`.
   - `apps/hello` is about 450 lines of wiring.
   - **Fix:**
     - have the `cmsEditor()` Vite plugin generate the server-function module;
     - ship the editor mount and upload client from `@cms/editor`;
     - move `prepare`, `reset` and `seed` into the `cms` CLI.
3. **A `packages/e2e`.** Effort S–M.
   - There are 18 imports of `../../reference/e2e/*` from other apps.
   - `quality.spec.ts` and `bundle.prod.spec.ts` are copied across the demos. The copies lost the fixture's check for HTTP errors (`demo-news/e2e/quality.spec.ts:25`).
   - **Fix:** fixtures, editor helpers, `defineCmsPlaywrightConfig({ app, ports })` and a shared site-quality suite.
4. **Core's internal layers.** Effort M.
   - The folders import each other in cycles:
     - `schema/config.ts` and `fetch/queries.ts` import each other;
     - `storage/store.ts` imports cache tags from `fetch`;
     - `migrate/plan.ts` imports DDL from `fetch/search`;
     - `assets/library.ts` imports from `server`.
   - So the editor's import of `@cms/core` pulls in the SQL compiler.
   - `index.ts` and `server.ts` export internals: `refSites`, `expandProjection`, `planPageFetch` and others.
   - Also, `plan.ts:18` keeps a table-alias counter as module state that several modules reset and bump.
   - **Fix:**
     - move query validation into `schema/`, cache tags into `cache/` and search DDL into `migrate/`;
     - trim the exports to what apps use;
     - pass the alias generator in a compile context.
5. **The page statement is one for the whole config.** Effort M.
   - `fetch/plan.ts` emits a `CASE` arm for every reference site. On usafacts that's 97 KB of SQL for every page type.
   - Answer pages read in 47 ms, and M28 accepted that without a profile. DECISIONS 0056 named pruning the arms as "the next step if a demo's config makes it matter", and usafacts does.
   - **Fix:** `EXPLAIN ANALYZE` one answer page first. Then one statement per page type, pruned by `allowedComponents`.
   - Related: `db/postgres.ts:35` forces generic plans for every statement, though its reason ("every statement finds rows by key") holds only for page reads. PGlite gets neither setting, so its numbers don't reflect production. Scope the setting to the page plan.
6. **The editor's structure.** Effort M.
   - `PageEditor.tsx` is 795 lines with about six concerns, and it's the most-changed file.
   - ⌘K, `?`, the command list and the "is the user typing" check each exist twice or three times. The shortcuts table is a hand-kept copy of the session's key map.
   - **Fix:**
     - extract `connectPreview()`, `BlockToolbar`, `Inspector` and one command registry;
     - group the flat `src/` (34 files) into `page-editor/`, `content/` and `shell/`.
   - Also two animation-frame loops run at 60 Hz for the editor's whole life (`PageEditor.tsx:159`, `solid/src/preview/Overlay.tsx:77`), forcing layout while typing. Run them only while something is selected or hovered, or drive them from observers.
   - The preview and the published renderer share block logic only by copy (`Blocks.tsx:20`, `PreviewBlocks.tsx:155`). The missing-required-prop guard exists only in the preview.
7. **Plugins can't add screens.** Effort M.
   - Extensions offer field inputs, plus panels and actions in the page editor only (`editor/src/extensions.ts:35`). There are no routes or screens, no list or form hooks, and no server API.
   - The original notes ask for plugins across "many different parts of the editor".
   - DECISIONS 0018's condition for revisiting the router has been met: view state is read from `location.search` outside it, and fragment routes are nested.

## 4. Tests and `verify`

1. **Unit-test the stateful modules that e2e finds bugs in.** Effort M.
   - The editor session changed in 20 commits, with two race fixes found only by e2e under load. It has no unit test.
   - `createSession` already takes its API and bridge as inputs, so a test with a fake API whose promises the test controls is cheap. Cover an edit during a save, conflicts, discard, save then publish, and undo coalescing.
   - `packages/host` (871 lines) has no tests, and `passWithNoTests` hides that. A test of `editor-api` against a test database would have caught 2.2.
2. **Add regression tests for section 1.**
   - An edit then a re-sync.
   - A refused entry that's referenced.
   - Two imports at once.
   - A transform that touches references.
   - Concurrent path claims.
   - The name collisions.
   - Access on every read.
   - The importer's untested cases: an interrupted load, assets added later, path collisions.
3. **Parallel `verify` runs break each other.** Effort M.
   - `--clean-tests` force-drops every `cms_test_*` database on the shared server, including another session's (`scripts/db.ts:51`).
   - The e2e database names and ports are fixed.
   - The demo-store mocks silently reuse whatever answers on their port (`apps/demo-store/src/server/commerce.ts:14`).
   - **Fix:** a run id in database names and ports. Drop only test databases whose pid is dead. Mocks fail instead of reusing.
4. **Cut what `verify` runs twice.** Effort S.
   - The reference suite runs 141 dev and 170 prod tests, mostly the same specs. Run the editor specs in dev only, and keep prod for the published-site specs plus one editor smoke test: about 40% fewer reference tests.
   - Make `story-dev` depend only on `dev`, and `story-prod` only on `prod` (`demo-*/playwright.config.ts:18`).
5. **Parallel specs share data by convention.** Effort M.
   - `cache.spec.ts` and `content.spec.ts` assert `/about` stays a cache hit across a publish, while other files running at the same time publish its header dependencies.
   - **Fix:** a unit check that lists the entries each spec changes and fails on overlap, or specs that create their own entries.
6. **Small but real.**
   - `verify` names each app for `migrations:check`, so a new app silently skips it (root `package.json`).
   - `packages/seo/src/routes.test.ts:32` hard-codes a template key that goes stale after a schema change.
   - Lint has no `no-floating-promises` or `no-misused-promises`, despite the async races fixed so far. Turn on oxlint's type-aware mode for those two.

## 5. The importer

Beyond 1.1, 1.2, 1.5 and 1.10:

1. **The round trip proves less than FINDINGS says.** ✔ Effort M.
   - IMP-4 compares the transform's output with what storage returns (`load.ts:343`, `:433`). "398 compared, 0 differences" therefore tests storage, not the mapping from Builder.
   - 507k values are filed as `legacy`, including 100k FlourishLive and 92k Chart options, exactly the components v3 lists as future renderers. Undeclared component options are dropped (`blocks.ts:167`), while undeclared model keys keep a Legacy field.
   - "All the rest came over exactly" overstates it.
   - **Fix:**
     - compare each sampled *source* entry leaf by leaf: every value is at its mapped path or covered by a note;
     - keep undeclared component options in a per-block legacy value, so a future renderer doesn't need a re-import.
2. **Overrides as code skip the data-needs catalogue.** ✔ Effort M.
   - `generate.ts:141` returns an override's code before `needsSelect` runs, so the `emailList.reference` selects in `import.config.ts:89` do nothing.
   - The overrides are also TypeScript inside strings, and never type-checked.
   - **Fix:** overrides as real values exported from `import.config.ts`, imported by the generated config. Warn on any `needs` key that matches no reference.
3. **Component references without a declared model become `f.json`.** Effort S.
   - Analyze keys them as `referenceFields[model]["@Comp.prop"]`, while the generator looks up `referenceFields["@Comp"]["prop"]` (`mapping.ts:153`).
   - It's latent on the real export.
   - Fields with several targets take the most common one, where IMP-2 asks for `refAny`.
   - JSON fields holding `{id, model}` (42 in the generated config) never reach `cms_refs`.
4. **The contracts between stages are implicit.** Effort S–M.
   - `generate` and `load` each rerun `analyze`; the index it writes is never read.
   - `mapping.json` has no fingerprint of the export or config. A later `analyze` overwrites the load's report.
   - `symbol` is hard-coded despite the `symbolModel` option.
   - **Fix:** stamp the mapping and check it on load; one report file per phase.
5. **A second source system would fork the importer.** Effort L, when it's wanted.
   - `load()` is one 290-line function mixing generic orchestration with Builder specifics.
   - The core CLI hard-codes `@cms/import-builder`.
   - The split would be `@cms/import` (reader, notes, orchestrator, re-sync) plus a source adapter per system.
6. **The generated config reads poorly.** Effort S.
   - 37 lines are over 400 characters.
   - It mixes JSON and TS style, and is built by string surgery.
   - **Fix:** a small literal printer.
7. **Smaller transform bugs.** Effort S each.
   - A symbol binding the same state in two places gets its override in only one (`load.ts:261`).
   - Quill's `<p><img>` is always dropped (`richtext.ts:107`); its test uses a top-level image.
   - Nested `uiBlocks` are dropped without a note.
   - `--dangling stub` fills only required text fields.
   - The fixtures (IMP-5) miss these cases, and 5.3's and 1.10's. Adding them would have caught all of them.

## 6. Acceptance checks weaker than their requirement

- **STYLE-3:** the Tailwind adapter has never run against Tailwind (`apps/reference/tailwind.config.ts`: "not installed"). That's the workflow the original notes praised.
- **MODEL-3 and EDIT-5:** no test drives the date, datetime, token and JSON inputs. PROGRESS admits it.
- **RT-2:** the e2e asserts that the legacy count drops, not that the nearest token was applied (`richstyle.spec.ts:74`).
- **SCALE-3:**
  - bulk publish was timed through the core API, not the editor's bulk action (`measure.ts:152`);
  - saved searches were measured on an 11k list, not the 36k the requirement names.
- **RENDER-1:** the purity test covers the reference app only.
- **Token rule:** `ui/src/tokens.test.ts:17` scans fixed plugin folders, not `apps/*/src/plugins`. It also skips literals in TSX inline styles (`PageEditor.tsx:493`, `Canvas.tsx:91`).

These checks held up when read: LOAD-1, PG-8, GEN-5, MAP-2, RT-1 and NEEDS-3.

## 7. Docs and decisions

1. **PROGRESS.md no longer works as a resume point.** Effort S–M.
   - The header says M21, though v3 is finished.
   - A next step names the M20 gallery.
   - `SYSTEM_VERSION` is given as 3; the code says 6.
   - The EDIT-6 row says contenteditable, though rich text is TipTap since 0052.
   - Known gaps list things since fixed: where-used ids and tables.
   - One line says STYLE-5 isn't built, ten lines after another says it's done.
   - **Fix:** cut it to about 80 lines: state, next step, how to run, gaps that have been re-checked. Generate the requirement table from test titles, which already carry the ids. Have `verify` fail when a requirement marked done has no tagged test.
2. **DECISIONS.md needs a status on each entry.** Effort S.
   - 0012 says no recursive CTE on the read path, and 0058 adds one.
   - 0010, 0014 and 0039 are narrowed or undone by later entries.
   - None of these is marked.
   - 0076 deferred `og:image` for a reason that was false when written: page asset fields have been resolved since M2.
   - Many entries are changelogs, not decisions.
   - **Fix:** a status line (active, superseded by, narrowed by) and an index. Move implementation notes elsewhere.
3. **FINDINGS reads as history.**
   - The Q1–Q3 sections still say things v2 changed: the client entry imports the config, query props aren't built, there's no rich text library.
   - **Fix:** put the current answers first, and mark the superseded paragraphs.
4. **A new developer is short of an architecture overview.**
   - There's no root README and no overview: packages, request flow, the page statement, the editor/preview bridge.
   - There's no reference for the config, the field kinds or the query language.
   - GETTING-STARTED never registers a custom component, so DECISIONS 0050's rules (`deferred()`, `islands.ts`, `component()` throwing on a literal `lazy`) are undocumented.
   - It never restates the Postgres settings 0036 asked it to (`random_page_cost`; `jit` and `plan_cache_mode` behind a pooler).
5. **The generated usafacts schema can't change without the archives.**
   - Its header says to edit `import.config.ts` and regenerate, but generating needs the gitignored zip.
   - Nothing says when the schema moves from generated to owned. That's the original notes' central complaint, a schema hard to keep in sync with code.
   - **Fix:** decide it. Either the config is ejected and hand-owned after cut-over, or a models-only snapshot with no content is committed so `generate` runs without the archives.

## 8. Questions for the owner

These were decided provisionally, or left open, and never asked. A recommendation follows each.

**The owner answered them on 2026-11-20.** The answers are in [REQUIREMENTS-v4.md](REQUIREMENTS-v4.md) section 2, and they override the recommendations below. In particular, question 3 turned out to be a retired palette shade, not a missing token.

1. **Mobile-first or desktop-first styles?** (DECISIONS 0044)
   - The CMS is mobile-first, and the import converts Builder's desktop-first styles.
   - Recommend: keep mobile-first, and record it as final.
2. **Should generated components drop `required`?** (0092)
   - It made the import load, but new content made with those components is unvalidated too.
   - Recommend: keep it dropped for the import, and add a per-component `required` in `import.config.ts` for the ones editors will use.
3. **A token for `rgb(84, 85, 91)`?** (FINDINGS M28)
   - It's the site's secondary text color. One token turns 13,572 of 13,875 legacy uses into tokens.
   - Recommend: yes.
4. **Should imported history be kept?** (FINDINGS M27)
   - Versions are a third of the database.
   - Recommend: skip them, with a flag to keep them.
5. **A multi-line text field kind?** (0086)
   - Recorded as "a finding" and left there.
   - Recommend: yes, it's small.
6. **Should draft previews show other entries' drafts in lists?** (0070)
   - Recommend: yes, as now, but say so in the preview banner.
7. **Can the usafacts schema be edited without the export?** (7.5)

## 9. Keep

- One compiled statement per page over relational tables with real foreign keys and the `cms_refs` index (0011, 0012, 0058). A fragment's reference is resolved once, however often it's placed.
- One operation model for the preview, undo and history (0016, 0023).
- Styles store token names, not values (0021, 0022). That's the direct fix for Builder's design-token problem.
- Islands in a document that isn't hydrated, with an explicit islands map and loud checks (0005, 0050).
- TipTap with ProseMirror JSON, with references inside text indexed (0052).
- Query props as data, and external fields resolved once per source per page (0049, 0063).
- `@cms/ui` on platform primitives (popover, `<dialog>`, roving tabindex), with the token rule enforced by a test.
- Template databases per test file, and the same suites on Postgres and PGlite (0033, 0034).
- The console guard that fails on any warning or 4xx, and fixing races at the root instead of adding retries (0069).
- The guides kept byte-exact with `apps/hello` by a test (0077).
- The importer's streaming reads (a 314 MB peak on 56k entries), deterministic output, and an issue taxonomy with sample ids.
- `SOLID-NOTES.md` as a living record of Solid 2.0 facts.

## 10. A suggested order

- **Q1, data safety:**
  - 1.1 to 1.2 and 1.5 (import provenance, the finish loop, removals);
  - 1.3 and 1.4 (the editor's save state and leave guards);
  - 1.6 to 1.9;
  - each with its regression test from 4.2.
- **Q2, access:** 2.1 to 2.4, with the anonymous-caller e2e check.
- **Q3, consolidation:**
  - one query language (3.1);
  - the app boilerplate and `packages/e2e` (3.2, 3.3);
  - core's layers (3.4);
  - the editor's structure (3.6).
- **Q4, test and `verify` hygiene:** 4.1, 4.3 to 4.6, and section 6's checks.
- **Q5, docs:** section 7 and the answers to section 8.
- **Later, with v4's features:**
  - per-type page statements (3.5);
  - plugin screens (3.7);
  - the importer's generic split (5.5) and fidelity work (5.1).
