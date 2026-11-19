# Decisions

Short ADRs, newest last. Don't re-litigate these without new evidence.

## 0001 — Workspace packages are consumed as source

- **Context:** Solid compiles JSX differently for DOM, SSR and hydratable output, so a pre-compiled library fixes one target.
- **Decision:** `@cms/core`, `@cms/solid` and `@cms/editor` export their TypeScript source directly (`exports` → `./src/index.ts`, with a `solid` condition on the two Solid packages). There is no package build step.
- **Alternatives:** building each package to `dist` with `tsc` and Vite library mode.
- **Consequences:** the host app compiles everything with its own settings. Publishing to npm later needs the build described in the Vite plugin README ("Building a library").

## 0002 — Every tool runs on Bun except Playwright

- **Context:** Bun is the fixed runtime. The machine's default Node (22.13) is too old for `oxlint.config.ts` and for jsdom 31.
- **Decision:** scripts call `bun --bun vite`, `bun --bun vitest` (with `pool: "threads"`) and `bun --bun oxlint`. `@cms/core` uses `bun test`. The production server is `bun dist/server/node.js`. Playwright's runner stays on Node, which it supports at 22.13.
- **Alternatives:** requiring Node 26 through `.nvmrc`; happy-dom instead of jsdom.
- **Consequences:** `bun run verify` needs no particular Node version. If a tool breaks under Bun later, pin Node for that tool only.

## 0003 — PGlite for development and tests

- **Context:** no Postgres server or Docker is installed locally. The requirements allow PGlite for tests and local dev.
- **Decision:** `@cms/core` talks to the database through a small `Db` interface (`query`, `exec`, `transaction`, `close`). The only adapter so far is PGlite (PostgreSQL 17 in WASM, in-memory or on disk). `instrument(db)` records every statement for the round-trip harness.
- **Alternatives:** installing Postgres with Homebrew; a Docker container.
- **Consequences:** a server-Postgres adapter is a second implementation of `Db` and is not written or tested yet. Only plain SQL goes through `Db`, so nothing depends on PGlite itself.

## 0004 — Test runners

- **Decision:** `bun test` for `@cms/core` (no framework, no DOM). Vitest with jsdom for anything containing JSX, because it needs the Solid compiler. Playwright for the browser, in two projects: `dev` against the Vite dev server and `prod` against the built server. A shared fixture fails any test whose page logs a console warning or error, or throws.
- **Consequences:** RENDER-6 and EDIT-13 are enforced by importing `test` from `e2e/fixtures.ts` in every spec.
