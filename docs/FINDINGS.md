# Findings

Results for the three feasibility questions. Each section says what was built, what `bun run verify` checks, and where the limits are. Numbers come from `apps/reference`; the measurement scripts are in `apps/reference/scripts` and their last recorded output is in `apps/reference/measurements`.

## Current answers (v4, 2026-11-20)

Read this first. The sections after it are the record, milestone by milestone, oldest first, and a sentence a later milestone changed ends with *Superseded:* and what is true now.

| Question | Answer now | Where |
|---|---|---|
| **Q1.** Only the JS a page's interactive components need? | **Yes**, on every page type of the three demos. A page with no islands sends no script. With islands, the baseline is Solid's runtime plus a 3 kB entry, 22.3 kB gzip, and each island adds 1–3.5 kB. | v2 summary; M14 (PLAT-8) |
| **Q2.** A page and everything it references in one round trip? | **Yes**, one statement for every page type, the demos' and the 37,447 imported pages'. The demos read in 1.6–4 ms (p50). Imported pages read in 1.4–6.5 ms, except answer pages at 47 ms: four sibling-page queries in the statement each scan all 36,148 answer pages through a filter a generic plan can't use an index for. | v2 summary; M28 (SCALE-2); M30 (DOCS-5) |
| **Q3.** The editor preview the same DOM as production, from the same components? | **Yes**, on every page type of the three demos, in both schemes, with the same block CSS. A keystroke reaches the preview in 1–1.2 ms (median). | v2 summary (RENDER-8) |
| Can a whole Builder site be imported? | **Yes, unattended**: 56,165 entries and 4,708 files in 187 s, into a 922 MB database and 224 MB of media. The only entries not loaded are the 6 the export itself leaves invalid. Comparing 398 sampled entries with their source finds 0 differences in 39,955 values: each is carried or covered by a note. | M27; M30 |
| Does the CMS hold at that size? | **Yes**, with the answer page's 47 ms as the one slow read. The editor, migrations, typing and re-sync were measured on the whole import. | M28 (SCALE-2 to SCALE-6) |
| Can the imported schema become the owner's code? | **Yes.** `cms import builder eject` turns the generated config into source kept by hand. Load and re-sync then work against it, and report what the config no longer has. usafacts isn't ejected yet: that's the owner's step. | M30 (OWN-6, DECISIONS 0118) |

## Summary (v1, M1 to M3)

| Question | Answer | Evidence |
|---|---|---|
| **Q1.** Can a content-driven page ship JS only for the interactive components it uses? | **Yes.** A page with no interactive blocks ships no script at all. A page with some loads a 26 kB (gzip) baseline plus under 1 kB per interactive component, and nothing for static ones. | Network analysis of six pages in `verify`; Solid's `NoHydration`/`Hydration` islands, no wrappers. |
| **Q2.** Can a page and everything it references be read in one round trip, selecting only what is needed? | **Yes.** One statement, whatever the count or depth of references. A 500-block page with 291 dependencies reads in about 6 ms. | Round-trip harness at 0/10/200 references × depth 1/3/6; SQL inspection. |
| **Q3.** Can the editor preview be a client-rendered, fine-grained render of the same components production renders on the server, with the same DOM? | **Yes.** The DOMs match for every reference page, and edits, inline editing and drag and drop work without wrappers or component changes. On a 500-block page a keystroke reaches the preview in under 1 ms. | DOM comparison and node-identity tests in `verify`; in-browser measurements. |

Two things were harder than expected, both about Solid 2.0 being new: its server output isn't byte-stable (comment markers move), and a single client build shares code between the site and the editor unless they are separate builds. Neither changed an answer. What the prototype did not answer is at the end.

## v2 summary: Q1 to Q3 across three demo sites

v2 (M11 to M19) rebuilt the editor on a design system and added a style editor, a content platform, fragments and three demo sites with distinct designs, each on its own Postgres database: a newspaper, an outdoor-gear store and a restaurant group. The three questions were asked again of each demo, in dev and prod, in both color schemes, with the checks in `verify`. Sections for each milestone follow below; this is the short version.

| Question | Answer after v2 | Evidence |
|---|---|---|
| **Q1.** Only the JS a page's interactive components need? | **Yes, on every page type of all three demos.** A page with no islands sends no script. With islands, the baseline is Solid's runtime plus a 3 kB entry: 22.3 kB gzip after PLAT-8, down from 26.7 kB, and the demos' pages with islands send 23–28 kB in all. Each island adds 1–3.5 kB. Islands that share state (the store's basket) use a store outside the islands, and must render the server's state until they have hydrated. | The RENDER-3 bundle assertion for every page type of every demo; the measurement tables below. |
| **Q2.** A page and everything it references in one round trip? | **Yes, for every page type of every demo**, with fragments nested three deep, query props, menus, rich text with links, images and embedded blocks, and the header and footer. A page that shows data from another system adds one call per system, whatever it shows. Reads take 1.6–4 ms at p50 on Postgres. | Round-trip counts in each demo's tests; `measurements/*.json` per demo. |
| **Q3.** The editor preview the same DOM as production, from the same components? | **Yes, on every page type of all three demos, in both schemes**: the same DOM, the same colors, the same block CSS (RENDER-8). On the newspaper's front page a keystroke reaches the preview in 1.2 ms (median), and on a 500-block page in about 1 ms. A site has to treat the preview's root as its `main`; styles of the layout's own fragments are kept apart from the page's (DECISIONS 0075). | The RENDER-8 assertion in each demo's quality spec; the editor measurements. |

The two things v2 found hardest were not about the questions:

- **The single statement.** It grew past Postgres's thresholds twice: once for just-in-time compilation, once for planning on every request. Only measurements on realistic data showed either (M14, M15).
- **Keeping UI honest.** The gallery, read against the spec's section 4, found ids on screen, forms that opened red, and a bug that tests written by the same hand didn't (M18, M19).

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

As of M9 (`measurements/server.pglite.json`, "bundles"):

| What a page loads | Size |
|---|---|
| A page with no interactive blocks (`/about`, `/blog/hello`, `/products/mug`) | 0 requests, 0 bytes |
| Baseline for any page with islands: the Solid runtime chunk plus the client entry | 68.2 kB / 26.2 kB gzip, in 2 files |
| Each interactive component on the page | 0.5–0.8 kB more |

The baseline was 61 kB at M1. It grew because the client entry imports the whole config to find island components, and the config now holds content types, tokens and plugins. Only the name-to-loader map of interactive components is needed there, so this is the first thing to trim. *Superseded: PLAT-8 (M14) removed the config from the client entry: the baseline is Solid's runtime plus 3 kB, 22.3 kB gzip.*

### RENDER-4: static children inside an interactive block

Achieved, not just the fallback. On the server, the slot children of an interactive block are rendered under a nested `<NoHydration>`. On the client, the island receives `<NoHydration>` placeholders for its slots. While hydrating, those yield nothing and Solid leaves the existing nodes alone. A nested island inside such a static child hydrates as its own root.

The constraint this puts on component authors: **an interactive component must always render every slot child and may only show, hide or move them.** It can't mount a child later, because the browser has neither the child's code nor its data. Tabs uses the `hidden` attribute for this reason.

### What didn't work, and limits

- **Hydrating the whole app with `NoHydration` regions inside it.** The root hydration gathers every `_hk` node in the document, islands included, and warns that they were never claimed. Calling `hydrate` from `onSettled` also throws, because `flush()` isn't re-entrant there. Solid's supported shape is a non-hydrated shell with separate hydration roots, so published pages use authored `entry-server`/`entry-client` files and nothing outside the islands hydrates.
- **Async reads must happen inside the `NoHydration` scope.** A page read created above it was serialized into the HTML in full.
- **Solid's hydration comment markers stay in static HTML** (`<!--$-->`, `<!--/-->`, `<!--!$-->`). Components compile once, as hydratable. This costs bytes, not behavior. Dev and prod builds emit different markers, and within one build the markers around a lazy component differ between the first render after startup and later ones. The HTML snapshots are therefore prod-only and taken with comments removed, after checking that no other kind of comment is present.
- **Shared chunks of static components are still preloaded.** Under `NoHydration`, `lazy` skips a static component's own chunk but still registers its imported chunks as preloads. `withoutUnusedPreloads` strips them when a page has no islands. On a page that has islands, a chunk shared only between static components would still be downloaded, though never run. Not yet fixed.
- **Island props are in the HTML twice**, once as markup and once as JSON. Only interactive blocks pay this.
- **Each island is its own Solid root.** Islands can't share context, and published pages navigate with full page loads. Client-side navigation between published pages isn't built. Solid 2.0 server components (`"use server"` components with slots) are the likely route and haven't been tried.
- **The client entry imports `cms.config.ts`.** That's fine while everything heavy in the config sits behind a lazy import, which is now a rule of the config design (DECISIONS 0006). *Superseded: PLAT-8 (M14): the client entry imports a map of the interactive components, not the config.*
- **The editor must be a separate bundle.** When the editor and preview were dynamic imports of the same client build, the bundler moved the code they share with each other into the chunk that published pages load, which grew from 55 kB to 99 kB. They are now built as their own Vite environment (DECISIONS 0015), and `verify` asserts that published pages request nothing from `/_admin/` and nothing outside the entry's own imports.
- **Not yet exercised:** an island whose root nodes are all removed and re-created. Its container is the parent element, so re-insertion order next to static siblings is unverified for that case. A root with one stable node plus conditional siblings is verified.

## Q2 — One-round-trip data (M2)

**Answer: yes.** A page and everything it references, at any depth the config allows, is read with one SQL statement in one round trip, and the statement names only projected columns.

### How it works

- Every reference field and reference prop carries a projection (`select`). Projections are finite trees: a `true` on a reference field expands to that field's own projection, and a cycle in that expansion is rejected when the config loads. So the shape and depth of everything a page can reach is known from the config alone.
- On save, every reference in an entry (fields, nested objects and arrays, block props, internal links) is written to the `cms_refs` index with a real foreign key to `cms_entries`. Each row records its *site* (`product.category`, `@ProductCard.product`) and its concrete path (`blocks/b3/items.0.product`).
- `planPageFetch` compiles one statement per stage. It reads the page row by path and aggregates the page's `cms_refs` rows. For each row, a `CASE` on the site picks a correlated subquery that builds the projected JSON for the target. Nested references become nested subqueries. No recursion is needed.
- Site settings (and any other singleton "global") ride along as one more scalar subquery in the same statement.
- The result is shaped in JavaScript: each stored id in the block tree is replaced by its projected object. The ids of everything read form the dependency set (CACHE-1).

### What `verify` checks

| Requirement | Check (`packages/core/src`) |
|---|---|
| FETCH-2 | `fetch/fetch.test.ts`: pages with 0, 10 and 200 references at depths 1, 3 and 6. Every case is exactly 1 round trip, counted by `instrument(db)`, and the data is checked at every level |
| FETCH-3 | Same file: the compiled SQL contains projected columns and none of the unprojected ones, no `*` and no `to_jsonb`. Results contain exactly the projected keys |
| FETCH-4 | Cyclic projections, projections deeper than `maxDepth` and unknown fields are rejected at config load. Entries that reference each other resolve to the projection's depth and stop |
| FETCH-5 | `storage/store.test.ts`: publish is blocked with the list of unpublished targets; unpublishing a referenced entry is refused |
| DATA-2 | Raw `DELETE` of a referenced entry fails on the foreign key, including for references inside block trees. `cms.delete` reports where it is used |
| CACHE-3 | Page → product → category: publishing the category emits tags for the category, the product and the page, and nothing else |

### Measurements

On in-process PGlite, so with no network latency in any number.

| Case | Result |
|---|---|
| Test fixture: a page with 200 references, each a 6-deep chain (1,201 entries read) | 1 round trip, median 5.4 ms |
| Test fixture: the compiled statement (16 reference sites) | 5.9 kB of SQL, compiled once per stage and cached |
| Large dataset: `/large`, 500 blocks, 291 dependencies | 1 round trip, median 5.7 ms (p95 9.1 ms) |
| Large dataset: a typical generated page (33 blocks) | median 1.7 ms (p95 3.3 ms) |
| Large dataset: `cms.find`, products in a category by price, 20 rows with the category joined | median 0.25 ms (p95 0.67 ms) |

The large dataset is 3,802 generated entries on top of the demo content: 2,513 products, 901 posts, 307 pages (`bun run seed:large`, which takes about 5 s).

### Limits

- **Statement size grows with the config, not the page.** The `CASE` has one arm per reference site in the whole config. That keeps the statement static and cacheable, but a very large config means a large statement. Restricting the arms to the components a page type allows is an easy later refinement.
- **Draft reads use `ORDER BY (stage = 'draft') DESC LIMIT 1` per target** to fall back to published. Fine for preview, slower than the published path.
- **References to several target types** (`f.refAny`) cost one more lookup inside the statement: the entry's type is read from `cms_entries` and a `CASE` picks the projection. `cms.find` can't filter through them.
- **Query props (FETCH-6)** aren't built yet. They'd be further scalar subqueries in the same statement. *Superseded: built in M14 (FETCH-6, PLAT-1): query props run inside the page's one statement.*
- **Invalidation over-approximates.** It follows every reference upward, whether or not the referring projection reads the changed field. It never misses a dependent.
- At the end of v1 only PGlite had been run. v2 added the server adapter with the SQL unchanged; see "v2 — Postgres for real" below.

## Q3 — Two render modes, one codebase (M3)

**Answer: yes.** The same component files render on the server as islands in production and on the client from a Solid store in the editor preview. For all six reference pages the two DOMs are equal after canonicalization, and an edit in the preview updates only the nodes that read the changed value. Since M6 the preview also carries inline text editing, drag and drop and structural edits, still with no wrapper elements and no changes to component code beyond an optional marker for inline editing.

### How it works

- **Preview renderer** (`PreviewBlocks` in `@cms/solid`). Each block's component gets a props object whose properties are getters over the document store. Slots are `mapArray` over the child list. The component's output is resolved with `children()`, and the resulting nodes are recorded in a registry (block id → nodes, and a WeakMap node → block). Nothing is added to the DOM: no wrapper, no attribute.
- **Preview app.** `/admin/preview` is a document of its own, client-rendered inside an iframe. It holds its own store and renders through the host's `PageView`, the same component production uses for a page's body.
- **Editor ↔ preview.** Both are same-origin, so the editor calls a bridge object on the iframe's window. Every edit is an operation (`applyOp` in `@cms/core`) applied to the editor's store and to the preview's.
- **References.** The stores hold ids. Resolved data is a separate map by content path, filled by `cms.resolveRefs`, which runs the page planner's projection subqueries over a JSON list of references. Unsaved content resolves in one round trip.
- **Overlay.** Hover and selection boxes are fixed-position elements with `pointer-events: none`, in a container outside `<main>`. Their geometry comes from the registry (the union of a block's root node boxes, using a Range for text nodes).

### What `verify` checks

| Requirement | Check |
|---|---|
| RENDER-8 | `apps/reference/e2e/editor.spec.ts`: for each of the 6 reference pages, the canonical form of the preview's `<main>` equals that of the production page's, in dev and prod builds |
| EDIT-4 | `packages/solid/src/preview/PreviewBlocks.test.tsx`: after a prop edit, every element is the same node instance, including the edited block's root and the rows of an edited list. Repeated through the real editor in `editor.spec.ts` |
| EDIT-2 | `editor.spec.ts`: selecting a block (in the preview or the outline) shows its outline and label; the canonical `<main>` and a sibling's bounding box are unchanged |
| EDIT-13 (so far) | every editor test runs under the console guard, in dev and prod |

### What the DOM comparison ignores, and why

| Ignored | Reason |
|---|---|
| `data-cms-*` and `contenteditable` attributes | the editor's own annotations: the inline-editing marker, and the editable state while text is being edited |
| Comment nodes | Solid's hydration markers exist only in server output |
| `_hk` attributes and the `#cms-islands` script | hydration keys and island data exist only in production |
| Attribute order, `style` formatting and declaration order | server output writes the style object in source order; the client sets static properties first, then dynamic ones |
| `value` as attribute vs. property on form controls | the server writes an attribute, the client sets the property. The comparison uses the property on both sides |

Everything else must match exactly: elements, text, attributes and their values.

### Limits

- **Nested defaults.** The preview applies a prop's default at the top level only. Production fills defaults inside objects and arrays too. Until the editor writes nested defaults when it creates an item, a stored value that omits one would render differently.
- **Props that contain references are coarse.** Such a prop is rebuilt as a whole when its data changes (still without replacing the block's nodes). Plain props are read straight from the store.
- **Clicks in the preview both select the block and reach the component**, so tabs still switch. Links and form submissions are suppressed. There is no separate interact mode.
- **Inline editing gives up node identity once per edit.** While text is edited in place, the browser owns that element's DOM. When focus leaves, the block is re-created from the store (DECISIONS 0025). Other blocks are untouched.
- **A component that needs a required reference can't render until it has one.** The preview shows a placeholder element for it, which production never does (such a page can't be saved).
- **The overlay re-reads block geometry every animation frame.** That makes selection feedback one frame late by design, and costs nothing measurable on the 500-block page.
- **Editor size** (its own bundle, `measurements/server.pglite.json`): the editor route loads 184 kB (65 kB gzip) in 4 files. The preview loads 119 kB (45 kB gzip) before the page's components.

### Measurements

Taken in Chromium against the built server, on `/large`: about 500 blocks, 1,667 elements in the preview (`measurements/editor.pglite.json`). Each time runs from the action in the editor until the preview's DOM has changed.

| Interaction | Median | p95 |
|---|---|---|
| A keystroke in the props panel → the text in the preview | 0.7 ms | 1.4 ms |
| A style change → the page's stylesheet rewritten | 2.4 ms | 7.4 ms |
| A structural edit (add a block) → the block in the preview | 4.6 ms | 7.5 ms |
| A click on a block → its outline drawn | 16.7 ms (one frame) | 17.3 ms |
| Working out the drop target for one pointer position while dragging | 0.1 ms | 0.2 ms (max 1.3 ms) |
| Opening the editor on this page, navigation to preview rendered | 139 ms | |

Nothing here grows with the page except the stylesheet rewrite and the structural edit, and both stay well inside a frame. That is the fine-grained model doing what it promises: an edit touches the nodes that read the changed value and nothing else.

## Other measurements (QUAL-1)

Whole responses from the built server on the large dataset (`measurements/server.pglite.json`, "http"). The database is in the server's process, so these are render and query time with no network between them.

| Request | Result |
|---|---|
| `/large`, first request: query, render 500 blocks, 66 kB of HTML | 27 ms |
| A typical generated page, first request | median 3.2 ms (p95 6.1 ms) |
| Any page again, from the host's tagged cache | median 0.19 ms |

To re-run everything: `bun run seed:large`, then `bun run measure` in `apps/reference`. Since v2 that measures Docker Postgres; prefix both with `MEASURE_DB=pglite` for PGlite. The v2 section at the end compares the two.

## What the prototype did not answer

- **A real Postgres server** (answered in v2, below). Everything ran on PGlite, in process. The SQL is ordinary PostgreSQL, but no number here includes a network round trip, and the adapter for a server was never written. The one-statement design matters more, not less, once each round trip costs a millisecond or more.
- **Client-side navigation between published pages.** Pages are separate documents. Solid 2.0's server components are the likely way to navigate without giving up the islands, and weren't tried.
- **Scale beyond the generated dataset.** Migration transforms and the content pass run row by row in JavaScript. A few thousand entries migrate in moments; a few million would need batching.
- **Collaboration.** One editor at a time; the last save wins. The operation model is the natural base for multiplayer, which was out of scope.
- **A rich text editor library.** Inline editing uses `contenteditable` and a DOM reader. It was enough to answer Q3, and the stored format is ProseMirror's so the input can be swapped. *Superseded: M14 replaced it with ProseMirror, loaded only in the editor.*
- **Touch and accessibility of the editor itself.** Dragging is pointer events tested with a mouse. The editor's controls have roles and labels (the tests find them that way), but keyboard-only block reordering doesn't exist.
- **SHOULD and COULD requirements not built:** query props (FETCH-6), restricting style properties per role (STYLE-5), `showIf` and field grouping (MODEL-6), the asset library (EDIT-12), a preview placeholder and logging for unknown components (RENDER-9), a getting-started guide (QUAL-4). All six were built in v2 (PLAT-1, STYLEUI-5, UI-8, PLAT-2, PLAT-9 and REVIEW-5).

## v2 — Postgres for real (M11, PG-6)

Everything above was measured on PGlite, in the server's process. v2 makes PostgreSQL 17 in Docker the primary database (DECISIONS 0033), so the same measurements were re-taken over a real connection: Postgres 17.12 in OrbStack on the same machine, reached over TCP on localhost, through a pool of 10 with prepared statements. The same scripts run on PGlite with `MEASURE_DB=pglite` (or `CMS_TEST_DB=pglite` for the fixture), and both sets were taken on 2026-11-19, minutes apart.

**The answers to Q1 to Q3 are unchanged.** The whole core suite, the migration scenario and CLI, and all 109 browser tests pass on the server adapter with the planner's SQL untouched. One round trip is still one round trip: the harness counts statements, and with prepared statements a read is also one message out and one back on the wire.

| Measurement | Docker Postgres | PGlite |
|---|---|---|
| FETCH-2 fixture: 200 references, each a 6-deep chain (1,201 entries read), 1 round trip | median 6.8 ms (p95 7.5 ms) | median 5.41 ms (p95 5.64 ms) |
| Large dataset: `/large`, 500 blocks, 291 dependencies, 1 round trip | median 5.67 ms (p95 8.71 ms) | median 6.47 ms (p95 10.34 ms) |
| Large dataset: a typical generated page (33 blocks) | median 0.69 ms (p95 1.14 ms) | median 1.8 ms (p95 2.91 ms) |
| `cms.find`: products in a category by price, 20 rows with the category joined | median 0.3 ms (p95 0.45 ms) | median 0.3 ms (p95 0.72 ms) |
| Built server, `/large`, first request (query, render, 66 kB of HTML) | 48.94 ms | 28.31 ms |
| Built server, a typical page, first request | median 2.12 ms (p95 5.11 ms) | median 3.22 ms (p95 6.38 ms) |
| Built server, any page again, from the host's tagged cache | median 0.23 ms | median 0.18 ms |
| Seeding the large dataset (3,802 entries, each created and published) | 15.2 s | 4.0 s |
| Editor on `/large`: ready after navigation | 155 ms | 141 ms |
| Editor on `/large`: keystroke to preview | median 0.8 ms | median 1 ms |

Sources: `packages/core/measurements/fetch.*.json` (`bun scripts/bench-fetch.ts` in `packages/core`), and `apps/reference/measurements/server.*.json` and `editor.*.json` (`bun run seed:large`, then `bun run measure`).

What the comparison shows:

- **Reads cost about the same, or less, over the network.** A round trip to a local server costs about 0.15 ms, and native Postgres executes faster than the WASM build, so a typical page reads in 0.7 ms against 1.8 ms. The big single-statement reads are within a millisecond of each other. Nothing here argues for more than one statement per page.
- **Writes are where a server costs more.** A create-and-publish is several statements across two transactions. In process that is nearly free; over a connection, with real durability, seeding took almost four times as long. It is still about 4 ms per entry.
- **The first request on a cold pool is slower** (49 ms against 28 ms for `/large`): each connection prepares each statement once. Later requests don't pay it.
- **Editor timings don't depend on the database**, as expected: they measure the browser.
- **Planner statistics changed a result by 3×, on both databases.** With table statistics and the default `random_page_cost`, the fixture read took 15 to 16 ms instead of 5 to 7, because the planner preferred scanning small tables to probing their primary keys. v1's 5.4 ms was taken on a never-analyzed PGlite, which hid this. Postgres's autovacuum analyzes tables on its own, so a real server always ends up with statistics. The fix is one setting (DECISIONS 0036). The large-dataset reads, now taken with statistics and the new setting, are within a millisecond of v1's.
- **A pool exposed a test that passed by timing.** One editor test read the published page as soon as the UI said "Published", which it already said before the publish finished. On a single in-process connection the publish always won the race. The test now waits for the save state.
- **PGlite stays honest through a smoke suite** (DECISIONS 0034), which found that its adapter reported a row count of 0 for selects.

## v2 — The editor on its own design system (M12)

Measured on the same large dataset and Docker Postgres as above, before and after every editor screen was rebuilt on `@cms/ui` (`apps/reference/measurements/*.postgres.json`).

| Measurement | Before (v1 editor) | After (`@cms/ui`) |
|---|---|---|
| Editor JS, the route's static imports | 184.9 kB (65.0 kB gzip), 4 files | 257.0 kB (91.9 kB gzip), 8 files |
| Editor CSS | a 6 kB string inside the JS | 39 kB design system + 13 kB editor layout, as two linked files |
| Preview JS, before the page's components | 119.7 kB (44.9 kB gzip) | 127.2 kB (47.1 kB gzip) |
| Published page baseline (unchanged code; the config grew) | 68.7 kB (26.3 kB gzip) | 69.8 kB (26.7 kB gzip) |
| Editor ready on `/large` (500 blocks) | 155 ms | 470 ms |
| Keystroke to preview on `/large` | median 0.8 ms | median 1 ms |
| Structural edit to preview on `/large` | median 4.8 ms | median 4.4 ms |

- The design system costs about 27 kB of gzipped JavaScript and 52 kB of CSS in the editor. None of it reaches a published page: the editor is still its own bundle, and the component gallery is a lazy chunk on top.
- **Opening a 500-block page takes about three times as long** (470 ms against 155 ms). The likely causes are the outline, now a tree of some 500 accessible rows with icons instead of 500 plain buttons, and the extra code and stylesheets loaded first; neither was isolated. Caching each icon's shapes made no measurable difference. Editing speed is unchanged, because edits still touch only the nodes that read the changed value. Worth a look in M19, when the newspaper homepage gives a realistic large page.
- The published baseline grew by 1.1 kB because the config, which the client entry still imports whole, gained component groups and the editor's branding. PLAT-8 removes the config from that entry.
- **Two things only a production build showed.** The design system's stylesheet vanished from the built editor (a side-effect import in a package marked side-effect-free), while dev looked perfect. And the first accessible-name scan found that a tree item containing its children takes their text as part of its name. Both are in SOLID-NOTES; the visual baselines and the axe run are what would catch either again.

## v2 — The content platform (M14)

Query props, assets and responsive images, a real rich text editor, starter blocks, page management and menus, on the same large dataset and Docker Postgres as above (`apps/reference/measurements/*.postgres.json`).

| Measurement | Before M14 | After M14 |
|---|---|---|
| Published page baseline (any page with an island) | 69.8 kB (26.7 kB gzip) | 57.0 kB (22.3 kB gzip) |
| The page statement for the reference config | (not recorded) | 15.6 kB of SQL, one row |
| Fetch a typical page | median 0.65 ms | median 1.03 ms |
| Fetch `/large` (500 blocks, 291 dependencies) | median 5.28 ms | median 7.02 ms |
| Render a typical page over HTTP | median 2.8 ms | median 3.87 ms |
| Editor ready on `/large` | 470 ms | 535 ms |
| Keystroke to preview on `/large` | median 1 ms | median 0.9 ms |
| Rich text editor (ProseMirror), loaded when first needed | none | 392 kB (123 kB gzip), editor only |

**What Q2 looks like now.** The page's one statement also runs every query prop on the page, resolves the links, images and embedded blocks inside rich text (the page's own and that of entries it references), and reads the site's menus with every address filled in. It is still one round trip, whatever the page holds, and the tests that count round trips say so for each of these. It costs about half as much again as it did.

**The finding of the milestone: a statement can get too clever for the database's own optimizer.** After these features the statement's *estimated* cost on the large dataset crossed the threshold at which PostgreSQL compiles a query to machine code. Compiling it took 4.3 seconds; running it takes 4 milliseconds. Every page request paid that, and nothing failed: the e2e suite, on a small dataset where the estimate stays under the threshold, passed throughout. Only the measurement run on realistic data showed it. Two changes followed (DECISIONS 0056):

- The CMS's connections turn just-in-time compilation off. It is meant for long analytical queries, and this is the opposite.
- The statement no longer repeats itself per page type. Each page type contributes a small branch that reads its row; references, queries and the rest are written once over whichever row was found. For the reference app's three page types that took the statement from 41 kB to 15.6 kB, and it now grows with the number of page types plus the size of the config, not their product.

The same run was also the first to exercise the measurement scripts since the style editor was rebuilt, and one of them had been broken since then. A measurement that isn't in `verify` goes stale silently; the fix here was by hand.

**Other things worth knowing**

- **PLAT-8 worked as predicted.** The client entry imports a map of the interactive components instead of the config, and the baseline is now Solid's runtime plus 3 kB. Static components are no longer built for the public client at all. That surfaced a rule of Solid's server: a `lazy` component with no client chunk is an error it logs on every render, so static components are loaded by a variant that makes no such promise (DECISIONS 0050).
- **Every form edit used to refetch every picker.** The object of settings passed to field inputs was rebuilt on each edit, so each reference and asset picker saw a "new" API and asked the server again, and Solid held the edit off the screen until they answered. It had been there since the forms were built; it showed only when a test did two list operations in a row and the second worked from stale data (DECISIONS 0055).
- **A real rich text library was the right call, and the integration cost was in the seams**: focus returning from a modal dialog without a cursor, a controlled editor overwriting newer typing with its own echo, objects from the preview's window not being plain objects in the editor's. Each is written down in DECISIONS 0052.
- **References inside values were a gap in the model, not just in rich text.** A link in a list, or a link field on a referenced entry, came back unresolved before M14. One mechanism now covers rich text, menus and any nested reference.
- **Deferred:** SEO and feeds as plugins, database-backed accounts and scheduled publishing (PLAT-10 to 12, all SHOULDs) wait for the polish milestone, after the fragments and the demos that are MUSTs (DECISIONS 0057).

## v2 — Fragments (M15)

Builder's "symbols", as content: a block tree saved as an entry, placed by a built-in block, with chosen props of its blocks offered as parameters. Measured on the same large dataset and Docker Postgres as above (`apps/reference/measurements/*.postgres.json`). Runs vary by a few tenths of a millisecond; the tables give one run.

**What fragments cost to read (section 7 of the spec)**

The large seed now holds the same content twice: a page that places a "row" fragment 30 times, each row placing a "card" fragment three times and each card a "badge" (210 instances, three deep, with parameters at every level), and a page with the same 300 blocks written out.

| | Fragments, nested three deep | The same blocks, written out |
|---|---|---|
| Database round trips | 1 | 1 |
| Read the page | median 2.4 ms | median 4.4 ms |
| HTML sent | 32,500 bytes | 32,505 bytes |

- **Still one round trip, at any depth.** The page statement walks the reference index to find fragments inside fragments, so nesting adds no statements and no copies of anything to the statement (DECISIONS 0058).
- **A page built from fragments reads faster than the same page written out**, by about half here. Each fragment's references are resolved once, however many times it is placed; written out, the same 90 product cards and 90 links are 180 lookups. Only what a place sets for itself (its parameter values) is resolved per place.
- **Nothing of a fragment reaches the visitor.** The two pages' HTML differs by five bytes, which is the length of the ids. No wrapper element, no hydration boundary, and no client code: the published baseline is 57.06 kB (22.5 kB gzip) against 57.04 kB before.

**The whole picture, before and after**

| Measurement | Before M15 | After M15 |
|---|---|---|
| The page statement for the reference config | 15.6 kB | 17.3 kB, whatever the nesting |
| Fetch a typical page (no fragments on it) | median 1.03 ms | median 1.06 ms |
| Fetch `/large` (500 blocks) | median 7.02 ms | median 7.45 ms |
| Render a typical page over HTTP, with the footer fragment | median 3.87 ms | median 3.93 ms |
| Editor JS | 367.3 kB (130.0 kB gzip) | 391.1 kB (137.5 kB gzip) |
| Preview JS, before the page's components | 154.0 kB (57.5 kB gzip) | 160.3 kB (59.6 kB gzip) |
| Editor ready on `/large` | 535 ms | 582 ms |

**The finding of the milestone: the statement was being planned again on every request.** The first measurement after fragments went in showed a page *without* fragments taking twice as long (2.1 ms against 1.0). Execution had not changed: `EXPLAIN ANALYZE` put it at 0.6 ms. Planning had: about 1 ms, every time. A prepared statement is planned afresh for its parameters for as long as PostgreSQL judges that no worse than a plan made once, and for this statement it always did. The CMS's connections now keep the plan made once (`plan_cache_mode = force_generic_plan`, DECISIONS 0060), which is right for statements that find rows by key and nothing else. With it, the larger statement costs what the smaller one did.

This is the second milestone running where the data layer's real cost was not in executing the statement (M14: compiling it; M15: planning it), and where only the measurement run on realistic data showed it. The numbers from M11 to M14 above all include that planning time.

**What the design got right**

- **An instance's values name their component** (`overrides: { <block>: { type, props } }`). That one decision meant validation, the reference index, publish blocking, where-used, invalidation and the preview's resolution all worked on parameter values with the code that already handled props. Parameters added no schema and no second kind of reference.
- **Filling instances in at fetch time, under ids that carry the instance's**, meant the renderer, the stylesheet compiler, island hydration and the preview needed one special case between them: "draw the blocks instead of the block". An island inside a fragment placed twice is two islands with no further work.
- **Editing a fragment is the page editor, opened on the fragment.** "In place" is the same session with the page left on the canvas and the preview told which instance the editing is about (`PreviewBridge.setScope`). The outline, the inspector, undo, autosave, drag and drop and the style editor are the page's own, unchanged. The alternative, a second session inside the page's editor, would have touched every panel.

