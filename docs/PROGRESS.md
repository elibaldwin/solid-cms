# Progress

Updated at every verified chunk. A fresh session resumes from "Next step".

## Current milestone: M1 — Q1 spike (config, registry, production rendering)

**Next step:** design the config API (`defineConfig`, `type`, `page`, `f`, `component`) in `@cms/core` and `@cms/solid`, then server-render a seeded block tree in `apps/reference`. Before that, read the vite-plugin README sections on `serverFunctions.components` and decide between `NoHydration`/`Hydration` islands and server components for static blocks.

## Milestones

| # | Milestone | Status |
|---|---|---|
| M0 | Scaffolding & Solid 2.0 orientation | done |
| M1 | Q1 spike: config, registry, production rendering | todo |
| M2 | Q2: storage, references, fetching | todo |
| M3 | Q3 spike: editor shell and client preview | todo |
| M4 | Migrations | todo |
| M5 | Styling & tokens | todo |
| M6 | Full editing | todo |
| M7 | Structured data UI & caching | todo |
| M8 | Extensibility | todo |
| M9 | Measurement & write-up | todo |
| M10 | Remaining SHOULD/COULD | todo |

## M0 exit criteria

| Criterion | Status | Check |
|---|---|---|
| Monorepo: `packages/core` (no framework deps), `packages/solid`, `packages/editor`, `apps/reference` | done | `bun run typecheck` |
| PGlite wired up | done | `packages/core/src/db/db.test.ts` |
| `verify` runs typecheck, lint, tests, Playwright with console-error failure | done | `bun run verify`; guard in `apps/reference/e2e/fixtures.ts` |
| `docs/SOLID-NOTES.md` started (WORK-7) | done | — |

## Requirements

Only requirements that have been started are listed. Everything else is todo.

| ID | Status | Check in `verify` |
|---|---|---|
| RENDER-6 | in progress | console guard runs on the one smoke page, in dev and prod |
