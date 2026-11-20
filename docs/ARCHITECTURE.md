# Architecture

A code-first visual CMS: the schema is TypeScript in each site's `cms.config.ts`, content lives in Postgres, pages are rendered by Solid on the server, and a visual editor edits them in place. This is the map. Decisions and their reasons are in [DECISIONS.md](DECISIONS.md), the API in [REFERENCE.md](REFERENCE.md), a first site in [GETTING-STARTED.md](GETTING-STARTED.md).

## Packages

| Package | What it is |
|---|---|
| `@cms/core` | The schema builders (`f`, `type`, `page`, `defineConfig`), storage, migrations, the page statement and the query compiler. Folders import downward only: `db`, `schema`, `style`, `content`, `config`, `cache`, `migrate`, `storage`, `fetch`, `assets`, then the entry points (DECISIONS 0108). |
| `@cms/solid` | Rendering: published blocks (static HTML with islands), the editor's live preview, rich text, images, and `component()`. |
| `@cms/editor` | The visual editor: `page-editor/` (canvas, outline, inspector, session), `content/` (lists, forms, assets), `shell/` (app shell, router, keys). Its calls to the server are `calls.ts`. |
| `@cms/host` | What a site's server needs: `cmsHost()` for Vite, the site (database, assets, page cache), sign-in, middleware, the editor's route, the renderer. |
| `@cms/ui` | The editor's design system, in tokens only. `/admin/_ui` shows every component. |
| `@cms/blocks`, `@cms/richtext`, `@cms/seo` | Starter blocks and forms; the TipTap rich-text editor; SEO fields, sitemap and feeds as a plugin. |
| `@cms/import-builder` | The Builder.io importer: `analyze`, `generate`, `load`. |
| `@cms/e2e` | The browser tests' fixtures, helpers, Playwright config and the checks every app runs. |

The apps: `reference` (every feature, the e2e suite's main subject), the demos `demo-news`, `demo-store` and `demo-restaurant`, `hello` (the getting-started app) and `usafacts` (the generated import).

## A published page's path

1. The host's middleware (`@cms/host/routes`) serves media, sign-in and the editor's API. Anything else goes to the renderer.
2. The renderer (`@cms/host/render`) looks in the page cache, keyed by path and the query parameters the page's queries read. A hit is served with its `Cache-Tag` header. A publish purges by those tags (CACHE-1 to 4).
3. On a miss, `site.fetchPage(path)` runs **one statement**, the page statement (below), and gets the page with everything it references, its queries' results and its fragments.
4. `PublishedBlocks` renders the block tree to HTML. Static components are plain HTML. Each interactive component is an island, hydrated by the client entry from `src/islands.ts` (DECISIONS 0050). A page with no islands ships no script.

## The page statement

`planPageFetch` (`core/src/fetch/plan.ts`) compiles the config into one SQL statement, once per stage. It reads the page row through one small branch per page type. Then, once over the result, it reads:

- the references, by the projections the config declares (`select`), to a fixed depth;
- every query prop's results;
- the fragments the page places, which nest by a recursive query;
- the globals: site settings, menus.

Its size is fixed by the config, not the content. The statement keeps one plan, on connections of its own, and runs with JIT off (DECISIONS 0056, 0108). A draft read shows the page's own draft, and everything else as published (OWN-1).

## The editor and its preview

- The editor (`@cms/editor`) is a Solid app at `/admin`. Its calls (`loadPage`, `saveDraft`, `publishEntry` and the rest) go to `/admin/api/<call>`. The host answers each call as the signed-in user, so the config's access rules apply (ACCESS-1, 2).
- The page editor's session (`page-editor/session.ts`) holds the document, the selection, undo and the save state. Edits are ops applied to the document.
- The preview is an iframe at `/admin/preview`, running the site's own components. `connectPreview()` waits for the preview's bridge (`PREVIEW_BRIDGE`). The session sends it the document and each op, and the bridge sends back selections, inline edits, drops and keys.
- What a preview needs from the server (references, query results, fragments) comes from `resolveContent`, one statement over the unsaved content.

## Storage and migrations

- Each type is a table, with one row per stage (draft, published) and a column per field. `cms_entries` holds every entry's id and type. `cms_refs` is the reference index: foreign keys, where-used, and delete and publish checks.
- Versions are kept per publish.
- `cms migrate:generate` diffs the config against the last migration's snapshot and writes a migration. `cms migrate` applies it, and rewrites stored content where a component changed (DECISIONS 0099).

## The import

`cms import builder`:

1. `analyze` reads a Builder export once and counts everything.
2. `generate` writes the schema and placeholder components into the app (`src/generated`), by `import.config.ts`.
3. `load` transforms and loads the content in batches, with a provenance record per entry. A re-run changes only what changed, and keeps entries edited in the CMS.

`mapping.json` is stamped with what it was made from, and `load` refuses a stale one (ONE-4). Each phase writes its own report into `<app>/.import`.
