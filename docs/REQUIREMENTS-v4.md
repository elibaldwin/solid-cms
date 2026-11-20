# Code-First Visual CMS — v4 Requirements: The Quality Pass

Status: v4.0 (2026-11-20). Builds on [REQUIREMENTS.md](REQUIREMENTS.md) (v1), [REQUIREMENTS-v2.md](REQUIREMENTS-v2.md) (v2) and [REQUIREMENTS-v3.md](REQUIREMENTS-v3.md) (v3). It turns [REVIEW-v3.md](REVIEW-v3.md), a whole-project review after v3, into one milestone, M30, plus the owner's answers to the review's questions. M31 then adds a small, separate tool for the owner's manual QA round (section 3.7).

---

## 0. How to use this document

- **v1 to v3 still apply.** Everything done stays done, `bun run verify` stays green, and no check is weakened.
  - There are two exceptions, both owner decisions (section 2): draft reads (OWN-1) and versions on import (OWN-5).
  - Each replaces an old check with a new one that tests the new behavior. It doesn't just delete the old check.
- **This is not a feature phase.**
  - The only new behavior is what section 2 decides.
  - Refactors keep behavior: the e2e suite stays green through each one.
- **Read the evidence first.** Each requirement names its section of `REVIEW-v3.md`. Its line numbers are as of commit `399e239`.
  - Before fixing a finding, confirm it in the code.
  - A finding that turns out wrong is recorded in `DECISIONS.md` and skipped. Don't build a fix for a bug that isn't there.
- **Every bug fix comes with a regression test that fails before the fix.** Write the test first, and see it fail.
- **IDs and priorities** work as before: **MUST**, **SHOULD**, **COULD**, **FUTURE**.
- **Work in the order of section 5.**

---

## 1. Goals

1. **No silent data loss.** This covers the editor, the importer, migrations and the scheduler, including concurrent use and a crash partway through.
2. **Access rules hold on every path.**
3. **One way to do each thing:** one query language, one way to wire an app, one set of test helpers, one draft lifecycle in the editor.
4. **Evidence that matches the claims.** Tests catch the bugs this review found, and the acceptance checks test what their requirements say.
5. **Docs a fresh session or a new developer can trust.**
6. **The owner's answers to the review's questions, built.**

---

## 2. Owner decisions (2026-11-20)

| Question (REVIEW-v3 §8) | Decision |
|---|---|
| 1. Mobile-first or desktop-first styles | **Mobile-first, final.** Builder's desktop-first styles are converted on import, as MAP-3 does. DECISIONS 0044's open question is closed. |
| 2. `required` on generated components | **Infer it from the data.** The generator keeps `required` on a component input, or a nested field, when every use in the export has a value, and drops it otherwise, reported with a count. This replaces DECISIONS 0092's blanket rule: the import still loads, and new content is validated wherever the existing content shows the input really is required. (OWN-3) |
| 3. A token for `rgb(84, 85, 91)` | **No new token. It's a retired shade.** `#54555b` is grey 800 in the site's *previous* palette. The live site's own color migration (`src/scripts/style-mappings.ts` in `~/work/cms-application`) maps each retired shade to the new palette one step down. That makes this `palette.grey.700` (`#4E4E4E`), which is the site's `secondary` text color. The import gets aliases for the retired palette. (OWN-4) |
| 4. Imported version history | **Skip it.** The import writes no versions. That replaces LOAD-1's "one version per entry, marked as imported". An entry's history starts at its first save or publish in the CMS. What the import needs to remember goes in the provenance record (SAFE-1), not in versions. (OWN-5) |
| 5. A multi-line text field | **Yes, regardless of the import.** (OWN-2) |
| 6. Other entries' drafts in draft previews | **No. A draft never shows anywhere but in its own preview until it's published.** This replaces PLAT-1's tested draft-list behavior and DECISIONS 0070's note. (OWN-1) |
| 7. Editing the usafacts schema without the export | **Yes. The schema becomes hand-owned.** Once this milestone's generator fixes are in, the config is ejected and edited by hand like any app's. (OWN-6) |

---

## 3. Requirements

### 3.1 Data safety (SAFE)