**What it costs, and what is not there**

- A fragment's styles are emitted once per place it is used, as they would be for the same blocks written out. Thirty promos are thirty copies of the promo's rules. Sharing a class across places would undo the id scheme that made everything else simple; left as it is unless a demo page shows it matters.
- While a fragment is edited in place, a query prop inside it shows the list it had when the page loaded. It is refreshed in the fragment's own editor and on return to the page.
- A parameter is a prop of one of the fragment's own blocks. A fragment can set a parameter of a fragment inside it, and can't pass one through.
- Changing what is at the top of a fragment doesn't re-check the places already using it; a place the change makes invalid is refused the next time it is saved.
- Creating a fragment from blocks is undone on the page (the blocks come back) but leaves the new, unused fragment behind.
- Solid: a store read inside an object spread is a read like any other. The first version of the preview copied a context object that had a getter over a store, and Solid's strict-read diagnostic caught it (SOLID-NOTES).

## v2 — Demo A, the newspaper (M16)

The Harbor Ledger (`apps/demo-news`): 152 stories, 8 sections, 20 authors, 24 tags, a composed front page, three islands. Measured on Docker Postgres and in-process PGlite, same content, 50 reads each after warming up (`apps/demo-news/measurements/news.json`).

| Page type | Round trips | Postgres p50 / p95 | PGlite p50 / p95 | HTML (gzip) | JS (gzip) |
|---|---|---|---|---|---|
| Front page: 6 promos (a fragment), latest, picks, 2 islands | 1 | 4.0 / 5.6 ms | 6.9 / 7.7 ms | 45.2 kB (9.7 kB) | 59.2 kB (24.0 kB) |
| Section front: a paged query | 1 | 2.2 / 3.0 ms | 4.8 / 5.3 ms | 32.8 kB (7.1 kB) | none |
| Article: rich text with links and a pull quote, related, bios | 1 | 2.3 / 3.2 ms | 4.6 / 5.5 ms | 27.9 kB (7.7 kB) | 57.8 kB (23.2 kB) |
| Author page | 1 | 2.7 / 3.5 ms | 4.9 / 5.5 ms | 33.8 kB (7.4 kB) | none |
| Tag archive | 1 | 2.5 / 3.8 ms | 4.9 / 5.3 ms | 33.1 kB (7.1 kB) | none |
| Search page | 1 | 2.4 / 3.2 ms | 4.5 / 5.0 ms | 24.6 kB (6.3 kB) | none |
| `cms.find`: a section's 12 newest, with the section | 1 | 0.31 / 0.56 ms | 0.16 / 0.20 ms | | |

- **Every page is one round trip**, the front page included: its six section promos are one fragment with three queries' worth of parameters each, its picks are references, its header and footer are fragments read with the page.
- **Pages without islands send no JavaScript at all**; with one, the cost is Solid's runtime and the client entry (about 22 kB gzip) plus a kilobyte or two per island.
- **PGlite reads pages at about half Postgres's speed and `find` at twice it.** The page statement is CPU-bound planning and JSON assembly, which a WASM build of Postgres does more slowly; a small `find` is dominated by the TCP round trip that PGlite doesn't have.
- **The demo found a real bug.** A query that lists what points at the page itself (`{ page: "id" }`) listed everything in the editor's preview, because the editor's read of unsaved content was never given the page's id. Nothing in the reference app used such a query. It is fixed and tested (DECISIONS 0062).
- **A second app was cheap, once `@cms/host` existed** (DECISIONS 0061): the newspaper's server is eight short files, most of them one call into the kit. The content took more work than the code: it was written by eight agents from a shared brief, and checked mechanically for broken references before seeding.
- **Cache invalidation was exactly right, which made one test expectation wrong.** Publishing the front page refreshes every page, because every page's footer links to it. The editor story asserts what the requirement asks (a new story refreshes the front page, its section front and the story it follows up, and leaves other sections, articles, authors and tags cached) and says why the front page is different.

## v2 — Demo B, the store (M17)

Fernhill Supply (`apps/demo-store`): 64 products in 8 collections, six journal stories, two campaigns, six islands, and a mock commerce platform holding prices and stock. Measured as for the newspaper (`apps/demo-store/measurements/store.json`); every page time includes its one call to the platform, a local HTTP server.

| Page type | Round trips | Postgres p50 / p95 | PGlite p50 / p95 | HTML (gzip) | JS (gzip) |
|---|---|---|---|---|---|
| Home page: hero, collection tiles, a product grid, a fragment | 1 | 3.35 / 4.61 ms | 5.39 / 7.38 ms | 36.4 kB (7.8 kB) | 60.8 kB (24.4 kB) |
| Collection: filtered and sorted from the URL, paged | 1 | 3.64 / 5.04 ms | 6.43 / 8.9 ms | 30.9 kB (6.9 kB) | 60.8 kB (24.4 kB) |
| Product: gallery, picker, add to basket, complete the look | 1 | 3.78 / 6.61 ms | 5.4 / 6.92 ms | 33.0 kB (7.8 kB) | 67.5 kB (27.9 kB) |
| Journal story: text with a product spotlight | 1 | 2.29 / 5.83 ms | 4.98 / 9.61 ms | 24.1 kB (6.8 kB) | 60.8 kB (24.4 kB) |
| Campaign | 1 | 3.52 / 4.9 ms | 4.54 / 5.34 ms | 32.6 kB (7.7 kB) | 60.8 kB (24.4 kB) |
| Checkout | 1 | 2.02 / 2.66 ms | 4.23 / 15.61 ms | 21.0 kB (5.5 kB) | 63.2 kB (25.5 kB) |

- **One database round trip and one call to the platform per page**, counted by `scripts/commerce.test.ts`, wherever the products appear: a product's own fields, a grid of references, a query's results, a spotlight block inside rich text, a fragment. The platform call costs well under a millisecond here; against a real platform it would dominate the page, which is the argument for making it once.
- **External data fit the model without a new kind of query.** An external field is a stored id plus a resolver; the walk that finds ids in a resolved page is the same walk the dependency tags use. The editor needed one change (its read of unsaved content resolves externals too) and a plugin for the picker.
- **Islands sharing state needed one rule, found by the console check.** Shared signals in a module work across islands (Q1), but islands hydrate in turn, and the first to load the basket from storage changed what the others were still hydrating. Hydration then missed its keys and warned. Each island shows the server's state until it has hydrated, then the shared one.
- **Filtering and sorting cost no JavaScript.** They are links that change the address, and the query reads the address. A sort is a fixed set of orders compiled into one statement (DECISIONS 0064).
- **Pages with only the basket send about 24 kB gzip of script**, nearly all of it Solid and the client entry; the product page's three more islands add 3.5 kB.
- **What a real store needs and this one doesn't have:** prices that change between render and order (the platform re-prices at checkout, but the page cache would show the old price until something drops the `external:` tag), sessions, and payment.

## v2 — Demo C, the restaurants (M18)

Saltgrass Kitchen (`apps/demo-restaurant`): 3 locations, 6 menus of 80 dishes, 7 events, 8 press mentions, four reservation pages, two forms, four islands, and a mock reservation service. Measured as for the other demos (`apps/demo-restaurant/measurements/restaurant.json`).

| Page type | Round trips | Postgres p50 / p95 | PGlite p50 / p95 | HTML (gzip) | JS (gzip) |
|---|---|---|---|---|---|
| Home page: layout blocks at three breakpoints, locations, events, a fragment | 1 | 2.84 / 3.64 ms | 4.26 / 5.04 ms | 32.4 kB (7.7 kB) | none |
| Location: open now, gallery, hours, a fragment, its free tables | 1 | 2.61 / 3.57 ms | 4.1 / 4.67 ms | 35.4 kB (8.7 kB) | 64.7 kB (26.5 kB) |
| Menu: 4 sections, 18 dishes, the dietary filter | 1 | 2.48 / 3.62 ms | 4.96 / 17.6 ms | 42.2 kB (8.9 kB) | 63.9 kB (25.7 kB) |
| Event | 1 | 1.57 / 4.4 ms | 3.38 / 4.51 ms | 21.9 kB (5.7 kB) | none |
| Our story: layout blocks only | 1 | 1.7 / 2.27 ms | 3.42 / 4.84 ms | 28.0 kB (7.5 kB) | none |
| Reservation step: every restaurant's free tables | 1 | 2.71 / 5.02 ms | 3.55 / 4.07 ms | 35.8 kB (6.9 kB) | 67.4 kB (26.6 kB) |
| Contact: a form and the locations | 1 | 1.73 / 2.29 ms | 3.37 / 3.55 ms | 24.8 kB (6.2 kB) | none |

- **An editor-built page costs nothing extra to serve.** The home page and the story are a few dozen starter blocks with token styles at three breakpoints; they are one round trip like the rest, ship no JavaScript, and their CSS is generated once per page from the styles.
- **The external-data design carried over unchanged.** Free tables at the reservation service are an external field on each location, so the reservation step that lists all three restaurants makes one call, and a page that shows none makes none (`scripts/reservations.test.ts`). The store's mechanism needed no change for a second, different service.
- **Islands that read the visitor's state need one pattern, and Solid's diagnostics enforce it** (Q1). Reading stored state behind a "hydrated" signal made one effect relay another's write (EFFECT_RELAY_TEAR); reading a store-backed prop in a `<For>` callback rather than in JSX was flagged in the preview (STRICT_READ_UNTRACKED). Both were caught by the clean-console check. The rule that works: render what the server can know, load the visitor's state in a mount effect, and read props inside JSX or memos.
- **A multi-step flow across pages works with plain links and session storage.** Each step is a page an editor can rewrite or restyle; the island only knows its step and the links to the next and previous ones.
- **The starter blocks' zero-specificity CSS loses to a site's own element rules.** The site's `a { color: inherit }` turned the starter buttons' text dark on dark; axe caught it. The site now leaves `.cms-button` alone. A site stylesheet should style elements with `:where()` or exclude the starter classes.
- **The editor story covered the full chain**: a dish created with dietary tags and a photo, added to a menu section, another marked sold out; a page from a template, a block moved, a grid at the tablet breakpoint, a hover color from the tokens, the dark preview, publishing, and the published page's DOM and CSS equal to the editor's in both schemes.
- **RENDER-8 can't see a site's own layout around the blocks.** The editor preview's root is `<main id="cms-root">`, not the site's `<main class="…-main">`, so the spacing between top-level blocks differed in the preview of all three demos while the DOM, colors and block CSS matched. The demos' stylesheets now style both; a site should treat the preview root as its main.
- **The gallery found a bug the tests didn't.** Choosing a time without first changing the party size cleared the time, because the default party of two was taken for a change. The site test always set the party first; it now also books a table for two without touching it.
- **Not built:** the scheduled seasonal menu switch (DEMO-FOOD-7) waits for PLAT-12.

## v2 — The polish pass (M19)

Search, optimistic concurrency and scheduling for the platform; a command palette, list and form improvements and feedback for the editor; style variants, element choices and anchors; SEO and feeds as a plugin; getting-started and plugin guides; and a review of the gallery against section 4.

**The measurements section 7 still lacked** (`apps/demo-news/measurements/editor.json`, `bunx playwright test -c playwright.measure.config.ts` in `apps/demo-news`):

| Measurement | Result |
|---|---|
| Editor ready on the newspaper's front page (22 blocks in the outline; 319 elements in the preview, from fragments and queries) | 178 ms |
| Keystroke to preview on the front page | median 1.2 ms, p95 1.5 ms |
| A block added at the end until it is in the preview | median 2.5 ms, p95 17 ms |
| An image variant (resized, WebP) on its first request | median 50.5 ms, p95 154 ms (12 variants) |
| The same variants again, from storage | median 1.4 ms, p95 2.7 ms |
| Postgres search over 152 stories: one `find` / the search page (PG-7) | 27 ms / 44 ms before the indexed column; 1.1 ms / 2.6 ms after |
| `bun run verify`, with every app's browser tests at once (M19's parallel runner) | 155–193 s, against 247–252 s one app at a time |

- **The editor is quick on a realistic large page.** M12 recorded a 500-block page opening three times slower after the move to `@cms/ui`, and asked for a look at the newspaper's front page. A real front page has a few dozen blocks that expand to hundreds of elements through fragments and queries, and opens in under 200 ms. The slow case is the outline with hundreds of rows, which real pages don't have.
- **A resized image costs one resize, once.** The first request for a variant resizes it (tens of milliseconds, more for large originals) and stores it; every later request reads it, in about a millisecond. The URL names everything that shapes it, so a CDN in front can keep it forever.

**What the work found**

- **Four components didn't carry a block's class in some state** (STYLEUI-9). A test renders every component of the four sites (over 60) with stand-in data, and checks that the element with the block's class also has its anchor. It found:
  - two fallbacks that dropped the class, so a block's styles silently didn't apply while the product had no photo or no offer;
  - two components with two root elements and no class at all, which now put both on their first.

  The check is cheap and runs on every component a site registers.
- **The editor's server-function file is the one piece of boilerplate a new site has to copy** (REVIEW-5): 33 one-line wrappers. Moving it into `@cms/host` was tried. It works in development; in a production build the editor's client got the real module instead of calls to the server, because `@solidjs/vite-plugin` only transforms `"use server"` modules under the app's `src/`. A site would need a `serverFunctions.filter` setting instead. It was reverted. The getting-started guide shows the file, and a test keeps the guide and the app it builds identical.
- **Two Bun and macOS traps** while writing the guide's app:
  - `readingTime.ts` beside `ReadingTime.tsx` resolves to the `.tsx` on a case-insensitive disk, so the CLI loaded JSX and failed.
  - A `"use server"` function is only known to the dev server once a client has loaded its module. A cold first run of a new app's browser test can therefore see "unknown server function" on its first call.
- **The gallery review found what the tests didn't** (DECISIONS 0078):
  - "Where used" and two refusals showed entry ids: `product "prod-tote" (published) at category`.
  - A new entry's form opened with every required field in red.
  - Ungrouped fields after a group read as part of it.
  - A yes-or-no field was a label above a lone box.

  The tests had asserted the id-bearing text, so they agreed with the bug.
- **Optimistic concurrency needed the session to serialize its own writes** (PG-8). An autosave and a publish raced, and the publish was refused as a conflict with the editor's own save. Edits now go one at a time, each carrying the revision the previous one returned.
- **A plugin is enough for SEO and feeds** (PLAT-10). A config plugin adds the fields; a host option writes the head; a middleware serves the sitemap, robots.txt and feeds. The newspaper's hand-written feed and sitemap became a few lines of config. A feed of a type that isn't a page only needs a function from an entry to its address.

**SHOULDs and COULDs not built:**

- an `aria-label` override per block (a COULD under STYLEUI-9);
- the starter Button's look as declared variants (it keeps its `variant` prop: DECISIONS 0075);
- `og:image` from an asset field (page fields come back unresolved: DECISIONS 0076);
- caching feeds and sitemaps.

## v2 — Stretch (M20)

Values for the dark scheme (VIEW-7's COULD), style values as fragment parameters (FRAG-4's COULD), and a decision not to build an `aria-label` override (STYLEUI-9's COULD). Gallery: `docs/gallery/M20`.

- **Both COULDs fit the existing model without a new mechanism.**
  - A value for the dark scheme is one more state beside Hover and Focus. The panel's set, inherited and unset display, its section dots, copy and paste, and undo all work for it unchanged.
  - A style parameter is one more parameter. Placing a fragment already gives each place's blocks classes of their own, so a place's style value is just part of its copy of the block's styles.
- **Dark values compile the way tokens switch**, on the system setting and on a host's theme attribute either way. A raw color set for dark therefore behaves like a token with two values, which is what an editor expects (DECISIONS 0079).
- **Style parameters take tokens only.** A place picks from the design system with the site's own input for that token group (the reference app's swatches); anything else is an edit to the fragment (DECISIONS 0080).
- **The `aria-label` override was declined.** On a component whose root is a `div` or a `span` it would be ARIA that axe calls serious, and the editor can't know which element a component draws. Components that need a name declare it (DECISIONS 0081).

**v2 is finished.** Every MUST and SHOULD of M11 to M19 is done with its check in `verify`, two of the three M20 COULDs are built, and the third is declined with a reason. The answers to Q1 to Q3 held across three very different sites (the v2 summary above). v3 (`docs/REQUIREMENTS-v3.md`) is next: importing a real Builder.io export.

## v3 — Page types, phase 1 (M26)

Measured on the real export (2026-11-19, 56,165 entries), loading the 22 data models, the 66 symbols and the first seven page types into an empty `cms_usafacts` on a laptop.

- **The import holds for everything but answer pages and templates.**
  - From empty, 20,453 entries and 3,958 assets load in 53 s, plus 7 s to read the export.
  - A second run writes nothing: 0.6 s for the data models.
  - All 682 articles, 100 basic pages, 313 explainers, 5 guides, 5 tag indexes, the snapshot guide and the one `page` load.
  - 6 entries are refused, and both causes are in the export itself: 2 sources whose required agency it doesn't have, and the 4 datasets that point at them.
- **IMP-4 found a bug in the CMS, not the importer.** `migrateBlocks` rebuilt each block from id, type, props, styles and slots, so every content migration since STYLEUI-8/9 silently dropped each block's anchor and variant. The importer's round trip compared four basic pages with their source and found the anchors gone. Fixed, with a core test.
- **Builder's "required" means "required in Builder's editor".**
  - Kept as it was, it refused 478 of 682 articles and 27 basic pages. Most of that was paths (below); the rest were component inputs and fields inside lists that were empty in published content.
  - The generator keeps `required` on a model's own fields and drops it on component inputs and nested fields.
  - The CMS validates harder than the source system ever did. That was right for new content and wrong for a migration, and the choice belongs in the generated schema, not in validation.
- **Paths.** 452 page addresses had a trailing slash or an empty segment, which the CMS refuses as written. They are written without, and counted. One page model entry had no address at all and gets one by its id.
- **Anchors.** Builder lets two blocks of a page share an id property; the CMS refuses it, so 4 basic pages were refused. The first block keeps the anchor and later ones lose it (6 cases).
- **What doesn't come over is mostly configuration, not content.**
  - The largest losses are Builder options with no input in the registry: 3,732 on Image (`backgroundSize`, `lazy`, `aspectRatio`…), 2,685 on Chart wrapper, 1,910 on Text (`annotations`), 1,795 on FlourishLive.
  - There are 1,705 keys inside objects that their schema doesn't declare.
  - Each is counted by component in the report.
- **Rich text needed little.** Across the phase-1 Text blocks, only 9 indents, 1 image on another host and 1 image inside a paragraph were left out. Colors, sizes and highlight themes all have a place (RT-1 to RT-5).
- **MAP-7** turned 39 pointers and copies into references; 4 pointed at an entry of a type the field doesn't take. 323 Builder files that didn't download stay as their addresses on Builder's CDN.
- **Reads.** The first page of each phase-1 type reads in one statement in 2 to 50 ms, the explainer with its two page-level queries included. Measuring that properly is M28's.
- **Testing on the real schema with invented content works.** The usafacts e2e builds a tiny Builder export shaped like the real models and runs the real loader into the test database, so IMP-6 exercises the import path itself and never touches the archives.

## v3 — Page types, phase 2, and the full import (M27, SCALE-1)

Measured with `bun run import:full --reset` in `apps/usafacts`: the whole export (2026-11-19: 34 models, 56,165 entries, 1.44M blocks) and its asset archive, into an empty Postgres 17 on a laptop (Apple silicon), unattended.

- **SCALE-1, the full import**, measured at 56,165 entries and 4,708 downloaded files:
  - It completes unattended in **196 s**, plus 8 s to read the export. Of that: assets 43 s, the entry stream 128 s (answer pages 116 s), and the final reference check and indexing 16 s.
  - Peak memory is **314 MB**, so the stream holds its memory flat however many entries pass through.
  - Everything loads but the same 6 entries the export itself leaves invalid: 2 sources without their agency, 4 datasets on those. That includes all 36,148 answer pages and 192 scale-content templates.
  - References that waited for later models (97 questions on their default answer pages, 6 video configurations on their annotations) are filled in by the end.
  - The round trip compares 398 sampled entries with their source, with no differences. *Superseded: that comparison read only the mapped values back. TEST-5 (M30) compares every value of the source, and found 44 differences, now fixed: 0 in 39,955 values.*
  - The database is **1.45 GB** and the media **224 MB**. Largest tables:
  - `cms_t_answer-page`: 36,148 rows, 721 MB
  - `cms_versions`: 60,586 rows, 485 MB
  - `cms_refs`: 361,324 rows, 106 MB
  - `cms_import_refs`: 38 rows, 59 MB
  - `cms_import_columns`: 0 rows, 21 MB
  - `cms_entries`: 60,586 rows, 10 MB
  - Versions are a third of the database: one per published entry, with the entry's whole data, as LOAD-1 asks. A site that doesn't need imported history could skip them; it would roughly halve the import's writes. *Superseded: OWN-5 (M30): the import writes no versions, and the database is 922 MB.*
- **Per model**, the time is proportional to blocks, not entries: 36,148 answer pages take 116 s (about 310 a second), and 11,193 CPI rows take 3.5 s.
- **Fixed on the way:** the staging tables were emptied with `delete`, which left 80 MB of dead rows after a full import. They are truncated now.
- **Answer pages needed nothing new.** Everything they hold was already handled by phase 1's fixes: generated blocks (Text, BigNumber, Chart wrapper, FlourishLive, Table), symbols, inline icons, Quill text. That supports the owner's phasing: modelling problems first, scale second. *Superseded: not quite. A/B test variants and a built-in kept as a placeholder lost values with no note, which TEST-5's comparison found in M30 (DECISIONS 0119).*

## v3 — Scale (M28: SCALE-2 to SCALE-6)

Measured with `bun run measure` in `apps/usafacts`, on what `bun run import:full` left behind. That is the whole export: 56,165 entries, of which 37,447 are pages and 36,148 answer pages, with 1.44M blocks and 361k reference rows. It is a 1.37 GB database on Postgres 17, on a laptop (Apple silicon), with a production build. The raw numbers are in `.import/measure.json`.

### SCALE-2, reads

- **Every page is one statement.** It is the same compiled statement for every page type, 97 KB of SQL.
- **Page fetch, p50 / p95 over 50 random pages of each type**, in ms:

  | Type | p50 | p95 |
  |---|---|---|
  | answer | 47 | 54 |
  | explainer | 6.5 | 8.4 |
  | snapshot guide (1) | 5.2 | 5.2 |
  | basic | 3.2 | 5.3 |
  | article | 3.2 | 5.1 |
  | guide (5) | 2.4 | 2.8 |
  | scale-content template | 2.0 | 2.6 |
  | tag index (5) | 1.4 | 1.5 |

  Answer pages are the one slow type, and their largest page is no slower than their median, so the blocks aren't the cost. What differs is the page-level queries over 36k sibling pages (sibling locations, top locations). They are the likely cause, but this run didn't profile them. *Superseded: DOCS-5 (M30) profiled it: four sibling-page queries each scan every answer page. See the M30 section.*
- **The largest pages** read no slower than their type:

  | Page | Blocks | p50 |
  |---|---|---|
  | Answer | 352 KB | 52 ms |
  | Article | 152 KB | 3.1 ms |
  | Basic | 83 KB | 5.2 ms |
- **`cms.find` over 36k answer pages**, p50 / p95:
  - by category, sorted: 0.2 / 0.3 ms;
  - count by question: 0.2 / 0.2 ms;
  - full-text search: 1.6 / 1.9 ms, and its count 0.7 / 1.5 ms;
  - 20 titles at offset 30,000 of a title-sorted list: 59 / 60 ms.

  Deep offsets are the one slow read. A cursor would fix them (DECISIONS 0027); nothing in the site pages that deep.
- **Where-used for the three most-referenced entries**, p50, with the three measured side by side:
  - a category with 24,057 references: 51 ms;
  - another category, 18,371 references: 43 ms;
  - an asset with 13,187 references: 28 ms.

### SCALE-3, the editor

Measured in Chromium against the production build, signed in. It was measured after the two fixes below.

- **The pages list, 37,447 pages:**
  - opens in 351 ms;
  - a search takes 37 ms (43 matches);
  - a type filter takes 31 ms.
- **A content list of 11,193 entries** (CPI rows) is paged on the server:
  - opens in 37 ms;
  - a search takes 28 ms;
  - applying a saved search takes 62 ms.
- **Ready time** runs from a click in the list to the outline and preview showing the page:
  - the largest answer page: 360 ms (46 outline rows);
  - the largest article: 138 ms;
  - the largest basic page: 220 ms.
- **The palette** lists all 146 placeable components in 35 ms.
- **Bulk publish of 1,000 answer pages**, done as the editor's bulk action does it, one by one, on a copy of the database:
  - 1,000 saves take 8.9 s;
  - 1,000 publishes take 11.4 s, 11 ms each.
- **Bundles.** The admin's JavaScript is 1.10 MB in 39 files, 337 KB gzipped:
  - the editor entry is 175 KB (54 KB gzipped);
  - the generated config's chunk is 197 KB (48 KB gzipped), which the preview shares;
  - the preview's own entry is under 1 KB.
- **Fixed: the pages list was unworkable.** It took **96 s** to open.
  - It read every page whole, block trees included, so 1 GB came off disk to show titles.
  - Every row built a fresh set of all 37k paths to work out its depth, twice, which is quadratic.
  - It rendered all 37k rows, each with its own menu.

  The list now reads titles and paths only (`cms.list(type, fields)`), works out depths from one set, and shows 100 rows a page. An editor unit test covers 40,000 pages; a core test covers reading only some fields.

### SCALE-4, migrations

- **Renaming `Spacer.size` to `spacing`** touches 531,737 uses on 36,148 answer pages, and more on other pages: 36,803 rows rewritten in all.
  - The content pass takes **114 s** and peaks at **230 MB**.
  - Before the fix, it took 102 s and peaked at **2.4 GB**. It read each table whole and gathered every reference in memory, which is unworkable for a larger site or a smaller machine.
  - It now reads 250 rows at a time inside the same transaction and replaces each batch's references as it goes (DECISIONS 0094). MIGRATE-1 to 8 stay green, and a new core test runs a version upgrade in batches of two.
- **A `cms migrate` with nothing to do is now free.** The pass used to read every row on every run, and it rewrote rows whose `jsonb` keys had only come back in another order (203 extra rows here). It now skips when the stored content is already at the current component versions, and it compares rows with their keys sorted.
- **The pass costs about 3 ms a rewritten row.** A rename could be done in SQL, but migrations are functions, and 2 minutes for a one-off isn't worth a second code path.

### SCALE-5, typing

- The generated config:
  - 147 components with 966 props;
  - 35 types (9 of them page types) with 611 fields;
  - 2,876 lines.
- `tsc` on the app takes **0.45 s** at p50 and 0.77 s at p95, over 3 runs, with TypeScript 7.
- Over the language server:
  - the first hover after opening the config takes 159 ms;
  - completions inside a component's props take 3.7 ms at p50 and 9.4 ms at p95;
  - hovers take 0.2 ms.
- `bun run build` takes 2.4 s.
- Nothing needed fixing: with 140+ components, inference doesn't slow `tsc` or the editor noticeably.

### SCALE-6, re-sync

- 1,000 answer pages were given a newer `lastUpdated` in a wrapped copy of the export. The re-sync loaded exactly those 1,000 and left the other 35,148 unchanged.
- It took **24.6 s**, and putting the pages back took the same. Every run reads the whole answer-page stream to find what changed, which sets a floor whatever the size of the change. This run didn't split out how much of the time that is.

### Section 7: the import as a whole

- **The import report's totals, by kind:**

  | Kind | Count |
  |---|---|
  | legacy (dropped options and undeclared keys) | 507,441 |
  | lossy | 1,230 |
  | asset | 980 |
  | path | 463 |
  | dangling | 143 |
  | unmapped | 44 |

  All the rest came over exactly: 56,159 of 56,165 entries, and 398 sampled entries round-trip with no differences. *Superseded: the comparison then checked only the mapped values. TEST-5 (M30) checks the source, with 0 differences.*
  - Legacy is almost entirely configuration that the component registry never declared. The largest are 100,843 FlourishLive options, 91,881 Chart wrapper options, 66,845 RelatedPages options, and 209,133 undeclared keys inside objects.
  - Lossy is mostly field defaults and `showIf` code the generator can't read, plus 9 rich-text indents and 2 images.
  - Asset means downloads that failed in the export itself.
- **Rich-text colors** come from the 27,384 inline colors in the export's Quill HTML, 52 distinct values, classified by RT-3:

  | Outcome | Uses | Share |
  |---|---|---|
  | token | 3,452 | 13% |
  | residue, dropped | 10,057 | 37% |
  | legacy | 13,875 | 51% |

  - The tokens are almost all `palette.grey.700`, with a few blues and the guide-page accents.
  - Residue is black, `windowtext` and the near-black greys of pasted text.
  - Legacy is one value: `rgb(84, 85, 91)` accounts for 13,572 of the 13,875 uses. That grey is the site's secondary text color, and its theme has no token for it. One token would make nearly all legacy colors tokens. That is a design-system call for the owner, so the import leaves the color visible as legacy. *Superseded: OWN-4 (M30, DECISIONS 0104): `#54555b` is an alias of `palette.grey.700`, and 177 legacy marks are left.*
  - Before `bodyColor` was set to the site's near-black, 22,164 uses stayed legacy.
- **Rich-text sizes and highlights:**
  - all 257 sizes became tokens;
  - 236 highlight themes carried over;
  - 1 highlight stayed legacy.
- **Answer pages before and after the transform.** The 36,148 answer pages are 1,503 MB in the export:
  - Builder's reference snapshots are 225 MB (15%), dropped;
  - the banner icon's inline SVG is 150 MB (10%), with 36,162 copies of 34 distinct SVGs, which become 34 assets;
  - the 36,215 tracking pixels are 13 MB (1%), removed.

  The blocks the CMS stores for them are 950 MB, and the whole table 1.04 GB, about two thirds of the source.
- **The generated config** was measured as SCALE-5 above:
  - 147 components;
  - 35 types;
  - 1,577 fields and props;
  - 2,876 lines, with `tsc` at 0.45 s and the build at 2.4 s.

### What M28 says

- **Reads and the import scale.** Every page is one statement in single-digit milliseconds, except answer pages, whose sibling queries cost about 50 ms.
- **Three things didn't scale, all now fixed and tested:**
  - the editor's pages list, a whole-table read made quadratic in the browser;
  - the content pass's memory;
  - the pass running when it had nothing to do.

  None of them showed at the demo sites' size, which is the case for measuring on the real one.
- **Left as they are:**
  - deep-offset paging, at 59 ms;
  - the answer page's sibling queries, at about 50 ms;
  - the re-sync reading the whole export to find what changed. Builder's API could list changes since a date, but live sync is a non-goal.

## v4 — Quality pass (M30)

M30 worked through `docs/REVIEW-v3.md` in six parts: safety and access, the owner's decisions, consolidation, tests and `verify`, the importer, and the docs. DECISIONS 0097 to 0119 record each. The numbers below were measured on 2026-11-20, on the same laptop and Postgres 17 as v3.

| | Before M30 | After M30 |
|---|---|---|
| `bun run verify` | 169 s | 171 s. It now also runs type-aware lint, `migrations:check` in every app, the data audit, and the requirement and decision index checks. The reference app's browser tests went from 318 to 233 (about 200 s to 130 s) without losing a check (ONE-3, TEST-6). |
| The full import | 196 s, plus 8 s to read the export | 178 s, plus 9 s to analyze. Peak memory went from 314 MB to 344–566 MB across four runs. The notes the round trip reads are kept for sampled entries only, so this isn't retention by them; the cause isn't confirmed. |
| The database | 1.45 GB | 922 MB, because the import writes no versions (OWN-5). The answer pages' table is 736 MB of it. |
| Legacy colors in rich text | 13,969 marks, 12 values; `rgb(84, 85, 91)` is 13,776 of them | 177 marks, 10 values. The retired palette's grey 800 is an alias of `palette.grey.700` (OWN-4). |
| `required` kept on component inputs and nested fields | none: 0092 dropped them all | 125 kept, where every use has a value; 59 dropped, 48 of them never used (OWN-3) |
| Lines, by consolidation | | The apps lost 1,164 lines and gained 228 (ONE-2, ONE-3): `hello` went from 379 to 157, and one shared e2e package replaced six copies. The page editor went from 806 lines to 509 in one file (ONE-6). Core's public entry points lost 130 names (ONE-5). Core and the editor are about the same size overall, since ONE-5 and ONE-6 mostly moved and split code. |
| Findings that turned out wrong | | 4, below |

### Findings that turned out wrong

- **v3's round trip "with no differences"** (M27, Section 7). It read the mapped values back from the database, so a value the mapping never placed couldn't show up. TEST-5 compares every value of the source entry, and the first full import with it found 44 differences in 39,955 values. Both causes are fixed (DECISIONS 0119): an A/B test's variant blocks, held as `{ blocks: [...] }`, were never loaded, and Builder's `Core:Button`, kept as a placeholder because the site has its own `Button`, lost its text and link. The import now has 0 differences.
- **"Answer pages needed nothing new"** (M27). Those two losses were on answer pages, among others.
- **The review's 42 JSON fields holding references** (REVIEW-v3, SAFE-12). The count was of every JSON field in the config. On the real export, references are inside two of them.
- **The review's layering cycles** (ONE-5). `schema` and `content` name each other's types, but no runtime import runs both ways. The layers test counts runtime imports only.

