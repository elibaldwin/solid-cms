# Code-First Visual CMS — Prototype Requirements

Status: draft v1 (2026-11-19). Source material: [original-notes.md](original-notes.md).

---

## 0. How to use this document

This is the goal spec for a long-running, mostly unsupervised prototyping session. If you are the agent doing that work:

- **Section 4 (Fixed decisions)** is binding. **Section 5 (Recommended approaches)** is a strong default: you may deviate, but record why in `docs/DECISIONS.md`.
- Requirements have IDs (`DATA-3`) and a priority: **MUST** (the MVP fails without it), **SHOULD** (expected in MVP, may slip if blocked), **COULD** (only after MUSTs and SHOULDs are done).
- A requirement is done only when its acceptance criteria are checked by `bun run verify` (see WORK-2). If a numeric target turns out to be unreachable, do not quietly loosen it: record the measured number and the reason.
- Work through the milestones in section 9, in order. They are sequenced so the riskiest questions get answered first.
- Section 11 lists open questions for the human. Do not stop to wait on them. Use the stated default and keep going.

---

## 1. Purpose

Find out whether a CMS can match Builder.io's visual editing experience **without** the architectural problems that come with Builder, by being built code-first and server-first from scratch.

The prototype should leave us with:

1. A working system: a library you install into a host app, a visual editor, and a reference site built on both.
2. Clear answers to the three feasibility questions:
   - **Q1 — Per-page bundles:** can a content-driven page ship client JS for only the components it actually uses?
   - **Q2 — One-round-trip data:** can a page and every piece of content it references (at any depth) be fetched in a single database round trip, selecting only the fields that are needed?
   - **Q3 — Live preview on server rendering:** can a real server-rendered preview feel as immediate as a client-rendered one while you drag, type and restyle?
3. A written report (`docs/FINDINGS.md`) with measured results for Q1–Q3, what worked, and what didn't.

There is no business model. Design choices are never made for billing, metering, lock-in or hosting revenue.

---

## 2. Background: what we're keeping, what we're fixing

| Builder.io gets right (keep) | Builder.io gets wrong (fix) |
|---|---|
| Drag-and-drop editing on a live visual preview of the real page | Content schemas are configured in a UI and drift from the code |
| Inline text editing directly on the page | NoSQL storage: flexible, but slow at scale and without real relations |
| Arbitrary CSS on any component, so skilled editors can build pages with no code | Built-in CDN that can't be purged by key or tag, and performs badly with short TTLs |
| Components registered without changing their code; editor inputs configured flexibly; props injected at render time | Heavy reliance on client-side JS; designed before SSR was the norm |
| Editor plugins: custom inputs, panels and more | Every registered component ends up in every page's bundle |
| Figma-style multiplayer with cursors and concurrent editing | Restricting which components each page type allows is awkward |
| Design tokens usable in the style editor | References cause waterfalls or overfetching (`includeRefs`, `noTraverse`, `enrich`) |
| | "Symbols" (reusable sections) cause hydration and data-fetching bugs |
| | Tracking pixels injected into content cause hydration errors |
| | Tokens are cosmetic: content stores the resolved CSS, not a token reference |
| | The editor is heavy and slow on big pages, and fills the console with errors |

---

## 3. Principles

These settle trade-offs that the requirements don't cover explicitly.

1. **Code is the source of truth for structure; the database is the source of truth for content.** Nothing structural (types, fields, components, tokens, allowed children) is defined in the UI.
2. **Server-first.** Content is fetched and rendered on the server. Client JS exists only for components that are interactive.
3. **Production output is clean.** Published pages contain no editor code, editor attributes, wrapper elements, pixels or tracking.
4. **Declarative data needs.** Components declare what data they need. The system plans and runs the fetch. Components don't fetch content themselves.
5. **Integrity lives in the database.** Relationships are enforced by real constraints, not app-side conventions.
6. **Caching belongs to the host.** The CMS provides precise invalidation signals and never owns a CDN.
7. **The editor is part of your app.** It is extended with ordinary code, not a sandboxed plugin protocol.
8. **Measure, don't assume.** Performance claims are backed by automated checks.