- **SAFE-1 (MUST)** Import provenance, and a re-sync that respects edits made in the CMS (REVIEW §1.1).
  - Each imported entry gets a provenance record: the source system, the source id, the source revision (Builder's `lastUpdated`) and a hash of the transformed data.
  - `updated_at` goes back to one meaning: the entry's own revision.
  - A re-sync:
    - rewrites an entry when its source revision **or** its transformed hash changed;
    - skips an entry edited in the CMS since its import (a draft save counts), and reports it as a conflict;
    - overwrites such edits only with `--overwrite-edits`.
  - The usafacts e2e no longer relies on a re-sync overwriting its edits.
  - **Tests:**
    - an import, a CMS edit and a re-sync: the edit is kept and reported;
    - the same with `--overwrite-edits`: the edit is replaced;
    - the same timestamp but a changed transform (assets loaded later): the entry is rewritten.
- **SAFE-2 (MUST)** The import's finish step always ends, and imports don't run concurrently (§1.2).
  - A refused entry that other content already references is kept with a warning, and its parked references are cleared.
  - `importEntries` holds an advisory lock: a second import waits, or fails with a clear message.
  - **Tests:**
    - the reviewer's probe: X, then Y referencing X, then X re-imported with a dangling reference, finishes;
    - two imports at once.
- **SAFE-3 (MUST)** Removals that don't forget (§1.5).
  - What the import brought in comes from the provenance records, not a side file.
  - Removals go entry by entry.
  - An entry whose removal is refused stays tracked and is retried on the next sync.
  - **Tests:** a refused removal, retried on the next sync; one referenced entry doesn't block the model's other removals.
- **SAFE-4 (MUST)** The editor's save state can't lose edits (§1.3).
  - An explicit state machine with an edit generation: "saved" is set only when nothing changed after the save began.
  - Every write (save, publish, unpublish, discard) goes through one queue.
  - A rejected server call becomes "failed".
  - A conflict is a flag apart from "dirty", and stays visible after further edits.
  - `EntryForm` uses the same draft lifecycle (`createDraft` or similar), and reads data the way the session does since the M22 fix.
  - **Tests:** unit tests on the session against a fake API whose promises the test controls, covering:
    - an edit during a save;
    - a conflict, then an edit;
    - discard during an autosave;
    - a network error;
    - save then publish;
    - undo coalescing.
- **SAFE-5 (MUST)** Every way out of the editor guards unsaved changes (§1.4).
  - A `beforeLeave` hook in the editor's router covers links, the breadcrumb, the shell's nav and browser Back.
  - `beforeunload` is set while anything is unsaved, failed or in conflict.
  - **Tests:** an e2e for each way out with a failed save; a check that `beforeunload` is set while dirty.
- **SAFE-6 (MUST)** A migration's data transforms keep the reference index right, and are batched (§1.6).
  - Transforms run through `migrateContent`'s batched loop, which rebuilds references.
  - `readRows` is deleted.
  - **Test:** a transform that changes a reference field. Where-used and projections afterwards are correct.
- **SAFE-7 (MUST)** A scheduled publish survives a crash (§1.7).
  - Claim with `for update skip locked`, or a `claimed_at` column, in a transaction.
  - **Test:** a publish that throws partway leaves the item scheduled.
- **SAFE-8 (MUST)** One page per path under concurrent saves (§1.8).
  - **Test:** two concurrent saves claiming the same path. One wins; the other is refused.
- **SAFE-9 (MUST)** `defineConfig` refuses names that collide once mapped to SQL (§1.9).
  - The collisions:
    - columns or tables that collide;
    - system column names;
    - a `.` in a field name;
    - the query operator keys.
  - Component names are escaped in jsonpath.
  - All column names go through one function.
  - **Tests:** each collision is refused with a message naming both sources.
- **SAFE-10 (MUST)** Import paths are deduplicated across all page models, after normalizing, with a suffix that's free (§1.10).
  - **Fixture cases:** a trailing slash, the same path in two models, and a suffix that's already taken.
- **SAFE-11 (MUST)** Overrides keep their data needs (§5.2).
  - An override in `import.config.ts` still gets its `needs` select.
  - Overrides are real values exported from `import.config.ts`, not code in strings.
  - A `needs` key that matches no reference is a warning.
- **SAFE-12 (SHOULD)** The importer's smaller transform bugs (§5.3, §5.7):
  - component references without a declared model;
  - `refAny` for references with several targets;
  - references inside JSON fields indexed;
  - doubled symbol bindings;
  - Quill's `<p><img>`;
  - nested `uiBlocks` reported;
  - stubs for every required kind.

  Each comes with a fixture case.

### 3.2 Access (ACCESS)

- **ACCESS-1 (MUST)** Every read checks access (§2.1).
  - That includes `fetchPage`, `resolveContent`, `resolveRefs` and `status`.
  - For `list`, `search`, `find` and `count`, choose and record one of these:
    - rows are filtered by the rule;
    - rules that depend on the entry's data are refused where they can't apply.
  - `extensibility.test.ts:101` is corrected to assert the rule.
  - **Tests:** each read path, called anonymously, with a rule that refuses.
- **ACCESS-2 (MUST)** Every editor server function requires a session, `updateAsset` and `deleteAsset` included (§2.2).
  - **Test:** a shared e2e check calls every editor server function with no session, in every app, and expects a refusal. A new server function that's missing from the check fails it.
- **ACCESS-3 (MUST)** The page cache is bounded by bytes, with an LRU (§2.3).
  - **Test:** many distinct `?q=` values keep the cache under its cap.
- **ACCESS-4 (MUST)** Picker search runs in SQL, with a limit (§2.4).

### 3.3 One way to do each thing (ONE)

- **ONE-1 (MUST)** One query language (§3.1).
  - `cms.find` and query props share one condition type (a discriminated union) and one compiler.
  - Every operator works in both.
  - Pick one syntax, and move the demos and usafacts configs to it.
  - The tests of both stay green, rewritten to the one syntax where needed.
- **ONE-2 (MUST)** An app is small (§3.2).
  - The editor's server-function module is generated by the `cmsEditor()` Vite plugin, or replaced by one dispatching function.
  - The editor mount and the upload client come from `@cms/editor`.
  - `prepare`, `reset` and `seed` are in the `cms` CLI.
  - No app reaches into `../../scripts`.
  - **Check:** no source file is byte-identical across apps.
  - GETTING-STARTED is updated, and its guide test still passes. Record `apps/hello`'s line count before and after.
- **ONE-3 (MUST)** A `packages/e2e` package (§3.3).
  - It holds the fixtures (with the console and HTTP guards), the editor helpers, `defineCmsPlaywrightConfig({ app, ports })` and a shared site-quality suite.
  - No app imports from another app.
- **ONE-4 (MUST)** The importer's output is ready to own (§5.4, §5.6). This comes before OWN-6.
  - The generated config is printed readably: lines wrapped, one style, no string surgery.
  - `mapping.json` records the export date, a hash of `import.config.ts` and the generator version, and `load` checks them.
  - There's one report file per phase.
  - The `symbolModel` option is honored.
- **ONE-5 (SHOULD)** Core's layers (§3.4).
  - No import cycles between core's folders, with a check in `verify`.
  - The exports are pruned to what apps and packages use.
  - The table-alias counter is passed in a compile context.
  - Generic plans apply to the page statement only, and the Postgres and PGlite settings match.
- **ONE-6 (SHOULD)** The editor's structure (§3.6).
  - `PageEditor.tsx` split: preview connection, block toolbar, inspector, commands.
  - One registry for commands and shortcuts, read by ⌘K and `?`.
  - `src/` grouped into `page-editor/`, `content/` and `shell/`.
  - The animation-frame loops run only while something is selected or hovered.
  - One shared module for block values and the missing-required guard, used by the preview and published rendering.

### 3.4 Evidence (TEST)

- **TEST-1 (MUST)** Unit tests where e2e has been finding bugs (§4.1).
  - The editor session (SAFE-4).
  - `packages/host`'s editor API, against a test database.
  - `passWithNoTests` removed.
- **TEST-2 (MUST)** Concurrent `verify` runs don't interfere (§4.3).
  - A run id goes into the test and e2e database names, and into the ports.
  - `--clean-tests` drops only databases whose owning process is gone.
  - The mock servers fail instead of reusing whatever answers on their port.
- **TEST-3 (MUST)** Small fixes to `verify` (§4.6):
  - `migrations:check` finds the apps itself;
  - the seo test's template key comes from the config;
  - lint has `no-floating-promises` and `no-misused-promises`, with the findings fixed.
- **TEST-4 (MUST)** Acceptance checks that test what their requirement says (REVIEW §6):
  - **STYLE-3:** run against real Tailwind.
  - **MODEL-3 and EDIT-5:** the date, datetime, token and JSON inputs driven in e2e.
  - **RT-2:** assert the nearest token was applied.
  - **SCALE-3:** re-measure bulk publish through the editor's bulk action, and saved searches on the 36k answer pages.
  - **RENDER-1:** purity checked in every app.
  - **The token test:**
    - scans `apps/*/src/plugins`;
    - flags literal sizes in the editor's TSX inline styles.
- **TEST-5 (MUST)** The import round trip compares with the source (§5.1).
  - Each sampled *source* entry is walked leaf by leaf. Every value is either at its mapped path or covered by a report entry for that path.
  - Undeclared component options are kept on the block as a legacy value, as undeclared model keys already are, so future renderers don't need a re-import.
  - FINDINGS' fidelity claims are restated from the new numbers.
- **TEST-6 (SHOULD)** `verify` runs less twice (§4.4).
  - Editor specs run in dev only. Published-site specs and one editor smoke spec run in both.
  - Story projects depend only on their own mode.
  - Record `verify`'s time before and after.
- **TEST-7 (SHOULD)** Specs running in parallel can't change each other's data (§4.5). Either:
  - a check that fails when two specs change the same entry, or a spec changes one that another reads; or
  - each spec that changes data creates its own entries.

### 3.5 The owner's decisions, built (OWN)

- **OWN-1 (MUST)** Draft isolation.
  - A draft read (the editor's preview or a draft link) shows the draft of the entry being previewed only. In the fragment editor, that's the fragment.
  - Everything else is read at published, wherever it appears: lists, query props, references, placed fragments. An entry that was never published doesn't appear.
  - The demos' workarounds for the old behavior (DECISIONS 0070) may be simplified, and that's recorded.
  - **Tests:**
    - a page's preview with a draft-only entry in its list: not shown;
    - with an edited, published entry: the published version shown;
    - the fragment editor still shows the fragment's draft;
    - the same for a draft link.
- **OWN-2 (MUST)** A multi-line text field kind.
  - A text area in the editor, plain text stored.
  - The generator maps Builder's long-text type to it.
  - **Tests:** an e2e drives it; a generator test covers the mapping.
- **OWN-3 (MUST)** The generator infers `required` on component inputs and nested fields from the data (section 2, row 2).
  - The report counts the inputs kept required and those dropped.
- **OWN-4 (MUST)** Retired palettes map to tokens.
  - `import.config.ts` declares color aliases: a retired value goes to its successor token.
  - Write the site's retired palette there by hand, as data. The old values and their one-step-down rule are in `~/work/cms-application/src/scripts/style-mappings.ts`, which is read-only reference.
  - RT-3's classification uses the aliases before calling a value legacy.
  - **Re-measure the legacy colors.** Expect most of the 13,875 to become tokens; `rgb(84, 85, 91)` becomes `palette.grey.700`.
- **OWN-5 (MUST)** The import writes no versions.
  - Anything that relied on a published entry having a version is fixed or recorded.
  - LOAD-1's test asserts that no versions are written, instead of versions marked imported.
  - Re-measure the import's time and the database's size.
- **OWN-6 (MUST)** Eject the usafacts schema. This comes last, after ONE-4, OWN-2 to OWN-5, SAFE-11 and SAFE-12, and after a full re-import with them.
  - `cms import builder eject --app apps/usafacts` turns the generated config into hand-owned source:
    - no "generated" header;
    - split into files the way a person would split it;
    - `import.config.ts`'s choices folded in.
  - After ejecting:
    - `generate` refuses to overwrite;
    - `load` and re-sync work against the hand-owned config, and report any model or component the config no longer has.
  - **Test (on the fixture app):** eject, edit the config by hand (add a field, run its migration), then re-sync. The content loads, and the new field is empty.

(The owner's decision 1, mobile-first, needs no code. DOCS-2 records it.)

### 3.6 Docs (DOCS)

- **DOCS-1 (MUST)** `PROGRESS.md` as a resume point (REVIEW §7.1).
  - About 100 lines at most: state, next step, how to run, and known gaps that have been re-checked.
  - The requirement table is generated from the test titles, which carry the ids.
  - `verify` fails when a requirement marked done has no tagged test.
  - The current history moves to `docs/history/`.
- **DOCS-2 (MUST)** `DECISIONS.md` gets an index and a status on every entry: active, superseded by, or narrowed by (§7.2).
  - 0044's question is closed as mobile-first.
  - 0076's reason is corrected.
  - 0070, 0088 and 0092 are marked as narrowed by this document.
- **DOCS-3 (MUST)** An architecture overview and a root README (§7.4).
  - The overview covers the packages, a request's path, the page statement, the editor and preview bridge, and the import.
  - A reference for the config, the field kinds and the query language (ONE-1's).
  - In GETTING-STARTED:
    - a custom component, with DECISIONS 0050's rules;
    - the Postgres settings from 0036, 0056 and 0060.
- **DOCS-4 (SHOULD)** `FINDINGS.md` puts the current answers first and marks superseded paragraphs (§7.3).
- **DOCS-5 (SHOULD)** Profile one answer page with `EXPLAIN ANALYZE`, and record where its 47 ms goes (§3.5). Per-type statements stay FUTURE unless the profile shows a cheap fix.

### 3.7 A QA feedback tool (QA, M31)

After M30, the owner will do a round of manual QA on the demos, the editor and its flows. M31 is the tool for leaving comments along the way: a comment is left on the page where the issue is, and its context is captured automatically.

**The owner's constraint: fully modular.**
- No existing file changes for the tool to work. Everything is new files:
  - a new package, `packages/qa`;
  - `qa/`, where the comments go.
- The only exceptions are files that are generated or kept as a log: `bun.lock`, `PROGRESS.md`, `DECISIONS.md` and `FINDINGS.md`.
- The tool reads the apps only from the outside, through their HTML and DOM. It never imports from them or from other packages' internals.
- Deleting `packages/qa` leaves everything else exactly as it was.

- **QA-1 (MUST)** One command starts a QA round:

  ```
  bun packages/qa/src/cli.ts [--round 1] [news store restaurant]
  ```

  - It runs the existing demo launcher, `scripts/demo.ts`, unchanged, with `DEMO_PORT_OFFSET`, so the apps start on other ports.
  - It puts a proxy on each usual port: 4000 for the list of demos, and 4200, 4300 and 4400 for the demos. So the addresses the owner already knows all have the tool.
  - **The proxy:**
    - adds one `<script>` to the start of every HTML response, using Bun's `HTMLRewriter`, editor preview frames included;
    - passes everything else through untouched: assets, server functions, Vite's HMR websocket, cookies and redirects (with `Location` rewritten to the proxy's port);
    - relaxes a Content-Security-Policy only as far as its own script needs.
  - The proxy also serves the tool's own script, and its storage API under `/__qa/`.
  - `--app <dir> --port <n>` proxies one other app the owner already runs, such as `reference` or `usafacts` (COULD).
- **QA-2 (MUST)** The overlay.
  - **Isolated:** it lives in a shadow root with styles of its own, and no third-party dependencies. It never changes the page's own layout, and doesn't take key combinations the editor uses (⌘K, `?`, the session's shortcuts).
  - **Opening it:** a small floating button, which can be moved aside, and a shortcut.
  - **Picking an element:** hovering outlines elements; a click picks one without activating it, and Esc cancels. Picking nothing is allowed, for a general note.
  - **A comment** has:
    - text;
    - a kind: bug, UX, idea or question;
    - an optional severity;
    - the flow it belongs to (QA-4), defaulting to the last one used;
    - any number of images, pasted from the clipboard or dropped in.
  - **Captured automatically:**
    - the app and the URL;
    - the page title;
    - the editor screen, from the URL;
    - the picked element: a selector, its text and its box, plus any `data-*` and ARIA attributes on it and its ancestors, which is how an editor block or outline row gets identified;
    - the viewport size and the color scheme;
    - the user agent;
    - the time;
    - the console errors and warnings and the uncaught errors since the page loaded. The script is first in `<head>`, so it sees them.
  - **The editor's preview frame:** the overlay runs only in the top window. Inside the frame, the script only reports picks and errors to it.
- **QA-3 (MUST)** Storage you can act on.
  - Comments are appended to `qa/round-<n>/comments.ndjson`, with images in `qa/round-<n>/images/`. Each comment has an id, its context and its edit history.
  - A panel in the overlay lists the round's comments for this app. Each can be edited or deleted, and "Go there" opens its URL and outlines its element if it's still found.
  - The comments are committed like any other doc.
- **QA-4 (MUST)** A guided route: `qa/flows.json`.
  - It lists 20 to 40 flows across the demos and the editor, each with its app, its start URL and its steps in one to three lines.
  - **Written from:**
    - the demo stories;
    - GETTING-STARTED;
    - the editor's main tasks: create a page, build with blocks and fragments, styles at each breakpoint, rich text, assets, references, preview and publish, scheduling, conflicts and leaving with unsaved changes, search and lists, the command palette, light and dark;
    - the store's cart and the restaurant's reservations.
  - **In the overlay**, the flows are a checklist: each with a link to start it, a "done" mark and the count of comments on it. The marks are saved in the round.
- **QA-5 (SHOULD)** `bun packages/qa/src/cli.ts report --round 1` writes `qa/round-1/report.md`.
  - Comments are grouped by app and flow, then by kind and severity, each with its context and images.
  - This is the input to triage. Triage itself isn't M31's job.
- **QA-6 (MUST)** Checks for the tool itself, run from `packages/qa` in `verify` and needing no running app:
  - the proxy against a small invented upstream server, testing:
    - the script added to HTML only;
    - other responses byte-identical;
    - a websocket passed both ways;
    - `Location` rewritten;
  - storage: add, edit, delete, and images;
  - one Playwright test against that upstream page: pick an element, type, paste an image, save, and find the comment in the file with its selector and a console error the page logged;
  - a modularity check: no file outside `packages/qa` and `qa/` imports it, and it imports nothing from `apps/` or a package's `src` beyond public exports.

---

## 4. Out of scope (FUTURE)

- **Per-type page statements** (REVIEW §3.5), beyond DOCS-5's profile.
- **Screens, routes and server access for editor plugins** (§3.7).
- **A source-agnostic `@cms/import`** with an adapter per system (§5.5).
- **Real renderers** for the usafacts components.
- **Real authentication** (PLAT-11) and **client-side navigation** (PLAT-13), as before.

---

## 5. Milestone

| Milestone | Theme | Contents, in order |
|---|---|---|
| **M30** | Quality pass | **A. Safety and access:** SAFE-1 to SAFE-10, ACCESS-1 to ACCESS-4, TEST-1. **B. Owner decisions:** OWN-1, OWN-2, OWN-3, OWN-4, OWN-5. **C. One way:** ONE-1 to ONE-3, then ONE-5 and ONE-6. **D. Evidence:** TEST-2 to TEST-7. **E. The importer, finished:** SAFE-11, SAFE-12, ONE-4, TEST-5; a full re-import in the background (`bun run import:full --reset`) with its numbers recorded; then OWN-6. **F. Docs:** DOCS-1 to DOCS-5 |
| **M31** | A QA feedback tool | QA-1 to QA-6 (section 3.7). Starts only once M30 is done |

**Exit criteria:**
- every MUST is done, with its check in `verify`;
- the full import re-run after part E, with its report;
- `FINDINGS.md` "v4 — Quality pass (M30)", with before and after numbers for:
  - `verify`'s time;
  - the import's time and the database's size;
  - the legacy colors;
  - the required inputs kept;
  - lines removed by consolidation;
  - the findings that turned out wrong;
- the review gallery regenerated, if a screen changed (the leave guard, for example).

**M31's exit criteria:**
- QA-1 to QA-4 and QA-6 done, with their checks in `verify`;
- `git diff` from M30's last commit to M31's touches nothing outside `packages/qa`, `qa/` and the log files that section 3.7 allows;
- a short "How to run a QA round" section in `packages/qa/README.md`;
- PROGRESS ends with the command to start round 1, ready for the owner.