### DOCS-5: where an answer page's 47 ms goes

`EXPLAIN (ANALYZE, BUFFERS)` of one answer page, through the statement every page uses, with its generic plan:

- Planning takes 0.1 ms and execution 47 ms. The plan has 471 nodes.
- **About 40 ms are four scans of `cms_t_answer-page`**, one per sibling-page query of the answer page's layout (other locations for this question, and the top locations). Each reads all 36,148 answer pages and keeps 10 or 136.
- **The cause is the optional filter.** A filter on a value from the page compiles to `(value is null or question = value)`, since the value may be missing. A generic plan can't use an index through that `or`, so each query scans the table.
- **Neither obvious fix works alone:**
  - an index on `(stage, question)` takes the statement from 47 ms to 43 ms, since only one of the four scans can use it;
  - a custom plan gives 45 ms, because the values come from the page's own row inside the statement, not from parameters the planner sees.
- **Per-type statements wouldn't help either.** The filter's shape, not the statement's size, is the cost, so they stay FUTURE. *(Replaced in part by M70, DECISIONS 0201: a page's statement now names only what the page holds, and the owner's word, on v10.28, is that a few round trips that don't grow with the page are better than one slow one. The numbers are in "v10 — M70".)*
- **What would work:** compiling an optional filter as two branches, each gated by a one-time filter (`value is null`, `value is not null and question = value`), plus an index on the reference column. On the same data, one such query takes 0.5 ms instead of a full scan. It changes how every optional filter is compiled, so it is FUTURE too, with this measurement as its case.

## v5 — After QA round 1 (M32, M33)

The owner's first QA round left 17 comments (`qa/round-1/report.md`). Each was reproduced at its URL, element and viewport, and fixed where it came from. Each fix came with a sweep for the same kind of fault across the three demos (both schemes, 1440 and 390px) or every editor screen. Before and after screenshots of each comment's screen are in `docs/gallery/M33/comments/`. DECISIONS 0121 to 0124 have the choices.

### What the round found, comment by comment

| Comment | Cause | Fix | The sweep found |
|---|---|---|---|
| news 1: long titles in the pages list | `.cms-table` wrapped every cell, and its columns sized to the rows on screen | Fixed layout, one line per cell, the full text in a tooltip and the accessible name (ED-1) | The same in every content list and the scheduled list |
| news 2: link hover on red, dark | The site's `a:hover` outweighed the banner's own link color: 1.1:1 | Link rules weigh as a bare element (A11Y-2) | Nothing else failed on hover or focus |
| news 3: a busy numbered entry | Five type styles | Headline, then one meta line, no summary; at most three styles (SITE-3) | No other list |
| news 4: archives with and without photos | Headlines started at different heights | A placeholder panel with the paper's mark (SITE-1) | Section promos, author and tag pages, related stories |
| news 5: an invisible, full-width button | The site's `a { color: inherit }` beat the Button block's zero-weight colors. With no brand color, its fill fell back to the same color (1:1). The main grid stretched it | Button colors weigh as a class, with system fallbacks; it's as wide as its label; the about page is one column at an article's measure (FIX-1) | The store's links had the same rule |
| restaurant 1: text and button touching | The starter Box had no gap, and sites reset heading margins | Box stacks its children with a gap from tokens (SITE-2) | News's six "More from …" buttons and the store's feature band |
| restaurant 2: a scheme toggle | — | A system, light and dark switch in every demo's header region, with no flash on load and pages still cached once (SITE-4) | — |
| restaurant 3: menus with and without photos | The photo came first, so names started at two places | Text, then price, with the photo under the price (SITE-1) | Only the two menus mix; the store's cards always have photos |
| restaurant 4: a grey square in a reference | An empty image placeholder, and types had no icon | A type's icon, or nothing (ED-2) | Chosen entries past a search's first 50 showed "Unknown entry", fixed too |
| restaurant 5: the top bar's baselines | The viewport controls sat on a text baseline (2px), and the brand was 2.5px high | One centered flex row (ED-3) | Other header bars were already aligned |
| restaurant 6: no header or footer in the preview | The preview mounted only `PageView`; the layout was server-only | One layout drawn by both, with regions edited in place (PREVIEW-1, PREVIEW-2) | Published pages had no doctype, so they rendered in quirks mode; the restaurant's footer sat 16px lower on the site than in the preview |
| restaurant 7: checkbox and description | The inline layout put the label in a narrow column | A check layout: box on the label's first line, description under the label (ED-4) | Every boolean field and inline field |
| restaurant 8: a skeuomorphic "thumb" | The list's drag handle, a plain button the browser styled. It isn't the toggle the requirements guessed | Every editor button starts flat (ED-5) | Shadows taken off slider, color and toggle thumbs and the selected segment |
| restaurant 9: header and footer through site settings | v2's FRAG-5 and DEMO-6 put them behind a reference | Layout regions: one fragment each, made for you, edited in place (LAYOUT-1 to LAYOUT-4) | — |
| store 1: hero text contrast | The hero's text used the page background's color, near black in dark (1.27:1) | The on-photo color and a stronger scrim (A11Y-1) | Collection heads and the campaign hero (below) |
| store 2: no gap between card rows | `height: 100%` plus padding without `border-box`: each card was 24px taller than its cell | A `box-sizing` reset in each demo (SITE-2) | The restaurant had the same pattern |
| store 3: the filters flash the page | Images decoded asynchronously, so the new page painted a frame without its head photo. It wasn't a white frame, a font swap or a cache miss | Eager images decode `sync`; cross-document view transitions with the header and filters held (SITE-5) | — |

### Contrast, per demo and scheme (A11Y-1, A11Y-2)

axe-core's color-contrast rule alone found nothing: it files a 1:1 ratio and text over images as "incomplete". The check now measures those from pixels. With that, and before the fixes:

- **News:** the tip button at 1:1 in both schemes (news 5). The breaking banner's link on hover was 1.08:1 in light and 1.13:1 in dark (news 2).
- **Store:**
  - The photo hero's text in dark was 1.27:1 on `/` and 1.03:1 on the autumn campaign.
  - In both schemes, the collection heads' h1 was 2.2:1 and their text 3.8:1 on `/collections/shelter` (1.15:1 at 390px). The hero h1 at 390px was 2.9:1, and the campaign hero text 3.7:1 at 390px.
  - The category tiles were 1.0 to 1.8:1, a regression from the first FIX-1 commit.
- **Restaurant:** the location page head's eyebrow was 3.55:1 in both schemes, and the brand link lost its color (the same regression).
- **The editor (`/admin/_ui`):** no failures at rest, hovered or focused, in both themes, with any of the four apps' accents.

All of these are fixed through tokens and site CSS (scrims as one custom property per site), with no exception per element. The checks run in `verify` on every page the e2e suites visit.

### The audits

- **SITE-2:** rows that touch, buttons under 8px from what's above them, and sideways scroll, on every checked page at both widths. Found:
  - store collections (0px rows);
  - restaurant "Book a table" (0px);
  - news "More from …" ×6 (2px);
  - the store's feature band (0px);
  - the store's and the restaurant's pages, 716px and 479px wide at 390px. The header's menu kept its content width.
- **ED-3:** the page and fragment top bars, the canvas bar, the list and form headers and the selection path. Only the top bar was off.
- **ED-5:** `@cms/ui` has no bevels, gloss or inset 3D shadows left. Elevation shadows on things that float (popovers, menus, dialogs, toasts) stay. Found on the way: a chosen asset card's ring was an invalid `box-shadow` and never showed.
- **ED-6:** the gallery and the main screens in both themes against v2 §4. The cheap fixes are in: the asset card's ring, and the content list's first column.

### Left for round 2

- The entry form's action bar wraps onto two rows at 1280px. A fix moves secondary actions into a menu.
- The fragments list counts "1–1 of 1" while also listing the two region rows.
- Site settings, a single entry, offers Delete and Unpublish.
- A focus ring's own contrast on the sites isn't checked. The news ring is harbor blue, also on the red banner.
- In headless Chromium the view transition's frames vary in brightness by about 10%. Real Chrome's GPU path is unchecked.
- The demos' content types could declare icons (ED-2).
- Every demo page now loads the Solid runtime, for the scheme switch.

### The QA tool (M34)

- **Modal dialogs:** with one open, the overlay moves into it, which fixes both the stacking and the inertness.
- **The panel's sideways scroll:** round 1's long flow titles widened it, through the flow menu's width; the selector row wasn't the cause.
- **The scheme:** a comment now records the one on screen. Round 1's report said "light dark", the page's declaration.
- **Round 2's flows:** ten flows, by screen, name every visible v5 requirement and the comment it came from.

### On how QA comments relate to faults

Of 17 comments, five had a cause other than the one the requirements guessed: news 5, restaurant 8, store 1 and store 3, plus a second fault behind restaurant 4. Seven sweeps found the same fault elsewhere, and the new contrast check caught a regression from one of this round's own fixes. A comment was a reliable pointer to a kind of fault, and a poor guide to its cause.

## v6 — Gates (M35)

### Why `verify` failed after v5 (GATE-1, GATE-2)

- **Two runs with one id: confirmed as the requirements describe it.** `claimRun` opened the lock with `wx` and wrote its pid after. A run that read the lock in between got `""`, which `Number` makes 0, and `alive(0)` is false. The reader took the slot for a dead run's, renamed the lock away and claimed the slot too. The claim is now made under a mutex, and a lock is linked into place whole (DECISIONS 0126). The TEST-2 test starts six runs at once, with a dead run's lock in slot 0, five rounds a test. It passed 50 times in a row.
- **Timeouts under load: the cause was every job starting at once.** `scripts/check.ts` started six apps' suites together: each with a dev server, a production build and its browser workers. It also started both unit test runs, which themselves ran every package at once. Alone, `cli.test.ts`'s `beforeAll` takes 1 s and the importer's whole suite 3.3 s.
  - `verify` now runs at most 3 jobs at once, with 6 Playwright workers shared between them. Every package's tests have an explicit timeout.
  - One test was still slow under load: the importer's SAFE-10 test passed its 20 s in the first of the five runs. It, and three others in `load.test.ts`, synced the generated schema into a new database. That's DDL for every model, which a busy server makes slow. They now copy a template database synced once.

### Browser tests, before and after (GATE-4)

| App | Before: projects | Before | After: projects | After |
|---|---|---|---|---|
| reference | dev 152, prod 88, shared 1 | 241 | dev 104, prod 21, shared 1 | 126 |
| demo-news | dev 10, prod 17, quality-dev 36, quality-prod 36, site-checks 36, story-dev 1, story-prod 1, shared 1 | 138 | dev 7, story 1, pages 25, prod 2, shared 1 | 36 |
| demo-store | dev 5, prod 12, quality-dev 36, quality-prod 36, site-checks 30, story-dev 1, story-prod 1, shared 1 | 122 | dev 5, story 1, pages 21, prod 2, shared 1 | 30 |
| demo-restaurant | dev 6, prod 14, quality-dev 42, quality-prod 42, site-checks 39, story-dev 3, story-prod 3, shared 1 | 150 | dev 5, story 3, pages 27, prod 2, shared 1 | 38 |
| hello | dev 1, prod 1, shared 1 | 3 | dev 1, shared 1 | 2 |
| usafacts | dev 3, prod 3, shared 1 | 7 | dev 3, shared 1 | 4 |
| **All** | | **661** | | **236** |

What changed:
- **Merged: one load per page.**
  - The reference app's checks of each of its nine pages were four specs on both builds: RENDER-3 and RENDER-7, RENDER-5 twice, RENDER-6, RENDER-8, and VIEW-8 in dark. That was 63 tests, and is now 9, one per page, in `e2e/pages.prod.spec.ts`.
  - A demo's page checks were three projects: DEMO-4, RENDER-8 and PREVIEW-1 on both builds, and A11Y-1, A11Y-2, SITE-1 and SITE-2. RENDER-3 was a fourth spec. They're one test per page and scheme now, on the production build (`packages/e2e/specs/pages.spec.ts`), and every check is a soft assertion. A test made to fail, by drawing the article's headline in its background's color, reported each check that failed: contrast at rest, hovered and focused, and axe.
- **Production build only:** caching (CACHE-1 twice, CACHE-2 to 4), island hydration (the reference app's four island tests) and static CSS (STYLE-2 to 4): what differs there.
- **Dev build only:** the stories, which test the editor, the same in both builds. Also the demos' site tests other than one smoke test each, hello's and usafacts' editor tests, and the reference app's site tests that don't differ in production: PLAT-1, PLAT-3, PLAT-5 twice, PLAT-7, PLAT-10 twice, FRAG-4, FRAG-5, FRAG-6, STYLEUI-9, and two of EXT-4's three.
- **Retired under GATE-5,** as visual polish, judged in the gallery and by QA instead (PROGRESS, "Gallery and QA"):
  - news SITE-3 (three type styles);
  - news SITE-1 (headlines in a row start on one line). The page sweep's aligned-lists check still finds that fault on every page;
  - restaurant SITE-1 (a dish's price ends where the others do);
  - news FIX-1 (the tip button as wide as its label). Its label's contrast is in the sweep;
  - ED-3's two center-line tests, ED-4's checkbox alignment, ED-5's flat handle, and their checks in the editor screens' sweep. ED-1's wrapped-row check stays;
  - the `/admin/_ui` gallery's 16 pixel snapshots.
- **Moved to unit tests: none.** The browser tests left that drive no page (PLAT-8, a page that ships no script, the feeds, robots.txt) read the production build or a running server, which is what they test.
- **No behavior check was dropped.** Each one left out of a build still runs on the other, or in the sweep.

### Times

- **`verify`, five runs in a row on this machine** (8 cores, the owner's demos stopped): 184 s, 194 s, 209 s, 207 s and 229 s, all passing. It runs 236 browser tests, every package's unit tests, and core's on PGlite. Before, with the same bound on jobs, the first run took 299 s for 661 browser tests.
- **`check`, for five typical commits** (GATE-3's target is two minutes):

  | Change | What it ran | Time |
  |---|---|---|
  | One app (`apps/demo-news/src/App.tsx`) | typecheck, lint, the app's unit tests and its 8 dev browser tests | 21 s |
  | A leaf package (`packages/seo`) | typecheck, lint, its tests and its four dependents' unit tests, the reference app's dev browser tests | 80 s |
  | A shared package (`packages/ui`) | typecheck, lint, the tests of its 10 dependents, the reference app's dev browser tests | 77 s |
  | Core (`packages/core`) | typecheck, lint, every package's unit tests, the reference app's dev browser tests | 92 s |
  | Docs only (`docs/PROGRESS.md`) | lint | 2 s |

- **One test needed its retry:** store's SITE-5 (moving between filters never paints the page without its photo), in run 4. That's once in five, so it is recorded, not quarantined. It's NAV's subject in M38.

## v6 — Regions as components (M36)

### The evidence, confirmed

- The news header region held three blocks: Masthead, a Menu block (`SiteMenu`) and the scheme switch. The Menu block's only prop was a reference to the `menu` entry "sections". The inspector offered every block prop's "A parameter: each place can set its own" toggle, because a region was a fragment. It also offered a Style tab, and a Fragment tab for the fragment's own fields. All three demos had the same shape.
- **Now:** one click on the header selects it, and the inspector has its label, where it stands, its own Publish and its fields. The links are a list field on the header.

### Migrating what the demos have

- Migration 0010 was run on copies of the three demo databases as QA round 1 left them, at 0009. In each, the header and footer it makes are the ones a fresh seed makes, block for block, and so are their references in the index: 9 for the news header, 13 for its footer. No menu entry is left.
- Two faults showed up on the way, both fixed in the platform (DECISIONS 0128):
  - A generated migration that removes a type couldn't delete that type's entries while the reference index pointed at them.
  - A migration's SQL left the rows it rewrote with their old references: the regions would have kept pointing at the menus until saved again. Migrations now name the types to `reindex`.
- REGION-5's test rebuilds each demo's v5 header and footer from the seed's, migrates them, and gets the seed's back.

### REGION-6: reference fields in the demos

A reference stays where its target has an identity of its own, or a second consumer.

| Demo | Field | Target | Identity of its own? | Outcome |
|---|---|---|---|---|
| news | article.section, SectionStories.section | section | Yes: a page | Stays |
| news | article.authors | author | Yes: a page with a bio | Stays |
| news | article.tags | tag | Yes: a page | Stays |
| news | article.related, LeadStory.story, StoryList.stories | article | Yes | Stays |
| news | SiteMenu.menu | menu | No: the header's and footer's links | Moved onto the Header and Footer (REGION-5) |
| store | product.collection, story.collections, CollectionGrid.collections | collection | Yes: a page | Stays |
| store | product.gallery | asset | Yes | Stays |
| store | product.completeTheLook, ProductCard.product, ProductGrid.products | product | Yes | Stays |
| store | SiteMenu.menu | menu | No | Moved onto the Header and Footer |
| restaurant | menuSection.dishes | dish | Yes: priced, marked sold out, can be on any menu | Stays |
| restaurant | foodMenu.sections | menuSection | No: each section is on one menu, and is a heading, a note and its dishes | **Should move onto the menu. Not moved:** the menu board reads the dishes through the sections, and a projection can't yet select into references inside a list of objects |
| restaurant | location.photos, Gallery.photos | asset | Yes | Stays |
| restaurant | foodMenu.location, event.location, pressMention.location, OpenNow.location | location | Yes: a page | Stays |
| restaurant | SiteMenu.menu | menu | No | Moved onto the Header and Footer |

### Also found

- An object field's group in the inspector had no accessible name: a screen reader heard "group" for each of a list's items. Each is named for its field now ("Menu 1", "Booking button").

## v6 — Scheduling and discard (M37: SCHED, UNDO)

### What the evidence said, and what else was there

- **SCHED, confirmed:** the Scheduled screen's rows had only a link and "Cancel". `Status.tsx` said "Published, with draft changes" for a scheduled entry. The schedule was reachable only from the page menu and the form's "Schedule…" button.
- **SCHED, more than the evidence said:**
  - The page editor said "No changes" for a page just loaded, which reads as either state. It said "Not published" where the lists say "Draft".
  - The entry form's one status line mixed three things: save state, standing, and the last action's outcome ("Published", "Not done", "Not deleted", "Version 1 restored as a draft").
- **SCHED, different:** deleting an entry already removed its schedules (`on delete cascade` since system tables 4). Only a discard left a schedule pointing at nothing, and the scheduler then reported it as done.
- **UNDO, confirmed:** Discard draft ran with no confirmation (`commands.ts:92`). The store deleted the draft row. Versions were recorded only on publish. The session's reload after a discard cleared its undo stack.
- **UNDO, also found:** the entry form's Discard draft had no confirmation either. Restoring a version overwrote the draft without keeping it. The entry form's Delete and the asset's Delete ran at once.

### UNDO-4: every action that removes or overwrites content

| Action | Before | Now |
|---|---|---|
| Delete page, delete fragment | Confirm dialog listing what links to it; refused while linked | Unchanged |
| Delete entry (form) | Immediate | Confirm: what uses it, Delete disabled while used, says it can't be undone |
| Delete asset | Immediate | Confirm, saying the file goes and can't be undone |
| Delete block | Immediate; editor Undo | Toast with Undo (while it is the last step), and editor Undo |
| Remove list item | Immediate; editor Undo on a page, nothing on a form | Toast with Undo that puts it back where it was |
| Unpublish (page menu, form) | Immediate, then a toast | Confirm: visitors stop seeing it, content stays as a draft |
| Bulk publish, bulk unpublish | Immediate | Confirm, naming the count and the effect |
| Discard draft (page, form) | Immediate; draft and scheduled publish lost | Confirm with the last publish's date and the schedule; draft kept as a version; toast Undo; restorable from the history |
| Remove schedule (screen, dialog) | "Cancel", immediate | "Remove schedule", toast with Undo |
| Restore version | Draft overwritten, lost | Draft kept as a "replaced" version; toast Undo |
| Detach fragment, paste styles, clear styles at a breakpoint | Editor Undo | Unchanged |
| Reload after a conflict | Callout says unsaved changes are lost | Unchanged |
| Remove a reference or asset from a field | A field edit: editor Undo on a page; on a form nothing is saved until Save draft | Unchanged |
| Remove a saved search or viewport preset | Immediate | Unchanged: preferences, not content |

- Retry on the Scheduled screen has no browser test. Core's SCHED-1 test covers what it does.
- These were built in a worktree of their own, beside M36, and merged. Each demo's `version_kinds` migration became 0011, after M36's 0010.

## v6 — Editing where you look (M37: INLINE)

- **The evidence, confirmed:** the preview looked a marked element up by the block it sat in, and did nothing when there was none (`mountPreview.tsx`, then line 322). So a page's own headline could only be edited in the panel.
- **Also found:**
  - Keystrokes into a page field were each a step of undo: the session merged consecutive edits to one block prop, but not to one page field.
  - In jsdom, `isContentEditable` is never true, so the preview now keeps its own list of the elements it made editable.

### INLINE-3: every text and rich text field of the demos' page types

SEO fields (`seoTitle`, `seoDescription`, `seoCanonical`) and `path` are on every page type and never shown on the page: not marked.

| Demo | Page type | Marked | Not marked, and why |
|---|---|---|---|
| news | article | title, dek, updateNote, heroCaption, body (rich) | — |
| news | section, tag | title, description | — |
| news | author | title, role, bio | — |
| news | landing | title | — |
| news | homepage | — | title: drawn visually hidden, for the page's outline |
| store | collection | title, description | — |
| store | story | title, dek, byline, body (rich) | — |
| store | product | description (rich); specs' labels and values, by path | title and tagline: shown by the product block, from the page, so they are its rendering, not its own text |
| store | landing | — | title: not shown |
| restaurant | location | title, tagline, town, street, postcode, about (rich) | phone and email: shown inside links whose address is made from them; edited in the panel |
| restaurant | foodMenu | title, intro | — |
| restaurant | event | title, summary, body (rich) | time: shown formatted ("6:30 pm") |
| restaurant | landing | — | title: not shown |

- **Regions:** the header's tagline, each link's label and the restaurant's booking label; the footer's headings, link labels and note. All are marked by path.
- **Shown in the panel when clicked (INLINE-4):** a news article's section, byline, date, photo, tags and related stories, and a store story's date and collections.

## v6 — No flash between pages (M38)

**How:** NAV-1 filmed every navigation frame by frame, in the full Chromium binary in new headless mode, with no window. There were 39 navigations on the dev servers and the production builds, in both schemes: 156 strips. The whole table, one row per navigation, is `docs/gallery/M38/before/NAV-1.md`, and the strips are beside it. After the fixes, the production builds were filmed again (`docs/gallery/M38/after/`): no flash in NAV-1 happened only on the dev server.

| What flashed (before) | Where | Before | After |
|---|---|---|---|
| A blank white frame, white in dark too | Every full load of the editor: sign-in, each reload | 16–67 ms | None: the theme, the styles and the frame are there first |
| The sign-in screen, always light | Signing in, in dark | the whole screen | In the remembered theme |
| A skeleton | Every editor screen change | 12–148 ms | None in the films: loads under 150 ms show none |
| An empty white canvas, white in dark too | Opening a page, reloading the page editor, creating a page | 83–234 ms | The canvas is the previewed scheme's color; the page's photos still arrive as they load |
| A blank white tab | View draft | 83–133 ms | A page in the editor's theme, then the draft |
| A one-frame brightness pulse in the cross-fade | Photo-heavy pages (news front page to a story, store product to journal) | 16–17 ms | None: the page swaps at once, and only its named parts animate |
| The header sliding in | Any navigation from a scrolled page | 17–34 ms | None: a part out of sight isn't named, so it doesn't move |
| The scheme switch changing on hydration | Every page | — | Drawn pressed from the first frame |

- **Left as it is:**
  - Late images on a typed address or a reload (16–33 ms), where no transition hides them. Below the fold they are lazy on purpose.
  - Restaurant Back drawing the destination for a frame first, and once in three runs a white old snapshot. Nothing in the sites explains them, so they are probably Chromium's own.
  - A fresh browser's editor starts light until the user's stored theme arrives.
- **The tool's flags after:** the remaining "off-path" and "luma" flags are frames of photos arriving, checked by eye on the strips, not frames of another screen.
- **Limits of the measurement:**
  - New headless garbles screencast frames at a scale factor of 1, so the films are at 2.
  - It can skip a frame at 2560 px wide (gaps up to 50 ms), so a one-frame flash can fall in a gap.
  - A one-off headed check drew nothing, since macOS doesn't draw a window kept behind others, so it couldn't settle whether the editor's old blank frame showed in a window.
  - All of that is in round 2's flows, for the owner's own eyes on Arc.
- **Arc (Chromium 154), from the owner's screen recordings, 2026-11-22:**
  - Arc doesn't keep the old page on screen while the next one loads. It draws 2 to 5 empty frames (35 to 90 ms) in the page's background color, on any site, with view transitions on or off, and for a prerendered page too. Newer Chromium (156, 159) and Safari hold the old page. Nothing in the page changes that.
  - Two faults of ours made it worse, and are fixed. The page arrived in two chunks with the stylesheet split across them and nothing holding the first paint, so Arc painted a bare canvas; and `<meta name="color-scheme" content="light dark">` made that canvas #121212 for a reader whose browser prefers dark, whatever scheme they had chosen on the site.
  - Now a site page holds its first paint until its last element is parsed (`<link rel="expect" blocking="render">`), and the head's script writes the color-scheme meta with the reader's own scheme (a `<noscript>` copy keeps the old one).
- **NAV-2b:** under reduced motion the cross-fade stays and nothing moves. A CSS-level test checks the three demos and `@cms/ui`.
- **NAV-5** isn't needed: development made the editor's flashes longer, and caused none of its own.
- **The gallery:** M38's strips are JPEG, 1400 px wide (19 MB, against 88 MB as filmed). v6's screens are in `docs/gallery/v6/`: the header selected in the page editor, a headline being edited on the canvas, the Scheduled screen and the discard dialog among them.

### Before round 2: three editor details, and their sweeps

- **The Scheduled screen's table** gave its four columns equal widths: the time was cut ("Mon, Nov 23, 2026, 2:32 PM" needs 205 px) and "Remove schedule" wrapped. It now fits When, Change and the actions to their content on one line, and gives the entry the rest (280 px in the page's 894).
  - Sweep: the pages and content lists size their columns already. Their Status column (224 px) cuts "Scheduled · publishes …" short, with the whole status in a tooltip. That is left for round 2 to judge.
- **A list's items** were titled by the field and a number ("Sections 1" to "Sections 9"). An object item is now titled by its own label, heading, title or name, or its first text, falling back to the number. That covers the header's links, the footer's groups and links, a product's specs, and any list of objects in a block or a page.
  - A picked page's description ran on under every link. It is one line now, cut with an ellipsis, the whole of it in a tooltip.
- **The navigation said "Fragment"**, from the type's singular label. Every content type's list is now named in the plural: "Fragments", "Dishes", "Menu sections", "Categories". A singleton, such as "Site settings", keeps its name.

## v7 — Rendering the USAFacts import

### CHART-1: the Flourish key from localhost (2026-11-22)

- **The key works from `localhost`.** With the Live API 5.4.2 in headless Chromium, an inline chart (template `@flourish/projection-map` 14.6.2) and a remote one (`@flourish/line-bar-pie` 30.6.2) both drew. Flourish's metadata check answered 200 with no error for both.
- **A remote chart's JSON** is on the site's static host, which sends no `Access-Control-Allow-Origin`, so a browser on another origin can't fetch it. Read on the server and passed inline, it draws (DECISIONS 0139).
- **Hosts:** a drawn chart requests `public.flourish.studio`, `flourish-api.com` and `flo.uri.sh`, and nothing else.

### M39: tokens, the tools, and the base (2026-11-22)

- **TOK-2's audit:** 325 source tokens read (palette 138, color 36, banner 42, highlight 8, font 2, spacing 13, radius 6, shadow 1, breakpoint 4, max width 5, type 66 values, size 1, text 3), 5 headings, 8 font faces and 181 values in the button and link classes. Clean: 519 checked, none missing or different. Two deliberate differences: the eyebrow styles name Aeonik Mono with the site's fallback stack, where the live class names the bare face.
- **TOK-4, where the live site is off its own tokens** (an expected difference in the side-by-side; the token used here in brackets):
  - InlineNewsletter and the aside form: `#4E4E4E` (`color.secondary.on-white`), `#FFB3D7` (`palette.magenta.100`).
  - The newsletter form: error `#E11939` (`color.alert.on-light`), input `#F7F7F3` (`grey.20`), focus `#8F8F8C` (`grey.500`).
  - The item selector's border `#707070` (`grey.600`).
  - The FlourishLive and symbol skeletons: `#f6f7f8` and `#edeef1`, in no palette (`grey.20`, `grey.50`, as `globals.css`'s own `.skeleton`).
  - The dropdown's shadow `0 4px 10px rgba(0,0,0,.15)` (`shadow.app`); its scrollbar `#8e8e8e` (`grey.500`).
  - The animated headline's hover `#d5d5cf`; Quiz's `#e82494`.
  - PageCard and GuideCard's `rounded-[12px]` (`radius.sm`), and many literal max widths (800, 842, 840 and 600 px, 50rem).
  - Builder's `theme-color` entries: Orange is numbered one step off the design system, and `yellow.500` was `#efcc4f` against `#EFCC50`.
- **The importer's guesses that were off:** `highlight.default` (`#fef08a`, not a site color); BLUE, GREEN, PURPLE and INDIGO highlights a step too dark; `text.*` as Quill's em sizes where the site uses `body-sm`, `body-md` and `body-lg`; Quill's `ql-size-display-0` to `-4` dropped. On the live site, the DEFAULT highlight takes the page banner's theme.
- **COVER-1 before any component was drawn:** 34 of 37,255 published pages were fully drawn (29 articles, 5 tag index pages).
- **The sweep (COVER-4), before any component:** 386 pages, one per distinct component set (answer pages 88 sets, articles 211 in 682 pages, basic pages 69, explainers 14, the rest 1 each). 0 failures. Hosts requested: this app, `staticweb.usafacts.org` (8 pages) and `cdn.builder.io` (7), both image hosts the config allows. Hosts named in stored HTML: `datawrapper.dwcdn.net` (516 pages), `www.youtube.com` (122), `embed.typeform.com` (8), `pym.nprapps.org` (7), `static.usafacts.org` (6), `usafactsstatic.blob.core.windows.net` (5), and one page each for `app.powerbi.com`, `cdn.commoninja.com`, a CloudFront host, `tax-receipt.aiforgood.ai` and `www.linkedin.com`.
- **A platform gap:** a server can't start on a read-only connection, because startup creates the migration tables if they're missing. No serving from a read replica or a read-only role.
- **AUTHOR-2, the editor before M39** (the full import, a production build): the pages list 1,047 ms (37,447 pages), search 71 ms, filter 50 ms; an 11k-entry list 61 ms, search 31 ms; the 36k answer pages' list 67 ms, search 795 ms, saved search 832 ms; a 1,000-entry bulk publish 15.5 s (15.5 ms each); the largest answer page ready in 364 ms, article 187 ms, basic page 241 ms; the palette 37 ms (146 components); the editor's bundles 1.11 MB in 38 files. The measurement script had gone stale against v6's editor (a named search box, the bulk publish's confirmation, waiting for each list page); it was fixed, not the editor.

### M40: answer pages (2026-11-22)

- **Coverage (COVER-1):** 35,854 of 37,255 published pages fully drawn (96.2%), answer pages 35,730 of 36,148 (98.8%), past COVER-5's 97%. What still blocks answer pages is on M41's list: CollapsibleSection (276 pages), Quiz (154), GeoPickerCard (49), UpdatedDate (45).
- **Reads (PERF-1, SHELL-6):** every page type reads in one statement. Answer pages 30.9 ms at the median (50 pages), from 55.5 ms before M40 and 60.7 ms once related pages were added. The change was a filter on a value from the page, which now uses its column's index. What is left is 12.7 ms of planning and the related query sorting a category's pages (about 10 ms). Other types read in 2.6 to 9 ms.
- **Remote charts (CHART-8):** 50 of 50 sampled remote chart files were found (so about all 6,514). Median 131 KB, largest 1.14 MB; a fetch takes 187 ms at the median. A first render with nothing kept took 297 to 407 ms in a production build; with the copy kept, 61 to 67 ms; from the page cache, 3 ms.
- **Pages are heavy with remote charts inline:** 0.57 MB for a county COVID page, 1.3 MB with a map, 1.68 MB for the US COVID page. A route serving the kept copy would avoid this, against BASE-2: an owner's decision.
- **A cached page drawn with a chart's fallback** isn't refreshed when the failed read's 10 minutes are up, only on the next publish or a restart.
- **The editor's preview** has no Flourish key, so it shows a chart's fallback.
- **The sibling query is capped at 500 places, by path.** For a question answered for more places (the unemployment rate, 3,733 pages), the picker and a table's row links reach only the first 500.
- **The importer dropped the answer sentence** on about 55% of answer pages (19,714): Builder's `<span class="answer">`. Fixed in the importer; it shows after a re-load.
- **TOK-4, from these components:** PCMEntry's card radius 8 px (`radius.xs`), its question box 20 px (`radius.md`), its gaps 40 px and 10 px (`spacing.M`, `spacing.base-L`); a table tab's 14 px padding; rich text's 30 px list indent.
- **A platform bug fixed:** a slot's blocks were drawn before their parent, so a context the parent gave (a chart's image) never reached them.
- **The banner's icon** is one color here: the live icons mix the theme color with black lines, which a CSS mask can't keep. Still to fix: inline the SVG.

- **Some Flourish templates load their fonts from Google** (`fonts.googleapis.com`, `fonts.gstatic.com`) from inside Flourish's own frame: 5 of the sweep's 386 pages. They are on the allowlist with Flourish, when the key is set.
- **Stored HTML points at the live site's own files:** two articles' inline CSS draws a tooltip's arrow from `/svg/arrowhead--down.svg`. The app now serves an arrow drawn for it at that address.
- **The sweep after M40:** 386 pages, 0 failures. Hosts requested: this app (386 pages), the three Flourish hosts (95), `cdn.usafacts.org` (86), `cdn.builder.io` (13), `staticweb.usafacts.org` (9), `usafactsdata.blob.core.windows.net` (6), Google's font hosts (5, from Flourish's frame). Every one is on the list.

### M41 and M42: explainers, articles, basic pages, the home page and guides (2026-11-22)

Coverage (`bun run coverage`, after the re-load): 37,203 of 37,255 published pages fully drawn (99.9%). COVER-5's targets are met: every explainer (313), 680 of 682 articles (99.7%; 95% asked), and every page on HOME-1's list (the home page, the about page and the eleven topic pages), the five guides and the report.

| Page type | Published | Fully drawn | | Top blockers (pages; pages it alone blocks) |
|---|--:|--:|--:|---|
| answer-page | 36,148 | 36,147 | 100.0% | BrandRefreshWrapper (1; 1) |
| article-page | 682 | 680 | 99.7% | ScrollyTelling (2; 2) |
| basic-page | 100 | 52 | 52.0% | SourcesOnFooter (16; 1), SymbolSkeleton (13; 3), ButtonCard (10; 0), ChartCard (9; 0) |
| explanser-page | 313 | 313 | 100.0% |  |
| guide-page | 5 | 5 | 100.0% |  |
| page | 1 | 0 | 0.0% | Counter (1; 1) |
| snapshot-guide-page | 1 | 1 | 100.0% |  |
| tag-index-page | 5 | 5 | 100.0% |  |

- **What's left is the long tail of basic pages** (48 of 100), none of them in the sample or on HOME-1's list: SourcesOnFooter, SymbolSkeleton, ButtonCard, ChartCard, FeaturedVisualization, ContactForm and fourteen more. Where a page has one, COVER-3 hides it, but a heading block above it still shows over nothing. ScrollyTelling (2 articles), BrandRefreshWrapper (1 answer page) and Counter (the one `page`) are the rest.
- **The re-load** (514 s; 35,180 entries loaded, 20,979 unchanged) brought in the importer's fixes: answer sentences (31,453 pages), the Columns block's nested blocks (`blocks.nested-dropped` is now 0, HOME-2), and guide paths. Its round trip shows no differences.
- **The sweep:** 386 pages, no failures, every host on the list. `tiles.flourish.studio` (Flourish's map tiles) joined the Flourish hosts; the two viz lab charts whose templates ask `cdn.jsdelivr.net` show their fallback until the owner decides (DECISIONS 0146).
- **Reads (PERF-1)** after M42, at the median: answer pages 38.7 ms, articles 17.6, basic pages 19.1, explainers 24.7, guides 21.5, the tag index 18.3. Up from M40 (30.9 and 3.3 to 9) because every page type now has its related lists in its statement. A condition through a reference (`"geoLocation.slug": "united-states"`) was an `exists` per row; it is now the column against the matching ids, found once, which took a list over one category's 23,795 answer pages from 8 to 12 ms to 2 (answers 50.4 to 38.7). What's still slow, for the platform: a tag list (`hasAny` on a list field) scans the table, since list fields have no index (a GIN index would be a migration for every app); `$publishedAt` sorts by a per-row read of `cms_entries`; and a list over several types counts every match for its total, which a list with no pager never shows.
- **The editor (AUTHOR-2)**, before M39 and after M42 (`bunx playwright test -c playwright.measure.config.ts`, ms):

  | Measured | Before M39 | After M42 |
  |---|--:|--:|
  | The pages list (37k pages) | 1047 | 375 |
  | A search over it | 71 | 31 |
  | A filter by type | 50 | 30 |
  | A content list (11k entries) | 61 | 46 |
  | The answer pages as a list | 67 | 68 |
  | A search over them | 795 | 797 |
  | Bulk publish, per entry | 15.5 | 10.8 |
  | The largest answer page, ready | 364 | 415 |
  | The largest article, ready | 187 | 177 |
  | The largest basic page, ready | 241 | 235 |
  | The palette | 37 | 36 |

  The largest answer page has a table of 6,266 rows. Drawn in full, the editor was ready in 1,726 ms; the rows past the first ones are now drawn when See all is opened, and it's ready in 415 to 430 ms over two runs. It's still about 60 ms slower than with placeholders: the drawn components' chunks load after the page itself. The admin build grew from 1,088 to 1,377 KB, all of it component chunks loaded on demand; the editor's entry is unchanged (186 KB). The measurement now waits for the page's first heading or text, since the largest pages no longer have a placeholder.
- **Page weight (PERF-2)**, transferred at load, from the side-by-side (`apps/usafacts/.data/side-by-side/weights.md`): every sample page is lighter here in all (about 200 to 650 KB here, 1.1 to 2.9 MB on usafacts.org, almost all of it script), but its HTML is heavier (183 to 640 KB here against 32 to 463). This server doesn't compress, and the site's CSS is inlined into every page: 173 KB of the home page's 200 KB. Serving it as one cached file and compressing would bring the HTML near the live site's.
- **Still to fix, seen in the side-by-side:** the banner's icon in one color; the wordmark where the live site has its logo; the footer's social links as words; the video thumbnails blank (YouTube's thumbnail host isn't on the list, for the owner). The home page's fast facts were set to match: the facts before and after are faint and start under the heading.
- **COMP-4, checked against the sample:** every Image, Columns and Section option in the 30 sample pages and their 6 fragments, read from the export (36 entries): five sections in one article (`/articles/agency-spending`) with `maxWidth: 1200`, wider than the article's column, and two images (on the home page and an analyst note) whose `aspectRatio` is their own proportions, so `cover` or `contain` draws them as they are. No Columns. None changes how a sample page looks, so none is restored; the load report still lists them all (`option.dropped.*`: Image 3,716, Columns 247, Core:Section 54) for the pages outside the sample.

### The long tail and the owner's answers (2026-11-23)

Coverage (`bun run coverage`, after the import was loaded again): **37,255 of 37,255 published pages fully drawn (100.0%)**, every page type at 100%. The last 26 components were drawn in three groups (DECISIONS 0150); the import's second load brought back 14 entries' blocks.

- **The import dropped the blocks inside components the registry doesn't describe:** LinkedTilesSection lost 12 LinkedTiles and a Spacer (3 uses), ChartCard 27 images, BrandRefreshWrapper the blocks of 2 of its 6 uses. The generator now gives such a component a children slot when its uses hold blocks.
- **A query list read one key per item,** so a topic's card addresses couldn't be read in the page's statement. A dotted key now reads through lists.
- **The heaviest picker pages answered empty.** With every place listed (DECISIONS 0149), a page read 3,000+ entries, and its `Cache-Tag` and `Surrogate-Key` headers (33 bytes an entry, each) passed what the server sends: a 200 with no body and no other header, and nothing logged. The headers now stop at 16 KB and tag such a page `all`.
- **What every place costs (PICK-1).** The heaviest page (`/answers/what-is-the-unemployment-rate/country/united-states`, 3,733 places) on the production build: HTML 472,987 bytes with the 500-place cap, 822,419 with every place (+74%); gzipped, 66 KB to 102 KB; rendered uncached in 0.21 s, then 0.25 s. Its read: 47.0 ms to about 95. Answer pages' reads at the median (`bun run reads`, 50 pages): 38.7 ms to 80.6 (p95 101.3). The editor ready on the largest answer page (3,185 places): 415 to 430 ms to 499. In the statement, the sibling query sorts its rows by path and reads each one's place (about 24 ms on the heaviest page); the rest is the larger result. Selecting only the six fields the picker and the row links read keeps each place to about 95 bytes of HTML.
- **Seen while drawing (platform):** a running dev server doesn't pick up a schema change or a change to `?inline` CSS, and keeps a page's HTML across code changes: it has to be restarted. A git worktree has no `.data/media`, so imported images 404 there. TOK-3's check has no allowance for viewport-relative lengths, so the story in steps' full-width break-out uses a custom property. An empty rich-text paragraph collapses, where the live site shows a blank line.
- **Off the tokens (TOK-4):** the sheet's left padding is `dXXL + dXL` (200px; the live site 220px); the trust module's and wide callout's stripes are 0.75rem (the live site's 12px; no token); the swooshy header's bottom padding on md is `dXL` (80px; the live site 100px).
- **For the owner (QUIET):** archive items link to Klaviyo click-tracking and Outlook safe-links addresses as stored. Nothing is asked until a reader clicks, but they may want them rewritten or dropped.
- **Stored links to click-tracking addresses (DECISIONS 0151),** counted over every stored link (rich text link marks, the archive's items, buttons): Outlook safe links (`nam02.safelinks.protection.outlook.com`) 33, now linking to the address they wrap (28 archive items on `/signup`, 2 buttons on `/government-10-k-2025`, 3 rich-text links in three articles); Klaviyo's tracking links (`ctrk.klclick.com`, `ctrk.klclick1.com`) 27, all archive items on `/signup`, now their text and date with no link. Also found and kept, as they aren't click tracking: 70 archive items linking to Klaviyo's web views of past newsletters (`manage.kmail-lists.com`, `www.klaviyo.com`), 3 rich-text links to Mailchimp-hosted pages (`mailchi.mp`), and 9 article links with `utm_` parameters. No other wrapping or tracking host turned up among the 931 hosts the content links to.

### Internal links (2026-11-23)

The owner found almost every internal link answering 404 on the dev server: the content writes links with a closing slash, the import stores paths without one, and the server didn't connect them (on the home page, 51 of 74 internal links). The sweep only asked for each page by its stored path and never followed a link. DECISIONS 0152 has the fix. The sweep's new link check, over the 386 swept pages: **32,644 distinct links to this site, 32,593 answering 200**; before the fix to scheme-less addresses, 90 more redirected and 275 more answered 404.

The 51 left, none of them a page in the import under any type or stage:

- **Topic index listings the live site serves outside the export (8):** `/economy/index`, `/crime/index`, `/defense-and-security/index`, `/education/index`, `/environment/index`, `/government-spending/index` (also with `?filter=elections`), `/health/index?filter=healthcare`. Linked from the topic pages' "See all" buttons.
- **Other parts of the live site outside the export (14):** `/visualizations/*` (3), `/data/topics/*` (3), `/metrics/25823`, `/documents/154/…pdf`, `/oral-college/results`, `/state-of-the-union/immigration`, `/topics/crime-justice`, `/topics/elections`, `/reports/state-of-the-union`, `/reports/america-in-facts`.
- **Single pages the export doesn't have (3):** `/editorial-guidelines` (the byline's "USAFacts team" link, on 170 of the swept pages), `/methodology`, `/government-programs`.
- **Articles and answers the export doesn't have (22):** 17 articles (for example `/articles/what-gdp-and-why-it-such-important-number`, `/articles/which-generation-has-the-most-wealth`) and 5 answer pages (for example `/answers/how-much-does-medicare-cost-the-federal-government`, `/answers/state/washington-dc`), linked from content: removed or renamed on the live site, or never in Builder.
- **Broken in the content itself (4):** text pasted as an address (`…/country/New callout: https://usafacts.org/…`, `…/do-you-qualify/National, State, and County Housing Unit Totals: 2020-2024`), `Shape` written as an address (`/signup/Shape`), and a relative address (`articles/what-happens-during-government-shutdown-furlough/`) that resolves under the page that has it (the one redirect).
- **Also found in the content:** 4 links whose address the export stores as `[object Object]`, broken on the live site too; they now draw their text.

## v8 — M43: the fidelity baseline, redirects, icons

**The baseline (FID-7), 2026-11-25.** `bun run fidelity` on 119 of the sample's 120 pages; `/page/c2f0…` answers 404 on the live site and isn't measured. Every component together, type / color / layout / presence: 1280 42.5 / 85.8 / 86.6 / 79.9 over 10,089 paired runs; 390 47.8 / 84.4 / 87.3 / 78.6 over 9,010. 27 of 104 components and shell parts meet FID-10 at 1280, most of them drawing little or no text. The table by component is in PROGRESS.

**The pilot's four causes, confirmed** (the commonest mismatches over every component, at 1280):

| Live → here | Runs |
|---|--:|
| weight 500 → 400 | 4,671 |
| color rgba(255, 255, 255, 0.9) → rgb(255, 255, 255) | 2,261 |
| size 14px → 16px | 380 |
| color rgb(84, 85, 91) → rgb(78, 78, 78) | 313 |
| line height 20.3px → 23.2px (the 14 px text's) | 238 |
| size 30px → 16px (the sources' headings) | 144 |

The pilot's 16 → 14 direction (charts' text) is gone from the top once text hidden for the eye is left out: it was the charts' screen-reader tables. Furthest from the live site, by rank: the footer (type 3.6, color 32.1), the sources (16 / 55.8), the header (type 0 at 1280: every nav item's weight), the chart wrapper (layout 14.5 at 390), the banner, the date rail and BigNumber.

**The tool.**
- Pairing by `builder-id` works: the import kept every block's id, and the live site's blocks carry it. Text pairs by its words in order inside a block pair, then across the page where its text is on each side once, so a twin never pairs with the wrong twin.
- Colors are compared resolved (canvas), so `#222` and `rgb(34, 34, 34)` are one color.
- The shell's parts are named here in the measurement mode and found on the live site by seven selectors; basic pages have none but the header and footer.
- A run of the whole sample takes 16 minutes, four pages at a time; `--score-only` rescores in five seconds.

**Images pair by sort and size, then in order (rescored before any restyling).** The first scoring paired a block's images by order alone, so an image only one side draws shifted every image after it: the live footer's subscribe arrow, which this footer doesn't draw, put each social icon beside its neighbour (the peer's catch). Images now pair first with one of their sort (a picture, however drawn, or a frame) and about their size, in order, then what is left by sort. The same collection, rescored: layout 80 → 86.6 at 1280 and 78.2 → 87.3 at 390 over every component; the footer's layout 70.3 → 91.9 (1280) and 78.4 → 100 (390), the header's at 390 0 → 100, the banner's 66 → 84, AnalyticsVideo's 47.2 → 96.2, FancyCard's and VideoBanner's 70.4 and 73.9 → 100. Where a live frame is a picture here (VideoBanner, AnalyticsVideo, Answer Card) the two no longer pair, so presence fell (87 → 73.9 for VideoBanner). The first scoring is kept as `saved/baseline-first-pairing.json`.