---

## 4. Fixed decisions

| Decision | Choice | Why |
|---|---|---|
| Language | TypeScript everywhere, `strict` on | Schema-as-code depends on type inference |
| Runtime / package manager | Bun, with a workspaces monorepo | Owner's preferred toolchain |
| Host framework (first target) | React 19 + Next.js App Router (React Server Components) | RSC is the most promising answer to Q1 that stays in the React ecosystem. Qwik is the fallback if the Q1 spike fails (section 9, M1) |
| Database | PostgreSQL (16+). PGlite is fine for tests and local dev | SQL, real foreign keys, JSONB for tree-shaped data |
| Distribution model | An npm library installed into the host app, with the editor mounted as routes in that app (the Payload model) | No SaaS. Plugins are just imports |
| Config | One `cms.config.ts` in the host app declares content types, components, tokens and plugins | Single source of truth (principle 1) |
| Caching / CDN | None built in. The CMS emits cache tags and invalidation events (CACHE-*) | Principle 6 |

---

## 5. Recommended approaches (deviate with a recorded reason)

- **Query layer:** Drizzle or Kysely, used to generate tables and migrations from the content-type definitions. Hand-written SQL is fine wherever the reference resolver (FETCH-*) needs it.
- **Storage shape:**
  - Each structured content type gets its own table with typed columns.
  - Block trees (page layouts) are stored as JSONB.
  - Every reference found in a block tree is also extracted on save into a `content_refs` index table with real FKs.
  - To make polymorphic references FK-able, use a shared `entries` base table (`id`, `type`, status, timestamps) plus per-type tables (class-table inheritance).
- **Fetching:** compile the page's projections into a single SQL statement (a recursive CTE over `content_refs` plus `json_agg`/lateral joins).
- **Editor document model:** express every edit as an operation on a tree document. Choose a model that can sit on a CRDT (Yjs) without a rewrite, so multiplayer can be added later (EDIT-14).
- **Drag-and-drop:** dnd-kit or Pragmatic Drag and Drop. **Rich text:** Lexical or TipTap/ProseMirror, stored as structured JSON.
- **Style output:** compile block styles to static CSS on the server: atomic classes, or a scoped `<style>` emitted with the page. No runtime CSS-in-JS on the client.

---

## 6. Glossary

- **Content type:** a code-defined schema, e.g. `product` or `blogPost`. Its instances are **entries**.
- **Page type:** a content type that also has a route (URL path), a block tree field, and an allowed-component set.
- **Component:** a React component registered in config, together with a prop schema.
- **Block:** one instance of a component inside a block tree: component name, props, styles and slot children.
- **Slot:** a named place where a component accepts child blocks, with its own constraints.
- **Fragment:** a reusable block tree saved as an entry and placed on many pages, optionally with parameters. This replaces Builder "symbols".
- **Reference:** a typed pointer from a field or prop to another entry, with a declared **projection** (the fields needed from it).
- **Token:** a named design value, e.g. `color.brand.primary` or `space.4`.

---

## 7. Requirements

### 7.1 Schema-as-code & content modeling (`MODEL`)

- **MODEL-1 (MUST)** Content types, page types, components and tokens are declared in TypeScript in `cms.config.ts`. Nothing structural can be created or changed in the UI.
  - *Accept:* the editor has no schema-editing screens. Removing a type from config removes it from the editor.
- **MODEL-2 (MUST)** TypeScript types are inferred from schema definitions, with no codegen step for TS types:
  - component props are inferred from the component's prop schema;
  - query results are inferred from the content type and projection.
  - *Accept:* a type test (`tsc` over a fixture) fails when a component's React props and its schema disagree.
