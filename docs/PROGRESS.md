# Progress

The resume point (DOCS-1). The full history, milestone by milestone, is in [history/PROGRESS-v1-to-v4.md](history/PROGRESS-v1-to-v4.md). Which test checks each requirement is in [REQUIREMENT-TESTS.md](REQUIREMENT-TESTS.md), generated from the test titles.

## State

- v1, v2 and v3 are done. v4 (`docs/REQUIREMENTS-v4.md`) is M30, the quality pass from `docs/REVIEW-v3.md`, then M31, a QA feedback tool.
- M30:
  - Parts A (safety and access), B (owner decisions), C (consolidation) and D (tests and `verify`) are done. DECISIONS 0097 to 0112 record them.
  - In part E, SAFE-11, SAFE-12, ONE-4 and TEST-5 are done (0113 to 0116). In part F, DOCS-1 to DOCS-3 are done (0117).
- `bun run verify` passes: typecheck, type-aware lint, migrations, every package's and app's tests on Postgres and on PGlite, and every app's browser tests in dev and production builds.

## Next step

1. Run the full re-import in the background (`bun run import:full --reset` in `apps/usafacts`), and record its time, the database's size and the legacy colors.
2. OWN-6: eject the usafacts schema.
3. Part F: DOCS-4 and DOCS-5, and FINDINGS' "v4 — Quality pass (M30)". Then the gallery, if a screen changed.
4. M31 (REQUIREMENTS-v4 §3.7), built only from new files.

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
- The page statement is still one for the whole config. Per-type statements wait for DOCS-5's profile.

## Open

- OWN-6: after the full re-import.
- DOCS-4, DOCS-5: part F.
- QA-1, QA-2, QA-3, QA-4, QA-5, QA-6: M31.

## Checked another way

- MODEL-1: every type, page type, component and token is declared in `cms.config.ts`; `migrations:check` in `verify` fails when stored structure drifts from it.
- MODEL-2, RENDER-2, FETCH-1: the types, checked by `bun run typecheck` (`component.types.tsx`, `projection.types.ts`).
- PG-2, PG-3: `compose.yaml` and `scripts/db.ts`, which `verify` itself runs (`db up --clean-tests`, then every suite on Postgres and on PGlite).
- PG-6, QUAL-1, SCALE-1, SCALE-2, SCALE-5, SCALE-6: measured outside `verify` (`bun run measure`, `bun run import:full`), recorded in FINDINGS.
- DEMO-1, DEMO-2, DEMO-3: each demo is an app of its own, with its config, tokens, fonts, seed, database and ASSETS.md, and its own e2e run.
- NEEDS-5: `docs/usafacts-data-needs.md`, section 5.
- DOCS-3: `docs/ARCHITECTURE.md`, `docs/REFERENCE.md`, the root README, and GETTING-STARTED's sections 8 and 9.
- REVIEW-1: `docs/gallery/`, written by `bun run screenshots`.
- TEST-6: `apps/reference/playwright.config.ts` (`prodGrep`) and the `@site` and `@smoke` tags; `verify`'s output counts the tests in each project.