**The recordings (FID-13).** 120 pages, 330 MB, each a HAR archive of everything the page fetched at both widths, analytics and consent held back. A replay matches the recording pixel for pixel at 1280 (0.08% of pixels differ at 390, a carousel's moment). One page redirects to an address with a query, which Playwright's replay never finishes navigating to: replays go to the address the recording ended on.

**A mistake to report: 19 pages were asked of usafacts.org twice.** A trial measuring run, started while the recorder was still working through the sample, recorded every page that had no recording yet. For 19 pages (from `/` to `/articles/how-many-americans-have-been-impeached`) both runs asked the live site within seconds of each other, before the trial was stopped. Every recording is whole and none was asked for again. Since then a recorder takes a lock, so a second one stops, and a measuring run records only the pages it measures.

**Redirects (REDIR-5).** After the import loaded `redirects.csv`, the sweep's link check reads: 32,644 distinct links to this site, 32,593 answer 200, 34 are redirected to a page that answers 200, and 17 fail. Those 17 are LIST-1's topic listings (8, with their filters) and the 9 missing on the live site too, as REDIR-5 asks.

**The sweep and the gates.** The sweep: 386 pages, 0 failures, every host on the list, no icon name the set lacks. The side-by-side was redone with usafacts.org's shots from the recordings, nothing asked of it: 30 pages, every shot 200. `verify` passed in 254 s.

## v8 — M44: the shared causes and the shells

**What moved, every component together** (type / color / layout / presence): at 1280 from 42.5 / 85.8 / 86.6 / 79.9 to 93.8 / 97.2 / 92.9 / 82.9; at 390 from 47.8 / 84.4 / 87.3 / 78.6 to 93 / 96.4 / 88.5 / 81.8. 39 components and parts meet FID-10 at 1280, from 27.

**The shared causes (MATCH-1).**
- *Weight 500 drawn as 400* (4,671 runs at 1280 in the baseline) came from one habit, not one place: 107 CSS rules took a type style's size and line height but not its weight, so their text fell back to the body's 400. Each now takes the whole style (`scripts/type-use.ts`, and a test). Type went from 42.5 to 88.2 at 1280 with this alone; weight 500 → 400 now counts 89 runs.
- *White at 90% drawn solid* was the footer's menus only (`text-white/90`): fixed there.
- *14 px drawn as 16* was the site's primary button and the header's Subscribe, which took body-md where the live `.button` takes cta-text.
- *The body grey* (`rgb(84, 85, 91)` there, `rgb(78, 78, 78)` here) is rich text's stored color `#54555b`, the retired palette's grey 800, which OWN-4's aliases draw as grey.700. Kept by decision; an exception (FID-11), 6.7 points of RichText's color.

**The shells (MATCH-2), at 1280 before and after, and at 390 now:**

| Part | Baseline 1280 | M44 1280 | M44 390 |
|---|---|---|---|
| parent-guides | 100 / 100 / 69.4 / 75 | 100 / 100 / 100 / 75 | 100 / 100 / 100 / 75 |
| banner | 100 / 99.1 / 84 / 60.8 | 100 / 100 / 98.7 / 98.7 | 100 / 100 / 100 / 97.5 |
| byline | 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 |
| date-rail | 55.3 / 100 / 100 / 94.3 | 100 / 100 / 100 / 98.9 | 100 / 100 / 100 / 98.9 |
| footer | 3.6 / 32.1 / 91.9 / 97.4 | 100 / 100 / 100 / 97.4 | 100 / 100 / 100 / 97.4 |
| header | 0 / 100 / 66.7 / 100 | 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 |
| related | 100 / 100 / 84.2 / 100 | 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 |
| sources | 16 / 55.8 / 67.3 / 57.2 | 100 / 100 / 99.4 / 96.7 | 100 / 100 / 99.4 / 96.7 |

What it took, each from the live source's notes: the sources band and agency rows; the header's end row; the footer's menus and legal line; the banner's three waves and icon (the article banner had drawn neither: its CSS mask had gone), and a title picker that wraps with the title and opens in a sheet; the explainer's status lines in body-sm; the byline's markup (its rich text had closed the date's paragraph); a guide's dot separator. Two faults were older than v8: `.uf-grid` was never a grid, so the guide page, the report and the tag index had laid out at full width; and an article's sources grouped by agency alone where the live site groups by agency and address.

**Exceptions (FID-11),** in docs/usafacts-components.md: rich text's OWN-4 grey (decision); the footer's Consent Preferences (QUIET-3); a guide card's count where the export lacks two of a guide's references (content; the guides list's presence of 75 on the three guide pages); the order the live site lists an answer page's agencies in (content).

**Settings for what production hides (DECISIONS 0156).** The live site's parent guides are behind a flag that is off in production; here they are behind `USAFACTS_PARENT_GUIDES`, off.

**The tool, corrected along the way,** each before anything it measured was restyled, or with both sides collected again from the recordings:
- images pair by sort and size, so an image only one side has doesn't shift the rest (the peer's catch in the footer);
- text pairs without its spaces;
- the live banner, date rail and byline selectors hold across the answer, article, viz lab and guide layouts;
- where a related list puts a page both sites list isn't scored (REL-1);
- the report lists text only one side draws.

Two components fell against the baseline on the tool's account, not the drawing's: LinkedGuideTile, whose article count now pairs and shows a real difference (a white badge here, a dark one there), and PhotoBanner, where runs split differently once weights matched. Neither met the standard; both are in M45 and M46's lists.

**The gates.** The side-by-side was redone, usafacts.org's shots from the recordings, every shot 200. `verify` passes. A full fidelity run takes about 16 minutes (FID-16 is M45's first item).

### M44, measured again after a look at the crops

The peer looked at M44's footer crops beside the live ones and found two differences its 100 / 100 / 100 / 97.4 missed: text drawn heavier at the same weight (the live body sets `antialiased`; this site set no smoothing), and a note where the live footer draws its email field and arrow, which the collector didn't see. The collector now reads each run's font smoothing with its type, and collects form fields; the site smooths its glyphs, and the header and footer draw the live sign-up forms, inert (QUIET-3). Measured in two steps, so what moved because of the tool is told apart from what moved because of the drawing:

| | Type | Color | Layout | Presence |
|---|---|---|---|---|
| M44 as first saved, 1280 | 93.8 | 97.2 | 92.9 | 82.9 |
| The new collector, old drawing | 0 | 97.1 | 92.6 | 81.6 |
| The new drawing (M44 now) | 93.9 | 97.2 | 92.8 | 83.7 |

The tool alone took type to 0 on every component, since smoothing differed on every run, and the footer's presence from 97.4 to 92.6 (its field and arrow). The drawing brought type back and took the footer and the header to 100 / 100 / 100 / 100 at both widths. Two exceptions changed: the footer's "Consent Preferences" was never counted (the collector leaves the consent service's elements out), so its missing points were the form all along, and that exception is gone. BigNumberGroup's presence, 90 at the baseline and 88 at the first M44, is 90 again: one of its pages had been measured at the time limit. Its ten missing items are its "Source: …" lines, which M45's MATCH-8 brings.

**MATCH-3 gets a habit:** once a part reaches the standard, its two crops are looked at side by side before it is called done.

### The tool's speed (FID-16)

A full run of the 120 pages took 16 to 20 minutes, with 31 of its 240 sides at the 40 s limit, all on this site's side. Two causes held a page at the limit on every run: lazy images in closed parts (a hidden tab's icons) or outside the viewport across (a carousel's other slides), which never load and were waited for; and requests a recording kept with no answer (an image its host never answered), which Playwright's replay holds open for ever. Neither changed what was drawn, so the scores of the pages that waited stand. With both fixed, this site's other hosts replayed and the scroll's waits cut to what a replay needs: a full run takes 141 s, a page that waited 160 s takes 3 s, and none reaches the limit. The side-by-side and the sweep share the image wait, so they gain too.

**Repeatable, and how many at once.** Measured twice, a page should collect the same data. Three things made it not: the live header slides away as the page scrolls and was caught mid-way back (now collected at the top once visible headers are on screen and what moves has stopped); a component loaded on demand came out of the server's first render without its mark (the measuring server now loads every component first); and one live carousel turns by script, by up to 12 px between loads (named, and left out of the check). With those, 23 pages measured twice at 4 workers collect the same. At 8 workers the same pages take 33 s against 39 s and one page collects differently, so 4 stays; `bun run fidelity:workers 4 8` is the check.

**Nothing compared, and the second look (M44 again).** Eleven components scored 0 of 0, which read as a pass. Now a score with nothing compared is a dash, gets no tick and no rank, and the report counts "N of the M measured". Of the eleven:
- Five are now compared. Their text sits on the live page outside any block with an id (ManualRelatedCards and GeoRelevantRelatedContent drawn inside their parent's markup, Quiz, SwooshyHeader), and the second pass now pairs live text that no block owns, crediting this site's component.
- PCMEntry is one branch of a running PostHog test, which the recordings can't show because they hold PostHog back. It stays drawn, costs no presence, and is listed under "Nothing compared" (DECISIONS 0156).
- Hiding PCMEntry moved no score: presence counts what the live side has, and PCMEntry's 238 items at 1280 were extras. Presence at 1280 rose from 83.7 to 87.5 because of the second pass and the header and footer work.
- Six remain, each with its reason in the report: two wrappers that draw nothing of their own, the carousel's frame (no id live), DataUpdateStatus (measured as the date rail), Missing symbol and SymbolSkeleton.

The live header hides itself on scroll. Its data is now collected at the top, and its shots are the first screen laid over the full-page capture, because the capture itself sets the hiding off. The live side is measured again when the walk changes, not only the collector.

Layout is scored across and by order: an item counts when it is within 8 px across of the live one, from its block's corner, and stands in the same place beside the item before it. How far down it sits isn't scored (FID-4), which is why a social row 68 px too high still read 100. Those gaps were fixed by reading the live footer's margins:
- the rule now runs inside the footer's margins;
- Consent Preferences is drawn and opens a note, since no consent service runs here;
- the footer is 1241 px tall against 1242, every row within 1 px;
- the header's search is 32 px; on a phone the menu and search are bare icons in L squares;
- the 390 statement hyphenates as the live one does.

## v8 — M45: opened states (FID-9, FID-15)

The tool opens 27 states on two sample pages each, as the live site opens them, on both sides. The baseline (2026-11-25):
- 67 openings open on both sides, and 23 open live but not here:
  - header "More" opens on hover live, and here only on a click;
  - search is inert until SEARCH-1 in M46;
  - sources "See all", annotations, the "How we can help" dialog, related by place and "More topics" have no counterpart drawn;
  - chart downloads and table rows have no counterpart on the pages measured.
- Where both open, the commonest difference is the surface:
  - The live panels are 520 px wide, from the left (the title picker) or the right (sources, methodology, AI, subscribe, the collapsed newsletter), over a 20% black scrim.
  - Here the picker and subscribe sheets are 1080 px wide from the right.
  - The sources panels here unfold in place, which FID-9 counts as failing on layout.
- No state meets FID-10 yet. That is MATCH-8's work.

What a state's opening needed that its recording lacked: agency logos on two pages, and an italic face on `/mcp`. Those three pages were retaken, with the recorder opening their states. YouTube's player and logging, frames' own pages and the brand articles list aren't measured, so they weren't retaken.

The live site reopens a panel it remembers as open, so each state starts from a fresh load with the page's storage cleared. Without that, one open panel blocked every state after it on the page.

## v8 — M45: hover and focus (FID-14)

Interaction at 1280 is 16 at the baseline (`M45-start`). Reading every page takes about 90 s more per full run (292 s against 204 s). The commonest differences, all in the shells and shared controls:
- **Focus:** the live ring is a 1 px black dashed outline at 1 px off (78, 78, 78 on links); ours is white on light grounds. The live magenta button also darkens to 199, 21, 107 on focus, not only on hover.
- **Hover on links:** the live links change color and never underline. On dark grounds the link stays white; in the header and its menus it turns magenta 225, 25, 122 along with its icon. Ours underline.
- **Hover on the sign-up arrows and the header search:** the live sign-up arrow doesn't change on hover, and the live search button fills magenta with a white icon. Ours do the opposite of each.
- **Focus on the title picker's place:** the live one turns magenta and draws a 78, 78, 78 border top and bottom. Ours draws the ring.

**Crops of what opens.** A state's crop used to be cut from the page at rest, so it showed what lay under the surface. On `--shots` runs each state is now shot as it stands open, on both sides, and its sheet shows the two screens: the surface, its place and what lies behind it. The shell parts' controls are also shot at rest, hovered and focused, with the six crops in a row on the part's sheet (FID-14). A `--shots` run takes 342 s, against 292 s without shots.

The live title picker's groups ("All", the kind of place) fold from headers that are spans with a chevron, not buttons, which is why the nested state found nothing before. Ours has no groups that fold. Each page asked for again is now written to `record.log` with when and why (`--why` is required with `--refresh-live`), and the report lists them under Recordings.

**Hover and focus, the shared rules (MATCH-1, FID-14).** Interaction at 1280 went from 16 to 88.8, and meeting FID-10 at 1280 from 23 to 31 of the measured, with these rules read from the live classes:
- **Rings:** the default ring is the live buttons' dashed dark one, not the text's color. Navigation links and disclosures use 78, 78, 78. The footer uses the extra-light button color. The ring sits 4 px off where the live control has `outline-focus` (eyebrows, cards, the collapsed newsletter, the footer lists).
- **Links:** they change color and never underline. Header links turn magenta, footer links white, and eyebrows grey on the dark banners and secondary on the light ones.
- **Rich-text links:** they turn magenta above the site's own link color, and focus draws the live dashed border instead of a ring.
- **Buttons:** a primary button darkens on focus as on hover, an outline button's border turns magenta, search fills magenta, and a sign-up arrow doesn't change.
- **Button cards:** a card's inner button no longer follows the card's hover, as the live one doesn't.
- **The measurement:** an identity transform compares equal to none.

**The header's subscribe sheet and the title picker (MATCH-8).** Both are now the live side panel (modal.tsx):
- **Size:** 520 px against the side from md up, over the shim. On a phone, a sheet with rounded top corners. The close is the 48 px ring (`button-icon`).
- **The subscribe sheet:** the letter, the subscribe text in display-2, and under it the description the imported header has always held (in its "Legacy" field) with its archive link, then the form. The header region gained the field. Its first props read it from the import, and this database's region was given it through the CMS, as an editor would.
- **The title picker:** from the left, as on the live site. A search field is on top, with a back arrow on a phone. Each group folds under its kind's own singular name. The choices are rows over hairlines, the current one checked and the others showing an arrow under the pointer.
- **Search:** the field doesn't filter yet; that needs a script on the page (MATCH-8 allows one) and comes with the picker card's change to the same panel.

Side by side at 1280 and 390, the two open sheets now match the live ones.

**The header's states (MATCH-8).** All four of the header's states are now the live kind, opened the live way:
- **"More"** opens under the pointer as well as on a press. It is the live card: S before the word, XXS under the bar, ending with "Ask the data".
- **"Ask the data"** is drawn inert in both menus, since the chat isn't called (QUIET-3).
- **The phone menu** is the live full-screen dialog from the left. It has the close ring, the topics in body-lg over hairlines, the other links in display-3, and the sign-up box at the foot.
- **Results:** "More", the phone menu and the title picker meet FID-10. The subscribe sheet meets all but color: the stored description's retired grey is drawn as grey 700 (OWN-4, an exception).
- **Search** waits for SEARCH-1 in M46.
- **A regression on the way:** the phone menu's button showed on wide screens for one run, because its rule came after the rule that hides it. The header's layout fell to 25 until the order was fixed.

**The page sources' notes (MATCH-8).** "Methodology for this page" and "Our approach to AI" open the live right panel (sources-on-footer-methodology.tsx). It wraps its content, so on a phone it is a sheet as tall as what it holds. It has the close ring, the badge (48 px for AI), the title in display-3 and the text in secondary body-md. Both meet FID-10 at both widths.

The methodology is stored as the editor's HTML. Before, it printed as raw tags ("<ul> <li>…"), both when it unfolded in place and in the first panel. Now the header's converter, moved to `components/text/html-doc.ts`, turns paragraphs, lists and links into a rich text document.

**One panel, and the header on scroll (MATCH-8).**
- **One frame:** every side panel is now one component (`components/modal/Panel.tsx`): the subscribe sheet, the page sources' notes and the chart sources. The close header is S above (M from md), XS from the side and base-L below, as ModalCloseHeader. Before, the notes' close sat 12 px left of the subscribe sheet's and everything under it sat 24 px lower.
- **The chart sources** (Chart wrapper, BigNumberGroup, Table: 35,000 pages) open the live right panel, full screen on a phone: "Source" or "Sources", and each agency's fields. Several agencies fold. The line reads "Source: the first agency", with " and the second" or " & n more", and its inner line turns magenta under the pointer, as live. The state meets FID-10 at both widths.
- **The header on scroll:** it slides away as the reader scrolls down past 80 px, inert while hidden, and comes back on the way up (header-scroll-observer.tsx, header-container.tsx). A browser test checks down, up and the top. The fidelity report lists it under "Opened states": after scrolling down 600 px and back up 300, it slides away and comes back on all 238 page widths on both sides. It is reported, not scored.
- **The tool presses a control where it stands,** after a reader's last few pixels of scrolling. Playwright's own press scrolled the page up a little and brought our header back. The live header's listener attaches only once the page hydrates, so it missed a single jump. The open-state shots now show both headers away.

**Charts' images, and a social image (CHART-3).** A stored chart image address holds the import's `{%screenshot_type%}` token. Every address drawn from it is filled with "download", as screenshots.ts fills it: the fallback image, "Download image" and the overlay's copy. 95 published answer pages hold the token, and the render sweep now fails a page with an image that loaded to nothing or keeps the token; the 95 pass. A gap for later: the live pages have a social image (og:image, the chart's "share" screenshot), and packages/seo writes none.

**The table (MATCH-8).**
- **Rows** are as tall as live (61.2 px): the live cells keep the browser's 1 px above and below.
- **A row opens from anywhere on it,** as live, and a title that links keeps its own press. The summary's box is stretched over the row (no script), so the fidelity tool now presses the row on both sides.
- **A name** is split before its last word, as splitLastWord does, also inside a link and for one word. It breaks anywhere only when what comes before its last word is one word. Before, our names broke inside a word at 390.
- **A name that links and doesn't open** is the live `.link`: grey, underlined in magenta, a dashed border on focus, and base-L under the line, which makes those rows 6 px taller.
- **Tabs and "See all"** take body-sm and body-md line heights, as live.
- The opened row and "See all" meet FID-10 at both widths, and Table is at 98 / 98.2 / 99.2 / 96.5 / 85 at 1280. What is left is content: the live Puerto Rico table has September's figures and ours August's.

**Charts on the screen (fidelity sheets).** The page's shot is taken all at once, before an embed below the fold has drawn, so the chart area was blank on both sides of the crops. With `--shots`, the tool now brings each chart embed into view (Flourish's and Datawrapper's on the live side; `.uf-flourish` and `.uf-embed` here) and waits up to 8 s for it to draw. A chart counts as drawn when it has marks in its own page, its frames or a shadow root, or when two looks in a row find more than 2% of it clearly colored. It is then shot where it stands, and the Flourish, FlourishLive and Datawrapper sheets show those shots. Thumbnails in cards are left out.
- On the 9 sampled chart pages, every live chart draws in the replay, at both widths.
- Here, every Flourish and FlourishLive chart draws.
- Every Datawrapper chart here shows its still image, as the owner chose (hosts.ts, DECISIONS 0145, 0149). Two consequences show on the sheets. The image carries the chart's own title and subtitle, which the live script embed leaves to the Chart wrapper, so the title shows twice. And a Datawrapper table is its full-length image (1,864 px on the impeachment page), not the live table with its search and pages.
- **The still's pale edge** is the image's own white ground and margin: inside our element the PNG is white (255, 255, 255) from its first pixel. The card's ground around it is 247, 248, 243. We add no padding or background. Blending the image into the card (mix-blend-mode: multiply) would hide the edge without touching the chart; it's left for the owner's answer on Datawrapper.
- **A chart-only still** (Datawrapper's plain.png, without the title, subtitle and footer) is untested. Asking Datawrapper's image host for it was refused here, so whether it exists is open.

## v8 — M45: the answer card's chart

How the live card draws its chart (page-card.tsx's MediaDisplay, flourish-live.tsx, page-card.module.css, dot-carousel.tsx):

- **The template** is the card's own: the stored chart JSON is handed to Flourish's Live API whole, with its own
  `base_visualisation_id`. The sampled cards use 21834980, a `big_number` chart. No id is set over it. The state turns
  the chart's backgrounds off (`layout.background_color_enabled: false`, `color_background` transparent,
  `chart_bg.background_color_enabled: false`). There is no skeleton, and the chart starts when the card mounts.
- **The frame's size:** a large card's box is 298 by 239, the frame 100% wide and 239 tall (`!important`). A small card's
  box is 239 tall on a phone and 187 by 150 from md up, the frame 239 and then 150 tall. An aside card's box is 74 by 59,
  with `state.simplified: true`.
- **The image:** the card's image stays in the box but is hidden whenever there is a chart. It shows only when the card
  has no chart.
- **Pointer events** reach the frame, except in DotCarousel, which sets `pointer-events: none` and `touch-action: none`
  on an answer card's iframe so a swipe moves the slides.

Here, at first, the card showed its image of the chart in place of the chart. The concern was structural, not about what
the chart does: an island can't sit inside a static component, so a live chart meant making the whole card an island.
The owner said the cards' template draws no controls. So the card is now an island and draws its chart as live does,
with the card's picture as the fallback while the chart draws, when the key is unset, and when the frame fails. Its
FlourishLive has no download menu or data table. In DotCarousel the frame takes no pointer.

## v8 — M45's end: what a run takes (FID-17)

Seconds per phase, summed across 4 workers, with the wall-clock time first:
- **Full run with shots** (`M45-end`, 1,008 s): this site's side 3,562 s (shots 2,134, hover and focus 344, states 155, collect 6); live side 3,117 s (shots 1,375, hover and focus 374, states 189, collect 7); build and start 3 s; scoring and report 2 s.
- **Quick full run** (no shots, live side kept): 362 to 393 s. This site's side came down from 1,414 to 1,245 s once a replayed page is scrolled a screen at a time with no dwell.

Shots are two thirds of a full run, which is why FID-17 keeps them for a milestone's end.
- **Sweep:** 286 s for 386 pages.
- **verify:** 190 s.

## v8 — M46: what a search costs, and its known limits (SEARCH-6)

A read of /search, warm, seven times each (the page, its header and footer regions, the examples and the search, in one statement):

| Words | Matches | p50 | max |
|---|---|---|---|
| none | 0 | 25 ms | 29 ms |
| unemployment rate | 3,734 | 35 ms | 46 ms |
| inflation | 241 | 31 ms | 35 ms |
| how many people live in the us | 4 | 27 ms | 29 ms |
| medicaid spending by state | 1 | 26 ms | 30 ms |
| qzxvbnm | 0 | 25 ms | 29 ms |

PERF-1's page reads (`.data/reads.json`, 2026-11-23) are 21 to 27 ms at p50 for articles, basic pages, explainers and guides, and 81 ms for answer pages. So a search adds 1 to 10 ms over the page around it.

Known limits, written down and not fixed:
- A page's body text isn't in its search document; its title, methodology and address are. "medicaid spending by state" finds one page.
- A misspelt word finds nothing: there's no tolerance for typos ("unemploymnet" finds nothing).
- Nothing ranks a national page above a county's. "unemployment rate" lists state pages first, since a title that repeats the words ranks as well as the country's.

## v8 — M46: the Builder files (FILES)

The fetch (the peer's session, at the owner's word) asked 290 files once: 250 images answered 404, 11 images and a GIF came, 27 Word documents came, and one Word document answered 403. Builder refuses that one with JSON; its address carries an access token. After the library took Word documents (FILES-5) and the import swapped every whole-value address (FILES-3), all 27 documents are library files and no link names them on `cdn.builder.io`.

**What live draws, checked against the recordings (126 pages):** a Builder 404 alone doesn't say a picture is broken on live. Only a recorded request does.
- **/newsletter-signup's tile image** (87109b27…): live requests it, and the request fails. It is the only one of these files any recording asks for.
- **The Crash Course pages' image** isn't one of the 250. It names another Builder space (`YJIGb4i01jvw0SRdL5Bt`, not 32 hex), so the fetch's address pattern never matched it, and nothing asked for it. It is Builder's stock picture: Builder's script bundles carry it as the Image block's default, which is why about 59 recordings contain it. On the Crash Course pages it is the image of three chart cards, in a block that is `display: none` on live and here alike. Both sides draw a lazy `<img>` that is never loaded, and neither recording requests it.
- **The guides' thumbnails** (border security, federal finance, immigration, drug abuse and mental health, housing affordability) are in live pages' data but never requested. Live's guide tile draws `cardImage ?? thumbnail`, and all five guides have a card image, in the library here. Our LinkedGuideTile picks the same way.
- **The hurricane answer's image** (93647c59…) came (42 KB). It is the chart wrapper's `shareImage`, an option Builder's registration doesn't declare, so the import kept it in the Legacy prop, untouched, and the load report didn't count it. Neither side draws it. It is now the library's address.
- **The housing card's image** (do-you-qualify/housing) is in a closed Transcript section and isn't requested while that's closed. /newsletter-quiz, do-you-qualify/food and the export-tariff article have no recording: unverified.

**What it mended (FILES-4), 2026-11-26, on the stored import:**
- **Images (248 named):** the fetch got 12 of them (11 and a GIF; 250 answered 404). All 12 are library assets now, and 10 are referenced by the content (one, the subsidized-housing image, by 4,846 entries; the food, healthcare and education images by 58, 111 and 55). The hurricane answer's image is named by its library address inside a Legacy prop, and the metadata logo by nothing. No entry names any of the 12 by its Builder address. 257 image addresses on `cdn.builder.io` stay in published content, on 330 pages: the 250 that answered 404 and the other space's stock picture (above).
- **Data files (735 named):** none was asked of Builder: they came with the export's own archive. The library holds 715 CSV files, 706 of them referenced by 207 published pages, and no data file is named by a Builder address any more. The one non-image address left is the Word document Builder refused (403).
- **The sweep's three pages** (/articles/export-tariff-definition, /newsletter-quiz, /newsletter-signup): each image is one Builder answered 404, so none of the three can draw it. Live's /newsletter-signup asks for its image and the request fails; the other two have no recording.
- **A chart wrapper's CSV, traced** on /articles/semiquincentennial-snapshot-the-us-at-250-years, production build: its five chart wrappers' download menus link their library CSVs (`/media/…/solo-living-data.csv` among them), and the first answers 200 as `text/csv`, 117 lines from "Year,General Fertility Rate". Here, as on live, a wrapper's CSV is its data to download; the chart is the embed.

**Seen while tracing:** a guide's search document holds its thumbnails' addresses as words, from the text fields that hold them.

## v8 — M46: what a change to the redirects costs (REDIR-7)

A link to a redirected path is drawn to where the redirect ends. Each server process keeps the redirects' ends in memory (one query), rereads them after a change made in that process, after any publish (a page that moved changes where its redirects end), and every 60 seconds for changes another process made (`cms redirects import`, a second server). No LISTEN/NOTIFY is added for it. When a reread finds a difference, every cached page is dropped, once: an import of many lines is one change. The stored link, the editor's fields and the import's round trip keep the stored path, and the redirect still answers a request for it with a 301.

What one change costs here, measured on a production build over the full import (37,265 public pages, 36,148 of them answers), on an 80-page sample:

- **How many cached pages:** the cache holds 64 MB of rendered pages, counted at two bytes a character. An answer page is about 4 MB of HTML (median 4.06 MB, p90 4.66 MB), so about 8 MB in the cache: it holds about 8 answer pages at once, or about 65 pages of an article's size (the home page is 476 KB). A change drops at most that many pages.
- **How they come back:** each is drawn again on its next request, at about 110 ms (median 107 to 111 ms, p90 122 to 131 ms, slowest 168 to 196 ms over two runs), against 4 ms from the cache (p90 7 to 9 ms). Nothing is drawn ahead of a request.
- A page drawn while the map changed under it is served but not cached, so no page with the old ends stays in the cache.

What makes an answer page that large: the title picker's list. A county answer lists every county, about 3,200 links, each with its own inline arrow icon (`uf-picker-go`): 3.2 MB of the page's 4.0 MB is those icons. The stylesheet is 269 KB of each page (PERF-2). That, not redirects, is what keeps the cache small: about 8 answer pages fit in it.

### An icon drawn more than once is defined once (ICON-2), 2026-11-26

The page's finished HTML gives every icon drawn more than once one `<symbol>` in a sprite at the start of the body, and each drawing a `<use>` of it inside its own `<svg>`, which keeps its name, class, size and fill. The sprite is drawn at no size rather than hidden, so a clip inside a symbol still works. It is before every use, whatever is drawn late, inside a dialog or in an island. Sizes in HTML characters, on a production build of the full import (before is the same page with each use expanded back to its shapes, which reproduces the earlier measurements exactly):

| Page | Before | After |
| --- | --- | --- |
| The home page | 475,787 | 439,281 |
| A county answer (3,230 uses of 8 symbols) | 4,024,757 | 1,421,058 |
| An article | 405,877 | 365,244 |
| Answer pages, median of an 80-page sample (p90) | 4,060,777 (4,661,755) | 1,435,746 (1,603,861) |

The page cache then holds about 22 answer pages in its 64 MB, against about 8 before; a page drawn again still takes about 106 ms (p90 125 ms), against 4 ms from the cache. The fidelity quick run is unchanged (91 components meet FID-10 at 1280, 97 at 390), once the tool reads a use as its symbol's shapes for hover and focus: before that, six components' interaction read the use's inherited fill, which a hover doesn't change.

## v8 — M46: the place picker's first list and search (PLACES)

On a production build of the full import, the largest question (3,733 places), Cook County's page:

| | Before | After |
| --- | --- | --- |
| The page's HTML | 1,624,683 | 594,254 |
| The picker's dialog | 1,197,330 | 165,143 |
| Rows drawn in the first list | 3,733 | 73 (the country, 51 states, ten counties, ten metro areas, a territory) |
| The question's places as data | none | 122,279 characters, 26,805 gzipped |

A place's slug follows from the name its row shows for 3,659 of the 3,688 with a place (98.2%); the 29 others carry theirs (names whose apostrophes and hyphens the address drops: O'Brien, Miami-Dade, St. Mary's). Typing, in headless Chrome on that page: each keystroke is searched and drawn in 0.6 to 10 ms (c 6.5, coun 10.1, county 5.1, seatle 6.9, king county wa 4.3), so typing is immediate. 93 answer pages in 4 questions have a place that doesn't resolve (older pages whose place was renamed) and are left out of the picker, as live leaves them out (DECISIONS 0163).

Fidelity (quick run, then the card again): state:title-picker went from 98.7 to 100 presence at both widths, state:picker-card meets at both, and GeoPickerCard is as before (meets at 390; its 1280 layout miss predates this). Nothing else moved.

## v8 — M46: modal surfaces' motion (ANIM)

The fidelity tool's motion read (ANIM-4), on the sample's pages with a modal state (11 pages; the report's "Motion (ANIM-4)"): 34 state readings the same on both sides, opening and closing, and 10 different:

- The title's picker closing (4): live's reads nothing as it closes: in the replay neither Escape nor its close sets anything moving, so its closing isn't measured. Its opening is the same as ours.
- An annotation on a phone (2): live's reads no motion as it opens there (at 1280 the two are the same).
- A chart's download menu closing (4): it is a details element here and closes at once; live's menu fades out in 0.2 s.

Browser tests (motion.spec, dev and prod): for the title's picker, the location card's panel at both widths, the phone menu, the search and the brand articles' sheet, each opens and closes with its motion and ends closed, by CSS and with the closing script forced on; the script holds Escape, the close button and a press outside and gives focus back; reduced motion gives none.

## v8 — M46: spacing (MATCH-6)

The gaps above and below each block (FID-4, on each component's sheet), for the components that meet FID-10. Before: of the sheets' gap pairs, 237 matched live and 24 were exactly 16 px more here; inside a box, every gap was 16 px more than live's (467 of 467 in the sample's captures). The box gap is now none, as a Builder box's (DECISIONS 0165): 262 pairs match, and no score moved (91 components meet FID-10 at 1280, 97 at 390). The guide page's sections were 120 px apart on each side of their spacer (80 on a phone), where live's are flush with it: its list of sections no longer has a gap, and they now match at both widths.

Left, each the same drawing or not a gap:

- CollapsibleSection: live's 16 px is a margin outside the block, ours is inside it (the same place on the page).
- BasicInlineNewsletter and VideoSeries on /just-the-facts: the second series carries 48 px inside it on live and outside here (the same place); the first series is 32 px taller here (its own height, not a gap).
- BasicCard: cards side by side, whose height differs by 13 px (not a gap).

### Two fixes after the owner's look (2026-11-26)

- **A reflow while closing.** On the CSS path (Chrome) a closing dialog loses `[open]` at once while `display` is held, and `flex-direction` was on `[open]`: for its 0.3 s the panel laid its children out in a row. The same held for the search and the video lightbox (`flex-direction`) and the floating video (`align-content`); the browser's `dialog:modal` rules (fixed position, scrolling) also dropped. Now only `display` follows `[open]`.
- **The page scrolled behind an open modal.** The root now hides its overflow while one is open, until it has gone; `scrollbar-gutter: stable` keeps the page and header from moving sideways. Classic scrollbars couldn't be shown in headless Chrome on this machine (it draws overlay ones, 0 px wide, even without `--hide-scrollbars`), so the sideways check rests on the gutter being kept, which the tests read.
- **Why the tests passed with both in.** ANIM's tests read the transitions and the end state, not the surface's layout during the close, and no test scrolled the page with a surface open. MATCH-8's tests check that a surface closes and gives focus back. motion.spec now measures each surface's size and its children's sizes and places just before a close and as it starts, and wheels over the backdrop, the surface and its own end, open and closing; with the old rules put back, each fails (a child's box changes; the page moves from 300 to 2100).
- In WebKit and Firefox (installed, headless, nothing forced), `overlay` isn't supported, so the script holds the close: each of Escape, the close button and a press outside is held while the panel moves and then closes, after 326 to 398 ms. Firefox gives focus back each time; WebKit does when the panel was opened from the keyboard, and has no focused opener to return to after a click, as Safari doesn't focus a clicked button.

## v8 — M46: a block's stored styles, and Builder rows stacking (2026-11-26, from the owner's /crash-course)

The two cards under "Data viz to expand your learning" and "Classroom ready materials" sat 32 px apart at their tops. Two causes, both at the source:

- **Stored styles that never reached the page.** A block's stored styles (Builder's responsive styles) reach it through its class, which each component puts on its root. 18 components didn't: Spacer (71,591 blocks with stored styles in the import), Chart wrapper (6,365), PCMEntry (3,575), Table (889), BigNumber (130), GeoPickerTitle (57), Accordion List (48), BigNumberGroup (16), RelatedPagesByCategory (12), DataUpdateStatus (11), GuideSectionWrapper (9), GuideTileGrid (7), Divider (6), GeoRelevantRelatedContent (2), CustomGuideTile (2), RelatedPagesBrandArticles (1), ABTestWrapper (1), and the placeholder ScaleContentAiIndicatorButton (1, which draws nothing). What was lost: Spacers hidden from lg up or shown only from md up (about 330, the /crash-course one among them), a small top margin on 3,359 Spacers, a chart wrapper's or a table's bottom padding (about 300), PCMEntry's top margin (3,222), BigNumber's centring; most of the rest is `position: relative`. Every one now takes its class and id. The page sweep (in `verify`) fails a page where a block with stored styles is drawn and its class isn't on the page: it runs its server with the blocks marked, so a block that draws nothing isn't counted. Put Spacer's old root back and it fails on /crash-course.
- **Builder rows that didn't stack.** The import keeps a row's columns as stored: 78 Columns blocks, all with Builder's `space`; 18 have widths (16 stacking at tablet, 2 at mobile) and stacked as stored since c040adb, but the 60 with equal columns (44 at tablet, 16 at mobile) fell back to the grid that stacks only below about 470 px, because c040adb took a row with widths to be the Builder one. A row with `space` is now a Builder row with or without widths: its columns stay side by side and stack below 992 px (tablet) or 640 px (mobile), as Builder's do, and stacked they touch (Builder's space is between columns side by side only).

On /crash-course now: at 1280 the two cards are side by side with their tops level (live's too), each 334 px tall here against live's 312 (live's two are the same height side by side); at 722, a width the recordings don't have, they are stacked with the spacer between them; at 390 they are stacked card, 32 px spacer, card, with no gap, as live's (each 315 px here, 299 on live). The fidelity quick run is unchanged in what meets FID-10 (91 and 97); 266 of the sheets' gap pairs match, against 262.

Why the measure missed it: the spacer's 32 px moved the second card down inside its column, which layout doesn't score (it scores across and order), and MATCH-6's gap pairs didn't show it either: on live the spacer is hidden at 1280, so the card has no sibling above it there, and a pair with nothing on one side isn't compared.

**Corrected the same day:** a Builder row first stacked at Builder's stock widths (below 992 px and 640 px), but live's Builder space breaks elsewhere: in the recording of /crash-course its queries are `(max-width:1024px)` and `only screen and (max-width:767px)`, the site's own lg and md. Between 992 and 1024 px a row stayed side by side while its blocks' stored styles had already switched (the spacer showing, at the owner's 1003 px). The site now stacks a Builder row below lg ("tablet") and below md ("mobile"), the same lines its stored styles use; the blocks package keeps Builder's stock widths for other sites, and nothing else here uses 992 or 640 for what comes from Builder. Checked at the edges on /crash-course: stacked with the spacer at 767, 768, 1003 and 1024; side by side, level, spacer hidden at 1025 and 1280. parts.spec checks 767, 768, 1024 and 1025 on an invented row.

## v8 — M46: wide screens (2026-11-26, from the owner)

Past 1280 px the header's and footer's content sat 80 px inside the page's on each side. One pattern: a bar that takes the container (1280 px) as its max-width and then pads inside it, so its content is 1120 px, where live's parts hold the content to 1280 and put their padding outside (the header's row is `max-w-[90rem] px-dXL`, the page banner's `max-w-[1440px] px-XS md:px-dXL`, the footer, the article page and the viz banner are layout grids). Each now holds its content to the container (`box-sizing: content-box`); at 1280 and below nothing changes. Content edges at 1920 (the page's grid runs 320 to 1600):

| Part | Before | After |
| --- | --- | --- |
| The header's row | 400–1520 | 320–1600 |
| The footer's statement and its grid | 400–1520 | 320–1600 |
| A title banner's row (answer, explainer) | 400–1520 | 320–1600 |
| The article grid | 400–1520 | 320–1600 |
| `.uf-container` (a basic page's body, the viz banner) | 400–1520 | 320–1600 |

At 1440 they were 160–1280 against the grid's 80–1360, and at 1600 240–1360 against 160–1440; both now match. Already right: the page's layout grid, the contact form's grid (320–1600), the home headline box (its grey box is 1280 with its padding inside, as live's), the search page's column and the sign-up header's text (narrower and centred). Checked against live by replaying the recordings at 1920: live's header row is 240–1680 with its content at 320–1600, and on /economy the guide tiles' images reach 299–1185 and 1172–1620 on live too (21 px past the grid, live's own).

## v8 — M46: a stored flex display, and live's block wrapper (2026-11-26, from the owner's /crash-course)

- **The featured video:** live puts its block's attributes and stored class on the section inside the layout band; ours put the class on the band, which the stored `display: flex` made a row. FeaturedVideo, VideoSeries and SpotlightArticle now take it on their inner box (2e0b00e). Live's recordings give `.builder-block` no defaults, so a stored flex with no direction is a row on live too.
- **The stand-in (DECISIONS 0166):** for the components live wraps, a stored flex with no direction sizes the root as the wrapper's one item. Measured on the 66 recorded blocks with a flex and no direction (Spacer and PCMEntry aside; live draws both noWrap, so the rule doesn't reach them), at 930, 1280 and 390, the root's width (the child's where the stand-in applies), its children's extent and whether they sit side by side, on both sides: 168 of 198 matched before, 180 after (390: 62 → 63; 930: 56 → 59; 1280: 50 → 58). Fixed: the paragraphs side by side on /crash-course/election-integrity and /crash-course/gerrymandering (733 px, 240 and 300 tall, as live's) and the sidebar notes on the episode pages (164 to 171 px, as live's); the three big numbers on /education/school-stats at every width (figure over text, 192 and 152 tall, as live's). A chart wrapper on /articles/how-does-marriage-vary-by-state reads as changed at 390: its children span 388 px on both sides, and only our root's box stops at 348 where live's overflows its wrapper; the height is the chart loading, as before.
- **In the content:** 89 blocks of the components live wraps store a flex with no direction; 71 take the stand-in. **Left as stored (18):** 9 rich texts with a top border and padding, which live draws on the full-width wrapper (838 px of border here against live's 1120 when shrunk); 4 collapsible sections, 2 autoplay carousels and 1 layout grid hidden at a narrower width (the grid shown again by `unset`), whose own display isn't known; 2 layout grids with a background. Of the recorded ones, the collapsible sections' child is 129 px on live against 733 here, at the same height.
- **The column case (Columns):** 19 Columns blocks on 18 pages store Builder's `display: flex; flex-direction: column` (with `align-items: stretch` or none), which here overrode the row's own layout, so the row stacked at every width. 10 take the rule; 9 stay as stored: 6 State of the Union report pages store padding, a background and a radius; one on /page/c2f037… stores a width; two on /newsletter-quiz turn to `display: unset` from lg. Measured on the 5 recorded at 930, 1280 and 390 (15 rows): 9 matched before, 12 after. The three rows fixed are the Crash Course episode pages at 1280 (/crash-course/campaign-funding, /election-integrity, /gerrymandering), two 550 px columns side by side and 272 px tall, as live's, where they stacked at 448. The other three rows are the /page/c2f037… block, whose recording doesn't hold it. The row table of the 66 is unchanged (180 of 198). Of the other stored columns: 24 rich texts and 1 Columns on /page/c2f037… can't be measured (the recording doesn't hold them), the one layout grid matches live already, and the one big number group stores a padding, border and background: none takes the column case.
- **Styles live never draws:** the in-parent read found the home page's and /data-we-depend-on's logo band content 32 px lower than live's. The band stores `padding-top: 2rem`, and live's LogoContainer sets its own class over the block's, so the stored-style class never reaches its markup. Read from all 126 recordings' markup: LogoContainer (2 styled blocks) and Callout (2) never carry it; every other noWrap component's styled blocks always do. Both now draw no stored styles, and both rows meet FID-10.
- **Still different, other causes:** the highlight newsletter on the home page is sized to its content on both sides, and ours is narrower (697 px against 753 at 930, 1092 against 1120 at 1280); the episode pages' one-line notes are 30 px tall against 24 (line height); empty grid items and the /crash-course button read an extent of 0 on live, where nothing in flow is drawn.

## v8 — M47: SEO metadata (2026-11-26)

- **SEO-7's counts on the shared database, published pages, before and after migration 0016:** titles 731 → 735, descriptions 754 → 754, images 68 → 70, canonical addresses 6 → 6, structured data 13 → 13, hidden from search 78 → 78, of 37,248. The changes are the fold's: the four guides' browser titles beside an empty SEO title, and two basic pages' share images where no SEO image was set (14 share images, 12 behind an SEO image; 11 share descriptions, all behind one). By type after: answers 8 / 7 / 8 / 0 / 0 / 74 (title / description / image / canonical / structured data / hidden), articles 645 / 677 / 0 / 6 / 0 / 0, basic 75 / 69 / 60 / 0 / 13 / 4, explainers 2 / 1 / 2 / 0 / 0 / 0, guides 5 / 0 / 0 / 0 / 0 / 0.
- **The lists read the same pages** before (the committed code on the unmigrated database) and after: /economy/index 20, /search?query=budget 10 results and 4 examples, an article's Keep exploring 4, an answer's picker 3,185 places and a top 10, /elections' related list 6. No query filtered on `indexable`; they selected it.
- **The sitemap** lists 37,187 pages, every published page of a public type but the 78 hidden, each at its canonical address with a closing slash, in 146 ms from a production build.
- **The head against the recorded live heads**, one page of each type and the home page: title, description, canonical address, robots, Open Graph and Twitter tags agree on all six but for the share image's address (the same asset, served from this site's library) and the JSON-LD live writes from its code (answer 4 scripts, explainer 2, guide 1, article 3, home 4 against 2 stored). A guide's description differs only in how the apostrophe is escaped.
- **The import that ends M47** (import:full, 56,165 entries, 9m54s; again in 45 s after the fixes below): the counts are the same as after migration 0016 (735 / 754 / 70 / 6 / 13 / 78 of 37,248), and so are the lists' (/economy/index 20, /search 10 and 4, Keep exploring 4, the picker 3,185 and 10, /elections 6). The report's fold notes match the counts: 74 answers, 4 basic pages hidden; 645 article titles and 677 descriptions; 4 guide browser titles; 11 basic share images and 6 share descriptions that differ from the SEO value, each listed with its page.
- **Two things the first run showed, fixed before the second:** a page left in search was a round-trip difference ("indexable: true ≠ nothing", 86 sampled values), as the fold said nothing for a switch at its default; it now says so apart ("fold.default.*", 37,175 values), which keeps the hidden count the count set. The 5 tag index pages' indexable was dropped: they fold too.
- **FID-17 around the import:** the quick full run before (6m14s) and after (5m39s) differ in two rows, both up and neither the import's (an animated headline whose rotation gave fewer paired runs, and the picker card's state). Against M46's save, LogoContainer's colour fell 100 → 77.8: the tool measured it by its child as if it stood in for live's wrapper, because live drops its styles. Only styles the stand-in rule rewrites make a stand-in now; it is 100 again. Chart wrapper's layout at 390, 99.7 → 98.7, is content: the recorded charts say September 2026 where the data here says October.
- **M47's run (FID-17):** the full run with shots took 895 s (M46's 894 s): shots 1,370 s live and 1,574 s here, hover and focus 383 s and 356 s, states 219 s and 227 s, summed over pages measured several at a time. The quick runs around the import took 6m14s and 5m39s.

## v8 — after M47: video lengths and what the scores don't see (2026-11-26)

- **Video lengths (DUR).** Only FeaturedVideo and VideoBanner draw a length from YouTube on live. The published content has 8 such blocks; 4 store a length, and the other 4 name 3 YouTube videos (one is on two blocks). The read (run from the peer session on the owner's word; this session's permission check refused it) asked 3 watch pages and got 3 lengths: 31 s, 812 s and 49 s, with no consent or unusual-traffic page. The import filled 4 blocks. FeaturedVideo's presence went 68.8 → 71.9 at both widths; VideoBanner's 73.9 → 87, with type, color and layout at 100 once its badge took live's splash look (8 px in, black at 70%, body-sm).
- **What the scores don't see inside a block (FID-18).** The quick full run lists 1,292 inner looks and 1,224 inner gaps that differ, in 53 components on 125 pages; the largest by count are the header (506: its bottom hairline and its pill corners), the page banner (266, mostly gaps), the footer (250, its dividers), Chart wrapper (206, mostly gaps) and RichText (177). Not scored; nothing it lists has been changed. Inner looks pair by an element's words (spaces dropped), then by its place in its owner within 8 px; a block's root and the element its scored ground is read from are partners only, never listed alone. The reading adds about 3 s of collecting per side, summed over pages (live 7 → 10 s, here 6 → 11 s); the run took 7m05s, the live side measured again from its recordings as the collector changed.
- **Not yet trusted in the list:** a ground in rgb(255, 179, 215) here on links in rich text and cards (MediaMentionCard 56, RichText 45, BasicCard 34) may be a highlight left by the hover pass rather than a resting ground; to be read before anything is fixed from it.

## v8 — M48: inside components, one grid, shared parts (2026-11-27)

- **Where it ends.** Quick full run after SHARE-3 (124 pages): All at 1280 99.9 / 97.0 / 98.7 / 95.2 / 99.3 (type / color / layout / presence / interaction), at 390 99.8 / 97.1 / 98.9 / 94.9. FID-18's list: 128 distinct gaps and 12 looks, from 149 and 12 at the start of the gap work. Color reads 0.3 lower than at the start: RichText's, as the three answer pages sampled for ScaleContentAiIndicatorButton left the sample (MODEL-6) with 39 well-matched runs, and state:collapsible's, as /just-the-facts/do-you-qualify/education joined it for the chart wrapper's paginated kind; no component's score fell from a change of code.
- **What closed the gaps.** The answer carousel (layout 82.4 → 100 at 1280, 92.9 → 100 at 390, its four gaps gone, the band one height from fact to fact); cards in a carousel track stretched to the tallest (BasicCard layout 95.9 → 98.9 at 1280, 96.5 → 99.7 at 390), lists inside a card 4 px apart and a stripe card's parts 16 px apart; a chart's title row the download button's height (8 gaps on 7 pages); a full-page chart's heading inside the page's margins; the viz banner's 145 px top and its content's own bottom padding; the headline's phone lines. The spills on /press-partners and the workforce answer came from a grid track sized to unwrapped text and a stored newline the import made a space.
- **What the tool now reads.** A text's own element's overflow cuts it (it was read from the parent up); a page is read between the steps of anything moving on a timer (a crossfade finishes first); a stepping component's motion, a step forward and one back, is written per side (Steps (ANIM-5)); the interactive chart wrapper is measured only inside the opened collapsible, as it sits in one on every page.
- **Left, with why.** The Small card holding two paragraphs on the clock article (live 32 px between them, its source showing nothing that makes it); the media mentions' "gaps", which pair four cards with live's one repeated block; four 4–6 px spills that are a text's trailing space, the same width on live; a full-page chart's live 7 px drawn as base-L (TOK-4); the headline's pause button's hover, live's arbitrary #d5d5cf drawn as grey 100.
- **Type set by place (the owner's question).** Of type-uses' cases switched by where an element is, live sets two by a parent selector in a page's stylesheet, as ours do: the answers page's rich text in body-lg (text-styles.module.css, over a number card's body-md) and the explainer's update line in body-sm (explanser.module.css). The third, a video's length on its splash, live writes in the splash screen's own markup; ours now does. None passes a prop.
- **The end of the between-blocks list (FID-20, FID-21, v8.37 to v8.39).** The list now reads where a height first differs (through a Columns block's columns, whose boxes have no id on live), leaves out a step under 8 px, and reads the space between a page's blocks and its shell: from the part above to the first thing drawn and from the last to the part below, counting what the shell draws outside the blocks (live's answer shell draws its Keep exploring list itself). At the M48 save: 191 entries on 49 pages, every one fixed, given its cause, or marked not looked into (30). What the causes come to: live's own scripts sizing Flourish and Datawrapper frames, REL-1's lists, PostHog's PCMEntry flag, outside widgets this build doesn't load (Typeform, Common Ninja), content newer on live than the export, carousels caught on another slide, and the build's own choices (PROSE-3, PROSE-5, text sizes kept consistent). What it found that was ours, and fixed: the answer and explainer grid's padding (live's pb-mXXL pt-M md:py-dXL; the last cards touched the sources band) and an answer page's closing Spacer, blocks the import hid at one size showing at xl, the video series' heading missing on a phone, the basic newsletter's heading width, an 8 px line under embeds in raw HTML, a sized paragraph's line, and the sideways guide tiles' width. Every shell's padding around its blocks matches live's source at md and lg.
- **Live's Text and its sizes.** Live's Text puts the block's stored styles on an outer element and makes every `<p>` and list item body-lg inside it, so a stored size reaches only bare text and headings. Counted over the export: 28 blocks store a size and hold a real paragraph (5 entries); bare text with no stored size sits almost entirely in referenced answers' copies, which no page draws, leaving Builder's placeholder text and one block on /data-sources. The import gives the 28 blocks' paragraphs Quill's Huge (live's .ql-size-huge is body-lg) rather than adding a flag to the document.
- **The save.** M48 (908 s): All at 1280 99.9 / 97 / 99.2 / 95.2 / 99.1, at 390 99.9 / 97.2 / 99.2 / 95; meeting FID-10 98 of 130 at 1280 and 103 at 390. Against M47 rescored by today's rules, what fell is carousel timing and, by about a point, RichText's interaction and state:collapsible's color and presence (not looked into).

## v10 — M70: reading a page at the site's size (2026-12-03)

READ-4's reads (`apps/usafacts/scripts/reads.ts`), on a copy of `cms_usafacts_measure` (37,299 published pages), vacuumed and analyzed, the server beside the database. Each was run alone. The p50 of each page type reads 50 of its pages once each, or every page where there are fewer. "+1 ms" and "+5 ms" add that much for each statement a read waits on (READ-4, v10.29). DECISIONS 0201 has what was kept.

| Page type | Before | READ-2's empty list | and its index | READ-1, two steps | Before, +1 / +5 ms | READ-1, +1 / +5 ms |
|---|--:|--:|--:|--:|--:|--:|
| answer | 85.0 | 77.2 | 77.1 | 60.8 | 86.0 / 90.0 | 62.8 / 70.8 |
| article | 33.9 | 25.8 | 25.7 | 13.8 | 34.9 / 38.9 | 15.8 / 23.8 |
| basic | 34.6 | 25.4 | 25.7 | 7.7 | 35.6 / 39.6 | 9.7 / 17.7 |
| explainer | 39.4 | 30.9 | 30.5 | 25.0 | 40.4 / 44.4 | 27.0 / 35.0 |
| guide | 34.5 | 23.9 | 23.6 | 4.6 | 35.5 / 39.5 | 6.6 / 14.6 |
| snapshot guide | 35.9 | — | 25.1 | 9.8 | 36.9 / 40.9 | 11.8 / 19.8 |
| tag index | 32.6 | 35.0 | 24.0 | 9.5 | 33.6 / 37.6 | 11.5 / 19.5 |
| no page | 28.7 | 20.6 | 20.3 | 2.4 | 29.7 / 33.7 | 4.4 / 12.4 |

- **Before:** one statement for every page, 562 kB, 3,171 plan nodes, of which 375 (no page) to 670 ran.
- **READ-2's empty list** saves 8 to 11 ms on every page: the lists by the page's tags no longer scan their tables when the page has none. **Its index** matters only on tag index pages (35.0 to 24.0), which list by a tag; elsewhere it changes nothing. Both were kept. The statement grew to 571 kB and 3,265 nodes.
- **READ-1:** the first statement is 8 kB and 143 nodes. The second is 10 to 108 kB and 149 to 811 nodes, of which 138 to 412 run. Every sample page and address was read both ways and gave the same result (242 pages: the sample, 50 of each type and an address with no page).
- **READ-1's ways, over a mix of 1,500 pages** (mean ms a page; +1 / +5 ms a step; one connection's memory after):

| Way | Steps | Measured | +1 ms | +5 ms | Memory |
|---|--:|--:|--:|--:|--:|
| One statement for every page (before) | 1 | 78.9 | 79.9 | 83.9 | 55 MB |
| Two, the second planned on every read | 2 | 73.5 | 75.5 | 83.5 | 4 MB |
| Two, the first 8 read twice keep their plan (kept) | 2 | 60.8 | 62.8 | 70.8 | 79 MB |
| Two, 16 plans kept | 2 | 60.2 | 62.2 | 70.2 | 148 MB |
| Two, 32 plans kept | 2 | 60.4 | 62.4 | 70.4 | 159 MB |

  The way kept loses on none of the three. Without kept plans, two steps tie with one at 5 ms a step. In the table by type, explainers come closest (35.0 against 44.4 at +5 ms): in that run none of their statements was among the 8 planned. Read with a kept plan, an explainer takes 11.6 ms.
- **The kinds of page:** the 37,299 pages make 598 kinds of second statement; the 16 most common cover 90.6% of pages, the 64 most common 98%.
- **Where an answer page's time still goes:** a county or state answer reads in 40 to 50 ms of database time. About 26 ms of it is one page query listing every answer page for the same question (3,582 rows on one page), each with its place: the location picker, which reads them all.
- **READ-3, measured and not built:**
  - Leaving out the totals saves 3 to 6 ms on answer pages (48.8 to 44.4, 20.0 to 14.4), and nothing on other page types.
  - The `cms_entries` lookups for an order by publishing time take at most 1.8 ms on a page, under 1 ms on most. A join would cost something too.
  - Neither is built. The first needs a way to say which lists show a total, which is the owner's call.

## v10 — M71: what a publish purges (2026-12-03)

DEPS-4's sample run (`apps/usafacts/scripts/deps.ts`, through the guard), on a copy of the full import (`cms_usafacts_m71`, 37,299 published pages). Its sample is drawn once from seed 71, so both runs read the same 1,559 pages: every page of a type with 300 or fewer, 300 of each larger type, and up to ten answers from each question. Shares are weighted by stratum, with their 95% margin. For each sample publish, the nearest pages are counted exactly: the entry's own page, up to 300 pages that refer to it at any depth, and up to 200 sharing its question. Each publish is undone after it is measured. DECISIONS 0202 and 0203 have what was built.

| Sample publish | Before: share of the site purged | Before: nearest | After: share of the site purged | After: nearest | After: referring pages purged | After: tags sent |
|---|--:|--:|--:|--:|--:|--:|
| An article's body | 99.8% (37,238) | 1 of 1 | its own page | 1 of 1 | none refer | 3 |
| An article's title | 99.8% | — | 0.9% ± 0.1 (352 ± 21) | 1 of 1 | none refer | 25 |
| An answer's body | 99.8% | 201 of 201 | its own page | 1 of 201 | none refer | 3 |
| The address of an answer in the largest question | 99.8% | 201 of 201 | 49.1% ± 0.2 (18,320 ± 67) | 201 of 201 | none refer | 37 |
| The address of an answer alone in its question | 99.8% | 1 of 1 | 1.2% (446 ± 14) | 1 of 1 | none refer | 37 |
| The name of the place with the most answers | 99.9% | 300 of 300 | 98.0% (36,545) | 297 of 300 | 297 of 300 (of 33,156) | 346 |
| A tag a tag index lists, added to an article | 99.8% | — | 0.1% (23) | 1 of 1 | none refer | 6 |
| The fragment placed most | 90.4% | 13 of 13 | 0.0% (13) | 13 of 13 | 13 of 13 | 2 |
| The header | 100% | — | 100% | — | — | 2 |
| A new article | 99.8% | — | 1.0% ± 0.1 (357 ± 21) | — | — | 30 |

- **The tags a page carries:** a median of 6,417 before (p95 7,437; 211,742 bytes), and 22 after (p95 31, most 81; 854 bytes). Before, 90.4% of pages passed 16 KB and carried `all`, so any purge of `all` reached them; after, none does. Eight pages send more than 50 tags.
- **What DEPS-1 adds,** read from the exact counts: of the 300 pages sampled that refer to the renamed place, 297 were purged. The other 3 read the place without its name. The 13 pages that place the fragment were all purged, and nothing else. No other sample publish has a page referring to it.
- **What is left is lists:**
  - An address or a title is shown by Keep exploring and Related pages, which list the newest four pages of the same category. A limited list is taken as everything that matches it (the one over-purge DEPS-2 allows), so every page of the category is purged. Answer categories are broad, which gives the 49.1%.
  - The place's name is shown on the 33,156 answers that refer to it, so 98% is what changed.
- **Two things found along the way:**
  - A publish set `published_at` anew each time, so an edit moved the entry to the top of every list sorted newest first, on every page of its category. Before that was fixed, an answer's body edit still purged 95.8% of the site. `published_at` is now the first published time, as 0198 has it.
  - Saving a draft changed the published page's `updatedAt`, without a purge (DEPS-3, seed 10). A published read now has the published version's time.
- **DEPS-3,** the never-stale run (reference app, 250 seeded changes of ten kinds, every page read after each one): no stale page on seeds 7301, 1 to 24. On seed 7301, 473 purges reached a page that changed and 813 one that didn't; those are the unkeyed lists of a small site.
- **Memory and time:** each run took 44 s under the guard, 21 s of it reading the sample. The run held at most 110 MB of its own, and the guard saw at most 373 MB for the run and everything it started.
  - The first full run, at about 12:23, didn't run out of memory. It failed on a query after 24 minutes of reading: it asked for a column `tag` that is `category_tag`.
  - The 15 GB run the peer stopped was the script's fault, not the page read's: it kept every page's tags until the reading ended. The sample run counts each page's tags as it reads them and keeps only the numbers. Reading 2,500 pages leaves the process no larger.
- **Publish times** went from 17 to 283 ms (the place) to 8 to 36 ms: a publish now reads only what refers to the entry, and no page.

## v10 — M72: Keep exploring an hour stale (2026-12-03)

DEPS-4's sample run once more, the same as M71's (seed 71, 1,559 of 37,299 pages, through the guard), on a fresh copy of the full import (`cms_usafacts_m72`, made after migration 0032), with FRESH-2's hour on Keep exploring, an article's related pages and RelatedPages (DECISIONS 0205). A page's tags now include its address (PURGE-3), counted as sent. M71's numbers are those after DEPS-1 and DEPS-2.

| Sample publish | M71: share of the site purged | M72: share of the site purged | M72: nearest | M72: sharing its question, purged | M72: tags sent |
|---|--:|--:|--:|--:|--:|
| An article's body | its own page | its own page | 1 of 1 | — | 4 |
| An article's title | 0.9% ± 0.1 (352 ± 21) | 0.1% (24) | 1 of 1 | — | 18 |
| An answer's body | its own page | its own page | 1 of 201 | 0 of 200 | 4 |
| The address of an answer in the largest question | 49.1% ± 0.2 (18,320 ± 67) | 10.1% (3,762) | 201 of 201 | 200 of 200 (of 3,732) | 31 |
| The address of an answer alone in its question | 1.2% (446 ± 14) | 0.1% (30) | 1 of 1 | — | 31 |
| The name of the place with the most answers | 98.0% (36,545) | 97.0% (36,166) | 297 of 300 | — | 313 |
| A tag a tag index lists, added to an article | 0.1% (23) | 0.1% (23) | 1 of 1 | — | 7 |
| The fragment placed most | 0.0% (13) | 0.0% (13) | 13 of 13 | — | 2 |
| The header | 100% | 100% | — | — | 2 |
| A new article | 1.0% ± 0.1 (357 ± 21) | 0.1% (29) | — | — | 23 |

- **What the hour took away:** the pages that list the changed page only in Keep exploring or Related pages. Their lists are at most an hour behind, and those pages are no longer purged by it. The margins are 0 now because what is left is all or nothing within each part of the sample.
- **What is left is exact.** The 10.1% for an address in the largest question is that question's 3,732 answers, whose place picker lists every answer with its address (the `siblings` list), plus the place's own pages. The place's name is shown on the 33,156 answers that refer to it.
- **The tags a page carries:** a median of 20 names (p95 29, most 80), 728 bytes as names (p95 1,097, most 3,158). Sent, each is 10 characters, so the median page's `Cache-Tag` is about 220 bytes. None passes 16 KB, none carries `all`, and 8 pages of the site send more than 50 tags (CloudFront's budget on paper).
- **Memory and time:** 44 s under the guard, 20 s of it reading the sample. The run held at most 107 MB of its own; the guard saw at most 339 MB. Publish times 7 to 67 ms.

## v10 — M73: what a page sends for its islands (2026-12-03)

ISLAND-6's before and after, one production build each (`bun run islands <label>` in apps/usafacts, through the guard, on `cms_usafacts_m73`, a copy of the full import at migration 0032), the same eight pages each time. "Before" is 09be949, which has ISLAND-1 and ISLAND-2's framework that nothing on usafacts used yet. A first reading at 7229559, before the framework, came within 0.3 kB of the same everywhere. "After" is 491940e. Sizes in kB. HTML is the page as sent, raw and with brotli. Island data is the `cms-islands` scripts. "Held once" is the question's places (`uf-places-*` before, `cms-shared-*` after). The picker script is the inline one 0163 added. Own JS is every script file of this origin the page loads, gzipped, after it settles, and again after the picker is opened and a letter typed. Hydrated is the elements with a hydration key.

| Page | HTML, raw / brotli | Island data | Held once | Picker script | Own JS on load, files / gzip | After the picker | Hydrated |
|---|--:|--:|--:|--:|--:|--:|--:|
| Home, before | 440.1 / 64.5 | 24.9 | 0 | 0 | 24 / 51.2 | — | 204 |
| Home, after | 440.0 / 64.6 | 24.9 | 0 | 0 | 23 / 51.0 | — | 204 |
| An answer (Rhode Island, unemployment), before | 582.3 / 88.2 | 22.1 | 126.4 | 6.7 | 20 / 70.4 | 20 / 70.4 | 11 |
| An answer (Rhode Island, unemployment), after | 576.0 / 86.4 | 22.5 | 126.4 | 0 | 21 / 72.9 | 21 / 72.9 | 21 |
| An answer of the largest question, before | 727.8 / 93.0 | 66.4 | 126.4 | 6.7 | 20 / 70.4 | 20 / 70.4 | 13 |
| An answer of the largest question, after | 721.4 / 91.3 | 66.8 | 126.4 | 0 | 21 / 72.9 | 21 / 72.9 | 23 |
| An answer that had no island (Adair County, IA, subsidized housing), before | 450.7 / 69.3 | 0 | 72.4 | 6.7 | 0 / 0 | 0 / 0 | 0 |
| An answer that had no island (Adair County, IA, subsidized housing), after | 445.6 / 67.9 | 0.4 | 72.4 | 0 | 11 / 39.3 | 11 / 39.3 | 10 |
| An explainer with a picker, before | 504.0 / 69.3 | 7.1 | 0 | 6.7 | 20 / 70.4 | 20 / 70.4 | 17 |
| An explainer with a picker, after | 497.6 / 67.3 | 7.3 | 0 | 0 | 21 / 72.9 | 21 / 72.9 | 27 |
| Sign-up, before | 666.9 / 70.9 | 76.5 | 0 | 0 | 18 / 45.4 | — | 1,589 |
| Sign-up, after | 505.1 / 61.5 | 1.9 | 0 | 0 | 17 / 44.5 | — | 78 |
| A tag index, before and after | 330.1 / 47.0 | 0 | 0 | 0 | 0 / 0 | — | 0 |

- **Sign-up (ISLAND-5):** the two archives' cards are static HTML, and their data holds none. The page is 161.8 kB smaller raw and 9.4 kB smaller with brotli, and hydrates 78 elements where it hydrated 1,589.
- **Pages with a picker (ISLAND-3):** the inline script (6.7 kB raw, in every page with a picker) is gone. The picker is now one more file, loaded with the page: 2.5 kB more gzipped. Each picker's data is about 0.4 kB: its id, label, hint and the words for no match. The places are written once, as before; only their script's id changed. The picker's sheet hydrates 10 elements. Opening it and typing loads nothing more, because the island loads with the page.
- **The answer pages that had no island:** each now loads the client script, 11 files and 39.3 kB gzipped, as the owner chose over a second picker (v10.39).
- **Home:** unchanged. The answer carousel's data is 16.9 kB of the page's 24.9 kB; the others are VideoSeries 5.7, AnimatedHeadlineRotation 1.5, InlineNewsletterHighlight 0.4 and ArrowCarousel 0.3. The carousel is left as DECISIONS 0210 says.
- **Time to the first byte:** not moved by `finishIslands`. A published page was already drawn whole before it was sent, since the preload pass that came before it ran on the full string.
- **Memory and time:** each run 29 to 31 s under the guard, the build included, at most 1,019 MB. The first probe, one page, 11 s and 648 MB.

### ISLAND-4: the answer and explainer pages whose only island would be the picker

Counted read-only on cms_usafacts, in one read-only transaction with a 15 s statement timeout and 32 MB of work memory, costed on 500 pages first. A page has the picker when its title holds the page selector and, for an answer, its question has more than one published answer; for an explainer, when its title picker is `any` or `agency`. A page has another island when its blocks hold one of the 33 interactive types (a jsonpath over the stored blocks), or it refers to one of the 24 published fragments that hold one, through fragments at any depth.

| | With a picker | With no other island |
|---|--:|--:|
| Answer pages | 36,094 | 1,496 |
| Explainers | 351 | 0 |
| Together | 36,445 | 1,496 (4.1%) |

The 1,496 are the pages that say the data isn't available: 1,221 and 274 county pages of the two subsidized-housing questions, and Tennessee's student-teacher ratio. Each has a text box and no chart. ISLAND-4's bar was 1%. The load on first use was built against it, then taken out at the owner's word (v10.39); ISLAND-4 is now this count.

## v10 — M74: the site's stylesheet as one cached file (2026-12-03)

CSSFILE-5's before and after: one production build each (`bun run stylesheet <label>` in apps/usafacts, through the guard, on `cms_usafacts_m74`, a fresh copy of the full import), ISLAND-6's seven pages. "Before" is 6c28a7d and "after" the M74 commit. Sizes in kB.
- "Inline styles" is every `<style>` in the page.
- "Fetched" is what Chrome's network events say came from this origin over the network, not from its cache. Text (the page, stylesheets, scripts) is counted as brotli would send it, as a CDN would; the local server sends it uncompressed. Fonts and images are counted as they came.
- "First visit" starts with an empty cache. "After the home page" starts with an empty cache, opens the home page, then this one; the home page's row opens the Rhode Island answer first.

The stylesheet file: 265.2 kB raw, 41.7 gzip, 33.8 brotli.

| Page | HTML, raw / brotli | Inline styles | First visit: requests / fetched | After the home page: requests / fetched |
|---|--:|--:|--:|--:|
| Home | 440.0 / 64.6 → 174.9 / 31.0 | 270.3 → 5.1 | 49 / 416.0 → 50 / 416.3 | 30 / 182.2 → 30 / 148.7 |,| An answer (Rhode Island, unemployment) | 576.0 / 86.4 → 310.8 / 52.9 | 265.4 → 0.2 | 32 / 369.7 → 33 / 370.0 | 13 / 135.9 → 13 / 102.3 |,| An answer of the largest question | 721.4 / 91.3 → 456.2 / 57.6 | 266.2 → 1.0 | 32 / 375.3 → 33 / 375.5 | 12 / 134.4 → 12 / 100.8 |,| An answer that had no island (Adair County, IA, subsidized housing) | 445.6 / 67.9 → 180.4 / 34.3 | 265.2 → 0.0 | 19 / 270.7 → 20 / 270.9 | 6 / 98.7 → 6 / 65.1 |,| An explainer with a picker | 497.6 / 67.3 → 232.4 / 33.8 | 266.4 → 1.2 | 32 / 361.8 → 33 / 362.2 | 11 / 118.0 → 11 / 84.6 |,| Sign-up | 505.1 / 61.5 → 239.9 / 27.9 | 265.4 → 0.2 | 22 / 246.2 → 23 / 246.4 | 4 / 68.9 → 4 / 35.3 |,| A tag index | 330.1 / 47.1 → 64.9 / 13.5 | 265.2 → 0.0 | 4 / 153.2 → 5 / 153.3 | 2 / 50.5 → 2 / 16.9 |

- **A second page** fetches 33.6 kB less on every page: the stylesheet no longer comes with it. A tag index's page goes from 50.5 to 16.9 kB, and an answer's from 135.9 to 102.3 kB.
- **A first visit** fetches 0.1 to 0.3 kB more, in one more request: the same stylesheet, now a file of its own.
- **The HTML:** 265 kB smaller raw on every page. With brotli, 30.9 to 33.6 kB smaller. With gzip, 41.6 to 42.5 kB smaller: an answer's from 111.6 to 69.6 kB.
- **What stays inline** is the page's own blocks' rules: 5.1 kB on the home page, at most 1.2 kB elsewhere.
- **Memory and time:** the first reading 38 s under the guard and at most 1,317 MB, the second 35 s and 1,249 MB, build included. The first probe, two pages, 23 s and 963 MB. A run with four pages at once passed 2 GB and was stopped by the guard; the script measures two at a time.

## v10 — M75: a picker's list derived once (2026-12-03)

WIDE-1's before and after, on the full import through :4600 (read-only).
- **What was opened:** the page editor on one answer page of the question with the most answers, 3,733 places. The page draws:
  - the title's picker;
  - a table that links its rows to the places;
  - a Flourish chart with its download menu.
- **How it was measured:**
  - five openings each, in a fresh headless browser context, read as the median;
  - "headline" is from the request for the editor to the preview's `h1` being visible;
  - "JS heap" is the tab's used JS heap after a forced garbage collection (Chrome's `JSHeapUsedSize`), the editor and its same-origin preview together;
  - the script was kept out of git, in `apps/usafacts/.data`.

| | Warnings | Values tracked, per warning | Headline | JS heap |
|---|--:|--:|--:|--:|
| Before | 10 | 3,792 to 27,393 | 632 ms | 48.4 MB |
| After | 0 | none | 543 ms | 34.1 MB |

- **What the ten were:**
  - seven were the pickers' (the title's picker and its sheet, 22,325 to 27,393 values);
  - one was the table's links to the places, "links" (27,393);
  - one was the chart's effect (4,759);
  - one was its download menu's CSV (3,792).
