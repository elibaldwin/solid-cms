# Progress

The resume point (DOCS-1). The full history, milestone by milestone, is in [history/PROGRESS-v1-to-v4.md](history/PROGRESS-v1-to-v4.md). Which test checks each requirement is in [REQUIREMENT-TESTS.md](REQUIREMENT-TESTS.md), generated from the test titles.

## State

- v1, v2, v3 and v4 are done. v4 (`docs/REQUIREMENTS-v4.md`) was M30, the quality pass from `docs/REVIEW-v3.md`, and M31, a QA feedback tool.
- M30:
  - Parts A (safety and access), B (owner decisions), C (consolidation) and D (tests and `verify`) are done. DECISIONS 0097 to 0112 record them.
  - Part E is done: SAFE-11, SAFE-12, ONE-4, TEST-5, the full re-import and OWN-6 (0113 to 0116, 0118, 0119). Part F is done: DOCS-1 to DOCS-5 (0117, FINDINGS).
  - FINDINGS' "v4 — Quality pass (M30)" has the before and after numbers. No screen changed in M30's last parts, so the gallery stands.
- M31: QA-1 to QA-6 are done (DECISIONS 0120): `packages/qa`, `qa/flows.json`, and the tool's checks in `verify`. How to run it is in `packages/qa/README.md`.
- v5 (`docs/REQUIREMENTS-v5.md`), from QA round 1, is under way: M32 (layout regions, the whole page in the preview), then M33 (polish), then M34 (QA tool fixes). LAYOUT-2 to LAYOUT-4 are done: regions in the config, read with the page in its one statement, and the demos' header and footer moved to them by migration 0008 (DECISIONS 0121).
- `bun run verify` passes: typecheck, type-aware lint, migrations, every package's and app's tests on Postgres and on PGlite, and every app's browser tests in dev and production builds.

## Next step

1. M32: LAYOUT-1's editor side (no region in a fragment picker, regions first in the fragments list), PREVIEW-1 and PREVIEW-2, then PREVIEW-3 and PREVIEW-4.
2. M33, then M34, in the order of REQUIREMENTS-v5 section 5. Each QA comment is reproduced first, and every fix comes with a sweep recorded in FINDINGS.

## How to run

- `bun install`, then `bun run db:up` (Docker Compose Postgres on port 54329).
- `bun run verify` is the one gate. While working, run one app's specs (`bunx playwright test e2e/<spec>.ts` in it), one package's tests, and `bun run typecheck`.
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

- LAYOUT-1, PREVIEW-1, PREVIEW-2, PREVIEW-3, PREVIEW-4: M32.
- FIX-1, A11Y-1, A11Y-2, SITE-1, SITE-2, SITE-3, SITE-4, SITE-5, ED-1, ED-2, ED-3, ED-4, ED-5, ED-6: M33.
- QAT-1, QAT-2, QAT-3, QAT-4: M34.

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
- REVIEW-1: `docs/gallery/`, written by `bun run screenshots`.
- TEST-6: `apps/reference/playwright.config.ts` (`prodGrep`) and the `@site` and `@smoke` tags; `verify`'s output counts the tests in each project.

## Start QA round 1

Stop `bun run demo` if it is running, then, from the repository root:

```
bun packages/qa/src/cli.ts --round 1 news store restaurant
```
