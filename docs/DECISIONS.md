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

## 0005 — Published pages are islands in a non-hydrated document

- **Context:** RENDER-3 needs static components to ship no code. Solid 2.0 offers `NoHydration`, `Hydration` and `hydrate(..., { renderId })`.
- **Decision:** the server renders the document under `NoHydration`. Each interactive block is a `Hydration` root keyed by its block id, hydrated on its own by `hydrateIslands`, with the block's parent element as container. The reference app uses authored `entry-server`/`entry-client` files instead of start mode's generated ones.
- **Alternatives:** hydrating the whole app with `NoHydration` regions (the root claims the islands' nodes and warns; see FINDINGS Q1); server components with slots (untried).
- **Consequences:** nothing outside an island is interactive on a published page. Islands don't share context. Navigation between published pages is a full page load.

## 0006 — The config is a light manifest; anything heavy is a lazy import

- **Context:** the client entry needs the name-to-component map, and the editor will need the whole config in the browser.
- **Decision:** components are registered as `component(lazy(() => import("./X")), {...})`. `cms.config.ts` and everything it imports eagerly must stay small and isomorphic. Component code, and later plugin UI and server-only code, sit behind `lazy`/dynamic imports or `"use server"`.
- **Alternatives:** generating a client-only registry with a Vite plugin; registering components with direct imports.
- **Consequences:** every component is its own chunk, and Solid's `lazy` handles preloads. `@cms/core`'s main entry must not pull in server-only dependencies, so PGlite lives behind `@cms/core/pglite`.

## 0007 — A slot prop is an array with one entry per child block

- **Decision:** a component receives each slot as `SlotContent` (`JSX.Element[]`). It can render the array whole or index into it, as Tabs does for its panels.
- **Consequences:** interactive components must always render every slot child (FINDINGS Q1, RENDER-4).

## 0008 — No router yet

- **Decision:** published pages are matched by path in `entry-server` and linked with plain anchors. The router choice is deferred to M3, when the editor routes are mounted.

## 0009 — M1 content is an in-memory seed

- **Decision:** `apps/reference/src/seed/pages.ts` holds the page documents, read through `getPage` in a `"use server"` module. M2 replaces this with the database.