- **Readings by opening:** every opening of a run raised the same warnings. The headline readings were 610 to 834 ms before and 537 to 636 ms after.
- **The peer's earlier reading** of the same preview, 1,203 ms and 72 MB, was taken another way: memory read in the frame, and a different start for the time. These numbers are compared only with each other.

## v10 — M76: a picked phrase of several words (2026-12-03)

PICK-3, measured the same way on both sides:
- **Live:** the kept copy of live's Rhode Island answer (how many people live in the US, by state), replayed offline from its recording, nothing asked of usafacts.org.
- **Ours:** the same page on :4600.
- **How:** a headless Chrome at 1280 and 390 px wide. Each underline piece is the 2 px background band of the element that draws it, from its box and computed background position. Each word is its text's own box.
- **Units:** px, relative to the words, so the two titles' different line breaks don't count.

| | Live 1280 | Ours before | Ours after | Live 390 | Ours before | Ours after |
|---|--:|--:|--:|--:|--:|--:|
| Underline pieces on the line | 1 | 2 | 1 | 1 | 2 | 1 |
| Gap in the underline between the words | none | 8 | none | none | 8 | none |
| Underline's start, from the first word's | −4 | 0 | −4 | −4 | 0 | −4 |
| Underline's end, from the chevron's right | +4 | −24 | +4 | +4 | −24 | +4 |
| Underline's foot, above the words' baseline | 6 | 6 and 7.6 | 6 | 1 | 1 and 1.6 | 1 |
| Underline's height | 2 | 2 | 2 | 2 | 2 | 2 |
| The two words' baselines apart | 0 | 0 | 0 | 0 | 0 | 0 |
| Between the words (text to text) | 23.1 | 23.2 | 23.2 | 16 | 16 | 16 |
| Chevron's left, from the last word's right | 2 | 2 | 2 | 2 | 2 | 2 |

