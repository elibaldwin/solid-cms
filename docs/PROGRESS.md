# Progress

The resume point (DOCS-1). The full history, milestone by milestone, is in [history/PROGRESS-v1-to-v4.md](history/PROGRESS-v1-to-v4.md). Which test checks each requirement is in [REQUIREMENT-TESTS.md](REQUIREMENT-TESTS.md), generated from the test titles.

## State

- v1, v2, v3 and v4 are done. v4 (`docs/REQUIREMENTS-v4.md`) was M30, the quality pass from `docs/REVIEW-v3.md`, and M31, a QA feedback tool.
- M30:
  - Parts A (safety and access), B (owner decisions), C (consolidation) and D (tests and `verify`) are done. DECISIONS 0097 to 0112 record them.
  - Part E is done: SAFE-11, SAFE-12, ONE-4, TEST-5, the full re-import and OWN-6 (0113 to 0116, 0118, 0119). Part F is done: DOCS-1 to DOCS-5 (0117, FINDINGS).
  - FINDINGS' "v4 — Quality pass (M30)" has the before and after numbers. No screen changed in M30's last parts, so the gallery stands.
- M31: QA-1 to QA-6 are done (DECISIONS 0120): `packages/qa`, `qa/flows.json`, and the tool's checks in `verify`. How to run it is in `packages/qa/README.md`.
- v8 (`docs/REQUIREMENTS-v8.md`), M43 to M46, is the current goal: raising the USAFacts rendering to the live site's layout, colors and type, component by component, measured (FID); redirects stored in the CMS (REDIR); the live site's icons (ICON).
  - M43 (the measurement and its baseline, redirects, icons) is in progress.
- v7 (`docs/REQUIREMENTS-v7.md`), M39 to M42, is done: drawing the USAFacts import with real components.
  - M39 (the base) is done: the schema ejected (BASE-1), the exclusions in `src/scope.ts` (BASE-2), the key and fonts kept out of git (BASE-3, BASE-4), the live site's tokens (TOK-1 to TOK-5; DECISIONS 0140), the header, footer and answer page's shell (SHELL-1, SHELL-2), coverage and the component table (COVER-1 to COVER-3), the sample and the side-by-side (SIDE-1, SIDE-2; 0141, 0142).
  - M40 (answer pages) is done: 35,730 of 36,148 answer pages are fully drawn (98.8%; COVER-5 asked 97%). Live charts and their fallbacks (CHART-1 to CHART-4, CHART-8), the host allowlist and stored HTML (QUIET-1 to QUIET-3), the location picker (PICK-1), related pages and the cards that read their pages (REL-1, REL-3), rich text in the site's styles (COMP-1 to COMP-3), and the render sweep (COVER-4). DECISIONS 0139, 0143; FINDINGS' "v7".
  - M41 (explainers and articles) is done: every explainer (313) and 680 of 682 articles (99.7%) fully drawn. The explainer pickers (SHELL-3, PICK-2), the article page (SHELL-4), Datawrapper as its image until its frame's hosts are allowed and Flourish by id (CHART-5, CHART-6). DECISIONS 0145, 0146.
  - After M42: the long tail (26 components, DECISIONS 0150) and the owner's answers (0149): every published page is fully drawn (37,255, 100%).
  - M42 (the home page, topic pages and guides) is done: every page on HOME-1's list, the five guides and the report fully drawn; 37,203 of 37,255 pages in all (99.9%). Basic pages on the layout grid and the carousels (SHELL-5, HOME-1, HOME-3), the related lists, tag index and inflation calculator as queries (SHELL-7, REL-2, QUIET-4), the editor and reads measured again (AUTHOR-2, PERF-1) and page weight beside the live site's (PERF-2). DECISIONS 0147; FINDINGS' "M41 and M42".
