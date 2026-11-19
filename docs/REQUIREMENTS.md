# Code-First Visual CMS — Prototype Requirements

Status: draft v2 (2026-11-19). Source material: [original-notes.md](original-notes.md).

---

## 0. How to use this document

This is the goal spec for a long-running, mostly unsupervised prototyping session. If you are the agent doing that work:

- **Section 4 (Fixed decisions)** is binding.
- **Section 5 (Recommended approaches)** is a strong default. You may deviate, but record why in `docs/DECISIONS.md`.
- Requirements have IDs (`DATA-3`) and a priority:
  - **MUST**: the MVP fails without it.
  - **SHOULD**: expected in MVP, but may slip if blocked.
  - **COULD**: only after the MUSTs and SHOULDs are done.
  - **FUTURE**: out of MVP scope, but the MVP design must not rule it out.
- A requirement is done only when its acceptance criteria are checked by `bun run verify` (WORK-2).
- Work through the milestones in section 9, in order. They're sequenced so the riskiest questions get answered first.
- This prototype has **no numeric performance targets**. Where performance matters, build the measurement, record the result in `docs/FINDINGS.md`, and move on (QUAL-1). Structural guarantees, such as "one database round trip" or "no unused component code on the page," are not performance targets. They are hard requirements.
- **Solid 2.0 has only just gone stable.** Your training data probably reflects Solid 1.x. Before writing Solid code, read the official 2.0 docs and release notes (WORK-7).

---

## 1. Purpose

Find out whether a CMS can match Builder.io's visual editing experience **without** the architectural problems that come with Builder, by building it code-first and server-first from scratch, on Solid 2.0.

The prototype should leave us with:

1. A working system: a library installed into a host app, a visual editor, and a reference site built on both.
2. Clear answers to three feasibility questions:
   - **Q1 — Minimal production JS:** can a content-driven page ship JS only for the *interactive* components it actually uses? That means no unused registered components, and no JS at all for purely presentational ones.
   - **Q2 — One-round-trip data:** can a page and everything it references, at any depth, be fetched in one database round trip, selecting only the fields that are needed?
   - **Q3 — Two render modes, one codebase:** can the editor preview be a fully client-rendered, fine-grained-reactive render that supports inline editing and drag-and-drop, while production renders the *same component code* on the server with minimal hydration, and both produce the same DOM?
3. A written report, `docs/FINDINGS.md`, covering Q1–Q3: what worked, what didn't, and the measurements taken.

This is partly a learning project. Elegance and clarity of the design matter as much as feature count. There's no business model, so no design choice is made for billing, metering, lock-in or hosting revenue.

---

## 2. Background: what we're keeping, what we're fixing

| Builder.io gets right (keep) | Builder.io gets wrong (fix) |
|---|---|
| Drag-and-drop editing on a live visual preview of the real page | Content schemas are configured in a UI and drift from the code |
| Inline text editing directly on the page | NoSQL storage: flexible, but slow at scale and without real relations |
| Arbitrary CSS on any component, so skilled editors can build pages with no code | Built-in CDN that can't be purged by key or tag, and performs badly with short TTLs |
| Components registered without changing their code; editor inputs configured flexibly; props injected at render time | Heavy reliance on client-side JS; designed before SSR was the norm |
| Editor plugins: custom inputs, panels and more | Every registered component ends up in every page's bundle |
| Figma-style multiplayer *(out of scope for now)* | Restricting which components each page type allows is awkward |
| Design tokens usable in the style editor | References cause waterfalls or overfetching (`includeRefs`, `noTraverse`, `enrich`) |
| | Wrapper elements around blocks, and the `noWrap` escape hatch, cause layout tangles and hydration errors |
| | "Symbols" (reusable sections) cause hydration and data-fetching bugs |
| | Tracking pixels injected into content cause hydration errors |
| | Tokens are cosmetic: content stores the resolved CSS, not a token reference |
| | The editor is heavy and slow on big pages, and fills the console with errors |

---

## 3. Principles