- **MODEL-3 (MUST)** Supported field types:
  - text, rich text, number, boolean, enum/select, date/datetime;
  - asset (image/file), link (an internal reference or an external URL);
  - reference (single or many, to one or more target types, with a projection);
  - object/group, array of objects;
  - block tree (slot), token-valued (e.g. a color restricted to color tokens);
  - JSON (escape hatch).
  - Each field type defines its validation, its storage mapping and its default editor input.
- **MODEL-4 (MUST)** Validation runs on the server on every save and publish, against the code schema. The editor shows the same validation inline, using the same validators (not a re-implementation).
- **MODEL-5 (MUST)** Schema changes to structured types produce SQL migrations (generate, review, apply) through a CLI.
- **MODEL-6 (MUST)** Prop schema changes for components:
  - a CLI command (`cms check`) reports every stored block whose props fail the current schema, with entry, block path and error;
  - components can declare versioned prop migrations (`migrations: { 2: (old) => new }`), applied by `cms migrate-content` and on read for unmigrated data.
  - *Accept:* change a prop in the reference app; `check` reports it; after `migrate-content`, `check` is clean.
- **MODEL-7 (MUST)** Page types declare which components are allowed at the top level. Slots declare allowed component types and min/max children. Both are enforced in the editor (the palette only offers valid choices; invalid drops are refused) and in server validation.
- **MODEL-8 (SHOULD)** Fields support defaults, required/optional, help text, conditional visibility (`showIf`) and editor grouping, all declared in code.

### 7.2 Storage & querying (`DATA`)

- **DATA-1 (MUST)** Structured types are stored in relational tables with typed columns. Scalar fields are never stored only as JSON blobs.
- **DATA-2 (MUST)** Every reference, whether it is a top-level field or a prop nested inside a block tree, is backed by a database-enforced foreign key.
  - Deleting a referenced entry is blocked, and the error says where it is used.
  - *Accept:* a raw SQL `DELETE` of a referenced entry fails at the database.
- **DATA-3 (MUST)** "Where used" (reverse references) for any entry can be answered with an indexed query, and the editor shows it.
- **DATA-4 (MUST)** A typed query API for host-app code:
  - `cms.find(type, { where, orderBy, limit, offset/cursor, select })`, with filters on scalar fields and on fields of referenced entries;
  - inferred result types.
  - *Accept:* a reference-app listing page ("products in category X, sorted by price") runs as one SQL statement.
- **DATA-5 (MUST)** Entries have draft and published states. Published reads never see draft data. Draft reads (preview) see drafts, falling back to published.
- **DATA-6 (SHOULD)** Version history per entry, with the ability to view and restore a prior version.
- **DATA-7 (SHOULD)** A seed generator creates a large dataset (≥10k structured entries, ≥1k pages, deep reference chains) for performance checks.

### 7.3 Component registry & rendering (`RENDER`)

- **RENDER-1 (MUST)** Components are registered in config by importing them and attaching a schema. Component source files don't import anything from the CMS.
  - Exceptions: optional helpers for inline editing (EDIT-6) and the style className (STYLE-4).
- **RENDER-2 (MUST)** The renderer turns a resolved block tree into React on the server. Server components need no client JS. Client components are hydrated normally.
- **RENDER-3 (MUST) — Q1.** A published page's client JS includes only:
  - the host app's baseline;
  - the client components that actually appear on that page.
  - It includes no unused registered components and no editor code.
  - *Accept:* a build-analysis check in `verify`, run on three reference pages with disjoint component sets, asserts each page's loaded chunks contain none of the other pages' client components. A page made only of server components loads zero component chunks.
- **RENDER-4 (MUST)** Published HTML contains no editor-only attributes, wrapper elements, comments or scripts.
  - *Accept:* a snapshot check of the published HTML for each reference page.
- **RENDER-5 (MUST)** No hydration warnings or console errors on any reference page, in development or production builds.
  - *Accept:* a Playwright test loads every reference page and fails on any console warning or error.