- **What the owner saw:** the text was already on one baseline. The last word's underline, drawn inside its flex box, sat 1.6 px above the first word's, and the underline stopped for 8 px between the words and before the chevron.
- **After:** within 0.1 px of live's in every row.

## v10 — M77: the elections page's spotlights, highlights and title (2026-12-03)

Measured the same way on both sides:
- **Live:** the kept copies of live's elections and crash course pages, replayed offline from their recordings, nothing asked of usafacts.org.
- **Ours:** the same pages on :4600, every other host replayed from live's recording.
- **How:** a headless Chrome. Live at 1280 px wide, ours at 1295, so both pages are 1280 wide inside the scrollbar's gutter.
- **Units:** px, page coordinates.

| | Live | Ours before | Ours after |
|---|--:|--:|--:|
| Spotlight pane (elections) | 450.3 × 387 | 450.3 × 387 | 450.3 × 387 |
| Chart by id, first card | 386 × 167.9 at 781.8, 1476.8 | nothing | the same as live |
| Chart by id, second card | 294.2 × 257 at 827.8, 1894.7 | nothing | the same as live |
| Flourish embed | 371.3 × 278 at 789.2, 3664.1 | nothing | the same as live |
| Datawrapper | empty in the replay | still picture | 252.7 × 257 at 848.5, 3233.1 |
| Chart by id (crash course) | 114.4 × 257 at 917.6 | nothing | the same as live |
| Flourish embed (crash course) | 371.3 × 278 | nothing | the same as live |
| Spotlight pane width (crash course) | 450.3 | 401 | 450.3 |
| Heading's highlight band | 528.1 × 75 at 522.2, 1098.3 | 528.4 × 24 at 1139.3, two marks | 528.4 × 75 at 522.4, 1098.3, one |
| Second highlight | 183.1 × 75 at 591.5, 2888.7 | | 183.2 × 75 at 591.8, 2888.7 |
| Third highlight, width at x, y | 197.1 at 323.8, 4351.1 | | 197.2 at 323.9, 4351.1 |
| Fourth highlight, width at x, y | 298.8 at 314.2, 5599.4 | | 299 at 314.3, 5599.4 |
| Basic header's title column | 822 | 790 | 822 |
| Answer title, Rhode Island | 704 | 704 | 704 |

- **Highlight:** padding 0 4 px, rgb(255, 179, 215), inside the 64 px size span, on both sides.
- **Heading:** live's h2 is 16/24 px and ours 20 px/normal; both boxes are 70.4 tall, so nothing drawn differs.
- **Answer title:** both break in the same place at an equal page width; the difference seen before was the headless gutter.
- **Cost on /elections:** before, the four cards were pictures. After, at load in a 1280 by 900 window, the first chart (top at 1422, inside the 600 px margin) makes 9 requests to chart hosts; the second 6 more as it nears, the embed and the Datawrapper 1 each. The island's script is about 15 KB gzip in the production build, and the Live API library 25 KB, on demand.

## v10 — M78: the campaign-funding page's first spotlight (2026-12-04)

Measured the same way on both sides, as M77's: live's kept copy of the page replayed offline at 1280 px wide, ours on :4600 at 1295, other hosts replayed from live's recording. Ours is before the re-import (SPOT-3) and before :4600 is restarted with the new schema (SPOT-2); the line's look (SPOT-2) is already in.

| | Live | Ours now |
|---|--:|--:|
| Pane | 450.3 × 387 at 749.7, 2318.2 | 450.3 × 387 at 749.7, 2334.2 |
| Chart | a 352.5 × 256.9 frame at 798.6, 2416.3 (scatter template) | can't be drawn: its address isn't read |
| The line saying so | | 386.3 wide, 14 px, unscaled, no "Try again" (was scaled to under half, with a "Try again" that couldn't be reached) |
| Link | the answer's address | none |
| Title, description | the answer's title (54 characters) and the reference's copy of a description (191) | none |
| Caption | 80 characters | the same |

- **The 16 px:** the page above the card is 16 px taller here; the card itself is the same.
- **Where live's words come from:** compared by equality, not quoted. The title is the answer's own, and the description is the copy in the export's reference. The answer entry has no description, and the block's own title, description and caption are empty.
- **The featured visualization on the page:** live draws its picture (960 × 500), as live's copy of the block holds no chart. Ours holds one and draws it.

### After the re-import and :4600's restart (2026-12-04)

- **Asked of usafacts.org:** `/just-the-facts/the-american-healthcare-system`, once, at 07:39:38Z, with the usual recorder and hosts held back (200, 120 requests). It is kept with the others and was added to the fidelity sample. Nothing else was asked.
- **Asked of staticweb.usafacts.org:** one file, the campaign-funding card's chart data, on :4600's first draw of the page. It is kept in `.data/flourish`.
- **Measured** as above: live's kept copies replayed offline at 1280 px wide, ours on :4600 at 1295, with other hosts answered from live's recordings.

| Card | Live: pane, chart frame | Ours: pane, chart frame |
|---|--:|--:|
| Campaign funding | 450.3 × 387 at y 2318.2; 352.5 × 256.9 at 798.6, 2416.3 | the same sizes, 16 px lower: 2334.2; 798.6, 2432.3 |
| Healthcare, 1 | 450.3 × 387 at y 1837.6; 381 × 256.8 at 784.3, 1935.7 | the same; frame at y 1935.8 |
| Healthcare, 2 | 450.3 × 387 at y 2289.6; 381 × 256.8 at 784.3, 2387.7 | the same; frame at y 2387.8 |
| Healthcare, 3 | 450.3 × 387 at y 2741.6; 371.3 × 278 at 789.2, 2818.6 | the same |

- **Link and title:** on all four, the link is the answer's address, as live's, and the title is the same as live's (54, 68, 51 and 50 characters).
- **Text:** all of live's card text is in ours. The visible text is 2 characters longer on each card, likely whitespace. Each of our cards also holds its chart's island data in a JSON `<script>`, which isn't shown.
- **The export:** each stored description is the reference's copy, compared by hash (191, 295, 242 and 279 characters), and each stored page is the answer the export names.

## v10 — M79: a link inside a link (2026-12-04)

Live's `/answers/how-much-are-candidates-spending-for-the-midterm/country/united-states`, asked once at 07:54:49Z and replayed offline at 1280 px wide, against ours on :4600 at 1295.

| | Live | Ours before | Ours now |
|---|--:|--:|--:|
| The card | one `a`, 737.3 × 330 at 271.3, 1515 | four `a.uf-basic-card` pieces (96, 168, 308 and 188 tall), with the text loose | one box, 737.3 × 330 at 271.3, 1512 |
| The inner link | 224.8 × 34 at 437.5, 1713, inside the card | 224.8 × 34 at 267.3, 2274, outside it | 224.8 × 34 at 437.5, 1710, inside it |
| Where the inner link leads | the card's own address | the same | the same |
| A press on the rest of the card | the card's address | the card's address, on the pieces | the card's address |
| The card's text | 224 characters | | the same, and the title once more as the link's hidden name |
| HTML as sent | no card (drawn in the browser) | an `a` in an `a` | no nesting |

- **The 3 px:** the page above the card is 3 px shorter here, as before; the card is the same.
- **Colours:**
  - Live's title is rgb(78, 78, 78); ours is black.
  - The inner link and its sentence are drawn in their stored colour on live, rgb(84, 85, 91). Ours draws the palette token the import chose, rgb(78, 78, 78).
- **NEST-1 across the site:** a sample of 2,960 of the 37,299 published pages had 170 that broke it. The counts are in PROGRESS.

## v10 — M80: the State of the Union pages (2026-12-04)

Live's `/reports/state-of-the-union/defense` and `/reports/state-of-the-union/home`, asked once each (08:40:58Z and 08:41:16Z) and replayed offline, and the kept Wyoming copy of the subsidized-housing wait answer. Ours is on :4600, drawn fresh with `?preview=0` (any `preview` value skips the page cache, and a token that doesn't verify draws the published page). Ours is measured 15 px wider than live's (1295 and 405), because headless Chrome reserves the scrollbar gutter (EDITOR-ISSUES 987). "Preview" is the page editor's preview at the same widths.

**STORED-1, the defense page's "Previous: Immigration" row** (positions relative to the row's grey box):

| | Live | Ours before | Ours now, page and preview |
|---|--:|--:|--:|
| Box at 1280 | 737.3 × 87 | 737.3 × 101, stacked | 737.3 × 87 |
| Button at 1280 | 205.1 × 55, padding 16 24 | 705.3 × 39, padding 16 24 0 | 205.1 × 55, padding 16 24 |
| Link at 1280 | x 741, 14.5 below the button's top | under the button | x 741, 14.5 below |
| Box at 390 | 350 × 124 | 335 × 124 (the gutter) | 350 × 124 |
| Button at 390 | 318 × 59, padding 16 24 20 | 303 × 59 | 318 × 59, padding 16 24 20 |
| Link at 390 | x 79.4, w 231.1, 63 below the button | | x 79.4, w 231.1, 63 below |

