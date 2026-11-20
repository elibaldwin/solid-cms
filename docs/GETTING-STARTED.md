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
    "dev": "bun ../../scripts/db.ts prepare && bun --bun vite --port 4500 --strictPort",
    "build": "bun --bun vite build",
    "start": "bun dist/server/node.js",
    "typecheck": "tsc --noEmit",
    "test": "bun test scripts",
    "e2e": "playwright test",
    "migrations:check": "cms migrate:generate --check",
    "db:migrate": "cms migrate",
    "db:seed": "bun scripts/seed.ts",
    "db:reset": "bun ../../scripts/db.ts reset"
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

Vite renders on the server, runs server functions and middleware, and builds the editor as entries of their own, so published pages never load its code:

```ts title="vite.config.ts"
import { cmsEditor } from "@cms/editor/vite";
import solid from "@solidjs/vite-plugin";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    // Server rendering, server functions, and the middleware that serves media and sign-in.
    solid({ start: { nodeServer: true, middleware: "./src/middleware.ts" }, ssr: true, serverFunctions: true }),
    // The editor and its preview, as two more entries of the same build.
    cmsEditor({ editor: "src/admin/editor.tsx", preview: "src/admin/preview.tsx" }),
  ],
  build: { target: "esnext", manifest: true, rolldownOptions: { external: [/^@electric-sql\/pglite/, "sharp"] } },
});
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

The site: the database, an asset library for uploads, and a cache of rendered pages that a publish clears.

```ts title="src/server/cms.ts"
import { createSite } from "@cms/host/site";
import config from "../../cms.config";
import openDb from "../../cms.db";
import migrations from "../../migrations";

/** The site's connection to its database, its asset library and its page cache. */
export const site = createSite({ config, migrations, openDb, mediaDir: ".data/media" });
```

A secret signs preview links and sessions. Sign-in is a fixed list of accounts, for trying things out:

```ts title="src/server/preview.ts"
export { previewSecret } from "@cms/host/secret";
```

```ts title="src/server/auth.ts"
import { createAuth } from "@cms/host/auth";
import { previewSecret } from "./preview";

// The demo sign-in: admin/admin and editor/editor, unless CMS_USERS lists others.
export const auth = createAuth({ secret: previewSecret });
export { currentUser } from "@cms/host/auth";
```

A page is read by its address, with everything it references, in one query. A preview link from the editor reads the draft instead:

```ts title="src/server/pages.ts"
"use server";

import { verifyPreviewToken, type PageResult } from "@cms/core/server";
import { site } from "./cms";
import { previewSecret } from "./preview";

/** A page by its address, with everything it references, in one query. A valid preview link reads the draft. */
export async function getPage(path: string, previewToken?: string | null, url: Record<string, string> = {}): Promise<PageResult<{}>> {
  return (await site.cms).fetchPage(path, { url, stage: verifyPreviewToken(previewSecret, path, previewToken) ? "draft" : "published" });
}
```

The editor talks to the server through server functions. This file only lists them: each one calls the editor API the host package provides, which checks who is signed in and what they may do.

```ts title="src/server/editor.ts"
"use server";

// The editor's server functions: wrappers over the host kit's, so this module is all the bundler needs to see.
import type { AssetQuery, EntryQuery } from "@cms/editor";
import { createEditorApi } from "@cms/host/editor-api";
import config from "../../cms.config";
import { currentUser } from "./auth";
import { site } from "./cms";
import { previewSecret } from "./preview";

const api = createEditorApi({ config, site, currentUser, previewSecret });

export async function loadSession() {
  return api.loadSession();
}

export async function savePreference(key: string, value: string | number | boolean | object) {
  return api.savePreference(key, value);
}

export async function listPages() {
  return api.listPages();
}

export async function loadPage(id: string) {
  return api.loadPage(id);
}

export async function listFragments() {
  return api.listFragments();
}

export async function fragmentPages(id: string) {
  return api.fragmentPages(id);
}

export async function saveDraft(id: string, data: Record<string, unknown>, revision?: string) {
  return api.saveDraft(id, data, revision);
}

export async function listEntries(type: string, query: EntryQuery) {
  return api.listEntries(type, query);
}

export async function loadEntry(id: string) {
  return api.loadEntry(id);
}

export async function createEntry(type: string, data: Record<string, unknown>) {
  return api.createEntry(type, data);
}

export async function deleteEntry(id: string) {
  return api.deleteEntry(id);
}

export async function loadVersion(id: string, version: number) {
  return api.loadVersion(id, version);
}

export async function restoreVersion(id: string, version: number) {
  return api.restoreVersion(id, version);
}

export async function publishEntry(id: string, data: Record<string, unknown>, revision?: string) {
  return api.publishEntry(id, data, revision);
}

export async function unpublishEntry(id: string) {
  return api.unpublishEntry(id);
}

export async function discardDraft(id: string) {
  return api.discardDraft(id);
}

export async function previewLink(id: string) {
  return api.previewLink(id);
}

export async function searchEntries(types: string[], query: string) {
  return api.searchEntries(types, query);
}

export async function resolveContent(type: string, data: Record<string, unknown>, id?: string) {
  return id ? api.resolveContent(type, data, id) : api.resolveContent(type, data);
}