- **RENDER-6 (MUST)** Content rendering does no client-side data fetching. Server and client render from the same serialized data, so hydration mismatches can't come from the CMS.
- **RENDER-7 (SHOULD)** Rendering an unknown or removed component degrades gracefully: nothing renders in production, and a visible placeholder shows in preview. The error is logged once per render.

### 7.4 Data fetching (`FETCH`)

- **FETCH-1 (MUST)** Every reference field and reference prop declares a **projection**: the fields it needs from the target, possibly nested through the target's own references. Projections are plain TypeScript objects, not GraphQL strings.
- **FETCH-2 (MUST) — Q2.** Rendering a published page resolves the page and **all transitively referenced content** (references inside fragments inside references, and so on) in **one database round trip**, with a hard maximum of two. This holds no matter how many references there are or how deep they go.
  - *Accept:* a query-counting harness in `verify` renders pages with 0, 10 and 200 references at depths 1, 3 and 6. The round-trip count stays ≤ 2 for all of them.
- **FETCH-3 (MUST)** Only fields named in projections (plus ids and system fields) are selected.
  - *Accept:* the harness inspects the generated SQL and asserts that no unprojected columns are read.
- **FETCH-4 (MUST)** Reference cycles (fragment A → B → A, or entry ↔ entry) are rejected at save time with a clear error. A configurable maximum depth bounds resolution.
- **FETCH-5 (MUST)** Publishing is blocked, with a list of the offending references, when published content would point at entries that have no published version.
- **FETCH-6 (SHOULD)** Components can declare **query props**: a data dependency computed from props, e.g. "latest N posts tagged T", plus a projection. These are batched into the same round trip as references.
- **FETCH-7 (COULD)** Escape hatch: a server component may fetch for itself using `cms.find`. This is documented as outside the round-trip guarantee.

### 7.5 Caching & invalidation (`CACHE`)

- **CACHE-1 (MUST)** Every page render returns its **dependency set**: the ids of every entry and asset that was read, and tags for any query props.
- **CACHE-2 (MUST)** A Next.js adapter applies the dependency set as cache tags (e.g. `unstable_cache`/`"use cache"` tags or `revalidateTag`-compatible keys). It can also emit `Cache-Tag`/`Surrogate-Key` headers for CDNs.
- **CACHE-3 (MUST)** Publishing or unpublishing an entry emits an invalidation event listing every affected tag, including pages that depend on the entry through references at any depth.
  - Events go to an in-process hook and an optional webhook.
  - *Accept:* publishing a product invalidates the product page, the fragment that references it, and every page containing that fragment, and nothing else.
- **CACHE-4 (MUST)** The CMS sets no cache headers by default and owns no CDN.

### 7.6 Styling & design tokens (`STYLE`)

- **STYLE-1 (MUST)** Tokens are defined once in code, in a structured format (W3C Design Tokens–style groups: color, space, font, radius, shadow, breakpoints, and so on).
- **STYLE-2 (MUST)** Stored block styles keep token values as symbolic references (`{ token: "color.brand.primary" }`), never as resolved CSS. Raw values (`"#ff0044"`, `"13px"`) are allowed, but stored distinctly.
  - *Accept:* change a token's value in config and the published pages reflect it with no content migration.
- **STYLE-3 (MUST)** Tokens are emitted as CSS custom properties. A Tailwind adapter generates a Tailwind theme from the same token source, so code and editor share one design system.
- **STYLE-4 (MUST)** Any block can take arbitrary CSS properties, responsive per breakpoint, plus `:hover`/`:focus` states (SHOULD).
  - Styles compile to static CSS on the server, delivered with the page.
  - By default the component receives a `className` and applies it to its root element. Components that can't do this are marked `wrap: true` and get a wrapper element.
- **STYLE-5 (MUST)** Renaming or removing a token is reported by `cms check` with every affected block, like MODEL-6.
- **STYLE-6 (SHOULD)** Config can limit which CSS properties, and whether raw (non-token) values, are allowed per role or per page type.

