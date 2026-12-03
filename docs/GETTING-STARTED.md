# Getting started

This guide takes a Solid app to a page that people edit in the browser and that visitors see, server-rendered, from Postgres. The app it builds is in the repository as `apps/hello`, file for file, and its test does what the last step says. If a step here and the app ever disagree, `bun run verify` fails.

You need [Bun](https://bun.sh) and Docker. From the repository root, `bun install`, then `bun run db:up` to start Postgres.

## 1. The app

A Solid app built with `@solidjs/vite-plugin`, in a folder under `apps/`. Its dependencies are the CMS packages and Solid:

```json title="package.json"
{
  "name": "hello",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "cms db:prepare && bun --bun vite --port 4500 --strictPort",
    "build": "bun --bun vite build",
    "start": "bun dist/server/node.js",
    "typecheck": "tsc --noEmit",
    "test": "bun test --timeout 20000 scripts",
    "e2e": "playwright test",
    "migrations:check": "cms migrate:generate --check",
    "db:migrate": "cms migrate",
    "db:seed": "bun scripts/seed.ts",
    "db:reset": "cms db:reset"
  },
  "dependencies": {
    "@cms/blocks": "workspace:*",
    "@cms/core": "workspace:*",
    "@cms/editor": "workspace:*",
    "@cms/host": "workspace:*",
    "@cms/solid": "workspace:*",
    "@cms/ui": "workspace:*",
    "@electric-sql/pglite": "^0.5.16",
    "@solidjs/web": "^2.0.2",
    "sharp": "^0.35.5",
    "solid-js": "^2.0.2"
  },
  "devDependencies": {
    "@cms/e2e": "workspace:*",
    "@playwright/test": "^1.65.1",
    "@solidjs/vite-plugin": "^3.0.1",
    "@types/bun": "^1.4.4",
    "vite": "^8.3.8",
    "@types/node": "^26.6.6"
  }
}
```

`bun run dev` gets the app's database ready (it creates it, applies the migrations and seeds it when empty), then starts Vite.

```json title="tsconfig.json"
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "lib": [
      "ESNext",
      "DOM",
      "DOM.Iterable"
    ],
    "jsx": "preserve",
    "jsxImportSource": "@solidjs/web",
    "types": [
      "vite/client",
      "node",
      "bun"
    ]
  },
  "include": [
    "src",
    "e2e",
    "scripts",
    "migrations",
    "cms.config.ts",
    "cms.db.ts",
    "vite.config.ts",
    "playwright.config.ts"
  ]
}
```

Vite renders on the server and builds the editor as entries of its own, so published pages never load its code. `cmsHost()` sets that up by convention: it reads `cms.config.ts`, `cms.db.ts`, `migrations/`, `src/PageView.tsx` and `src/islands.ts`, and writes the client entry, the editor's entry and the preview's. It also brings the host's site, sign-in, middleware and server entry, unless the app writes `src/server/cms.ts`, `src/middleware.ts` or `src/entry-server.tsx` of its own.

```ts title="vite.config.ts"
import { cmsHost } from "@cms/host/vite";
import { defineConfig } from "vite";

// Server rendering, the editor and its preview, sign-in and uploaded files, by convention: see cmsHost().
export default defineConfig({ plugins: [cmsHost()] });
```

## 2. The content model

What can be edited is declared in code. This config has one page type, at any address, with a title and blocks; the starter blocks (`@cms/blocks`) to build it from; and a few design tokens, which the style editor offers before raw values:

```ts title="cms.config.ts"
import { starterBlocks } from "@cms/blocks";
import { defineConfig, f, page } from "@cms/core";

const blocks = Object.values(starterBlocks());

export default defineConfig({
  // The generic blocks: layout, heading, text, image, button and the rest. Add components of your own beside them.
  components: blocks,
  // One page type: any address, a title, and blocks.
  pages: [page("page", { route: "/*path", fields: { title: f.text({ required: true }) }, allow: blocks })],
  // The values the style editor offers first. Breakpoints are tokens too.
  tokens: {
    color: { ink: { $value: "#1d2433" }, accent: { $value: "#2f6f5e" }, paper: { $value: "#fbfaf7" } },
    spacing: { 2: { $value: "0.5rem" }, 4: { $value: "1rem" }, 8: { $value: "2rem" } },
    breakpoint: { md: { $value: "768px" } },
  },
});
```

A field that is given once, when its entry is made, such as the id another system keys it by, is `f.text({ once: true })`. One the site fills in itself, which no one types, takes `system: true`. Once the entry exists, the editor shows either as fixed text and refuses a change to it; the import and the site's own code (`cms.save` with no user) still write them.

A page with nothing in it to edit, such as a search page, is declared in code with `codePage` instead: an address, the queries it reads, and its head. It has no entry and isn't in the editor; the app's page view draws it by its name, inside the layout, and it is cached and drawn again as any page is. An address can have parts, which its queries read as `{ page: "slug" }`, and `found` names the query that must find something for the page to be there:

```ts
const authorPage = codePage("authorPage", {
  label: "Author",
  address: "/authors/:handle",
  queries: { author: f.query(author, { select: { name: true }, where: { handle: { page: "handle" } }, limit: 1 }) },
  found: "author",
  head: ({ queries }) => ({ title: (queries.author as { items: { name: string }[] }).items[0]!.name }),
});
```

It comes before any page saved at its address, and the editor refuses one there. Give it to `defineConfig` as `codePages: [authorPage]`.

Where the content lives:

```ts title="cms.db.ts"
import type { Db } from "@cms/core";
import { createPostgresDb, LOCAL_SERVER } from "@cms/core/postgres";

/** Where the content lives: the Postgres that `bun run db:up` starts, unless DATABASE_URL says otherwise. */
export const url = process.env.DATABASE_URL ?? `${LOCAL_SERVER}/cms_hello`;

export default async function openDb(): Promise<Db> {
  return createPostgresDb(url);
}
```

The database's tables come from the config, by migration. Generate the first one, then apply it:

```sh
bunx cms migrate:generate --name init
bunx cms migrate
```

Run `cms migrate:generate` again whenever the config changes. It writes the next migration and says when a change would lose data; `bun run verify` fails when the config has changes no migration covers.

## 3. The server

The host package brings what every site needs on the server, with nothing to write:

- the site (the database, an asset library for uploads, and a cache of rendered pages that a publish clears), from `cms.db.ts` and `migrations/`;
- a secret that signs preview links and sessions, and a sign-in with a fixed list of accounts for trying things out (admin/admin and editor/editor, unless `CMS_USERS` lists others);
- the middleware: uploaded files at `/media`, the sign-in form, `/admin` kept for signed-in editors, and `/admin/api`, where everything the editor asks of the server is answered. Each call checks who is signed in and acts as them, so the config's access rules apply.

A site with more to do (forms, a sitemap, its own sources of data) writes `src/server/cms.ts` and `src/middleware.ts` itself, from the same parts: see the demos.

### A CDN in front of the site

Every page carries tags for what it was built from, short and of one length, in the headers its CDN reads; in development `x-cms-tags` says what each stands for. A publish purges exactly the pages it changed, in batches its CDN allows, and the tags waiting are kept in the database, so a restart loses none. The config says where purges go, and how long pages may be kept:

```ts
import { cloudflare, defineConfig, purgeTargetsFromEnv, webhook } from "@cms/core";

export default defineConfig({
  // Cloudflare when CMS_CLOUDFLARE_ZONE and CMS_CLOUDFLARE_TOKEN are set, a webhook with CMS_PURGE_WEBHOOK; nothing otherwise.
  purge: () => purgeTargetsFromEnv(),
  // Or named here: () => cloudflare({ zone, token, rate: { calls: 50, seconds: 1 } }), or () => webhook("https://…").
  // A CDN keeps a page five minutes, and a day while the site is failing. A page type can set its own.
  cache: { cdn: "5m", staleIfError: "1d" },
});
```

A list that may be a little stale says so with `tolerance: "1h"` on its query: nothing that joins or leaves it purges a page, and a page that draws it is kept no longer than that. A deploy runs `cms purge --everything`. Another CDN is an adapter of its own, a `PurgeTarget`: the header its CDN reads tags from, how many a page may carry, how many one call may send and how often, and the call that sends them.

## 4. Rendering

`PageView` draws a page's own fields around its blocks. The published page and the editor's preview both use it, so what an editor sees is what visitors get.

```tsx title="src/PageView.tsx"
import type { JSX } from "@solidjs/web";

/** A page's own fields around its blocks. The published page and the editor's preview both draw it. */
export default function PageView(props: { type: string; fields: Record<string, unknown>; children: JSX.Element }) {
  return (
    <article>
      <h1>{String(props.fields.title ?? "")}</h1>
      {props.children}
    </article>
  );
}
```

Interactive components hydrate as islands. The starter blocks are static, so a page made of them ships no JavaScript at all:

```ts title="src/islands.ts"
/** Interactive components, by name, each behind `lazy`. The starter blocks are all static, so there are none yet. */
export const islands = {};
```


The server entry renders a page, caches it until something it was built from is published again, and answers 404 (or a redirect, for a page that moved) when nothing is there: `pageApp` lays out a published page: its `PageView` around the blocks, in `<main>`. This app writes the entry only for its own page styles; without it, the host's entry does the same with the starter blocks' styles alone.

```tsx title="src/entry-server.tsx"
/// <reference types="@solidjs/vite-plugin/virtual-modules" />
import blocksCss from "@cms/blocks/styles.css?inline";
import { config, islands, pageApp, PageView, site } from "@cms/host/app";
import { createRenderer } from "@cms/host/render";
import manifest from "virtual:solid-manifest";

export const render = createRenderer({
  config,
  islands,
  manifest,
  site,
  App: pageApp(config, PageView),
  baseCss: `${blocksCss}body{margin:0 auto;max-width:44rem;padding:2rem 1rem;font-family:system-ui,sans-serif;color:var(--color-ink);background:var(--color-paper)}`,
});
```


## 5. The editor

The editor and its preview need no files: `cmsHost()` writes their entries from the config and `PageView`. The editor is at `/admin`, and the preview draws the page with the same `PageView` as the published site.

## 6. A first page

A script that makes the home page when the database is empty:

```ts title="scripts/seed.ts"
import { createCms } from "@cms/core/server";
import config from "../cms.config";
import openDb from "../cms.db";
import migrations from "../migrations";

// A first page to edit. Run by `bun run dev` when the database is empty, and by `bun run db:reset`.
const db = await openDb();
const cms = createCms({ config, db, migrations });
if ((await cms.find("page", { select: { path: true }, stage: "draft" })).length === 0) {
  const home = await cms.create("page", {
    title: "Hello",
    path: "/",
    blocks: [{ id: "intro", type: "Text", props: { text: "This page lives in Postgres. Sign in at /admin to change it." } }],
  });
  await cms.publish(home);
  console.log("Seeded the home page.");
}
await db.close();
```

## 7. Edit it

`bun run dev`, then open `http://localhost:4500/`: the page, rendered on the server. Open `/admin`, sign in as `admin` / `admin`, and choose "Hello". Click the text on the canvas or in the outline and change it; add a Heading from the Insert panel; drag blocks to reorder them; style them on the Style tab. Drafts save themselves. Publish, and the page at `/` changes.

From here:

- **Your own components.** Register a Solid component with `component()` from `@cms/solid` and add it to `components`. Its props are fields (`f.text()`, `f.ref()`, `f.query()`…), and it receives them, plus a `class` and an `id` to put on its root element. `apps/reference/cms.config.ts` has one of each kind.
- **Content types** beyond pages, with references between them: `type()` from `@cms/core`.
- **Plugins** for the editor: [Write a plugin](PLUGINS.md).
- **What each choice was, and why:** `docs/DECISIONS.md`.

## 8. A component of your own

The starter blocks are components like any other. A component of your own is a Solid component of its props. It imports nothing from the CMS but the helpers that mark text editable in place (`@cms/solid/edit`), draw images (`@cms/solid/image`) and draw rich text (`@cms/solid/richtext`), so it renders anywhere (RENDER-1). It takes `class` and `id` props, which carry the block's styles and its anchor.

```tsx
// src/components/Quote.tsx
export default function Quote(props: { text: string; by?: string; class?: string; id?: string }) {
  return (
    <blockquote class={props.class} id={props.id}>
      <p>{props.text}</p>
      {props.by && <footer>{props.by}</footer>}
    </blockquote>
  );
}
```

Register it in `cms.config.ts` with its props. How it is loaded depends on its mode (DECISIONS 0050):

- **A static component** renders on the server only and ships no JavaScript. Register it with `deferred(() => import(…))` from `@cms/solid`. `component()` refuses a static component given Solid's `lazy`, which would look for a client chunk that doesn't exist.

  ```ts
  import { component, deferred } from "@cms/solid";

  const quote = component(deferred(() => import("./src/components/Quote")), {
    name: "Quote",
    mode: "static",
    props: { text: f.text({ required: true }), by: f.text() },
  });
  ```

- **An interactive component** is an island: it hydrates on the client. Put its loader in `src/islands.ts`, the only map the client entry reads, and register that same object.

  ```ts
  // src/islands.ts
  import { lazy } from "solid-js";
  export const islands = { Counter: lazy(() => import("./components/Counter")) };

  // cms.config.ts
  const counter = component(islands.Counter, { name: "Counter", mode: "interactive", props: { start: f.number({ default: 0 }) } });
  ```

  The server refuses to start when an interactive component isn't in `islands.ts`, or is there as a different object.

A part the page keeps hidden (a dialog, a closed section, a tab that isn't shown) can open in the editor while the block being edited is in it. `useSelected()` from `@cms/solid/edit`, called in the component, says whether its block or a block inside it is selected; given an element, it says whether the selected block is drawn inside that element. On a published page it is always false. The reference app's tabs show the panel that holds the selected block:

```tsx
const holds = useSelected(() => panel);
createEffect(holds, (yes) => {
  if (yes) setActive(index);
});
```

A component that reads a slot in more than one place reads it once, in a memo: each place that reads a slot draws it again in the editor, and only the first drawing is the block's.

Then add it to `components` and to the page type's `allow` list, and run `bunx cms migrate:generate`. The migration changes no table, since blocks are stored in the page's own row, but it records the component and its version, so a later change to its props can be migrated. The reference app's `src/components` and `src/islands.ts` have more.

## 9. Your own Postgres

`compose.yaml` starts Postgres with the settings the CMS is measured with. A database of your own wants the same:

- **`random_page_cost = 1.1`**, for SSDs. With the default of 4, once tables have statistics, the planner scans small tables whole for every reference lookup, instead of using their keys (DECISIONS 0036). Set it on the server, the database or the role.
- **`jit = off`.** The page statement is hundreds of small index lookups. Compiling it costs seconds and gains nothing (0056). The adapter sets it on its connections.
- **A kept plan for the page statement.** The adapter reads pages on connections with `plan_cache_mode = force_generic_plan`, so the statement is planned once, and every other statement is planned as Postgres decides (0060, 0108).

Behind a pooler that strips startup parameters, or one that prepares nothing (transaction pooling), set `jit` on the role or the database. The page statement will then be planned on every read.