export async function listAssets(query: AssetQuery) {
  return api.listAssets(query);
}

export async function assetFolders() {
  return api.assetFolders();
}

export async function loadAsset(id: string) {
  return api.loadAsset(id);
}

export async function updateAsset(id: string, values: Record<string, unknown>) {
  return api.updateAsset(id, values);
}

export async function deleteAsset(id: string) {
  return api.deleteAsset(id);
}

export async function createPage(type: string, data: Record<string, unknown>, template?: string) {
  return api.createPage(type, data, template);
}

export async function duplicateEntry(id: string) {
  return api.duplicateEntry(id);
}

export async function scheduleChange(id: string, action: "publish" | "unpublish", at: string) {
  return api.scheduleChange(id, action, at);
}

export async function unscheduleChange(scheduleId: string) {
  return api.unscheduleChange(scheduleId);
}

export async function listScheduled(entry?: string) {
  return api.listScheduled(entry);
}

export async function publishEntries(ids: string[]) {
  return api.publishEntries(ids);
}

export async function unpublishEntries(ids: string[]) {
  return api.unpublishEntries(ids);
}
```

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

The layout around a published page:

```tsx title="src/App.tsx"
import type { PageResult } from "@cms/core/server";
import { Embeds, PublishedBlocks } from "@cms/solid";
import { Show } from "solid-js";
import config from "../cms.config";
import PageView from "./PageView";

/** The layout around a published page. Rendered on the server only. */
export default function App(props: { result: PageResult<{}> }) {
  return (
    <main>
      <Show when={props.result.page} fallback={<h1>Not found</h1>}>
        {(page) => (
          <Embeds config={config}>
            <PageView type={page().type} fields={page().fields}>
              <PublishedBlocks config={config} blocks={page().blocks} />
            </PageView>
          </Embeds>
        )}
      </Show>
    </main>
  );
}
```

Interactive components hydrate as islands. The starter blocks are static, so a page made of them ships no JavaScript at all:

```ts title="src/islands.ts"
/** Interactive components, by name, each behind `lazy`. The starter blocks are all static, so there are none yet. */
export const islands = {};
```

```tsx title="src/entry-client.tsx"
import { hydrateIslands } from "@cms/solid/islands";
import { islands } from "./islands";

hydrateIslands(islands);
```

The server entry renders a page, caches it until something it was built from is published again, and answers 404 (or a redirect, for a page that moved) when nothing is there:

```tsx title="src/entry-server.tsx"
/// <reference types="@solidjs/vite-plugin/virtual-modules" />
import blocksCss from "@cms/blocks/styles.css?inline";
import { createRenderer } from "@cms/host/render";
import manifest from "virtual:solid-manifest";
import config from "../cms.config";
import App from "./App";
import { islands } from "./islands";
import { site } from "./server/cms";
import { getPage } from "./server/pages";

export const render = createRenderer({
  config,
  islands,
  manifest,
  site,
  getPage,
  App,
  baseCss: `${blocksCss}body{margin:0 auto;max-width:44rem;padding:2rem 1rem;font-family:system-ui,sans-serif;color:var(--color-ink);background:var(--color-paper)}`,
});
```

The middleware serves uploaded files and the sign-in form, and keeps `/admin` for signed-in editors:

```ts title="src/middleware.ts"
import { authRoutes, mediaRoute, uploadRoute } from "@cms/host/routes";
import type { StartMiddleware } from "@solidjs/vite-plugin";
import { auth } from "./server/auth";
import { site } from "./server/cms";

// Uploaded files, sign-in and sign-out (which also guard /admin), and the editor's uploads.
export default [mediaRoute(site), authRoutes(auth), uploadRoute(site)] satisfies StartMiddleware[];
```

## 5. The editor

The editor and its preview are two small entries:

```tsx title="src/admin/editor.tsx"
import { mountEditor, type EditorApi } from "@cms/editor";
import config from "../../cms.config";
import * as server from "../server/editor";

/** Files are sent to a route rather than a server function. The header marks the request as this site's own. */
const uploadAsset: EditorApi["uploadAsset"] = async (file, options = {}) => {
  const body = new FormData();
  body.set("file", file);
  if (options.folder) body.set("folder", options.folder);
  try {
    const response = await fetch("/admin/assets/upload", { method: "POST", body, headers: { "x-cms-upload": "1" } });
    return (await response.json()) as Awaited<ReturnType<EditorApi["uploadAsset"]>>;
  } catch {
    return { ok: false, issues: [{ path: "", message: "The upload didn't reach the server." }] };
  }
};

mountEditor(document.getElementById("cms-root")!, { config, api: { ...server, uploadAsset }, basePath: "/admin", previewUrl: "/admin/preview" });
```

```tsx title="src/admin/preview.tsx"
import { PREVIEW_BRIDGE, PREVIEW_READY, mountPreview } from "@cms/solid";
import config from "../../cms.config";
import PageView from "../PageView";

// The page as it is being edited, drawn by the same components as the published site.
const bridge = mountPreview({ config, root: document.getElementById("cms-root")!, PageView });
(window as unknown as Record<string, unknown>)[PREVIEW_BRIDGE] = bridge;
window.parent.postMessage(PREVIEW_READY, location.origin);
```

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