### 7.7 Visual editor (`EDIT`)

**Core canvas**

- **EDIT-1 (MUST)** The preview is the **real host app** rendering the draft in an iframe at its real route, using the real components and styles. It is not a re-implementation.
- **EDIT-2 (MUST)** Hovering and selecting blocks shows outlines and labels on the canvas, without changing the page's layout.
  - Any annotation needed to map DOM to blocks exists only in preview mode and must not affect layout.
- **EDIT-3 (MUST)** Drag and drop:
  - from a component palette onto the canvas;
  - within the canvas, and within a layer-tree panel;
  - drop targets respect slot and page-type constraints (MODEL-7) and show drop indicators.
- **EDIT-4 (MUST) — Q3.** Preview latency on a local dev machine, for a 200-block page:

  | Edit | p95 latency |
  |---|---|
  | Inline typing and style tweaks | < 50 ms |
  | Structural changes (add/move/delete block, change a prop) | < 300 ms |

  - Optimistic DOM/CSS patching in the iframe is allowed for the fast path, as long as the server render confirms it.
  - *Accept:* a Playwright perf test records these latencies.
- **EDIT-5 (MUST)** Props panel, generated from the selected block's schema using each field type's default input (MODEL-3). Custom inputs come through plugins (EXT-1).
- **EDIT-6 (MUST)** Inline text editing on the canvas for text and rich-text props.
  - A component opts in by marking the element that renders the prop, with a helper or attribute that does nothing in production.
- **EDIT-7 (MUST)** Style panel: per-block CSS editing with token pickers, a breakpoint switcher, and a choice between token and raw value (STYLE-*).
- **EDIT-8 (MUST)** Reference picker: search, filter and select entries of the allowed target types, showing a preview of each result.
- **EDIT-9 (MUST)** Undo/redo, plus delete, duplicate, and copy/paste of blocks (within a page; across pages SHOULD). Standard keyboard shortcuts.
- **EDIT-10 (MUST)** Saving drafts (autosave), publishing, unpublishing, and previewing a draft at its URL through a secure preview token.

**Structured data & fragments**

- **EDIT-11 (MUST)** List and table views for structured types with filtering, sorting and pagination (using DATA-4), plus forms generated from the schema.
- **EDIT-12 (MUST)** Fragments (replacing Builder symbols):
  - create a fragment from a selection of blocks; place it on pages; edit it in place or in isolation;
  - fragments can declare typed **parameters**, bound to props of blocks inside them;
  - fragment content is resolved in the same fetch as the page (FETCH-2) and rendered in the same server tree. A fragment never fetches separately and never causes a hydration boundary of its own.
  - *Accept:* a reference page uses a parameterized fragment three times, containing a client component and a reference. RENDER-5 and FETCH-2 pass.
- **EDIT-13 (SHOULD)** Asset library: upload, browse and pick images and files, recording dimensions and alt text. Assets are stored through an adapter: local filesystem for MVP, S3-compatible as COULD.

**Collaboration & quality**

- **EDIT-14 (COULD, post-MVP milestone)** Multiplayer: presence, live cursors and concurrent editing of the same page, with convergent results.
  - MVP constraint (MUST): nothing in the editor's document model rules this out (section 5).
- **EDIT-15 (MUST)** The editor produces no console errors or warnings across the full e2e suite.
- **EDIT-16 (MUST)** Performance budgets:
  - editor shell JS (excluding host-app components) < 1 MB gzipped (adjustable: record the measured value);
  - on a 500-block page, selection and hover respond in < 100 ms p95;
  - typing drops no frames.

### 7.8 Extensibility (`EXT`)