- The button stores a bottom padding of 1.25rem and `unset` from md; the columns store a flex column with padding and a background (DECISIONS 0221, 0222).
- **The M79 card colours** (live's title rgb(78, 78, 78), its sentence rgb(84, 85, 91)) aren't explained by this: no stored colour is `unset`, and a colour on live's wrapper is inherited as one on our root is. Left as they are.

**ANNOT-1, the note on "six US cities"** (positions relative to the paragraph):

| | Live | Ours before | Ours now, page and preview |
|---|--:|--:|--:|
| Highlight elements | 1 | 7 at 1280, 9 at 390 | 1 |
| Its pieces at 1280 | 3: w 703.1, 668.9, 363.8 | | the same |
| The words at 1280 | x 458.9, y 35.7, w 111.1 | x 466.9 | x 458.9, y 35.7, w 111.1 |
| The book at 1280 | x 571, on rgb(255, 179, 215) | on white | x 571, on the pink |
| Its pieces at 390 | 5: w 352.9, 344.4, 330.7, 354.9, 199.7 | | the same |
| The words at 390 | x 133.7, y 61, w 100 | | the same |
| The book at 390 | x 234.7, on the pink | on white | the same |

- On the page a press on the words opens the note. In the preview a press starts editing the words, as before.

**STATUS-1, the update status** on both pages: live and ours, page and preview, are the same.
- At 1280: a column, 163.3 × 105.2, the circle at 12, 12, the date at 0, 64 (137.1 × 21) and the cadence at 0, 87, each on one line.
- At 390: a row, 350 × 48, the date at 64, 3.4.
- Ours before was a column only for the first status of an answer page with a banner. The 7 kept answer pages were already right.

**SLIDE-1, the six carousels on the home page** (the row of slides, with each frame given live's height for that slide, since ours can't reach Flourish offline):

| | 1 | 2 | 3 | 4 | 5 | 6 |
|---|--:|--:|--:|--:|--:|--:|
| Live at 1280 | 663.3 | 658.2 | 681.6 | 661.2 | 641.4 | 722 |
| Ours at 1280, page and preview | 664 | 659 | 682 | 662 | 642 | 722 |
| Ours at 1280, only the first drawn | 664 | 576 | 596 | 662 | 642 | 606 |
| Live at 390 | 646.5 | 613.6 | 673.9 | 651.4 | 590.6 | 699.1 |
| Ours at 390 before the slide width | 602.7 | 614.7 | 674.9 | 632.9 | 591.9 | 655.7 |
| Ours at 390, page and preview | 647.7 | 614.7 | 674.9 | 652.7 | 591.9 | 700.7 |

- Ours rounds each frame's height up, hence up to 1.6 px.
- With only the first chart drawn, each row is as tall as the slides that have drawn (DECISIONS 0224). Before, the peer measured 937 against live's 695.3 at 1918.
- Below md our chart slides were 282 wide against live's 260, so their words wrapped onto fewer lines. A carousel of charts now takes live's own sizes.

**SLIDE-2, when charts start.**
- Live's home page sends no chart in its HTML, only Flourish's script. All 20 charts' data is asked for within 6 ms of each other, at 1.15 s (`load` at 0.89 s), and their frames' code from 1.9 s; a usual answer page (Rhode Island's population) asks for its 4 at 1.05 s. So live starts every chart when its script first runs, wherever it is.
- Ours now does too (DECISIONS 0223).

The cost, on first load without scrolling: offline at 1295, other hosts answered from live's copy, 8 s after `load`, one reading each on this machine.

| | Home before | Home after | Answer before | Answer after |
|---|--:|--:|--:|--:|
| Charts started | 0 of 20 | 20 of 20 | 0 of 4 | 4 of 4 |
| Requests to this site | 36 | 36 | 39 | 40 |
| Requests to other hosts | 0 | 20 | 0 | 33 |
| Bytes received | 1.43 MB | 1.78 MB | 0.61 MB | 3.23 MB |
| First contentful paint | 148 ms | 224 ms | 328 ms | 412 ms |
| Load | 215 ms | 294 ms | 366 ms | 462 ms |

- The home page's 20 frames are Flourish's public embed, whose address isn't in live's copy (live draws these with the Live API), so they were refused offline and their bytes aren't counted.
- After 17 s no chart had failed on either page.

**TLINK-1, the table's linked names** on the Wyoming copy, with See all opened:

- "New York", "New Hampshire" and "Washington, DC": the link's box, the last word's box and its underline match live's at 1280 and 390 on the page. In the preview, "New York" at 1280 and "New Hampshire" at 390 match as well.
  - Before, our last word's underline was `none`.
  - The underline is magenta, 1.5 px, offset 20 %, from the font's position, with no skipping, at rest and under the pointer.
- "Connecticut" has an empty last-word span on both sides.
- A name that opens its row has the same link and last word inside it, and takes the same rule.

**The counts (read-only, every published page and fragment):**

- **Stored styles (STORED-2):**
  - 357 component and property pairs, in about 7 s.
  - The layout properties on components with a layout of their own, most stored first:
    - Group: min-height 8,351.
    - RichText: padding-bottom 1,149, display 51.
    - GridItem: min-height 494.
    - Image: overflow 451, width 440, min-width 439, min-height 386.
    - Chart wrapper: padding-bottom 348.
    - Box: display 297, flex-direction 292.
    - LayoutGrid: min-height 273.
    - Spacer: display 247.
    - Table: padding-bottom 98.
    - CardLockup: min-height 81.
    - Columns: display and flex-direction 19 each.
  - 92 blocks store an `unset`, in 24 kinds. Most are from md: GridItem's margin-bottom (14), and RichText's flex-grow, height and width (11 each).
  - Of the blocks storing a flex:
    - Columns: 17 columns, all now the wrapper's; 2 with an `unset` direction, left as stored.
    - Left as stored as before: RichText rows with a box of their own (11), CollapsibleSection (5), LayoutGrid (5), Chart wrapper (3), AutoplayCarousel (2), BigNumberGroup (1).
- **Notes (ANNOT-1):**
  - 512 notes are placed, on 275 pages.
  - 10 on 3 pages are inside a highlight: `/reports/state-of-the-union/standard-of-living`, `…/immigration` and `…/defense`.
  - 206 are inside another mark (a colour, bold or italics).
  - 3 are inside a link and still cut it (NEST-1): `/articles/queer-teens-are-experiencing-worsening-mental-health-according-to-cdc-data`, `/articles/how-many-people-have-long-covid` and `/articles/why-are-us-companies-investing-more-abroad`.
  - 204 notes on 92 pages aren't drawn, before this change and after, because their words aren't in one text of their block:
    - 125 are in another block on the page;
    - 71 are nowhere on the page;
    - 5 run across two texts;
    - 3 differ in spacing, quotes or case.
    - Not looked into further.
- **What waits for the viewport (SLIDE-2):**
  - Nothing that draws a chart.
  - YouTube asks for nothing before play (QUIET-3).
  - The scrolling story's later steps start as their steps come near.
  - Images load lazily.

## v10 — M81: the app laid out by page and by block (2026-12-04)

The reorganization (ORG-1 to ORG-5) and the proof that splitting the stylesheet changed nothing (CSSMOVE-1, CSSMOVE-2). The sample is 30 pages as :4600 served them at 15a5448a, before anything moved: their HTML and the sheet, kept in `apps/usafacts/.data/m81-before` and not in git. DECISIONS 0226 to 0229 have what was built.

### What a browser downloads (ORG-2)

A production build over a copy of the full import (`cms_usafacts_m81`), at 15a5448a and at 3212e929: `bun run islands` and the client manifest.

| | Before | After |
|---|--:|--:|
| The client entry: files, raw / gzip bytes | 7, 85,059 / 32,205 | 7, 85,473 / 32,373 |
| All client script, raw / gzip bytes | 555,824 / 232,812 | 556,238 / 232,980 |
| Islands, chunks | 35, 224 | 35, 224 |
| Client chunks holding a field's help (3 markers) | 0 | 0 |

- The entry grew by 414 bytes (168 gzip), and that is exactly the 35 islands' module paths: in their new folders they are 414 characters longer in all. No module, field or line of code was added. Each page's own script on load grew by the same 168 bytes, in the same number of files.
- The seven pages' HTML is the same length as before, and their island data and the data held once beside it are unchanged.
- The home page hydrated 206 elements before and 207 after. The tree before the move, built again in a worktree, also hydrates 207 today, so the difference doesn't come from the move.

### CSSMOVE-1 (a): the cut

| | |
|---|--:|
| Stylesheets that held more than one component's rules | 21 |
| Pieces they were cut into | 154 |
| The joined sheet, before and after the cut | the same, byte for byte (367,096 characters, 2,413 rules) |

### CSSMOVE-1 (b): the join

Each component's pieces are now one sheet, and css.ts joins the sheets by group. The order check compares the sheet as served before the join with the sheet after it. Two rules were split before the join, and the check confirmed each split changed no order: the answer grid's padding now sets only `padding-block`, because the layout's own `padding-inline` already won wherever both applied, and two selector lists in the guide page's sheet became one rule per selector.

How many pairs the check named, as it learned more about which selectors can style one element. The blocks and the pages are ordered by where their first rule stood in the old sheet; ordering them by path instead gave more pairs at each step (547 against 202 at the fourth).

| What the check reads | Pairs named |
|---|--:|
| The property, the specificity and the media (the spec's test), and the class sets seen together on one element in the 30 samples | 1,055 |
| … and each selector's matches in the samples | 611 |
| … and each matched element's tag and classes | 359 |
| … and the classes on its ancestors | 202 |
| … and its parent for a child combinator, and two rules that set the same value don't depend on their order; the peer's order of groups with motion and the icons last | 107 |
| … with the dialog after the blocks | 104 |

At the commit: 2,415 rules, each found once, none lost or added; 2,233 moved; 72,654 pairs that changed order set a property in common; 104 could conflict, and each is listed with its reason. The check takes 314 ms.

| Why a named pair can't conflict | Pairs |
|---|--:|
| The page is drawn in code (search, a topic listing, a tag index) and never holds that block | 72 |
| The chart's description holds rich text only, never a block | 13 |
| A child of the article's body is a block's outer element; the other rule styles an element inside its block | 8 |
| The byline is in the article's header, which holds no block | 7 |
| Each needs a different element to have focus | 2 |
| A carousel's controls come after its track (Carousel) or before it (Arrow Carousel), never both | 1 |
| The agency list on the sources isn't a dropdown list | 1 |

### CSSMOVE-2: whose a rule is

`bun run css-owners` reads the classes each component's views write and lists every rule in the 93 block sheets that isn't the block's.

| How the check read "the block's own" | Selectors listed |
|---|--:|
| A selector names any class that isn't the block's | 140 |
| … but a class several components write is shared, and one no view writes comes from a package the block draws (rich text, notes) | 61 |
| … and a rule is the sheet's of the component its selector starts from | 31 |

30 of the 31 moved to the sheet of the block or page type they start from or name; one stays, with its reason. The order check on that move: 2,418 rules, none lost or added (the step list split in place in the sheet before), 1,307 pairs that changed order set a property in common, and 1 could conflict, listed with its reason (a quiz question never holds a page card's title).

### CSSMOVE-1 (c): every element's computed style

Each kept page was drawn twice in headless Chromium, once with the sheet before M81 and once with the sheet at 2789f82a. JavaScript was off and every request refused, so both drew with the same fallback faces. Every animation was paused at its start before reading.

| | |
|---|--:|
| Pages, widths | 30, at 1280 and 390 |
| Elements read | 45,952 a width (91,904) |
| Read on each | every computed property of the element, of its ::before and ::after when they're drawn, and of its ::marker on a list item |
| Differences | 0 |
| Its cost on 3 pages first | 158 s and 350 MB, reading every pseudo-element whole; 19 s and 285 MB reading only those drawn, both widths at once |
| All 30 pages | 145 s, at most 583 MB |

Without pausing, one element differed: the headline rotation's ring, whose 3-second animation was read at different moments. The old sheet against itself differed in the same way. States such as :hover and :focus aren't drawn here; the order check covers their rules.

### The sample's HTML (ORG-5)

The 30 pages' HTML, ids that differ by run aside, was the same as before at every commit that moved a file. The first request after a module changes can stream its async parts at another moment, so the comparison runs after one warm-up request.

## v10 — M82: the dev server's dependencies (2026-12-04)

OPTDEP-1. DECISIONS 0230 has what was built. All runs below are on invented content (the charts spec's answer page, or the tests' own), on databases and dependency caches of their own; none touched :4600's.

### The cause, on a cold cache

A dev server of usafacts on an empty cache, `DEBUG=vite:deps`, then the chart page (its chart drawn as with the key, other hosts answered by stand-ins), the editor and its preview. At d7706823:

- The scan's only entry was the editor package's client entry, and it found nothing ("Scan completed: no dependencies found").
- Every start optimized again three times, in this order or close to it: `lucide` and `@floating-ui/dom` (the editor), `@flourish/live-api` (the chart island), and five `@tiptap/*` modules (the editor's rich text). Seven starts: the pages one after another, then all at once, once and four times each. The same three rounds every time.
- No 504 reached the browser in these seven. A 504 needs a page to ask for a dependency under a hash a later round has replaced, which these timings didn't produce. The charts spec met it in five of M81's `check` runs, with the same late finds in its server's log.

Why the scan missed each:

| Dependency | Imported by | Missed because |
|---|---|---|
| `@flourish/live-api` | the chart island, dynamically | the island is behind a virtual module; and read directly, the scan dropped the import as unreachable, after `if (!root \|\| !box) return`, where `root` is set by `ref={root}`, which only Solid's compiler makes an assignment |
| `lucide`, `@floating-ui/dom` | `@cms/ui` | the editor's entry is virtual; and `@cms/ui` is in the Solid plugin's exclude list, which the scan doesn't read past |
| `@tiptap/*` | `@cms/richtext` through the editor | the editor's entry is virtual |

### After

- The scan finds ten at the start: `@floating-ui/dom`, `@flourish/live-api`, `@solidjs/web`, five `@tiptap/*`, `lucide` and `solid-js`. No round after it, with the pages one after another or four at once.
- Timings as read (not compared further): listening after about 1.0 s both before and after; the editor and its preview ready at 3.9 to 5.0 s from the start.
- The 500 "Couldn't load this page" on a first request, seen after M81's restart of :4600: not seen in any cold start here. The home page asked as the server came up answered 404 (the charts fixture has no home page) and the tests' pages 200. Not chased.

### A build is unchanged

Production builds at d7706823 and with the fix, each in a run directory of its own: usafacts' 2,008 files and the reference app's 241 are the same, except Solid's `buildId` in four files (the server functions' manifests and the two server bundles). Two builds of the same tree differ in the same four.

### The test (GUARD-2)

`scripts/dev-deps.test.ts` in usafacts and in the reference app: an empty cache of its own (`.vite-<run>_optdep`), a database of its own, reset and dropped after, the scheduler off. On d7706823's `vite.ts` both fail, naming what was optimized late: usafacts' "@flourish/live-api, @floating-ui/dom, lucide" and then the five `@tiptap/*`; the reference app's "lucide, @floating-ui/dom" and the five `@tiptap/*`.

| | Time | Peak (bun, the dev server and Chromium) |
|---|--:|--:|
| usafacts | 4.4 s | 1,584 MB |
| reference | 4.2 s | 1,488 MB |
| `check` with both, and both apps' browser tests | 2m59s | 2,564 MB (limit 4,500) |

Cheap enough for `check`: they run with each app's unit tests.

## v10 — M83: chart descriptions with no text (2026-12-04)

DESC-1. DECISIONS 0231 has what was built. The counts are from cms_usafacts, read only, and from :4600.

### The counts

- Published, with fragments: 12 Chart wrappers on 9 pages (six report pages, three articles) have a description of one empty paragraph; two of them have their own link text. No Interactive chart wrapper holds a description at all. Of every rich text value in a published block, the only others with nodes and no text are 2 Rich Text bodies.
- On :4600, the nine pages drew 16 description links and 16 dialogs, before the fix and after it: it answered them from its page cache. Once it restarts or its cache is cleared, 4 links and 4 dialogs should be left. The stored values are unchanged; they change with a re-import.

### The other blocks that show or hide by a rich text, beside live

Read in our views and in live's components. Live passes Builder's HTML string, so its `value &&` is true for `<p><br/></p>`, and a blank value is drawn.

| Block | Ours | Live | Mended |
|---|---|---|---|
| Chart wrapper, Interactive chart wrapper: description | had a node | hides when the plain text is empty | yes, `holdsText` |
| Quiz: success and error messages | read the text | `isRichTextEmpty` hides | same helper now, no change |
| Article byline | read the text | not compared | same helper now, no change |
| Geo-relevant related content: a card's cadence | has a node | trims the HTML string: a blank one is drawn | no |
| Featured video: description; Trust module: description, a card's body; Media mention card: quote; Button card, Basic card, How we can help: description; Related pages by category: headline, subheading; the header's newsletter text | is there | the HTML string is there | no |
| Accordion list: an item's content | an item is drawn with a title or content | an item missing its title or content isn't drawn (a warning in Builder's editor) | no: not a rich-text check, and no published item lacks either |

None of the unmended fields holds a blank value on a published page today.

## v10 — M84: every page loads the client script (2026-12-04)

TYPED-1, TYPED-2. DECISIONS 0232 has what was built. `bun run client-entry <label>` in apps/usafacts, through the guard: a production build over a copy of the full import (`cms_usafacts_m84`, copied with pg_dump), "before" at 8fb29517 and "after" at f4a5c56d. 77 to 79 s each, at most 1.7 GB.

### Pages that send no client script

From a sample, not a read of every page (GUARD-2): each published page type's pages in a fixed order (by a hash of the entry's id), every page of a type with 300 or fewer, else 300; each page asked of the server and its HTML read for the client entry. The estimate weights each type's share by its published count. Code pages (search, a topic's listing, the sign-up page) aren't in the sample; the two looked at below sent none before either.

| Type | Published | Sampled | No client script, before | After |
|---|--:|--:|--:|--:|
| answer-page | 36147 | 300 | 0 | 0 |
| article-page | 684 | 300 | 24 | 0 |
| basic-page | 102 | 102 | 25 | 0 |
| explanser-page | 355 | 300 | 0 | 0 |
| guide-page | 5 | 5 | 0 | 0 |
| snapshot-guide-page | 1 | 1 | 0 | 0 |
| tag-index-page | 5 | 5 | 5 | 0 |

About 85 of 37299 before (25 basic pages and 5 tag indexes counted whole; articles 24 of 300, about 55 of 684), none after.

### What a page sends

A page of each kind, the same each time. HTML as brotli would send it. A visit counts what the browser fetched from this origin over the network, text as brotli would send it, with an empty cache: first, and as the page after the home page (the home page after an answer). Each cell is before / after; sizes in kB.

| Page | Client script | HTML | First visit: requests | kB | of it script | After the home page: requests | kB |
|---|---|--:|--:|--:|--:|--:|--:|
| Home | yes / yes | 31.5 / 30.9 | 61 / 64 | 453.7 / 455.1 | 82.0 / 84.0 | 36 / 36 | 152.7 / 152.1 |
| An answer (Rhode Island, unemployment) | yes / yes | 52.9 / 52.4 | 34 / 37 | 378.0 / 379.5 | 72.5 / 74.5 | 9 / 9 | 77.0 / 76.5 |
| An explainer with a picker | yes / yes | 33.8 / 33.4 | 34 / 37 | 370.1 / 371.7 | 72.5 / 74.5 | 7 / 7 | 59.2 / 58.8 |
| An article | yes / yes | 21.5 / 20.8 | 34 / 37 | 316.4 / 317.5 | 42.1 / 43.9 | 9 / 9 | 101.5 / 100.8 |
| A viz lab article with a grey banner | yes / yes | 23.3 / 22.5 | 36 / 39 | 320.0 / 321.1 | 43.6 / 45.3 | 8 / 8 | 38.5 / 37.8 |
| A report (basic page) | yes / yes | 20.9 / 20.4 | 27 / 30 | 292.4 / 293.6 | 39.4 / 41.2 | 5 / 5 | 28.7 / 28.2 |
| A guide | yes / yes | 18.5 / 18.0 | 29 / 32 | 457.0 / 458.5 | 71.6 / 73.6 | 6 / 6 | 213.7 / 213.2 |
| A tag index | no / yes | 13.5 / 13.3 | 5 / 15 | 153.5 / 184.1 | 0.0 / 30.7 | 2 / 2 | 16.9 / 16.8 |
| Guides and reports | no / yes | 15.0 / 14.9 | 13 / 23 | 652.0 / 682.7 | 0.0 / 30.7 | 10 / 10 | 515.4 / 515.4 |
| Sign-up | yes / yes | 27.9 / 27.4 | 23 / 26 | 247.2 / 248.5 | 40.2 / 42.0 | 4 / 4 | 35.3 / 34.8 |
| Not found | no / yes | 12.8 / 12.7 | 4 / 14 | 149.4 / 180.0 | 0.0 / 30.7 | 1 / 1 | 12.8 / 12.7 |

- A page that sent no script (a tag index, Guides and reports, not found) now fetches 10 more files, all of them script, 30.7 kB. Once the site's script is cached, a later page fetches nothing more.
- A page that had islands fetches 3 more files, 1.7 to 2.0 kB more script, and 1.1 to 1.6 kB more in all: its HTML is 0.4 to 0.8 kB smaller without the inline scripts, with the islands' data added.

## v10 — M85: editing a text in the preview (2026-12-04)

PROSE-6, SAME-5, RING-1, RING-2. DECISIONS 0233 has what was built.

### Empty headings on live

Each of the 132 kept copies of live's pages, replayed at 1280 wide: every heading with no text, its own height and margins, and how far what follows it moves when it is taken out.

- 15 empty headings in rich text, on 9 pages (/claude-connector 4, /mcp 3, and /me, /iskme, /analyst-notes, /crash-course/campaign-funding, /ca, /government-spending, /research-and-initiatives/reports/america-in-facts-2025 one each): each 0 high, margins 0, and nothing moves. None held white space or a line break.
- One more, on /answers/inflation-calculator, is the calculator's own markup in a column with a gap (it moves what follows by 48 px); it isn't stored text.

What live does with each kind, put into its own text on three kept pages (two articles, /claude-connector), mid-text and at the end:

| Heading | Where headings have no margins (basic pages) | In an article's text (margins 80 / 32 px) |
|---|---|---|
| Empty, or an empty styled mark | No room | 0 high; 48 px mid-text by its margins, none at the end |
| A space, a non-breaking space or a line break | A line: 48 px (h2), 36 px (h3) | A line and its margins: 128 px (h2), 116 px (h3) |

### Counts, on a copy of the full import

Published entries, counted with a strict jsonpath (a lax one, `$.**`, reaches each heading twice: 262 is these 131 twice).

| | Before | After the import's change |
|---|--:|--:|
| Headings with nothing in them, on pages | 131 on 76 pages (101 on 52 answers, 18 on 12 basic pages, 10 on 10 articles, 2 on 2 explainers) | 0 |
| In a fragment drawn on /claude-connector, /mcp and others | 3 | 0 |
| Holding only a line break | 1 (/research-and-initiatives/reports/america-in-facts) | 0; it is an empty heading, a line, the one left in the count |
| Holding only white space (kept) | 2 on 2 pages | 2 |

Drawn by a production build over the copy before the change (cms_usafacts_m85b), the 77 pages that hold one draw 140 empty headings: 139 take no room, the same as live's rule above gives them. The other, the last block of /articles/right-to-carry-gun-laws-explained's text, takes 48 px of its own box by its 80 px top margin, where live gives an empty heading at the end of a text none.

### Heights before and after

35 of the 76 pages (every basic page, article and explainer, 10 answers chosen by a hash of their path, and /mcp for the fragment), at 1280 wide with requests to other hosts refused, by the same build, before and after the copy was loaded with the change: 34 are the same height. /articles/right-to-carry-gun-laws-explained is 80 px shorter (5,506 to 5,426), for the heading above. An earlier run that also left out headings holding only white space made /explainers/what-is-the-wic-program 48 px shorter too: its non-breaking space heading draws a line, as on live, so those are kept.

### What the editor gave room that the page didn't

Before 7088ec54, measured by SAME-5's reference test (every element of the text's box before and after the click):

- an empty paragraph (in the reference app; usafacts' own rule already gave one a line), an empty heading, an empty list item and an empty quote: 0 high on the page, a line while edited;
- a paragraph ending in a line break: one line on the page, two while edited;
- a code block ending in a newline: the same, one more line while edited.

All are the same now. Tables, images and embedded blocks weren't seen to differ: a table's cell holds inline text in both, and the others aren't textblocks.

### Blocks that draw past their box (RING-2)

From the usafacts stylesheets: an element inside a block given a negative margin, or placed outside it.

- Mended by the outline's rule (the element is directly inside the block's root): the Dropdown list's items (20 px each side), the Table's tabs (XS, 20 px, each side, and base-M up), the Geo related content's tabs (20 px each side), the location picker card's card (dXL each side, from lg), and an Answer card's box in a guide section (L each side, from lg).
- Not mended (deeper inside, or out of the flow): the Interactive chart wrapper's body and pages (inside its inner box; 20 px each side), the Video series' grid and carousel when drawn inline (XXS each side), the newsletter's fill trigger row (inside its button; 20 px each side from md), the Dot carousel's arrows (placed outside, from lg) and its track (reaching to the page's edge), the Video player CTA's image (base-L above its button), and links' focus room in rich text, tables, sources and the photo banner (base-M; only a focus ring is drawn there).
- Not past their box: those whose root takes the margin (the Chart wrapper, the Arrow carousel, the Highlight quote, the Quiz, the article cards' carousel), and the Basic header's image and Video series' grid inside a full-width section.

### The Dropdown list's outline

In the usafacts fixture (text-editing.spec), the list's and its items' boxes are the same before and after the block is selected, and the outline encloses each item. Without the rule, 2 of 2 items fell outside it.

## v10 — M86: the live site's traffic on a production build (2026-12-05)

PEAK-1 to PEAK-4. DECISIONS 0234 has how the replay is built. The tool is `apps/usafacts/scripts/measuring/load-replay.ts` ("cms-guard load <part>"), with its catalog and schedule in `load-profile.ts` and its sender in `load-send.ts`. The profile (`apps/usafacts/.data/load-profile/`) is outside git; so are the runs' files (`.data/load-runs/`).

### How it was run

- A production build in `dist/e2e-load`, on a scratch copy of cms_usafacts (cms_usafacts_m86, made by pg_dump in 26 s and dropped at the end), port 4658. Scheduler off, no purge targets, every remote host behind the stand-in (CMS_REMOTE_STANDIN): 92 chart addresses whose data isn't kept were asked of the stand-in, and no host was asked. Charts with kept data read them from the app's folder, read only.
- The catalog is the copy's 37,298 published pages, by the profile's page types (table below). In each type, the pages are put in a seeded random order and weighted by rank so the profile's top-N shares hold at each band's end; county pages take the histogram of daily requests instead (the README's advice). The profile names no pages, so which page is popular is chance; how popular the most popular ones are is the profile's.
- Each 200 brings its type's missing-slash requests (the profile's `slashless_301_per_200`) and 0.03 requests to addresses that don't exist: 1.451 documents for every 200 on the steady mix. Our pages' addresses have no trailing slash where live's have one, so the replay sends the other form, with a slash, and this server answers it with a 301 itself (on live, nginx does). Requests blocked at the edge, the image optimizer, icons, API routes and feeds are left out.
- Arrivals are a Poisson process at each stretch's rate, sent from a process of their own (`load-send.ts`) on time whatever the answers are doing, timed to the answer's last byte, with a 20 s limit. The sender kept to its schedule: at most 22 ms late at p99 in any run, at most 0.15 cores and 145 MB.
- Cold is a new process with an empty page cache, as after a deploy; warm is the same process straight after. To fit the set in about 45 minutes, the newsletter's and election night's warm runs are their peak minute only.
- The page cache is 64 MB (the default) except in the second ramp, at 256 MB. Server CPU is the process's time (`ps`), so 1.0 is one core; Postgres's is its container's cgroup time, and its connections are those open on the copy, sampled every second.
- GUARD-2: the 30-second slice of the steady mix came first: 203 requests, 41 s with the build, at most 681 MB under the guard. Then 12 runs, each through the guard writing `.data/progress.json`: 44m42s of running in all, the longest 7m27s, at most 1,643 MB (the 256 MB ramp). Nothing else heavy ran beside them; :4600 was down throughout.

Machine: Apple M3, 8 cores, 16 GB; Postgres 17 in Docker (8 CPUs, 7.8 GB). One server process: Bun runs a page's drawing on one thread, and no run took it past 1.11 cores.

### By page type

Each type alone, 90 pages at 6 a second, with the page cache off so every page is drawn, after a 10-second warm-up. Per page drawn: the server's CPU, the time Postgres spent running statements for it, Postgres's CPU, and its transactions. The spec asked for these from the ramp's lower steps; the steps mix the types, and a process's CPU can't be split by type, so each type got a run of its own at about the lowest step's rate.

| Page type | Pages in the copy | Share of live's 200s | Server CPU, ms | Statement time, ms | Postgres CPU, ms | Transactions | Latency p50 / p95, ms |
|---|--:|--:|--:|--:|--:|--:|--:|
| County answers | 31,502 | 36.1% | 76 | 63 | 80 | 2.3 | 157 / 259 |
| Articles | 684 | 20.0% | 30 | 17 | 37 | 2.5 | 54 / 74 |
| State answers | 2,328 | 12.9% | 35 | 27 | 48 | 2.3 | 63 / 167 |
| Hubs and other pages | 59 | 7.1% | 27 | 10 | 33 | 2.4 | 41 / 80 |
| Metro answers | 1,672 | 5.5% | 66 | 54 | 69 | 2.4 | 149 / 288 |
| National answers | 97 | 5.2% | 37 | 32 | 50 | 2.4 | 69 / 160 |
| Home | 1 | 4.9% | 34 | 21 | 33 | 2.4 | 52 / 72 |
| Explainers | 355 | 2.5% | 33 | 13 | 50 | 2.4 | 70 / 101 |
| Longform (reports, guides, crash course, just the facts) | 47 | 2.3% | 33 | 9 | 28 | 2.4 | 44 / 72 |
| Other answers (countries, school districts, territories) | 548 | 1.8% | 34 | 30 | 44 | 2.4 | 65 / 117 |
| Sign-up pages | 5 | 1.7% | 17 | 8 | 22 | 2.4 | 23 / 68 |

Weighted by live's mix, a page drawn costs about 50 ms of the server's CPU and 56 ms of Postgres's. County and metro answers cost twice the rest on both sides, and are 42% of the mix. Postgres does as much work per page as the server.

### The ramp: what one process takes

The steady mix, 30 s a step on one process, from 10 documents a second (every kind, not only the 200s), doubling, until p95 passed 1 s. Latency in ms; server and Postgres in cores.

64 MB page cache:

| Documents/s | Failed | p50 / p95 / p99 / max | Hits | Server | Server peak MB | Postgres | Connections |
|--:|--:|--:|--:|--:|--:|--:|--:|
| 10 | 0.0% | 56 / 220 / 272 / 298 | 10% | 0.35 | 759 | 0.35 | 8 |
| 20 | 0.0% | 44 / 193 / 283 / 349 | 15% | 0.49 | 863 | 0.57 | 10 |
| 40 | 0.0% | 66 / 261 / 403 / 556 | 16% | 0.73 | 898 | 0.95 | 13 |
| 80 | 0.0% | 2,033 / 6,936 / 7,763 / 9,176 | 15% | 1.09 | 1,176 | 1.77 | 16 |

256 MB page cache:

| Documents/s | Failed | p50 / p95 / p99 / max | Hits | Server | Server peak MB | Postgres | Connections |
|--:|--:|--:|--:|--:|--:|--:|--:|
| 10 | 0.0% | 51 / 188 / 246 / 277 | 10% | 0.33 | 812 | 0.34 | 8 |
| 20 | 0.0% | 40 / 187 / 220 / 262 | 22% | 0.46 | 1,164 | 0.53 | 10 |
| 40 | 0.0% | 63 / 272 / 438 / 583 | 26% | 0.71 | 1,493 | 0.9 | 12 |
| 80 | 72.0% | 843 / 1,917 / 2,344 / 3,545 | 30% | 1.11 | 1,572 | 1.82 | 16 |

- One process carries 40 documents a second of the steady mix with p95 at 261 ms, and not 80: there its one thread is full (1.09 cores) and p95 is 6.9 s. The knee is between, at about 55.
- The steady mix gives about 41 documents a second per core of server CPU, warm and below the knee (41.4 in steady state at 3x, 41.7 in the busy minute at 1x; 54 in the ramp's 40 step).
- **What memory buys:** 256 MB of page cache takes the hits from 15% to 22% at 20 a second and from 16% to 26% at 40, saves little CPU (0.71 cores against 0.73 at 40), and costs 300 to 600 MB more of the process's memory. At 80 a second the process passed the tool's 1,500 MB ceiling and the run was stopped there; the 72% counted as failed are the requests not sent or not answered when it stopped. The county pages are what misses: 31,502 pages of about 125 kB don't fit in either.

### By scenario

Rates are of every document; the 200s are 1 in 1.451 of them on the steady mix. Statuses are 200 / 301 / 404 / no answer within 20 s. Latency in ms.

| Scenario | Rate | Run | Sent | Per s | Statuses | p50 / p95 / p99 / max | Hits | Server cores | Server peak MB | Postgres cores | Connections |
|---|---|---|--:|--:|---|--:|--:|--:|--:|--:|--:|
| Steady | 1x | cold | 398 | 6.6 | 280 / 111 / 7 / 0 | 40 / 237 / 274 / 345 | 15% | 0.26 | 673 | 0.25 | 6 |
| Steady | 1x | warm | 390 | 6.5 | 260 / 119 / 11 / 0 | 47 / 236 / 298 / 429 | 14% | 0.27 | 721 | 0.26 | 7 |
| Steady | 3x | cold | 1,153 | 19.2 | 812 / 318 / 23 / 0 | 44 / 241 / 362 / 492 | 15% | 0.53 | 802 | 0.54 | 11 |
| Steady | 3x | warm | 1,218 | 20.3 | 856 / 340 / 22 / 0 | 39 / 197 / 278 / 590 | 14% | 0.49 | 913 | 0.59 | 11 |
| Busy minute | 1x | cold | 1,131 | 18.9 | 797 / 311 / 23 / 0 | 45 / 247 / 370 / 628 | 15% | 0.53 | 924 | 0.54 | 13 |
| Busy minute | 1x | warm | 1,198 | 20 | 842 / 334 / 22 / 0 | 38 / 199 / 256 / 424 | 14% | 0.48 | 934 | 0.56 | 13 |
| Busy minute | 3x | cold | 3,407 | 56.8 | 2,390 / 957 / 60 / 0 | 361 / 2,031 / 2,897 / 4,228 | 14% | 1.07 | 1,023 | 1.65 | 16 |
| Busy minute | 3x | warm | 3,480 | 58 | 2,433 / 972 / 75 / 0 | 238 / 723 / 973 / 1,455 | 14% | 1.01 | 1,027 | 1.76 | 16 |
| Newsletter | 1x | cold | 15,233 | 42.3 | 11,139 / 3,796 / 298 / 0 | 11 / 199 / 304 / 687 | 71% | 0.41 | 963 | 0.48 | 16 |
| Newsletter | 1x | warm | 6,878 | 114.6 | 5,040 / 1,701 / 137 / 0 | 40 / 256 / 415 / 865 | 70% | 0.79 | 1,050 | 1.14 | 16 |
| Newsletter | 3x | cold | 45,737 | 127 | 28,413 / 8,922 / 401 / 8,001 | 13,800 / 20,000 / 20,000 / 20,067 | 83% | 0.86 | 1,378 | 1.27 | 16 |
| Newsletter | 3x | warm | 20,672 | 344.5 | 12,316 / 3,789 / 143 / 4,424 | 18,021 / 20,000 / 20,001 / 20,049 | 87% | 1.11 | 1,307 | 1.98 | 16 |
| Election night | 1x | cold | 12,643 | 35.1 | 8,706 / 3,657 / 280 / 0 | 4 / 172 / 225 / 475 | 65% | 0.41 | 854 | 0.44 | 16 |
| Election night | 1x | warm | 3,373 | 56.2 | 2,365 / 946 / 62 / 0 | 7 / 161 / 225 / 342 | 68% | 0.53 | 884 | 0.59 | 16 |
| Election night | 3x | cold | 37,566 | 104.4 | 26,110 / 10,663 / 793 / 0 | 57 / 1,673 / 4,469 / 8,508 | 66% | 0.79 | 1,141 | 1.12 | 16 |
| Election night | 3x | warm | 10,169 | 169.5 | 7,086 / 2,883 / 200 / 0 | 463 / 3,594 / 4,841 / 8,217 | 66% | 1.1 | 1,224 | 1.81 | 16 |

- At 1x every scenario is carried by one process with p95 under 260 ms and nothing failed. The newsletter's peak minute (115 documents a second) and election night's (56) are carried because two thirds of their pages are a few addresses, which the page cache answers in a few ms.
- At 3x, steady state is carried (p95 241 ms). The busy minute (57 a second) is at the knee: p95 2.0 s cold and 0.7 s warm. Election night's peak (170 a second) gives p95 3.6 s. The newsletter's peak (345 a second) is past what one process can take: 17% of the six minutes and 21% of the peak minute got no answer within 20 s, and the median wait was 14 to 18 s although 83 to 87% of the pages answered were cache hits.
- No run had a 5xx or a line the server logged as an error.

### Start and the first pages

Three new processes, each with the 64 MB cache: from spawn to the first answer (the home page, which it draws) 395 to 416 ms, holding 138 to 140 MB. Then the first county answer 171 to 197 ms, an article 29 to 39 ms, the same county page again 0.6, 0.6, 0.7 ms (from the cache), and another county answer 144 to 188 ms. A new process is ready in under half a second and draws its first pages at the speed of later ones, so scaling to zero costs the container's own start, which this measure can't see.

### Faults found under load (written down, not fixed)

- **No limit on work in hand.** When pages arrive faster than the one thread draws them, the server takes every request and starts it, and every answer waits behind the drawing, the page cache's hits too: at 3x the newsletter, 87% of the answered pages were hits and the median answer took 18 s. Nothing answers 503 to shed load or tells a load balancer the process is full. The cause is the design (one thread draws and answers), so the fix is a limit on pages drawn at once with a quick 503 past it, plus a readiness check that says so.
- **Memory under load.** A process holds 138 MB idle, 510 to 565 MB after a few hundred pages drawn at 6 a second with the cache off, 670 to 930 MB under the 1x scenarios, and 1.0 to 1.4 GB when past its knee, with the 64 MB cache. It isn't a leak: it falls back when the load does (steady state's cold run peaked at 673 MB and ended at 358), and the cache-off runs held between 508 and 565 MB for three minutes. It is the drawing's garbage, the in-flight pages, and the heap's headroom. The cache's own count is right (two bytes a character); a 256 MB cache adds 300 to 600 MB because the heap keeps headroom over what it holds. A 1 GiB container under load would be killed.
- **Tracking parameters don't split the cache.** In the newsletter's warm peak at 1x, pages asked with a tracking query (utm, kx, the forward link's c, k, st, m, r) were hits 87% of the time, the same as those without. The cache key holds only the parameters a page's queries read.
- **Not a fault, but a cost:** Postgres's CPU per page drawn is as large as the server's (above), from READ-1's statement: 2.3 to 2.5 transactions a page, 8 to 63 ms of statement time.

### What it comes to

Replicas of 0.5 vCPU and 1 GiB, kept under 70% CPU, so 0.35 cores each; 3x the profile's rates with no CDN; documents per core as measured warm below the knee: 41 for the steady mix, 145 for the newsletter's peak minute, 86 for election night's sustained hours and 106 for its peak minute. The last column assumes an Azure vCPU does half the work of an M3 core, which is a guess (below).

| At 3x | Documents/s | Server cores, measured here | Replicas (0.35 cores each) | If a vCPU does half an M3 core's work | Postgres cores, measured here |
|---|--:|--:|--:|--:|--:|
| Steady state | 19.5 | 0.48 | 2 | 3 | 0.6 |
| Busy minute | 57.5 | 1.40 | 4 | 8 | 1.7 |
| Newsletter, peak minute | 344 | 2.37 | 7 | 14 | 3.4 |
| Election night, sustained | 90.5 | 1.05 | 3 | 6 | 1.2 |
| Election night, peak minute | 168.5 | 1.59 | 5 | 9 | 1.8 |

- **Memory, not CPU, is what 1 GiB decides.** At 0.35 cores of load a process held about 700 to 900 MB here, with the 64 MB cache; an overloaded one held 1.0 to 1.4 GB. 1 GiB leaves little room and none past the knee; 2 GiB per replica, or a smaller cache and the limit on work in hand above, would. Every replica has its own page cache, so the hits stay as measured only while each one sees the hot pages, which in the newsletter and on election night it does.
- **The database.** Postgres's cores scale with pages drawn, about 35 to 48 ms of its CPU each on the mixes run. B1ms (1 vCore) carries steady state (0.25 cores at 1x, 0.6 at 3x) and none of the peaks at 3x. B2s (2 vCores) carries steady state and election night's sustained hours at 3x, is at its edge for the busy minute (1.7) and election night's peak minute (1.8), and can't carry the newsletter's peak minute at 3x (3.4). Both are burstable, holding their full vCores only while credits last, and the copy is 937 MB, which fits in B2s's memory (4 GiB) more easily than in B1ms's (2 GiB). With no CDN, 3x the newsletter needs 4 vCores of the general-purpose tier, or a cheaper read per page. Each process opens at most 15 connections (a pool of 10 and one of 5 for pages); 7 to 14 replicas could open 105 to 210. Azure's default max_connections for B1ms is 50, so with it a pooler or a smaller pool per replica is needed; the chosen tier's limit is to be checked against replicas × 15.
- **READ-4's network cost.** A page drawn makes READ-1's two steps (2.3 to 2.5 transactions by type). With 1 ms a step (a database in the same zone) that adds 2 to 3 ms to a page drawn; with 5 ms, 12 ms, against a median of 23 to 157 ms by type. It adds no CPU on either side. It holds a connection longer: at 40 pages drawn a second, 12 ms more is half a connection more in use on average, well inside the pool.
- **What a local measure can't show.** An Azure vCPU isn't an M3 core: single-thread speed decides here, since one process draws on one thread, and a server vCPU is usually slower at that by an amount this machine can't tell. A container's 0.5 vCPU is a quota over 100 ms periods, not half a core: a county page that takes 76 ms of CPU waits through throttled periods, so its latency at 0.5 vCPU is at least double what is measured here even when the replica isn't busy. Postgres ran on the same machine and the same cores as the server, with no network between them or in front, no TLS, and no load balancer. The container's memory limit kills where macOS would page. The remote charts' data was answered by the stand-in, so the 92 charts whose data isn't kept drew without it, and a production server would fetch it from their host on first draw, waiting up to 1.5 s a page.

## v10 — M87: a server that takes only what it can draw (2026-12-05)

ADMIT-1 to ADMIT-4. DECISIONS 0235 has the design and the defaults. The limit is `packages/host/src/admit.ts`, applied in `render.tsx`; the reference app's `e2e/admit.prod.spec.ts` tests it on a production server with small bounds and pages slowed by waiting. The runs below are M86's tool (`load-replay.ts`), now with the draw limit's flags and a probe that asks what needs no drawing beside the load, through the guard on a scratch copy (cms_usafacts_m87, dropped at the end), the same machine and set-up as M86's.

### Calibration: the limit against the rate and the waits

30 s at 80 documents a second of the steady mix, past M86's knee, after a 10-second warm-up at 20, on a new process for each limit; a queue of 32 and 1 s waited at most. "What needs no drawing" is the probe: the liveness check, a static file, a page held, a missing slash and a stored redirect, one every 250 ms in turn; the range is from the fastest kind to the slowest.

| Limit | Drawn/s | Refused (503) | 200s p95, ms | What needs no drawing, p50, ms | Its p95, ms | Server peak MB |
|--:|--:|--:|--:|--:|--:|--:|
| 2 | 22.1 | 30.0% | 1,206 | 2 to 53 | 50 to 113 | 977 |
| 4 | 28.8 | 20.8% | 1,280 | 44 to 76 | 120 to 227 | 917 |
| 8 | 31.4 | 17.5% | 1,437 | 103 to 201 | 293 to 404 | 956 |
| 16 | 34.3 | 13.4% | 1,794 | 158 to 569 | 305 to 1,059 | 1,005 |
| none (M86, the ramp's 80 step) | 37.5 | none; p95 of every answer 6,936 ms | — | waited behind every draw | | 1,176 |

- One thread draws and answers. A county page holds it for about 78 ms reading and 41 ms drawing (83 at most), so whatever needs no drawing waits for the draw in hand to give the thread back, and the more pages drawn at once, the longer: 2 to 53 ms at the median with 2 drawn, 158 to 569 with 16. Even at 4.5 draws a second (M86's 30-second slice) these answers were 1 to 5 ms at the median and 60 to 100 at p95.
- The rate rises with the limit (22 to 34 a second) and the waits rise faster. Limit 4 keeps 85% of M86's top rate with those waits at 44 to 76 ms (p95 120 to 227); limit 8 keeps 92% at 103 to 201 (p95 293 to 404).
- Most refusals were pages that waited the whole second, not a full queue, so the wait bound decides how long a reader waits for a 200: 1 s waited gave a p95 of 1.2 to 1.8 s.
- The defaults taken: limit 4, a queue of 16, 500 ms waited (DECISIONS 0235).

### ADMIT-4: the replay with the defaults, beside M86

The same cases as M86's, at 64 MB of page cache. Latency of every answer in ms. "No answer" is none within 20 s.

| Case | Run | Documents/s | Refused (503) | No answer | p50 / p95 / max | Drawn/s | Server peak MB | Postgres cores |
|---|---|--:|---|--:|--:|--:|--:|--:|
| Ramp, 40 a second | M86 | 39.3 | — | 0.0% | 66 / 261 / 556 | 22.9 | 898 | 0.95 |
| | M87 | 39.3 | 0.0% (p50 0, max 0 ms) | 0.0% | 98 / 414 / 767 | 23 | 904 | 1.03 |
| Ramp, 80 a second | M86 | 78.8 | — | 0.0% | 2,033 / 6,936 / 9,176 | 37.5 | 1,176 | 1.77 |
| | M87 | 78.8 | 18.2% (p50 41, max 662 ms) | 0.0% | 134 / 688 / 944 | 31.8 | 926 | 1.3 |
| Busy minute 3x, cold | M86 | 56.8 | — | 0.0% | 361 / 2,031 / 4,228 | 33.6 | 1,023 | 1.65 |
| | M87 | 56.8 | 7.8% (p50 97, max 845 ms) | 0.0% | 220 / 730 / 1,339 | 29.3 | 912 | 1.26 |
| Busy minute 3x, warm | M86 | 58 | — | 0.0% | 238 / 723 / 1,455 | 35.1 | 1,027 | 1.76 |
| | M87 | 58 | 5.7% (p50 41, max 657 ms) | 0.0% | 207 / 657 / 874 | 31.3 | 964 | 1.32 |
| Newsletter 3x, six minutes cold | M86 | 127 | — | 17.5% | 13,800 / 20,000 / 20,067 | 13.5 | 1,378 | 1.27 |
| | M87 | 127 | 5.8% (p50 34, max 710 ms) | 0.0% | 39 / 473 / 1,011 | 21 | 1,006 | 0.89 |
| Newsletter 3x, peak minute warm | M86 | 344.5 | — | 21.4% | 18,021 / 20,000 / 20,049 | 20.9 | 1,307 | 1.98 |
| | M87 | 344.5 | 12.3% (p50 34, max 691 ms) | 0.0% | 47 / 574 / 948 | 32.8 | 1,062 | 1.36 |
| Election night 3x, cold | M86 | 104.4 | — | 0.0% | 57 / 1,673 / 8,508 | 26.3 | 1,141 | 1.12 |
| | M87 | 104.4 | 1.7% (p50 44, max 681 ms) | 0.0% | 39 / 418 / 1,115 | 24.9 | 932 | 0.99 |
| Election night 3x, peak minute warm | M86 | 169.5 | — | 0.0% | 463 / 3,594 / 8,217 | 40.7 | 1,224 | 1.81 |
| | M87 | 169.5 | 5.7% (p50 39, max 642 ms) | 0.0% | 70 / 610 / 1,013 | 33 | 1,151 | 1.32 |
| Steady state 3x, cold | M86 | 19.2 | — | 0.0% | 44 / 241 / 492 | 11.6 | 802 | 0.54 |
| | M87 | 19.2 | 0.0% (p50 0, max 0 ms) | 0.0% | 48 / 278 / 539 | 11.6 | 852 | 0.57 |
| Steady state 3x, warm | M86 | 20.3 | — | 0.0% | 39 / 197 / 590 | 12.4 | 913 | 0.59 |
| | M87 | 20.3 | 0.0% (p50 0, max 0 ms) | 0.0% | 37 / 201 / 342 | 12.2 | 868 | 0.55 |

What needs no drawing, during the same runs (p50 / p95 / max, ms):

| Case | Ready | Live | Static file | Page held | Missing slash | Stored redirect |
|---|--:|--:|--:|--:|--:|--:|
| Ramp, 40 a second | 42 / 142 / 154 | 32 / 131 / 138 | 24 / 148 / 148 | 33 / 206 / 206 | 37 / 259 / 259 | 46 / 160 / 160 |
| Ramp, 80 a second | 45 / 120 / 147 | 78 / 153 / 179 | 36 / 119 / 132 | 40 / 132 / 132 | 69 / 215 / 215 | 74 / 148 / 148 |
| Busy minute 3x, cold | 61 / 153 / 221 | 40 / 167 / 245 | 71 / 298 / 309 | 51 / 182 / 248 | 43 / 238 / 386 | 77 / 274 / 300 |
| Busy minute 3x, warm | 28 / 124 / 156 | 15 / 137 / 151 | 32 / 167 / 170 | 49 / 176 / 192 | 36 / 167 / 171 | 60 / 169 / 172 |
| Newsletter 3x, six minutes cold | 2 / 115 / 200 | 8 / 122 / 188 | 4 / 128 / 355 | 4 / 126 / 189 | 11 / 139 / 289 | 10 / 156 / 313 |
| Newsletter 3x, peak minute warm | 44 / 138 / 175 | 44 / 119 / 183 | 47 / 138 / 139 | 20 / 94 / 146 | 62 / 186 / 197 | 66 / 174 / 184 |
| Election night 3x, cold | 10 / 130 / 225 | 8 / 131 / 248 | 16 / 134 / 196 | 19 / 138 / 264 | 28 / 150 / 334 | 25 / 172 / 305 |
| Election night 3x, peak minute warm | 41 / 139 / 191 | 42 / 160 / 176 | 48 / 141 / 146 | 64 / 172 / 188 | 74 / 212 / 217 | 52 / 170 / 190 |
| Steady state 3x, cold | 2 / 63 / 90 | 1 / 128 / 162 | 3 / 168 / 239 | 2 / 132 / 150 | 13 / 180 / 371 | 29 / 236 / 256 |
| Steady state 3x, warm | 1 / 68 / 155 | 1 / 87 / 117 | 1 / 40 / 73 | 2 / 124 / 129 | 2 / 65 / 148 | 2 / 60 / 73 |

- **No answer waits past the queue's bound.** No request went unanswered in any run, where M86 left 17 to 21% of the newsletter at 3x without an answer in 20 s. A page waits at most 500 ms for its turn; the slowest answer of all was 1,339 ms (the busy minute cold: a page that waited its turn and was then drawn), against 8 to 20 s in M86's overloaded runs. A refusal can come later than 500 ms, at most 845 ms: the timer that ends the wait runs when the thread is free of the draw in hand.
- **Refused pages are 503s at once.** 2 to 18% of documents were refused in the overloaded cases (none at the ramp's 40 step or in steady state), at 34 to 97 ms at the median: those that found the queue full were answered without waiting. A 503 carries `Retry-After: 1`, `Cache-Control: no-store` and `CDN-Cache-Control: no-store` (ADMIT-1's test checks them). The server logged no error in any run.
- **What needs no drawing.** It never joins the queue, and at overload it waited behind the draws in hand: at most 78 ms at the median and 298 at p95 (the busy minute cold, a static file), 386 ms at most (a missing slash, the same run). Idle, as in steady state at 3x warm, it is 1 to 2 ms at the median. It is not "a few ms" at overload, and can't be while one thread both draws and answers (below). Readiness said "full" for 2 to 51% of its checks in the overloaded runs, and never in the others.
- **Pages drawn a second at the knee.** The ramp's 80 step: 31.8 against M86's 37.5, 15% fewer. The busy minute at 3x: 29.3 and 31.3 against 33.6 and 35.1, 11 to 13% fewer. Election night's peak minute warm: 33.0 against 40.7, 19% fewer, a little more than the sixth the spec allows; M86 drew those 40.7 with a p95 of 3.6 s and a slowest answer of 8.2 s. The newsletter at 3x drew more than M86 (21.0 and 32.8 against 13.5 and 20.9), since M86's process spent its time on requests whose readers had stopped waiting.
- **Peak memory under overload:** 912 to 1,151 MB, against 1,023 to 1,378 in M86's same runs; steady state about as before (852 and 868 against 802 and 913). The limit takes off the top 100 to 300 MB, and a process past its knee still passes 1 GiB, so a replica's 2 GiB from M86's reading stands.
- **The database:** at most 1.36 cores where M86's runs reached 1.98, and at most 15 connections, since no more than 4 pages read at once.

### Drawing in workers: what a few ms would take (not built)

ADMIT-2's few ms at any load, and more than one core per process, need the pages drawn off the thread that answers. With Bun's workers:

- **The main thread** keeps the HTTP server, static files, the checks, the page cache, the redirect map, the admission and the editor's API. It hands a page to be drawn to a free worker (address, query, the headers the page reads) and gets back its HTML, status, dependencies and cache tags, which it keeps and answers with. The page cache stays one per process, so a hit doesn't depend on which worker drew the page, and a purge is done in one place.
- **Each worker** loads the server build and its own site: its own database pool, its own module graph and its own memory for drawing, about 0.5 GB under load from M86's readings. Pools are sized so workers × pool stays inside the database's connections (M86: 15 a process now).
- **Messages between them:** a published change has to reach every worker's in-memory state (the redirect map, anything held between requests), not only the main thread's cache. A page's HTML is copied across (about 125 kB for a county page), which costs far less than drawing it.
- **What stays on the main thread:** the scheduler and purge adapter run once, not per worker. A draft preview is drawn in a worker as well, with the request's cookie and token passed along; the editor's own API runs on the main thread and would itself still need to stay short.
- **What to measure:** M87's set again, with ADMIT-2 held to a few ms at p95, and the rate per process with 2 and 4 workers on 1 and 2 vCPUs; on a replica of 1 vCPU, workers give the few ms but no more rate.
- **The simpler alternative for rate alone:** more replicas of one process each, which the platform does already; it gives no shorter waits for what needs no drawing.

## v10 — M88: an app ready to deploy (2026-12-08)

SHIP-1 to SHIP-5. DECISIONS 0236 has the design; the README's "Deploy it" has the steps and the rule for migrations.

### The image (SHIP-1)

The usafacts image, built by `bun scripts/image.ts usafacts` ("cms-guard image usafacts") from the 1,310 files git holds that an image is built from, on the owner's machine (Apple M3, Docker with 8 CPUs and 7.8 GB). The base, `oven/bun:1.4.4`, was already pulled; the packages were fetched from the npm registry.

| Layer | On disk | Compressed (what a push sends) | Changes when |
|---|--:|--:|---|
| `oven/bun:1.4.4` (Debian and Bun) | about 450 MB | 106 MB | Bun's version does |
| The package files | 0.2 MB | 0.04 MB | a package.json or the lockfile does |
| Production dependencies | 272 MB | 68.2 MB | the same |
| The built app and the sources its `cms` commands read | 31.7 MB | 6.0 MB | any code does |
| `cms` | 4 kB | — | never |

| Build | Time |
|---|--:|
| From nothing (`--no-cache`: the dependencies installed twice, once with the build tools, and the app built) | 20.6 s |
| Only the app's code changed | 9.1 s |
| Nothing changed | 2.2 s |

- **A branch deploy's wait** is the 9.1 s build and a 6 MB push, since a registry that holds the dependency layer is sent only the app's. The dependency layer is sent again only when a package.json or the lockfile changes.
- **The app layer:** the built client (9.5 MB, each file also precompressed), the server bundle (5.9 MB), the packages' sources (6.7 MB) and the app's (src 5.4 MB, migrations 1.3 MB, scripts and e2e 1.7 MB). The sources are there for `cms migrate`, which reads the app's config and the packages' code.
- **The dependency layer** holds more than a server needs: a production install of the app takes each `@cms` package's dependencies, and those name build tools the server bundle never loads (Rolldown 18.5 MB, three esbuilds 28 MB, the Solid compiler 16 MB, jsdom 8.6 MB, drizzle-kit 10 MB, lucide 35 MB). Moving them to the packages' dev dependencies, or installing only what the bundle and `cms` import, would take the layer from 272 MB to perhaps 100 MB. Not done: it changes no deploy's wait, only a first pull.
- **Started** on the scratch copy (cms_usafacts_m88), with every remote host behind the stand-in: ready 593 ms after `docker run`; the home page 200 in 221 ms, then 2 ms from the page cache; an address with no page 404 in 13 ms; the stylesheet and a client file 200; 74 MB held at rest; Docker's health check "healthy". No remote host was asked. Its user is `bun` (uid 1000).
- **Nothing outside git:** no `.env`, no `.data` and no font file anywhere in the image outside node_modules, so the site draws in its fallback faces (PROGRESS' "For the owner").
- **Stopped** with `docker stop -t 30`: it logged that it was stopping, answered for its 10 s grace, had no page in hand, and exited 0 after 10.3 s. Docker's own default of 10 s before it kills is shorter than the grace and the bound together, so a platform is set to at least 25 s.

### Stopping, side by side, and a database behind (SHIP-2 to SHIP-4)

Tested in the reference app's `e2e/ship.prod.spec.ts`, on production servers started for the test with pages made slow by the Slow block. With a grace of 1 s: ready fails within one check of SIGTERM, a held page and a new page are answered during the grace, a page asked after it is refused in under 300 ms with `Retry-After`, the pages in hand finish 200, and the process exits 0 within 5 s. With a bound of 500 ms and a page of 4 s in hand, the process exits 1 within 2.5 s and that request is cut off. Two processes with schedulers every 200 ms publish a scheduled change once, and a publish through one is drawn by the other. On an empty database a server answers `reason: "behind"` with the 37 migrations it lacks, answers pages 503, creates no table, and is ready at its next look after `cms migrate` (every 200 ms in the test); a `cms migrate` that can't reach its database exits non-zero.

## v10 — M89: files in Blob storage (2026-12-08)

BLOB-1 to BLOB-4. DECISIONS 0237 has the design; the README's "Files in Blob storage" has the settings. Everything here ran against Azurite 3.35.0 in Docker; nothing asked Azure.

### Azure's library under Bun (BLOB-1)

`@azure/storage-blob` 12.34.0 and `@azure/identity` 4.14.1 run under Bun 1.4.4 as they do under Node 22: a container made with public read, a file put with its type and cache lifetime, read back, listed, served to a plain GET with those headers, removed, and an add-only put refused (409). So the adapter uses the library, not the REST API. The managed identity can't be tried off Azure: its credential is made, and is first used in M90's environment. The two packages and theirs take 64 MB in an install (18 packages), which the usafacts image's dependency layer now carries.

Azurite's documented development account refused my first signed request; `compose.yaml` gives it an account and key of its own (an emulator's, not a secret), in memory, 95 MB at rest.

### The reference app on the store

- The four specs of the asset library (`assets`, `asset-folders`, `asset-sizes`, `media`): 15 of 15 on the store in 23.1 s, 15 of 15 on the folder in 22.2 s. The store then held the seed's photo and 24 sizes.
- `blob.prod.spec.ts` (in `verify`), on a production server of its own and a database of its own: the seed's photo and its sizes in the store; `cms upload` and `cms media sizes`; a page whose stylesheet, client entry and island chunk come from the store, whose island works, whose stored sizes are read from the store and whose crop is made by the server once and kept; the editor's library at the store's address; no failed request. Then a next build's file is added and the first build's stylesheet and entry are still served. 3.8 s.
- Without the store's address for the islands' chunks, a page's island loaded its chunk from the site and the entry from the store, two copies of Solid, and didn't hydrate: the hydration map is rewritten with the rest.

### The sizes of the images already held (BLOB-3)

`cms media sizes --sample <n>` through the guard ("cms-guard media-sizes"), on the scratch copy cms_usafacts_m89 and a scratch folder holding the sample's originals, copied from the shared media folder (read only). Every size was made; none was there.

| Sample | Sizes made | Time | At most held |
|--:|--:|--:|--:|
| 20 images | 103 | 4.3 s | 315 MB |
| 100 images | 515 | 24.4 s | 561 MB |

- USAFacts holds 2,217 images it resizes (1,460 JPEG, 562 WebP, 195 PNG; widths 300 at the 10th percentile, 1,200 the median, 1,920 the 90th, 2,000 the largest), 215 MB in all. The samples' median widths (1,240 and 1,214) are near the whole's.
- At the larger sample's rate all would take about 9 minutes (541 s), and their sizes about 425 MB (19.2 MB per 100 images): about twice the originals. Not run: the sample was what was asked for. The guard's limit for the run is set to ten minutes, stopped at twenty.
- What it held rose from 315 to 561 MB between the samples; the full run, under the guard's 2 GB, is where that is seen to level or not.
- The same 0.24 s an image is what an upload and the importer now add.

## v10 — M90: the infrastructure draft (2026-12-08)

INFRA-1 to INFRA-5. DECISIONS 0238 has the design; `infra/README.md` has the stacks, their settings, the owner's steps and what is open. Nothing ran against Azure or Cloudflare. No Pulumi CLI was installed and no state was stored; the npm registry was the only host asked, for the four Pulumi packages.

### The workspace

- `@pulumi/pulumi` 3.279.0, `@pulumi/azure-native` 3.32.0 (136 MB on disk), `@pulumi/cloudflare` 6.25.0 (22 MB), `@pulumi/random` 4.21.6. Bun held back one install script, protobufjs's postinstall; the mocks run without it.
- infra's tests: 15, in 1.8 s, under vitest on Node. `check` with them: 3m52s, at most 2,415 MB; its next run 3m49s, at most 2,781 MB.
- In that next run, reference's FRAME-1 failed once. It passed alone in 3.5 s, and is unrelated to this change.

### Each stack's resources

Read from the mocks (`infra/src/__snapshots__/stacks.test.ts.snap`).

| Stack | Resources |
|---|---|
| shared | 1 resource group, 1 Log Analytics workspace, 1 container registry (Basic), 1 storage account with its CORS and 6 containers (media, build and kept for each environment), 2 Key Vaults, 4 managed identities, 2 GitHub federated credentials, 13 role assignments |
| prod | 1 resource group, 1 network with 2 subnets, 1 private DNS zone and its link, 1 Postgres flexible server (B2s) with 1 database and its extension setting, 1 Container Apps environment (consumption), 1 app and 3 jobs, 3 Key Vault secrets, 2 generated passwords, 1 role assignment, Cloudflare's tiered cache, cache rules and purge token |
| nonprod | as prod, without Cloudflare, with a B1ms server, 3 databases (snapshot, dev, qa), 2 apps and 4 jobs |
| a branch | 1 app, 4 jobs, 1 Key Vault secret |

### The connection check (INFRA-4)

| Server | max_connections, less 15 | Processes at once | Each (pool, pages, listener) | Needed |
|---|--:|---|--:|--:|
| prod, B2s | 414 | 8 replicas + 8 while a deploy's revision starts + 1 step | 16 (10, 5, 1) | 272 |
| nonprod, B1ms | 35 | dev + qa + 1 revision starting + 1 step + 4 branches | 4 (2, 1, 1) | 32 |

B1ms's 50 was read for M86. B2s's 429 is Azure's documented default and wasn't read; `setup-once.sh check` reads both from the servers. With M86's pool of 10, non-prod's server couldn't take dev and qa together with a deploy (64 needed).

### Monthly cost at list price (INFRA-5)

Prices: **Azure Retail Prices API, East US 2, consumption, USD, read 2026-12-05 by the spec's session**. Cloudflare's are from developers.cloudflare.com and cloudflare.com/rates, read 2026-12-05. The region is still open: East US 2 is only the region that was read. A month is 730 hours. "Open" is a price that wasn't read.

| Stack | Item | Rate | A month |
|---|---|---|--:|
| shared | Container registry, Basic | $0.1666 a day | $5.07 |
| shared | Registry storage beyond what Basic includes | $0.10 a GB-month; the included amount wasn't in the list | open |
| shared | Blob storage, hot LRS: media, built files, kept copies | $0.0184 a GB-month; writes $0.05, reads $0.004 per 10,000 | about $0.02 a GB; USAFacts' stored sizes alone are about 425 MB (FINDINGS' "v10 — M89") |
| shared | Log Analytics ingestion and retention | | open |
| shared | Key Vault (2), operations | | open |
| prod | Postgres, B2s | $0.068 an hour | $49.64 |
| prod | Postgres storage, 32 GB | $0.115 a GB-month | $3.68 |
| prod | Postgres backup storage, 14 days | $0.095 a GB-month; how much is free wasn't in the list | open |
| prod | The site's one replica, always up, 1 vCPU and 2 GiB, active | $0.000024 a vCPU-second, $0.000003 a GiB-second | $78.84 ($23.65 if idle all month) |
| prod | Each replica added at a peak | $0.108 a replica-hour, active | e.g. 7 more for 6 hours of election night: $4.54 |
| prod | Requests | $0.40 a million | by traffic |
| prod | Jobs (upload, migrate; the backfill once) | per second, as a replica | under $0.05 a deploy |
| prod | Outbound traffic, origin and Blob to Cloudflare and readers | first 100 GB free, then $0.08 to $0.04 a GB by tier | by traffic |
| prod | Private DNS zone | | open |
| prod | Cloudflare: the zone's plan | | open |
| prod | Cloudflare: tiered cache, cache rules, purge token | no rate on the pages read | |
| nonprod | Postgres, B1ms | $0.017 an hour | $12.41 |
| nonprod | Postgres storage, 32 GB | $0.115 a GB-month | $3.68 |
| nonprod | dev, qa and branches, scaling to zero | $0.108 an active replica-hour | e.g. dev and qa awake 4 hours each working day (176 hours): $19.01 |
| nonprod | Private DNS zone, backup storage | | open |
| all | Container Apps' free grant, per subscription | 180,000 vCPU-s, 360,000 GiB-s, 2 million requests (Microsoft's billing page) | −$5.40, about 50 replica-hours |

- **What's priced, together:** shared $5.07, prod $132.16, nonprod $16.09, so $153.32 a month before the free grant and everything open; with the nonprod example and the grant, $166.93. Prod's replica and database are 97% of prod's priced cost.
- **The replica's cost is its being up.** Behind a CDN the site's one replica gets a steady trickle of requests and is billed as active; the idle rate ($23.65) applies only while it uses almost no CPU, which a revalidating CDN doesn't allow for long.
- **App Service, the open alternative:** prod's floor on one P0v3 (1 vCPU, 4 GiB) is $56.58 a month, and on one P1v3 (2 vCPU, 8 GiB) $113.15. Scaling out adds whole instances by the hour. B1 is $12.41, but has too little memory for a process under load (M86).
- **Container Apps' Dedicated plan** wasn't used. Its management fee ($0.10 an hour, $73.00 a month) is more than a consumption replica's whole cost.
- **Cloudflare Cache Reserve** ($0.015 a GB-month, $4.50 a million writes, $0.36 a million reads) and Workers Paid ($5 a month) aren't used by the draft.