These settle trade-offs that the requirements don't cover explicitly.

1. **Code is the source of truth for structure; the database is the source of truth for content.** Nothing structural (types, fields, components, tokens, allowed children) is defined in the UI.
2. **Structure will change, so plan for it.** Every structural change in code has a defined, tested path for the content already stored (section 7.3).
3. **Two render modes, one component codebase.**
   - The editor preview is client-rendered and fully interactive.
   - Production is server-rendered with the least JS possible.
   - Components are written once and don't know which mode they're in.
4. **Production output is clean.** Published pages contain no editor code, editor attributes, wrapper elements, pixels or tracking.
5. **Declarative data needs.** Components declare what data they need. The system plans and runs the fetch. Components don't fetch content themselves.
6. **Integrity lives in the database.** Relationships are enforced by real constraints, not app-side conventions.
7. **Caching belongs to the host.** The CMS provides precise invalidation signals and never owns a CDN.
8. **The editor is part of your app.** It is extended with ordinary code, not a sandboxed plugin protocol.
9. **A framework-agnostic core.** Schema, storage, migrations, the fetch planner and validation don't depend on Solid, so another framework could be supported later by replacing only the rendering and editor layers.

---

## 4. Fixed decisions

| Decision | Choice | Why |
|---|---|---|
| Language | TypeScript everywhere, `strict` on | Schema-as-code depends on type inference |
| Runtime / package manager | Bun, with a workspaces monorepo | Owner's preferred toolchain |
| UI framework | **Solid 2.0**, for both the host app and the editor | Fine-grained reactivity suits live editing, and the owner wants to learn it. A mainstream framework may come later (principle 9) |
| SSR / app framework | Solid 2.0's official server-rendering setup: its Vite-based "Start mode" and server functions. Confirm the current recommended setup in the official docs first. Router choice is the agent's | SolidStart has moved to maintenance mode; Start mode replaces it |
| Database | PostgreSQL (16+). PGlite is fine for tests and local dev | SQL, real foreign keys, JSONB for tree-shaped data |
| Distribution model | An npm library installed into the host app, with the editor mounted as routes in that app (the Payload model) | No SaaS. Plugins are just imports |
| Config | One `cms.config.ts` in the host app declares content types, components, tokens and plugins | Single source of truth (principle 1) |
| Caching / CDN | None built in. The CMS emits cache tags and invalidation events (CACHE-*) | Principle 7 |
| Wrapper elements | None by default. A component opts into a wrapper explicitly, and only if it truly can't accept a class | Builder's wrappers and `noWrap` caused years of pain |

---

## 5. Recommended approaches (deviate with a recorded reason)

### Rendering

- **Production:**
  - Server-render the page.
  - The component registry maps each name to a lazy import.
  - The server knows exactly which components are on the page, so it emits preloads only for the *interactive* ones.
  - Components declared `static` render on the server with hydration disabled, and their code is never imported on the client. Check what Solid 2.0 offers here (a `NoHydration`-style boundary, islands, or something new) and record it in `docs/SOLID-NOTES.md`.
  - **Known hard case:** an interactive component whose slots contain static children (e.g. Tabs holding RichText). Ideally the children stay non-hydrated server HTML. The acceptable MVP fallback is that the interactive subtree hydrates fully. Record which approach you achieved.