- **EXT-1 (MUST)** Custom field inputs: a plugin supplies a React component for a field type, or for one specific field. It gets the value, onChange and validation state.
- **EXT-2 (MUST)** Custom editor panels and toolbar actions, registered in config.
- **EXT-3 (MUST)** Lifecycle hooks per content type: `beforeValidate`, `beforeSave`, `afterSave`, `afterPublish`, `afterUnpublish`.
- **EXT-4 (MUST)** Access control as code: functions deciding read, create, update and publish per type, given the user and the entry.
  - The MVP has one simple local auth provider. Roles are expressed through these functions.
- **EXT-5 (MUST)** A plugin is an ordinary object or function added to config that can contribute any of EXT-1 to EXT-4, plus content types and components.
  - *Accept:* the reference app contains two real plugins:
    1. a custom color-swatch input;
    2. an "SEO" plugin that adds fields to every page type and a panel that previews the search snippet.

### 7.9 Non-functional quality bars (`QUAL`)

- **QUAL-1 (MUST)** Published page read (server time to fetch the resolved tree, excluding React render), on the DATA-7 dataset: p95 < 30 ms on a dev machine with local Postgres.
- **QUAL-2 (MUST)** The CMS injects no tracking, pixels or telemetry. Analytics, if they exist at all, are a host-provided hook.
- **QUAL-3 (MUST)** Every public API is typed with no `any` leaking into host-app code.
- **QUAL-4 (SHOULD)** A getting-started doc that takes a fresh Next.js app to an editable page.

---

## 8. Reference app

A small but realistic site, `apps/reference`, that exercises everything and serves as the test bed.

- **Content types:**
  - `product` (name, price, image, category ref, related products many-ref);
  - `category`;
  - `author`;
  - `blogPost` (rich text body, author ref, tags).
- **Page types:**
  - `landingPage`: broad component set;
  - `blogPage`: restricted component set, to demonstrate MODEL-7;
  - `productPage`: bound to a `product` entry.
- **Components (≥12):**
  - mixed server and client components, including at least: Hero, Section/Container (slot), Grid (slot with constraints), RichText, Image, Button/Link, ProductCard (ref with projection), ProductCarousel (client, many-ref), Accordion (client), Tabs (client, multiple slots), LatestPosts (query prop), Newsletter form (client);
  - Grid and Tabs must exercise the non-wrapper style path (STYLE-4).
- **Fragments:** a site header and footer (singletons) and a parameterized "promo banner" that contains a ProductCard.
- **Tokens:** colors, spacing, type scale, radii and breakpoints, shared with a Tailwind config.
- **Seed script:** a small hand-written dataset for demos, plus the DATA-7 large generator.

---

## 9. Milestones (risk-first)

Each milestone ends with `bun run verify` green and a commit. Update `docs/PROGRESS.md` at every milestone.

| # | Milestone | Exit criteria |
|---|---|---|
| **M0** | Scaffolding | Monorepo (`packages/core`, `packages/next`, `packages/editor`, `apps/reference`); Postgres or PGlite wired up; `verify` runs typecheck, lint, tests, and Playwright with console-error failure enabled |
| **M1** | **Q1 spike:** config, registry, server rendering | Config API sketch; components registered; block trees seeded by script and rendered via RSC; RENDER-3 check passing. If RSC can't meet RENDER-3, also try per-component `lazy()`/dynamic imports; if that fails too, prototype the same pages in Qwik and record the comparison in FINDINGS.md before continuing |
| **M2** | **Q2:** storage, references, fetching | MODEL-1/2/3 for structured types; DATA-1/2/3/5; FETCH-1/2/3/4; CACHE-1/3. Query-count harness green |
| **M3** | **Q3 spike:** editor shell and live preview | Editor routes mounted in the reference app; iframe preview; selection overlay; props panel; draft save; EDIT-4 latencies measured. Record the approach and numbers in FINDINGS.md |
| **M4** | Styling & tokens | STYLE-1 to STYLE-5, plus the style panel (EDIT-7) |
| **M5** | Full editing | EDIT-3, 5, 6, 8, 9, 10; MODEL-7 enforcement; undo/redo |
| **M6** | Fragments & structured data UI | EDIT-11, EDIT-12, FETCH-5, DATA-4, CACHE-2 |
| **M7** | Extensibility | EXT-1 to EXT-5, with the two reference plugins |
| **M8** | Schema evolution & hardening | MODEL-5/6, STYLE-5, DATA-6/7, QUAL-*, EDIT-15/16; write FINDINGS.md in full |
| **M9** | Post-MVP | EDIT-14 multiplayer, then the remaining SHOULD/COULD items |

