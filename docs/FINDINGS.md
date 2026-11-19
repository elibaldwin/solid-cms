# Findings

Results for the three feasibility questions, recorded as each milestone lands. Numbers come from `apps/reference` at the commit that records them.

## Q1 — Minimal production JS (M1)

**Answer: yes.** A published page loads JavaScript only for the interactive components that are on it. A page with no interactive components ships no script at all.

### How it works

- Components are registered in `cms.config.ts` as `component(lazy(() => import("./X")), { name, mode, props, slots })`. Every component is its own chunk.
- The server renders the whole document under Solid's `<NoHydration>`. Static blocks come out as plain HTML with no hydration keys and no serialized state.
- Each interactive block is rendered inside `<Hydration id="<blockId>:">`, which gives it its own hydration key namespace. Solid's `lazy` then emits a `modulepreload` and a key-to-chunk map for those blocks only.
- The server writes one inert JSON script, `#cms-islands`, listing each island's id, component name and props.
- The client entry calls `hydrateIslands(config)`. For each island it calls `hydrate(() => <Comp {...props} />, parentElement, { renderId })`. Solid claims nodes by key prefix, so the container is simply the block's parent element. No wrapper element is needed.
- If the page has no islands, the server omits the hydration script and the client entry, and strips preloads.

### What `verify` checks

| Requirement | Check |
|---|---|
| RENDER-3 | `e2e/bundle.prod.spec.ts`: for 4 pages, the component chunks requested (resolved through the Vite manifest) equal exactly the page's interactive components. The static-only page requests no script. |
| RENDER-4 | `e2e/smoke.spec.ts`, "static children of an island stay server HTML": the static panel inside Tabs is the same DOM node before and after tab switches, and RichText/ProductCard chunks are never requested. |
| RENDER-5 | Snapshot of each page's `<main>` HTML (prod), plus: no editor attributes, and hydration keys only on island nodes (dev and prod). |
| RENDER-6 | Every e2e test fails on any console warning, error or page error, in dev and prod. |
| RENDER-7 | `e2e/bundle.prod.spec.ts`: loading and clicking through each page makes only document and script requests. |

### Measurements (production build, uncompressed / gzip)

| Asset | Size |
|---|---|
| Solid runtime chunk (`web`) | 54.6 kB / 21.3 kB |
| Client entry (island hydrator, `@cms/core` config helpers, the config's schemas) | 6.4 kB / 2.3 kB |
| Interactive component chunks | 0.5–0.8 kB each |

| Page | Client JS |
|---|---|
| `/about` (static only) | 0 requests, 0 bytes. The whole HTML document is under 700 bytes |
| `/shop` (ProductCarousel) | 61.5 kB / 24.0 kB |
| `/` (Accordion, Newsletter) | 62.4 kB / 24.5 kB |
| `/tabs` (Tabs, Disclosure ×2) | 62.2 kB / 24.4 kB |

### RENDER-4: static children inside an interactive block

Achieved, not just the fallback. On the server, the slot children of an interactive block are rendered under a nested `<NoHydration>`. On the client, the island receives `<NoHydration>` placeholders for its slots. While hydrating, those yield nothing and Solid leaves the existing nodes alone. A nested island inside such a static child hydrates as its own root.

The constraint this puts on component authors: **an interactive component must always render every slot child and may only show, hide or move them.** It can't mount a child later, because the browser has neither the child's code nor its data. Tabs uses the `hidden` attribute for this reason.

### What didn't work, and limits

- **Hydrating the whole app with `NoHydration` regions inside it.** The root hydration gathers every `_hk` node in the document, islands included, and warns that they were never claimed. Calling `hydrate` from `onSettled` also throws, because `flush()` isn't re-entrant there. Solid's supported shape is a non-hydrated shell with separate hydration roots, so published pages use authored `entry-server`/`entry-client` files and nothing outside the islands hydrates.
- **Async reads must happen inside the `NoHydration` scope.** A page read created above it was serialized into the HTML in full.
- **Solid's hydration comment markers stay in static HTML** (`<!--$-->`, `<!--/-->`, `<!--!$-->`). Components compile once, as hydratable. This costs bytes, not behavior. Dev and prod builds emit different markers, so HTML snapshots are prod-only.
- **Shared chunks of static components are still preloaded.** Under `NoHydration`, `lazy` skips a static component's own chunk but still registers its imported chunks as preloads. `withoutUnusedPreloads` strips them when a page has no islands. On a page that has islands, a chunk shared only between static components would still be downloaded, though never run. Not yet fixed.
- **Island props are in the HTML twice**, once as markup and once as JSON. Only interactive blocks pay this.
- **Each island is its own Solid root.** Islands can't share context, and published pages navigate with full page loads. Client-side navigation between published pages isn't built. Solid 2.0 server components (`"use server"` components with slots) are the likely route and haven't been tried.
- **The client entry imports `cms.config.ts`.** That's fine while everything heavy in the config sits behind a lazy import, which is now a rule of the config design (DECISIONS 0006).
- **Not yet exercised:** an island whose root nodes are all removed and re-created. Its container is the parent element, so re-insertion order next to static siblings is unverified for that case. A root with one stable node plus conditional siblings is verified.

## Q2 — One-round-trip data

Not started (M2).

## Q3 — Two render modes, one codebase

Not started (M3).