- **Editor preview:**
  - A client-rendered app inside an iframe, with all registered components loaded (bundle size doesn't matter there).
  - The page document lives in a Solid store, so an edit becomes a fine-grained store update, not a re-render.
  - The preview uses the same component code and the same compiled style output as production.
  - Resolved reference data comes from the same fetch planner, through a server function, and is re-requested only when references change.
- **Mapping DOM to blocks without wrappers:**
  - Solid components return real DOM nodes, so the preview renderer can link each block's returned node(s) to its block id. Use a WeakMap, or an attribute set on the returned element in preview only.
  - Handle components that return several roots, or text nodes: the overlay uses the union of their bounding boxes.

### Storage

- Each structured content type gets its own table with typed columns.
- Block trees (page layouts) are stored as JSONB.
- Every reference found in a block tree is also extracted on save into a `content_refs` index table with real FKs.
- To make polymorphic references FK-able, use a shared `entries` base table (`id`, `type`, status, timestamps) plus per-type tables (class-table inheritance).

### Everything else

- **Query layer:** Drizzle or Kysely. Use its schema-diffing migration tooling as the base for MIGRATE-1, and wrap it rather than rebuilding it. Hand-written SQL is fine wherever the fetch planner needs it.
- **Fetching:** compile the page's projections into a single SQL statement (a recursive CTE over `content_refs` plus `json_agg`/lateral joins).
- **Editor state:** express every edit as an operation on the page document. Undo/redo needs this anyway.
- **Drag-and-drop:** a Solid-compatible DnD library, or a small custom implementation over pointer events if no library suits Solid 2.0.
- **Rich text:** a framework-agnostic editor (e.g. ProseMirror/TipTap core, or Lexical core) used from Solid, with content stored as structured JSON.
- **Style output:** compile block styles to static CSS on the server, either as atomic classes or as a scoped `<style>` emitted with the page. No runtime CSS-in-JS in production. In the preview, update styles through the same compiler output, applied live.

---

## 6. Glossary

- **Content type:** a code-defined schema, e.g. `product` or `blogPost`. Its instances are **entries**.
- **Page type:** a content type that also has a route, a block tree field and an allowed-component set.
- **Component:** a Solid component registered in config with a prop schema, and marked either `static` or `interactive`.
- **Block:** one instance of a component inside a block tree: component name, props, styles and slot children.
- **Slot:** a named place where a component accepts child blocks, with its own constraints.
- **Reference:** a typed pointer from a field or prop to another entry, with a declared **projection** (the fields needed from it).
- **Token:** a named design value, e.g. `color.brand.primary` or `space.4`.
- **Fragment (FUTURE):** a reusable block tree saved as an entry and placed on many pages, optionally with parameters. This would replace Builder "symbols". It is not built in the MVP; see FRAG-1.

---

## 7. Requirements

### 7.1 Schema-as-code & content modeling (`MODEL`)

- **MODEL-1 (MUST)** Content types, page types, components and tokens are declared in TypeScript in `cms.config.ts`. Nothing structural can be created or changed in the UI.
  - *Accept:* the editor has no schema-editing screens.
- **MODEL-2 (MUST)** TypeScript types are inferred from schema definitions, with no codegen step for TS types:
  - component props are inferred from the component's prop schema;
  - query results are inferred from the content type and projection.
  - *Accept:* a type-level fixture fails `tsc` when a component's props and its schema disagree.
- **MODEL-3 (MUST)** Supported field types:
  - text, rich text, number, boolean, enum/select, date/datetime;
  - asset (image/file), link (an internal reference or an external URL);
  - reference (single or many, to one or more target types, with a projection);
  - object/group, array of objects;
  - block tree (slot), token-valued (e.g. a color restricted to color tokens);
  - JSON (escape hatch).
  - Each field type defines its validation, its storage mapping, its default editor input and its migration behavior (MIGRATE-*).
- **MODEL-4 (MUST)** Validation runs on the server on every save and publish, against the code schema. The editor shows the same validation inline, using the same validators.
- **MODEL-5 (MUST)** Page types declare which components are allowed at the top level. Slots declare allowed component types and min/max children. Both are enforced in the editor (the palette only offers valid choices; invalid drops are refused) and in server validation.
- **MODEL-6 (SHOULD)** Fields support defaults, required/optional, help text, conditional visibility (`showIf`) and editor grouping, all declared in code.

### 7.2 Storage & querying (`DATA`)

- **DATA-1 (MUST)** Structured types are stored in relational tables with typed columns. Scalar fields are never stored only as JSON blobs.
- **DATA-2 (MUST)** Every reference, whether a top-level field or a prop nested inside a block tree, is backed by a database-enforced foreign key.
  - Deleting a referenced entry is blocked, and the error says where it is used.
  - *Accept:* a raw SQL `DELETE` of a referenced entry fails at the database.
- **DATA-3 (MUST)** "Where used" (reverse references) for any entry can be answered with an indexed query, and the editor shows it.
- **DATA-4 (MUST)** A typed query API for host-app code:
  - `cms.find(type, { where, orderBy, limit, offset/cursor, select })`, with filters on scalar fields and on fields of referenced entries;
  - inferred result types.
  - *Accept:* a reference-app listing ("products in category X, sorted by price") runs as one SQL statement.
- **DATA-5 (MUST)** Entries have draft and published states. Published reads never see draft data. Draft reads (preview) see drafts, falling back to published.
- **DATA-6 (SHOULD)** Version history per entry, with the ability to view and restore a prior version (restoring goes through MIGRATE-5).
- **DATA-7 (SHOULD)** A seed generator creates a large dataset (thousands of entries, hundreds of pages, deep reference chains) for measurement.

### 7.3 Schema evolution & migrations (`MIGRATE`)

Content outlives the code that defined it. Every kind of structural change needs a defined, tested path.

- **MIGRATE-1 (MUST)** Structured types: when config changes, the CLI diffs config against the last recorded schema snapshot and generates a migration file. Migration files are committed in the host repo, reviewed, and applied with `cms migrate`.
- **MIGRATE-2 (MUST)** No silent data loss:
  - Renaming a field or type is declared explicitly in config (e.g. `renamedFrom: "oldName"`) and produces a rename, not a drop-and-add.
  - Destructive changes (drop, narrowing type change) refuse to generate unless explicitly acknowledged, and must come with a data transform when existing rows would fail.
- **MIGRATE-3 (MUST)** Migration files can contain TypeScript data transforms (e.g. split `name` into `firstName`/`lastName`). The transforms run in the same transaction as the SQL.
- **MIGRATE-4 (MUST)** Block content (JSONB) changes:
  - Components declare a prop schema version plus migration functions (`migrations: { 2: (old) => new }`).
  - Components can be renamed (`renamedFrom`) or removed, with a declared replacement or removal strategy.
  - `cms migrate` rewrites stored block trees eagerly, and the `content_refs` index is kept consistent as it does.
- **MIGRATE-5 (MUST)** Drafts, published versions and version history are all covered:
  - Historical versions that aren't eagerly migrated are migrated on read or restore.
  - A restored old version is always valid against the current schema, or the restore is refused with a clear report.
- **MIGRATE-6 (MUST)** Token renames and removals are declared in config (`aliases`/`renamedFrom`). Stored token references are rewritten by `cms migrate`.
- **MIGRATE-7 (MUST)** `cms check` reports every stored entry, block or version that fails the current schema, with the entry, block path and error. `cms migrate status` reports pending migrations. The host app fails fast on startup in development if the database schema and config are out of sync.
- **MIGRATE-8 (MUST)** *Accept:* a scripted scenario in `verify` seeds data, then applies a series of changes, running `cms migrate` after each:
  - add a required field with a default;
  - rename a field;
  - change a field's type with a transform;
  - split one field into two;
  - rename a component;
  - change a prop's shape;
  - tighten a slot constraint;
  - rename a token.

  After each step, `cms check` is clean, no content is lost, and an old version restores correctly.
- **MIGRATE-9 (FUTURE)** Zero-downtime expand/contract migrations, where old and new code run against one database. Don't rule this out, but don't build it.

### 7.4 Component registry & rendering (`RENDER`)

- **RENDER-1 (MUST)** Components are registered in config by importing them and attaching a schema. Component source files don't import anything from the CMS.
  - Exceptions: optional helpers for inline editing (EDIT-6). Applying the generated `class` prop needs no helper.
- **RENDER-2 (MUST)** Each component is declared `static` (presentational, no client behavior) or `interactive`.
- **RENDER-3 (MUST) — Q1, part 1.** A published page's client JS includes only:
  - the host app's baseline;
  - the interactive components that actually appear on that page.
  - It includes no unused registered components, no static components and no editor code.
  - *Accept:* a build or network analysis check in `verify` loads three reference pages with disjoint component sets. It asserts each page loads none of the other pages' components, and that a page made only of static components loads no component code.
- **RENDER-4 (SHOULD) — Q1, part 2.** Static components inside an interactive component's slot stay non-hydrated (section 5, "Known hard case"). If this isn't achieved, record what was achieved and why in FINDINGS.md.
- **RENDER-5 (MUST)** Published HTML contains no editor-only attributes, wrapper elements, comments or scripts.
  - *Accept:* a snapshot check of the published HTML for each reference page.
- **RENDER-6 (MUST)** No hydration warnings, Solid dev diagnostics, or console errors on any reference page, in development or production builds.
  - *Accept:* a Playwright test loads every reference page and fails on any console warning or error.
- **RENDER-7 (MUST)** Content rendering does no client-side data fetching in production. Server and client render from the same serialized data.
- **RENDER-8 (MUST) — Q3.** Preview fidelity: for every reference page, the editor preview's DOM (with editor annotations removed) matches the production server-rendered DOM.
  - *Accept:* a normalized DOM comparison test in `verify`.
- **RENDER-9 (SHOULD)** An unknown or removed component degrades gracefully: nothing renders in production, a placeholder shows in preview, and the error is logged once per render.

### 7.5 Data fetching (`FETCH`)

- **FETCH-1 (MUST)** Every reference field and reference prop declares a **projection**: the fields it needs from the target, possibly nested through the target's own references. Projections are plain TypeScript objects.
- **FETCH-2 (MUST) — Q2.** Rendering a published page resolves the page and **all transitively referenced content** in **one database round trip**, with a hard maximum of two. This holds no matter how many references there are or how deep they go.
  - *Accept:* a query-counting harness renders pages with 0, 10 and 200 references at depths 1, 3 and 6, and the round-trip count stays ≤ 2.
- **FETCH-3 (MUST)** Only fields named in projections (plus ids and system fields) are selected.
  - *Accept:* the harness inspects the generated SQL.
- **FETCH-4 (MUST)** Reference cycles (entry ↔ entry) are handled. Cyclic projections are rejected when the config loads, and data cycles are bounded by a configurable maximum depth.
- **FETCH-5 (MUST)** Publishing is blocked, with a list of the offending references, when published content would point at entries that have no published version.
- **FETCH-6 (SHOULD)** Components can declare **query props**: a data dependency computed from props, e.g. "latest N posts tagged T", plus a projection. These are batched into the same round trip as references.
- **FETCH-7 (COULD)** Escape hatch: a server-side data function may call `cms.find` directly. This is documented as outside the round-trip guarantee.

### 7.6 Caching & invalidation (`CACHE`)

- **CACHE-1 (MUST)** Every page render returns its **dependency set**: the ids of every entry and asset that was read, and tags for any query props.
- **CACHE-2 (MUST)** A host adapter can apply the dependency set as cache tags, and emit `Cache-Tag`/`Surrogate-Key` headers for CDNs.
- **CACHE-3 (MUST)** Publishing or unpublishing an entry emits an invalidation event listing every affected tag, including pages that depend on the entry through references at any depth.
  - Events go to an in-process hook and an optional webhook.
  - *Accept:* a page references a product, whose projection includes its category's name. Publishing that category invalidates the page and nothing unrelated.
- **CACHE-4 (MUST)** The CMS sets no cache headers by default and owns no CDN.

### 7.7 Styling & design tokens (`STYLE`)

- **STYLE-1 (MUST)** Tokens are defined once in code, in a structured format (W3C Design Tokens–style groups: color, space, font, radius, shadow, breakpoints, and so on).
- **STYLE-2 (MUST)** Stored block styles keep token values as symbolic references (`{ token: "color.brand.primary" }`), never as resolved CSS. Raw values are allowed, but stored distinctly.
  - *Accept:* change a token's value in config and the published pages reflect it with no content change.
- **STYLE-3 (MUST)** Tokens are emitted as CSS custom properties. A Tailwind adapter generates a Tailwind theme from the same token source, so code and editor share one design system.
- **STYLE-4 (MUST)** Any block can take arbitrary CSS properties, responsive per breakpoint, plus `:hover`/`:focus` states (SHOULD).
  - Styles compile to static CSS.
  - The component receives a generated `class` and applies it to its root element. **No wrapper is added** unless the component explicitly declares it needs one.
  - The generated class name is deterministic, so server and client always agree.
- **STYLE-5 (SHOULD)** Config can limit which CSS properties, and whether raw (non-token) values, are allowed per role or per page type.

### 7.8 Visual editor (`EDIT`)

**Canvas**

- **EDIT-1 (MUST)** The preview runs in an iframe inside the host app, uses the real components and styles, and is client-rendered (section 5).
- **EDIT-2 (MUST)** Hovering and selecting blocks shows outlines and labels without changing the page's layout or adding wrapper elements.
- **EDIT-3 (MUST)** Drag and drop:
  - from a component palette onto the canvas;
  - within the canvas, and within a layer-tree panel;
  - drop targets respect page-type and slot constraints (MODEL-5) and show drop indicators.
- **EDIT-4 (MUST)** Edits appear in the preview through fine-grained updates, without remounting unrelated parts of the page.
  - *Accept:* a test edits one block's prop and asserts that the other blocks' DOM nodes are the same node instances.
- **EDIT-5 (MUST)** Props panel, generated from the selected block's schema using each field type's default input. Custom inputs come through plugins (EXT-1).
- **EDIT-6 (MUST)** Inline text editing on the canvas for text and rich-text props.
  - A component opts in by marking the element that renders the prop, with a helper or attribute that does nothing in production.
- **EDIT-7 (MUST)** Style panel: per-block CSS editing with token pickers, a breakpoint switcher, and a choice between token and raw value.
- **EDIT-8 (MUST)** Reference picker: search, filter and select entries of the allowed target types, showing a preview of each result.
- **EDIT-9 (MUST)** Undo/redo, plus delete, duplicate, and copy/paste of blocks (within a page; across pages SHOULD). Standard keyboard shortcuts.
- **EDIT-10 (MUST)** Saving drafts (autosave), publishing, unpublishing, and viewing a draft at its real URL through a secure preview token.

**Structured data & assets**

- **EDIT-11 (MUST)** List and table views for structured types with filtering, sorting and pagination (using DATA-4), plus forms generated from the schema.
- **EDIT-12 (SHOULD)** Asset library: upload, browse and pick images and files, recording dimensions and alt text. Storage goes through an adapter: local filesystem for MVP.

**Quality**

- **EDIT-13 (MUST)** The editor produces no console errors or warnings, including Solid dev diagnostics, across the full e2e suite.

### 7.9 Reusable fragments (`FRAG`, FUTURE)

Builder-style symbols are **not** built in the MVP. The MVP design must keep them possible:

- **FRAG-1 (FUTURE, constraint is MUST)** The storage model, `content_refs` index, fetch planner, cycle detection and renderer must not assume block trees only exist at a page's root. A block-tree field on a non-page type, reached through a reference, must be something the design could resolve in the same fetch and render inline in the same tree.
  - *Accept:* `docs/DECISIONS.md` has an entry explaining how fragments would plug in, and what would change.

### 7.10 Extensibility (`EXT`)

- **EXT-1 (MUST)** Custom field inputs: a plugin supplies a Solid component for a field type, or for one specific field. It gets the value, a setter and validation state.
- **EXT-2 (MUST)** Custom editor panels and toolbar actions, registered in config.
- **EXT-3 (MUST)** Lifecycle hooks per content type: `beforeValidate`, `beforeSave`, `afterSave`, `afterPublish`, `afterUnpublish`.
- **EXT-4 (MUST)** Access control as code: functions deciding read, create, update and publish per type, given the user and the entry.
  - The MVP has one simple local auth provider.
- **EXT-5 (MUST)** A plugin is an ordinary object or function added to config that can contribute any of EXT-1 to EXT-4, plus content types and components.
  - *Accept:* the reference app contains two real plugins:
    1. a custom color-swatch input;
    2. an "SEO" plugin that adds fields to every page type and a panel that previews the search snippet.

### 7.11 Quality (`QUAL`)

- **QUAL-1 (MUST)** Measure and report, without targets. Record each of these in FINDINGS.md, measured on the DATA-7 dataset:
  - published page read time;
  - preview latency for typing, style changes and structural edits on a large page;
  - editor JS size;
  - selection and drag responsiveness on a ~500-block page.

  The measurement scripts live in the repo so they can be re-run.
- **QUAL-2 (MUST)** The CMS injects no tracking, pixels or telemetry.
- **QUAL-3 (MUST)** Every public API is typed with no `any` leaking into host-app code.
- **QUAL-4 (SHOULD)** A getting-started doc that takes a fresh Solid app to an editable page.

---

## 8. Reference app

A small but realistic site, `apps/reference`, that exercises everything and serves as the test bed.

- **Content types:**
  - `product` (name, price, image, category ref, related products many-ref);
  - `category`;
  - `author`;
  - `blogPost` (rich text body, author ref, tags);
  - `siteSettings` (a singleton used by the header and footer).
- **Page types:**
  - `landingPage`: broad component set;
  - `blogPage`: restricted component set (MODEL-5);
  - `productPage`: bound to a `product` entry.
- **Components (≥12), a mix of static and interactive:**
  - Hero, Section/Container (slot), Grid (slot with constraints), RichText, Image, Button/Link, ProductCard (ref with projection);
  - ProductCarousel (interactive, many-ref), Accordion (interactive), Tabs (interactive, multiple slots holding static children, for RENDER-4), LatestPosts (query prop), Newsletter form (interactive).
  - Grid, Tabs and at least one component that returns multiple root nodes must work with no wrapper element.
- **Header and footer** are code components that read `siteSettings` (fragments are FUTURE).
- **Tokens:** colors, spacing, type scale, radii and breakpoints, shared with a Tailwind config.
- **Seed script:** a small hand-written demo dataset, plus the DATA-7 large generator.

---

## 9. Milestones (risk-first)

Each milestone ends with `bun run verify` green and a commit. Update `docs/PROGRESS.md` at every milestone.

| # | Milestone | Exit criteria |
|---|---|---|
| **M0** | Scaffolding & Solid 2.0 orientation | Monorepo (`packages/core` with no framework dependencies, `packages/solid`, `packages/editor`, `apps/reference`); Postgres or PGlite wired up; `verify` runs typecheck, lint, tests, and Playwright with console-error failure; `docs/SOLID-NOTES.md` started (WORK-7) |
| **M1** | **Q1 spike:** config, registry, production rendering | Config API; components registered as static or interactive; block trees seeded by script and server-rendered; RENDER-3, 5, 6, 7 passing; RENDER-4 attempted. Findings recorded |
| **M2** | **Q2:** storage, references, fetching | MODEL-1 to 4, DATA-1/2/3/5, FETCH-1 to 4, CACHE-1/3. Query-count harness green |
| **M3** | **Q3 spike:** editor shell and client preview | Editor routes mounted; iframe preview rendering from a Solid store; selection overlay with no wrappers; props panel; draft save; EDIT-4 and RENDER-8 passing. Findings recorded |
| **M4** | Migrations | MIGRATE-1 to 8, including the scripted scenario. This comes early on purpose: every later milestone changes schemas and benefits from it |
| **M5** | Styling & tokens | STYLE-1 to 4, plus the style panel (EDIT-7) |
| **M6** | Full editing | EDIT-3, 5, 6, 8, 9, 10; MODEL-5 enforcement |
| **M7** | Structured data UI & caching | EDIT-11, DATA-4, FETCH-5, CACHE-2, DATA-6 |
| **M8** | Extensibility | EXT-1 to 5, with the two reference plugins |
| **M9** | Measurement & write-up | QUAL-*, DATA-7, EDIT-13, FRAG-1 decision entry; FINDINGS.md finished |
| **M10** | Remaining SHOULD/COULD | In priority order |

---

## 10. Non-goals for the MVP

- Multiplayer editing.
- Localization.
- Fragments / symbols (but see FRAG-1).
- Importing from Builder.io.
- Multi-tenancy, a hosted SaaS, billing, usage metering, built-in analytics.
- A built-in CDN or hosting.
- A/B testing, audience targeting or personalization.
- Scheduled publishing, approval workflows, comments.
- UI frameworks other than Solid.
- Zero-downtime migrations (MIGRATE-9).
- Production-grade auth and image transformation.
- Numeric performance targets (QUAL-1).

---

## 11. Working agreements for the agent

- **WORK-1** Keep `docs/PROGRESS.md` current: per-requirement status (todo / in progress / done / blocked) and the next step. Keep `docs/DECISIONS.md` as short ADRs: context, decision, alternatives, consequences.
- **WORK-2** `bun run verify` is the single gate: typecheck, lint, tests, acceptance harnesses (query count, bundle analysis, DOM fidelity, console-clean Playwright, migration scenario). Never mark a requirement done without its check in `verify`.
- **WORK-3** Write tests for behavior and acceptance criteria, not for things the type system already guarantees. Keep comments minimal.
- **WORK-4** Commit each verified chunk, using conventional commits. Don't push unless asked.
- **WORK-5** Don't stop to ask. When something is ambiguous, pick the simplest reversible option, record it in DECISIONS.md, and continue.
  - Stop and write up only if a **fixed decision** (section 4) looks infeasible. That outcome is itself a valid finding: document the evidence and the alternatives.
- **WORK-6** Prefer established libraries over building from scratch. Check that they're compatible with Solid 2.0 before adopting them, and don't build general infrastructure the requirements don't need.
- **WORK-7** Solid 2.0 is new.
  - Before writing Solid code, read the official Solid 2.0 docs and release notes: async in the reactive graph, removed APIs (`createResource`, `batch`, `onMount` → `onSettled`, etc.), Start mode, server functions and hydration.
  - Don't write Solid 1.x patterns from memory.
  - Keep `docs/SOLID-NOTES.md` with the API facts you confirmed and the gotchas you hit.
  - Treat Solid's dev-mode diagnostics as errors.

---

## Appendix A — Illustrative config sketch (not binding)

```ts
// cms.config.ts
import { defineConfig, type, page, f } from "@cms/core";
import { component } from "@cms/solid";
import { ProductCard } from "./components/ProductCard";
import { Tabs } from "./components/Tabs";
import { tokens } from "./design/tokens";

const product = type("product", {
  name: f.text({ required: true }),
  price: f.number(),
  image: f.asset({ accept: "image/*" }),
  category: f.ref("category", { select: { name: true, slug: true } }),
  subtitle: f.text({ renamedFrom: "tagline" }),
});

const productCard = component(ProductCard, {
  name: "ProductCard",
  mode: "static",
  version: 2,
  props: {
    product: f.ref("product", {
      select: { name: true, price: true, image: { url: true, width: true, height: true } },
    }),
    showPrice: f.boolean({ default: true }),
  },
  migrations: { 2: ({ hidePrice, ...rest }) => ({ ...rest, showPrice: !hidePrice }) },
});

const tabs = component(Tabs, {
  name: "Tabs",
  mode: "interactive",
  props: { labels: f.array(f.text()) },
  slots: { panels: { allow: ["RichText", "Image", "ProductCard"], repeat: "labels" } },
});

export default defineConfig({
  tokens,
  types: [product /* ... */],
  pages: [
    page("landingPage", {
      route: "/:slug",
      fields: { title: f.text({ required: true }) },
      allow: [productCard, tabs /* ... */],
    }),
  ],
  plugins: [/* seoPlugin(), swatchInput() */],
});
```