---

## 10. Non-goals for the MVP

- Multi-tenancy, a hosted SaaS, billing, usage metering, built-in analytics.
- A built-in CDN or hosting.
- A/B testing, audience targeting or personalization.
- Localization (but don't make a design choice that would rule out field-level locales later).
- Scheduled publishing, approval workflows, comments.
- Host frameworks other than Next.js. Qwik is only a fallback inside the M1 spike.
- AI features, or importing from Builder.io.
- Production-grade auth (SSO, etc.) and image transformation (left to the host, e.g. `next/image`).

---

## 11. Open questions for the owner

Until the owner answers, the agent uses the default in the last column.

| # | Question | Default |
|---|---|---|
| 1 | React/RSC as the primary target, or commit to Qwik? | React + Next.js; Qwik only if the M1 spike fails |
| 2 | Should multiplayer be in the MVP? | No. A CRDT-ready model now, multiplayer at M9 |
| 3 | Is localization needed in the MVP? | No (section 10) |
| 4 | Is a Builder.io content importer valuable as a migration path? | No |
| 5 | Project name | `cms` (working name) |

---

## 12. Working agreements for the agent

- **WORK-1** Keep `docs/PROGRESS.md` current: per-requirement status (todo / in progress / done / blocked) and the next step. Keep `docs/DECISIONS.md` as short ADRs: context, decision, alternatives, consequences.
- **WORK-2** `bun run verify` is the single gate: typecheck, lint, tests, acceptance harnesses (query count, bundle analysis, console-clean Playwright, perf). Never mark a requirement done without its check in `verify`.
- **WORK-3** Write tests for behavior and acceptance criteria, not for things the type system already guarantees. Keep comments minimal.
- **WORK-4** Commit each verified chunk, using conventional commits. Don't push unless asked.
- **WORK-5** Don't stop to ask. When something is ambiguous, pick the simplest reversible option, record it in DECISIONS.md, and continue.
  - Stop and write up only if a **fixed decision** (section 4) looks infeasible. That outcome is itself a valid finding: document the evidence and the alternatives.
- **WORK-6** Prefer established libraries over building from scratch (DnD, rich text, CRDTs, SQL builders). Don't build general infrastructure the requirements don't need.

---

## Appendix A — Illustrative config sketch (not binding)

```ts
// cms.config.ts
import { defineConfig, type, page, component, f } from "@cms/core";
import { ProductCard } from "./components/ProductCard";
import { Grid } from "./components/Grid";
import { tokens } from "./design/tokens";

const product = type("product", {
  name: f.text({ required: true }),
  price: f.number(),
  image: f.asset({ accept: "image/*" }),
  category: f.ref("category", { select: { name: true, slug: true } }),
});

const productCard = component(ProductCard, {
  name: "ProductCard",
  props: {
    product: f.ref("product", {
      select: { name: true, price: true, image: { url: true, width: true, height: true } },
    }),
    showPrice: f.boolean({ default: true }),
  },
});

const grid = component(Grid, {
  name: "Grid",
  props: { columns: f.enum([2, 3, 4], { default: 3 }) },
  slots: { items: { allow: ["ProductCard", "Image"], max: 12 } },
});

export default defineConfig({
  tokens,
  types: [product /* ... */],
  pages: [
    page("landingPage", {
      route: "/:slug",
      fields: { title: f.text({ required: true }) },
      allow: [grid, productCard /* ... */],
    }),
  ],
  plugins: [/* seoPlugin(), swatchInput() */],
});
```