- v6 (`docs/REQUIREMENTS-v6.md`), M35 to M38, is done. QA round 2 closed with no recorded comments; the two issues the owner raised in chat are fixed (cc92eaf, 2a4ddfe).
  - M35 (gates) is done (DECISIONS 0126, 0127; FINDINGS' "v6 — Gates"). `verify` passed five times in a row in 184 to 229 s, with 236 browser tests where it had 661.
  - M36 (regions as components) is done (DECISIONS 0128; FINDINGS' "v6 — Regions as components"). Each demo's header and footer is one component, selected from any page's preview; migration 0010 moves a v5 database to it, and drops the menus.
  - M37 is done: SCHED-1 to SCHED-5 and UNDO-1 to UNDO-4 (DECISIONS 0129 to 0136; FINDINGS' "v6 — Scheduling and discard"), and INLINE-1 to INLINE-5 (0137; FINDINGS' "v6 — Editing where you look"). INLINE-5 stopped at selecting an embed, as it allows.
  - M38 is done (DECISIONS 0138; FINDINGS' "v6 — No flash between pages"). NAV-1's films are in `docs/gallery/M38/before/` (NAV-1.md has the whole table) and `after/`. The editor's blank frames, sign-in in the wrong theme, skeleton flicker, white canvas and blank tab are gone, and so are the sites' cross-fade pulse and sliding header. Round 2 is set up: its flows (FLOW-1), and the news demo's database reset (FLOW-2).
  - v6 is done. The gallery's screens are in `docs/gallery/v6/`.
- v5 (`docs/REQUIREMENTS-v5.md`), from QA round 1, is done.
  - M32 is done: the header and footer are layout regions read with the page (DECISIONS 0121), and the page editor's preview draws the whole page, with each region edited in place (0122).
  - M33 is done: the demos' fixes and checks (0123) and the editor's (0124). FINDINGS' "v5 — After QA round 1" has each comment's outcome and sweep. `docs/gallery/M33/comments/` has each comment's screen before and after; `bun run screenshots M33` would delete it, so copy it out first.
  - M34 is done: the QA tool works inside modal dialogs, its panel never scrolls sideways, it records the scheme on screen, and `qa/flows.json` has round 2's flows (0125).
- `bun run verify` passes: typecheck, type-aware lint, migrations, every package's and app's tests, core's on PGlite too, and every app's browser tests, a few jobs at a time (GATE-2).

## Next step

1. M43, where it stands (2026-11-25):
   - Redirects (REDIR-1 to REDIR-5, d434640 to 90c6950) and icons (ICON-1 to ICON-4, cdb7c80) are committed; `check` passes. Still to do: `cms migrate` and `bun run redirects:load` on the real `cms_usafacts`, the sweep, `verify`, their DECISIONS entries, and moving their ids out of Open.
   - The fidelity tool is in progress, not committed yet: the sample (`src/fidelity-sample.ts`, 120 pages, by `scripts/fidelity/pick.ts`), the collector (`scripts/fidelity/collect.ts`) and record and replay (`scripts/fidelity/record.ts`). One page is recorded under `.data/fidelity/live` (the Oklahoma Medicaid answer page) and replays the same as recorded. Next: block marks here (`data-fid-id`, `data-fid-c`, `data-fid-part`), pairing and scores, the report, the FID-8 and FID-13 tests, then recording the other 119 pages once and the baseline.
2. Then M44: the shared causes and the shells.

## How to run

- `bun install`, then `bun run db:up` (Docker Compose Postgres on port 54329).
- `bun run check` is the gate for a commit: typecheck, lint, and the tests for what changed (`--since <ref>`, `--dry`). `bun run verify` is the full gate, at the end of a milestone. While working, run one app's specs (`bunx playwright test e2e/<spec>.ts` in it) or one package's tests.
- `bun run demo` lists and starts the three demos. In an app, `bun run dev` starts it on its own database (`cms db:prepare` first).
- The importer: `bunx cms import builder analyze|generate|load <export> --app apps/usafacts`. The export archives stay out of git. `verify` uses the invented fixture export.
- `bun scripts/requirements.ts --write` rewrites the requirement table after a test's title changes.

## Known gaps (re-checked 2026-11-20)

- A fragment made in the page editor shows its blocks there until a reload. After one, the page shows a placeholder until the fragment is published (OWN-1, DECISIONS 0103).
- A reference inside a JSON value is indexed through a list beside its field, which collects every reference in the value, typed ones too (DECISIONS 0114).
- Run slots are claimed through pid files in the temp directory. Two runs reclaiming one dead slot in the same instant could both take it (DECISIONS 0110).
- Answer pages read in 47 ms: an optional filter in four sibling-page queries scans every answer page under a generic plan. Gated branches would fix it (FINDINGS, DOCS-5); per-type statements wouldn't.
- usafacts isn't ejected. `cms import builder eject` is ready for when the owner settles the mapping (DECISIONS 0118).

## Open

- FID-1, FID-2, FID-3, FID-4, FID-5, FID-6, FID-7, FID-8, FID-13: M43, in progress.
- REDIR-1, REDIR-2, REDIR-3, REDIR-4, REDIR-5: M43, in progress.
- ICON-1, ICON-2, ICON-3, ICON-4: M43, in progress.
- FID-10, FID-11, FID-12, MATCH-1, MATCH-2, MATCH-3: M44.
- MATCH-4, MATCH-5, MATCH-7: M45.
- FID-9, MATCH-6, REDIR-6, REDIR-7, ICON-5, LIST-1: M46.
- v7, waiting on the owner: the logo and the social icons as files, which the live site keeps in its code (DECISIONS 0148), and whether they may be copied into an untracked folder as the fonts were (the peer is asking); the contact form's new "off" message.
- AUTHOR-2: the editor is ready on the largest answer page in 499 ms (3,185 places in its picker), against 364 ms with placeholders and the 500-place cap; the article and basic page are as fast. The drawn components and the full picker cost it.
- PERF-1: answer pages read in 80.6 ms at the median since the picker lists every place (FINDINGS' "The long tail"). An index for list fields, the publish date on each type's table, a total counted only when shown, and the sibling query's per-place lookup are for after v7.
- PERF-2: this server doesn't compress, and inlines the site's CSS into every page (173 KB of the home page's 200).
- Nothing in v6.

## v7 measurements (2026-11-23, after the long tail and the owner's answers)

Coverage (`bun run coverage`): 37,255 of 37,255 published pages fully drawn (100.0%); every page type at 100%.

Reads (`bun run reads`, 50 pages each, one statement each), at the median: answer pages 80.6 ms (p95 101.3; every place in the picker), articles 21.1, basic pages 21.6, explainers 27.4, guides 20.5, the tag index 22.1.

The render sweep (`bun run sweep`): 386 pages, 0 failures, every host on the allowlist (this app, flo.uri.sh, public.flourish.studio, datawrapper.dwcdn.net, flourish-api.com, i.ytimg.com, cdn.usafacts.org, cdn.builder.io, Google's font hosts, staticweb.usafacts.org, usafactsdata.blob.core.windows.net, cdn.jsdelivr.net, tiles.flourish.studio). The side-by-side (`bun run side-by-side`) is in `apps/usafacts/.data/side-by-side/index.html`, with each page's weight in `weights.md`; usafacts.org's shots are from M42's retake (2026-11-22).

## Gallery and QA

Visual polish, judged in the gallery's before and after and in the owner's QA round, with no pinned test (GATE-5). Each had one until v6; FINDINGS' "v6" lists what was retired.

- FIX-1: the tip button's width and place in the column. Its label's contrast is in the page sweep (A11Y-1).
- SITE-3: the numbered list's three type styles.
- ED-3: the top bar's center line.
- ED-4: a checkbox on its label's first line.
- ED-5: the flat drag handle.
- SCHED-3: the wording that tells saved apart from published (DECISIONS 0134). Each label is in the tests that read it.
- COMP-1: rich text in the site's styles, judged in the side-by-side.
- AUTHOR-3: the labels and help tidied where a component is drawn, judged in the editor by the owner.

## Checked another way

- MODEL-1: every type, page type, component and token is declared in `cms.config.ts`; `migrations:check` in `verify` fails when stored structure drifts from it.
- MODEL-2, RENDER-2, FETCH-1: the types, checked by `bun run typecheck` (`component.types.tsx`, `projection.types.ts`).
- PG-2, PG-3: `compose.yaml` and `scripts/db.ts`, which `verify` itself runs (`db up --clean-tests`, then every suite on Postgres and on PGlite).
- PG-6, QUAL-1, SCALE-1, SCALE-2, SCALE-5, SCALE-6: measured outside `verify` (`bun run measure`, `bun run import:full`), recorded in FINDINGS.
- DEMO-1, DEMO-2, DEMO-3: each demo is an app of its own, with its config, tokens, fonts, seed, database and ASSETS.md, and its own e2e run.
- NEEDS-5: `docs/usafacts-data-needs.md`, section 5.
- DOCS-3: `docs/ARCHITECTURE.md`, `docs/REFERENCE.md`, the root README, and GETTING-STARTED's sections 8 and 9.
- DOCS-4: FINDINGS' "Current answers" first, and its *Superseded:* markers.
- DOCS-5: FINDINGS' "DOCS-5: where an answer page's 47 ms goes".
- QA-2: `packages/qa/e2e/overlay.spec.ts`, a Playwright test the package's `test` script runs in `verify`.
- QAT-1, QAT-2, QAT-3: `packages/qa/e2e/overlay.spec.ts`, the tool's Playwright test, which its `test` script runs in `verify`.
- ED-6: a review against v2 section 4, recorded in FINDINGS' "v5 — After QA round 1" (the audits); its fixes are covered by ED-1 to ED-5's checks.
- REVIEW-1: `docs/gallery/`, written by `bun run screenshots`.
- GATE-2: five runs of `verify` in a row, with their times, in FINDINGS' "v6 — Gates".
- GATE-6: CLAUDE.md and START.md's work loop (DECISIONS 0127).
- INLINE-3: FINDINGS' "v6 — Editing where you look", the sweep of text fields; its browser test types a headline in.
- NAV-1: `docs/gallery/M38/before/NAV-1.md`, every navigation filmed, and `after/`; FINDINGS' "v6 — No flash between pages".
- NAV-5: not needed, as NAV-1 found no flash only on the dev server (DECISIONS 0138).
- FLOW-2: the news demo's database was reset before the handover (its scheduled story has its draft and schedule again).
- PREVIEW-3, PREVIEW-4: replaced by REGION-4 (v6 section 2, row 1), whose test in the restaurant's story checks the ways in.
- UNDO-4: FINDINGS' "v6 — Scheduling and discard", the table of destructive actions; its fixes have the tests their titles name.
- REGION-6: FINDINGS' "v6 — Regions as components", the sweep of reference fields.
- GATE-5: START.md's work loop, the "Gallery and QA" list below, and FINDINGS' "v6 — Gates" (what was retired).
- GATE-4: the projects in `packages/e2e/src/config.ts` (the page sweep on the production build, a smoke set and what only differs there); FINDINGS' "v6" has the counts per app and project, before and after.
- TEST-6: the `@prod` and `@smoke` tags, read by `packages/e2e/src/config.ts` (GATE-4); `verify`'s output counts the tests in each app.
- BASE-1: the migration check in `verify` (the ejected schema matches the last migration), and the importer's eject tests (OWN-6).
- TOK-1, TOK-2: `bun scripts/tokens-audit.ts` in apps/usafacts, run by hand against the live site's code: clean (FINDINGS' "M39").
- TOK-4: FINDINGS' "M39" and "M40" list each place the live site is off its tokens, and the token used here.
- TOK-5: the tokens page at /admin/tokens, for signed-in users.
- SHELL-6: `bun run reads` in apps/usafacts: one statement per page for every type (this file's "v7 measurements").
- COVER-2, COMP-3: docs/usafacts-components.md, written by `bun run components` from the schema, src/scope.ts and src/states.ts.
- COVER-4: `bun run sweep` in apps/usafacts, run by hand at each milestone (this file's "v7 measurements").
- CHART-1: answered in DECISIONS 0139 and FINDINGS' "CHART-1".
- COMP-4: every look option the sample's pages have, read from the export: none changes how they look (FINDINGS' "M41 and M42").
- COVER-5: `bun run coverage` after each milestone, the table in this file's "v7 measurements" and FINDINGS.
- AUTHOR-2, PERF-1, PERF-2: measured outside `verify` (the editor measurement, `bun run reads`, the side-by-side's `weights.md`), recorded in FINDINGS' "M41 and M42".
- SIDE-1, SIDE-2, SIDE-3: the fixed sample (src/sample.ts) and `bun run side-by-side`, redone at each milestone; never in git.
