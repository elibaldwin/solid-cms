# Code-First Visual CMS — v2 Requirements: Make It Real

Status: v2.2 (2026-12-01): VIEW-5 reworded by v10's BP-1 and BP-2. v2.1 (2026-11-19), with the owner's answers folded in. Builds on [REQUIREMENTS.md](REQUIREMENTS.md) (v1), [FINDINGS.md](FINDINGS.md) and [PROGRESS.md](PROGRESS.md).

---

## 0. How to use this document

v1 proved the architecture works. v2 makes it feel like a product someone would choose to use.

- **v1 still applies.** Every v1 requirement that is done stays done: `bun run verify` must stay green, and v1's checks must not be weakened to make room for v2. v1's working agreements (section 11 of v1) carry over unchanged.
- **IDs and priorities** work as in v1:
  - **MUST**: v2 fails without it.
  - **SHOULD**: expected, but may slip if blocked.
  - **COULD**: only after the MUSTs and SHOULDs are done.
  - **FUTURE**: out of scope, but don't rule it out.
- **Still no numeric performance targets.** Measure and record.
- **Visual quality can't be fully checked by a test.** So v2 adds a **review gallery** (REVIEW-1): screenshots the owner looks through after each milestone. Where a requirement says "polished", the gallery is the evidence, together with the concrete rules in section 4.
- **Work through the milestones in section 8, in order.** Leftover v1 items (v1's M10) are folded into them where the demos need them.
- **All open questions are answered** (section 9). There's nothing to wait on.

---

## 1. Goals

1. **Real infrastructure:**
   - PostgreSQL running in Docker is the primary database for development, tests and demos.
   - Content persists across restarts.
   - The v1 measurements are re-taken over a real connection.
2. **An editor that looks and feels designed:**
   - it has its own design system, `@cms/ui`;
   - plugins use and extend the same design system;
   - the host app can theme it.
3. **A preview canvas you can test against:**
   - device presets, free resizing and custom screen sizes;
   - a light/dark toggle for the rendered site.
4. **A style editor that is intuitive:**
   - specialized controls for common CSS, grouped into collapsible sections;
   - design tokens offered first;
   - raw CSS properties as the escape hatch.
   - It should be clearly better than Builder's in the places where Builder confuses (section 5.4).
5. **Reusable fragments** (Builder's "symbols", done right): built from content, parameterized, fetched in the same round trip as the page, and rendered in the same server tree.
6. **Three realistic demo sites,** each pushing the system in a different direction, each with its own design system (light and dark) and real stock photos:
   - a local newspaper;
   - an online store;
   - a restaurant group.
7. **The content-platform features those demos need:**
   - query props;
   - an asset library with responsive images;
   - a real rich text editor;
   - starter blocks;
   - page management;
   - navigation menus;
   - scheduled publishing.

---

## 2. Fixed decisions (in addition to v1 section 4)

| Decision | Choice | Why |
|---|---|---|
| Database | PostgreSQL 17, run with Docker Compose (`compose.yaml` at the repo root, pinned image tag). PGlite stays as a secondary adapter for zero-setup trials | The owner has OrbStack installed. A pinned container is reproducible and the agent can start and stop it unattended |
| Docker CLI | `~/.orbstack/bin/docker`. Scripts must not assume it's on the PATH; the `db:*` scripts find it. If the daemon isn't responding, run `open -a OrbStack` | Non-interactive shells may not load the OrbStack PATH |
| Editor UI | A new workspace package, `@cms/ui`: tokens plus Solid components. Every editor screen and every plugin UI is built from it | Goal 2 |
| Editor theme | **Light first.** The editor opens in its light theme. A polished dark theme is available as a user preference | Owner's choice |
| Demos | Three new apps: `apps/demo-news`, `apps/demo-store`, `apps/demo-restaurant`. `apps/reference` stays as the conformance test bed | Goal 6 |
| Photos | Openly licensed stock photos (Unsplash or Pexels license, or CC0), each listed in the demo's `ASSETS.md` | Owner's choice |
| Brands and content | Every demo brand, town, product, dish and person is fictional. No real organization's name, logo or look | Avoid impersonation, keep it clean |

---

## 3. Recommended approaches (deviate with a recorded reason)

- **Postgres driver:** `postgres` (porsager) or Bun's built-in `Bun.sql`, whichever handles the planner's statement shapes and runs under both Bun and Vite SSR. Keep the existing `Db`/`Queryable` interface so PGlite and Postgres are swappable.
- **Test isolation:** each test file gets its own database, created from a migrated template database with `CREATE DATABASE … TEMPLATE …`. This keeps tests parallel and fast.
- **Headless UI primitives:** use Kobalte (or another Solid headless library) for popovers, menus, comboboxes and dialogs *if* it works with Solid 2.0. Otherwise build small primitives inside `@cms/ui`. Record what you found in `SOLID-NOTES.md`.
- **Icons:** Lucide (MIT), through its Solid package if that works with 2.0, or as inlined SVGs.
- **Rich text:** ProseMirror or TipTap core, used from Solid. v1 already stores ProseMirror JSON, so no content migration should be needed.
- **Images:** `sharp` for transforms behind an `ImageTransformer` adapter, serving resized, cached variants as AVIF/WebP/JPEG with `srcset`.
- **Fonts:** self-hosted open-licensed fonts (SIL OFL), e.g. from Google Fonts, committed under each demo's `public/fonts`.
- **Preview color scheme:** set `color-scheme: light | dark` on the preview `<iframe>` element. Per the CSS Color Adjustment spec, that drives `prefers-color-scheme` inside the framed document. Check this in Chromium, WebKit and Firefox, and record the results in DECISIONS.md. If a browser doesn't follow the spec, fall back to a theme attribute the host declares (VIEW-6).
- **Fragments:** follow DECISIONS 0013, the plan recorded during v1:
  - a `fragment` content type with a `blocks` field;
  - a built-in `Fragment` component that references it;
  - the planner nests the `cms_refs` aggregation one level per fragment;
  - island ids prefixed with the instance's block id.

---

## 4. Editor UI principles

These make "polished" concrete enough to build and review against.

1. **Calm, dense, professional.** The references are pro tools' property panels: Figma, Webflow, Linear, Builder. That means:
   - a 13px UI font and a 4px spacing grid;
   - one neutral gray ramp and one accent color;
   - controls 28px tall;
   - no decorative chrome.
2. **Light first.** The light theme is the default and gets the most care. The dark theme is a complete, polished option, chosen in user preferences: Light, Dark, or Match system.
3. **Every control has a hover, focus-visible, active, disabled and invalid state.** Keyboard focus is always visible.
4. **Show state honestly.** Saving, saved, unsaved changes, validation errors, publish state and "draft differs from published" are always visible, without opening anything.
5. **Empty states, loading states and errors** are designed, not left blank or written as raw text.
6. **No layout breakage at 1280×800 or above.** Panels have sensible minimum widths, resize, and collapse.
7. **The canvas is the hero.** Chrome recedes. The selected block is unmistakable.
8. **Copy is short and plain.** The UI never shows internal ids (contrast with Builder's "Builder ID" field).

---

## 5. Requirements

### 5.1 Postgres & persistence (`PG`)

- **PG-1 (MUST)** A Postgres adapter in `@cms/core` implementing the existing `Db` interface: pooled connections, transactions, and the same planner SQL.
  - *Accept:* the full core test suite passes against Docker Postgres.
- **PG-2 (MUST)** `compose.yaml` with a pinned `postgres:17` image, a named volume and a healthcheck, plus scripts:
  - `bun run db:up`;
  - `bun run db:down`;
  - `bun run db:reset` (drop, migrate, seed);
  - `bun run db:psql`.
- **PG-3 (MUST)** `bun run verify` starts the database if it isn't running, and runs the core, app and e2e suites against Postgres. A smaller PGlite smoke suite also runs, so that adapter stays honest.
- **PG-4 (MUST)** Each app reads `DATABASE_URL` and persists content across restarts. Seeding happens only through an explicit `db:seed`, never on every boot. The in-memory reseed from v1 remains only for e2e runs.
- **PG-5 (MUST)** Migrations (`cms migrate`, `migrate status`, `check`) and the MIGRATE-8 scenario run against Postgres.
- **PG-6 (MUST)** Re-run QUAL-1, and the FETCH-2 timings, against Docker Postgres. Add a v2 section to FINDINGS.md comparing the results with PGlite.
- **PG-7 (SHOULD)** Use Postgres features where they clearly help, with each one recorded in DECISIONS.md:
  - full-text search for `cms.find` (`search: "…"`);
  - `LISTEN/NOTIFY` for invalidation events.
- **PG-8 (SHOULD)** Optimistic concurrency: saving a draft that someone else saved since you loaded it is refused, with a clear message and a way to reload. (Real multiplayer is still out of scope.)

### 5.2 Editor design system & shell (`UI`)

- **UI-1 (MUST)** `@cms/ui` provides:
  - **Tokens:** color ramps, a semantic color layer, spacing, type, radius, shadow, motion, z-index. Tokens are CSS custom properties, with light values (the default) and dark values.
  - **Components:** Button and IconButton; Input; NumberInput with a unit picker and scrubbing; Select; Combobox; SegmentedControl; Toggle; Checkbox; Slider; ColorSwatch and ColorPicker; Popover; Tooltip; Menu and ContextMenu; Dialog; Tabs; a collapsible Section; Toast; Badge; EmptyState; Skeleton; a resizable Panel; a Tree (for the outline); Kbd.
  - It is built only from the tokens above, with no hard-coded colors or sizes in components.
- **UI-2 (MUST)** Theming:
  - the host can override `@cms/ui` tokens (brand accent, logo, product name) from `cms.config.ts`;
  - plugins import `@cms/ui` and automatically match the theme and dark mode;
  - each editor user's theme preference (Light, Dark, Match system; default Light) is stored per user.
  - *Accept:* the reference app sets a custom accent and logo, and the EXT plugins render with it in both themes.
- **UI-3 (MUST)** Accessibility: every `@cms/ui` component is keyboard-operable, with correct ARIA roles.
  - *Accept:* an axe-core check runs on every editor screen in e2e, in both themes, and fails on any serious or critical violation.
- **UI-4 (MUST)** Every editor screen is rebuilt on `@cms/ui`: the page list, the page editor, structured-data lists and forms, and sign-in. The ad-hoc `styles.ts` string goes away.
- **UI-5 (MUST)** The page editor shell:
  - a top bar with breadcrumbs (site › page), save state, the viewport controls (VIEW-*), undo/redo, preview and publish actions;
  - a left panel with tabs: Outline (tree) and Insert (palette with search, groups and thumbnails or icons, including a Fragments group);
  - a center canvas;
  - a right panel with tabs: Content (props), Style, and Page (page fields and SEO).
  - Panels are resizable and collapsible.
- **UI-6 (MUST)** Canvas interactions:
  - hover and selection outlines styled by the editor theme;
  - a floating block toolbar on the selected block (parent, move up/down, duplicate, delete, more);
  - a right-click context menu;
  - a breadcrumb of the selected block's ancestors.
- **UI-7 (SHOULD)** A keyboard shortcut overlay (`?`) and a command palette (`⌘K`) for go-to-page, insert-block, switch-viewport and the common actions.
- **UI-8 (SHOULD)** Structured-data screens:
  - lists with configurable columns, saved filters and bulk publish/unpublish;
  - forms with field grouping and `showIf` (finishes v1 MODEL-6), sticky actions and a version history drawer.
- **UI-9 (SHOULD)** Toasts for completed actions. Inline, field-level errors, plus a validation summary that links to each error.

### 5.3 Preview viewport & color scheme (`VIEW`)

- **VIEW-1 (MUST)** Device presets in the top bar: Desktop, Tablet and Mobile by default, derived from the site's breakpoint tokens. Choosing one sets the preview iframe's width, and its height for device-shaped presets.
- **VIEW-2 (MUST)** A freely resizable canvas:
  - drag handles on the iframe's edges (width always; height optional);
  - a live `width × height` readout that can also be typed into;
  - a ruler above the canvas marking each breakpoint threshold, with gentle snapping at the thresholds.
- **VIEW-3 (MUST)** Custom screen sizes:
  - The host declares viewport presets in config, e.g. `editor: { viewports: [{ name: "Small phone", width: 360, height: 740 }, …] }`. These extend or replace the defaults.
  - Editors can save their own presets from the current size (SHOULD). They're stored per user.
- **VIEW-4 (MUST)** Zoom (fit, 50%, 75%, 100%, 125%) independent of the viewport width. The preview always renders at its true CSS width, so media queries are correct, and is only scaled visually. A wide desktop viewport fits on a laptop screen.
- **VIEW-5 (MUST)** (Reworded 2026-12-01 by v10's BP-1 and BP-2, on the owner's word.) The breakpoint being edited in the style panel is chosen, starts at Base, and the panel says which one and where an edit applies. Choosing a breakpoint wider than the preview widens the preview to show it; narrowing the preview below the chosen one returns to Base. As first written, style editing followed the viewport: the breakpoint edited was the one active at the preview's width.
- **VIEW-6 (MUST)** A preview color-scheme toggle in the top bar: System, Light or Dark.
  - It affects **only the rendered preview**, never the editor's own theme.
  - Inside the preview, `prefers-color-scheme` matches the choice (section 3).
  - If a browser doesn't follow the spec, the fallback is a host-declared convention, e.g. `editor: { colorScheme: { attribute: "data-theme" } }`, set on the preview's root element.
  - The choice is stored per user.
- **VIEW-7 (MUST)** Tokens can have per-scheme values, e.g. `{ $value: { light: "#fff", dark: "#111" } }`.
  - Such tokens compile to custom properties that switch under `prefers-color-scheme`, and under the VIEW-6 fallback attribute when one is declared.
  - The style panel's swatches show both values.
  - The Tailwind adapter emits both.
  - A raw (non-token) color stays the same in both schemes. Per-scheme overrides of raw values are a COULD, offered as a state like `:hover` (STYLEUI-4).
- **VIEW-8 (MUST)** *Accept:*
  - e2e tests resize the canvas by dragging and by typing, and check that the preview's media queries and the style panel's breakpoint both follow;
  - they select a custom preset declared in config;
  - they toggle the preview's color scheme and assert that a demo page's computed colors change while the editor's own colors don't;
  - RENDER-8 fidelity is also checked in dark mode, against production rendered with dark color scheme emulation.
- **VIEW-9 (SHOULD)** The viewport size, zoom and color scheme are kept in the editor URL, so a shared editor link reproduces the view. Signed draft-preview links (v1 EDIT-10) can carry a color scheme.

### 5.4 Style editor (`STYLEUI`)

The model is Builder's sectioned style panel, without the confusion visible in Builder's version. The specific fixes are called out below.

- **STYLEUI-1 (MUST)** Collapsible sections, each with specialized controls:

  | Section | Controls |
  |---|---|
  | **Layout** | `display` (as a segmented control); for flex and grid, direction, wrap, justify, align and gap, with visual alignment pickers; grid columns and rows |
  | **Size** | width, height, min and max, each with unit or `auto`/`none`, plus aspect-ratio |
  | **Spacing** | a box-model diagram for margin and padding: click a side to edit it, with modifiers to set all sides or both axes; token steps first |
  | **Position** | position, inset sides, z-index |
  | **Typography** | font family (from tokens), size, weight, line-height, letter-spacing, color, alignment, decoration, transform |
  | **Background** | color, image (from the asset library) with size, position and repeat, and a gradient (SHOULD) |
  | **Border** | style, width and color per side or all sides; radius per corner or all corners |
  | **Effects** | opacity, box shadow and text shadow (as tokens or custom), plus filter and blur (SHOULD) |
  | **Visibility** | hide per breakpoint |
  | **Custom CSS** | the escape hatch (STYLEUI-6) |

- **STYLEUI-2 (MUST)** Tokens come first:
  - Each control offers the tokens that fit it (color swatches, the spacing scale, the type scale and so on) before raw values.
  - A token value is shown by its name with a preview, e.g. a swatch plus "brand/primary" (with both scheme values for VIEW-7 tokens), or a small scale bar plus "space/4".
  - Switching to a raw value is one click and shows a unit picker.
- **STYLEUI-3 (MUST)** Set, unset and inherited are always distinguishable. Builder's panel shows "0px" for both a property set to 0 and one that was never set. The fix:
  - **Unset** controls show the *computed* value from the preview as a muted placeholder.
  - **Set** values are full-contrast, with a per-property reset.
  - Values **inherited** from a wider breakpoint, or from the base state, show where they come from and can be overridden in place.
  - Each section header shows a dot when anything in it is set at the current breakpoint and state.
- **STYLEUI-4 (MUST)** Breakpoints and states:
  - The breakpoint being edited is chosen and starts at Base (VIEW-5, as reworded by v10).
  - A state switcher covers base, `:hover`, `:focus-visible` and `:active`.
  - Edits apply to the current breakpoint and state only.
- **STYLEUI-5 (MUST)** Components declare which style sections apply to them, with sensible defaults. For example, a text-only block hides Layout's flex controls unless it is `display: flex`. This continues v1's STYLE-5, restricting properties and raw values per page type or role.
- **STYLEUI-6 (MUST)** The custom CSS escape hatch:
  - Add any property, with autocomplete of valid CSS property names and value validation.
  - Unlike Builder, **a property edited through a dedicated control is never listed again here.** This section lists only properties that have no dedicated control. A property typed here that does have one moves to that control.
- **STYLEUI-7 (SHOULD)** Copy and paste styles between blocks. "Clear all styles at this breakpoint".
- **STYLEUI-8 (SHOULD)** Named style variants that a component declares (e.g. Button: primary, secondary, ghost) are offered as a first choice, above free styling.
- **STYLEUI-9 (SHOULD)** HTML and semantics:
  - components may declare allowed element choices (e.g. Section as `section`, `article` or `div`), which editors pick from;
  - every block can have an anchor `id` for in-page links;
  - free-form attributes stay out (an `aria-label` override is a COULD).
- **STYLEUI-10 (MUST)** *Accept:* e2e tests drive every section's controls and assert the compiled CSS and the preview. A "set vs unset vs inherited" test covers STYLEUI-3, across two breakpoints and the hover state.

### 5.5 Fragments (`FRAG`)

Builder's "symbols", rebuilt on v1's foundations. A fragment is **content**: a reusable block tree saved as an entry. Its structure still comes from code-defined components (v1 principle 1).

- **FRAG-2 (MUST)** Creating fragments:
  - From a selection of one or more sibling blocks, "Create fragment" saves them as a new `fragment` entry and replaces the selection with an instance.
  - Fragments have draft and published states, version history, and where-used, like any entry.
- **FRAG-3 (MUST)** Placing and editing:
  - Fragments appear in the Insert panel's Fragments group, with search.
  - An instance shows as one node in the outline, with a distinct style on the canvas.
  - **Edit in place:** a clear boundary on the canvas, and a banner saying "Editing fragment, used on N pages".
  - **Open in isolation:** its own canvas, with the full viewport controls.
- **FRAG-4 (MUST)** Parameters:
  - A fragment exposes chosen props of its inner blocks as **parameters**, e.g. "the Heading's text" or "the Button's link".
  - A parameter inherits that prop's code-defined field type, so parameters create no new schema in the UI.
  - Each instance sets its parameter values in the Content panel; unset parameters fall back to the fragment's own values.
  - Exposing style values as parameters is a COULD.
- **FRAG-5 (MUST)** Site-wide fragments: header, footer and similar are fragments referenced from `siteSettings` (or a page type's layout fields), and edited like any other fragment. All three demos use them.
- **FRAG-6 (MUST)** Fetching and rendering:
  - A page's fragments, fragments inside fragments, their parameters, and every reference inside them are all resolved in **the page's single round trip** (FETCH-2).
  - They render inline in the same server tree, with no wrapper element, no separate fetch, and no hydration boundary of their own.
  - Islands inside fragments work, including the same fragment appearing twice on one page.
  - *Accept:*
    - FETCH-2's harness adds fragments nested three deep, with parameters, and still counts one round trip;
    - RENDER-3, RENDER-5, RENDER-6 and RENDER-8 pass on pages that use fragments;
    - an island inside a twice-placed fragment hydrates both times.
- **FRAG-7 (MUST)** Integrity:
  - A fragment that contains itself, directly or through other fragments, is refused on save.
  - Deleting a fragment that is in use is blocked, with where-used.
  - FETCH-5's publish rules apply.
  - Publishing a fragment invalidates every page that uses it, directly or through another fragment (a CACHE-3 test).
- **FRAG-8 (MUST)** Placement constraints: a fragment can be placed only where all of its root blocks are allowed (MODEL-5). This is checked in the palette, on drop, and in server validation.
- **FRAG-9 (MUST)** Detach: converting an instance into ordinary blocks, with parameter values applied. Undo restores the instance.
- **FRAG-10 (MUST)** Migrations: MIGRATE-4's content pass covers fragment trees and parameter bindings. Renaming a component or prop updates the bindings that point at it.

### 5.6 Content platform for real sites (`PLAT`)

- **PLAT-1 (MUST)** Query props (v1 FETCH-6): a component declares a query from its props (type, filter, sort, limit, paging) plus a projection.
  - Query props are batched into the page's single statement.
  - Their tags go into the dependency set (finishes CACHE-1).
  - Pagination is supported through the URL.
- **PLAT-2 (MUST)** Asset library (v1 EDIT-12):
  - upload by drag-and-drop or picker, through a storage adapter (local filesystem; S3-compatible is a SHOULD);
  - folders or tags, search, alt text, credit and license fields, and a focal point;
  - "where used";
  - preventing the deletion of an asset that is in use.
- **PLAT-3 (MUST)** Responsive images:
  - an `<Image>` helper renders `srcset` and `sizes` from the asset and the transform adapter, honoring the focal point for crops;
  - variants are generated on demand and cached on disk;
  - width and height are always set, so layout doesn't shift.
- **PLAT-4 (MUST)** A rich text editor built on a real library. It has:
  - a toolbar with marks, headings, lists, quote, code and horizontal rule;
  - links to internal entries (references that are FK-backed and tracked in `content_refs`) and to external URLs;
  - inline images from the asset library;
  - embedded blocks (an allowlisted set of components inside rich text, e.g. PullQuote or ProductCard), which the newspaper needs.
  - Paste from Google Docs and Word is cleaned.
  - This replaces v1's `contenteditable` approach (DECISIONS 0025), both in the props panel and inline on the canvas.
- **PLAT-5 (MUST)** Starter blocks: a `@cms/blocks` package of generic, token-driven building blocks that any host can register:
  - Box, Stack, Columns (responsive), Grid, Text, Heading, RichText, Image, Video (file or embed), Button/Link, Divider, Spacer, Embed (allowlisted providers, including maps), Form (with a pluggable submit handler).
  - These are like Builder's built-ins, but they are ordinary registered components with no special status.
- **PLAT-6 (MUST)** Page management:
  - create a page from a page type, starting blank or from a template (templates are block trees declared in code per page type);
  - duplicate, move or change the path of a page, with an automatic redirect when a published path changes (SHOULD);
  - delete with "where used";
  - a page tree or filtered list by type.
- **PLAT-7 (MUST)** Navigation menus as structured content: a `menu` type with nested items linking to pages, entries or external URLs, references FK-backed, and an editor UI with drag reordering.
- **PLAT-8 (MUST)** Trim the published baseline JS (FINDINGS Q1): the client entry imports only the loaders of interactive components, not the whole config.
  - *Accept:* `bundle.prod.spec.ts` asserts the entry no longer contains config-only code (type names, token values, plugin code).
- **PLAT-9 (SHOULD)** Unknown-component handling (v1 RENDER-9): a placeholder in the preview, and one logged error per render.
- **PLAT-10 (SHOULD)** SEO and feeds as reusable plugins: `sitemap.xml` from published routes, RSS/Atom for any type, canonical and Open Graph meta from the SEO fields.
- **PLAT-11 (removed)** ~~Real auth for the editor~~. Out of scope for v2 (section 9): the demo sign-in stays as it is.
- **PLAT-12 (SHOULD)** Scheduled publish and unpublish for any entry, run by a small in-process scheduler, with an editor UI showing what's scheduled. The newspaper and the restaurant both use it.
- **PLAT-13 (removed)** ~~Client-side navigation between published pages~~. Out of scope for v2 (section 9).

### 5.7 Demo sites (`DEMO`)

Rules for all three demos:

- **DEMO-1 (MUST)** Each demo is its own app with:
  - its own `cms.config.ts`, components, design tokens, fonts and seed;
  - its own Postgres database (`cms_news`, `cms_store`, `cms_restaurant`);
  - a `README.md` describing what the demo exercises.
  - Each demo has a **distinct, coherent visual identity:** palette, type pairing, spacing scale, radius and shadow language. Its tokens are fully used by the style editor.
  - Each demo's color tokens have **light and dark values** (VIEW-7), and the site follows the visitor's OS preference.
- **DEMO-2 (MUST)** Real assets:
  - Photos are openly licensed stock photos for this use (Unsplash or Pexels license, or CC0), resized to a sensible maximum (about 2000px on the long edge), and listed in each demo's `ASSETS.md` with source URL, author and license.
  - Logos and illustrations are original SVGs made for the fictional brand.
  - No copyrighted brand imagery.
- **DEMO-3 (MUST)** Realistic content, written for each demo, not lorem ipsum. Seeds are deterministic and idempotent (`db:seed`).
- **DEMO-4 (MUST)** Quality checks per demo in `verify`, run on every page type, in dev and prod, and in both color schemes:
  - a console-clean check;
  - an axe check (no serious or critical issues);
  - the RENDER-3 bundle assertion;
  - the RENDER-8 preview-fidelity assertion;
  - one e2e "editor story" (below).
- **DEMO-5 (MUST)** A demo launcher: `bun run demo <news|store|restaurant>` brings up the database, migrates, seeds if empty, and starts the server. A root page lists the demos with links to their site and editor.
- **DEMO-6 (MUST)** Each demo's header and footer are site-wide fragments (FRAG-5), and each demo uses at least one parameterized fragment in its content.

**Demo A — Local newspaper ("The Harbor Ledger", a fictional coastal town).** Pushes content volume, references, query props, rich text and editorial workflows.

- **DEMO-NEWS-1 (MUST)** Content model:
  - `article` (headline, dek, body rich text with embeds, hero image, section, authors, tags, related articles, publish date, update note);
  - `section`, `author`, `tag`;
  - a `homepage` page type.
  - Around 150 articles, 8 sections and 20 authors.
- **DEMO-NEWS-2 (MUST)** Pages:
  - a dense homepage composed in the editor: a lead story, rails, section fronts and a "latest" list, all built from query props and manual picks;
  - section fronts with pagination;
  - article pages with related articles and an author bio;
  - author pages, a tag archive, and search (with PG-7 full-text search if built).
- **DEMO-NEWS-3 (MUST)** Interactive islands: a breaking-news banner (dismissible), a newsletter sign-up, and a share menu.
- **DEMO-NEWS-4 (MUST)** Fragments: a parameterized "section promo" fragment, used on the homepage several times with different parameters.
- **DEMO-NEWS-5 (SHOULD)** An RSS feed and sitemap (PLAT-10), and scheduled publishing of articles (PLAT-12).
- **DEMO-NEWS-6 (MUST)** *Editor story (e2e):*
  1. Write an article with an inline image and a pull-quote embed.
  2. Link it to an existing article.
  3. Publish it.
  4. Pin it as the homepage lead.
  5. Check that CACHE-3 invalidates exactly the homepage, the article's section front, and the linked article's "linked from" list.

**Demo B — Online store ("Fernhill Supply", fictional outdoor gear).** Pushes structured data, commerce-style interactivity, and integrating an external data source.

- **DEMO-STORE-1 (MUST)** Content model:
  - `product` (editorial content: title, description, gallery, specs, variants with option values);
  - `collection`, `brandStory`;
  - landing pages for campaigns.
  - Around 60 products in 8 collections.
- **DEMO-STORE-2 (MUST)** Pages:
  - a home page and campaign landing pages composed in the editor;
  - collection pages with filtering and sorting (query props with URL state);
  - product pages with a gallery, a variant picker and "complete the look" references;
  - a cart drawer;
  - a mock checkout that ends at an order confirmation.
- **DEMO-STORE-3 (MUST)** External data:
  - Price and inventory come from a **mock commerce service** inside the demo (a separate local HTTP API standing in for a commerce platform), not from the CMS.
  - A plugin provides an "external product" field input with search, and a server-side resolver.
  - On a page render, all external lookups are batched: **one call per external source per page**, made alongside the single database round trip.
  - *Accept:* the round-trip harness also counts external calls.
- **DEMO-STORE-4 (MUST)** Interactive islands: the variant picker, an add-to-cart button, the cart drawer and a product image zoom. They share cart state across islands through a small store outside the islands, since islands don't share context (FINDINGS Q1).
- **DEMO-STORE-5 (MUST)** *Editor story (e2e):*
  1. Build a campaign landing page from starter blocks and store components.
  2. Pick products through the external picker.
  3. Style it with the store's tokens.
  4. Publish it.
  5. Check that the page loads JS only for the islands it uses.

**Demo C — Restaurant group ("Saltgrass Kitchen", three fictional locations).** Pushes free-form, design-led layout and the style editor, along with structured menus, locations, a reservation flow, forms and scheduled changes. This is the most "Builder-like" demo: marketing-led pages built mostly in the editor.

- **DEMO-FOOD-1 (MUST)** Content model:
  - `location` (name, address, map embed, hours with exceptions such as holidays, phone, photos);
  - `menu` (per location and service: brunch, dinner, drinks, seasonal) → `menuSection` → `dish` (name, description, price, dietary tags, photo, sold-out flag);
  - `event` (tasting dinners and the like);
  - `pressMention`;
  - a `submission` type for forms.
  - Three locations, around six menus, and around 80 dishes.
- **DEMO-FOOD-2 (MUST)** Pages:
  - a home page and "our story" page whose layouts are built mostly in the editor (Columns, Box and Stack, styled with tokens across all three breakpoints), not in component code;
  - location pages with hours and a map;
  - menu pages rendered from structured menus, with dietary filtering;
  - events, private dining, gift cards (informational), press and contact.
- **DEMO-FOOD-3 (MUST)** A multi-step reservation flow:
  - choose a location, then party size, date and time (from a **mock reservation service**, with availability batched like DEMO-STORE-3), then guest details, then confirmation;
  - each step is an editor-composed page;
  - progress is kept across steps.
- **DEMO-FOOD-4 (MUST)** Forms: a private-dining inquiry and a contact form, built with the Form starter block. Submissions are stored in `submission` and viewable in the editor.
- **DEMO-FOOD-5 (MUST)** Interactive islands:
  - an "open now" status per location, computed on the client from structured hours;
  - a menu dietary filter;
  - the reservation widget;
  - a photo gallery lightbox.
- **DEMO-FOOD-6 (MUST)** Fragments: a parameterized "seasonal promo" fragment, with headline, image and link as parameters, used on several pages.
- **DEMO-FOOD-7 (SHOULD)** A seasonal menu switch scheduled with PLAT-12: the spring menu is published and the winter menu unpublished at a set time.
- **DEMO-FOOD-8 (MUST)** *Editor story (e2e):*
  1. Add a dish with dietary tags and a photo to a menu, and mark another dish sold out.
  2. Build a "Valentine's prix fixe" page from a template.
  3. Rearrange its sections.
  4. Change its layout at the tablet breakpoint.
  5. Add a hover state to a button.
  6. Check it in dark preview (VIEW-6).
  7. Publish.
  8. Assert the published CSS matches what the editor previewed (RENDER-8), in both color schemes.

### 5.8 Review & quality (`REVIEW`)

- **REVIEW-1 (MUST)** `bun run screenshots` captures a review gallery into `docs/gallery/<milestone>/`, viewable as an `index.html`:
  - every editor screen, in the light theme (and the dark theme for a representative subset), at 1440 and 1280 wide;
  - the style panel with each section open;
  - the viewport controls at each preset, plus a custom one;
  - every demo page type at desktop, tablet and mobile widths, in light and dark color schemes.
  - Update and commit it at the end of every milestone, so the owner can review asynchronously.
- **REVIEW-2 (MUST)** Visual regression: Playwright screenshot comparisons for `@cms/ui` components (a component gallery page, in light and dark). The demo pages are deliberately left out, because content changes would make those checks noisy.
- **REVIEW-3 (MUST)** Keep v1's console-clean guard on every new surface. Solid diagnostics count as errors.
- **REVIEW-4 (SHOULD)** A `/admin/_ui` component gallery route showing every `@cms/ui` component in every state. It's useful to plugin authors and to REVIEW-2.
- **REVIEW-5 (SHOULD)** Getting-started docs (v1 QUAL-4), plus a short "write a plugin" guide using `@cms/ui`.

---

## 6. Non-goals for v2

- Multiplayer and presence. Optimistic concurrency only (PG-8).
- Localization.
- Supporting other UI frameworks.
- A real payment provider, commerce platform or reservation system. Mock services stand in for them.
- Hosting, a CDN or multi-tenancy.
- A/B testing and personalization.
- Real editor auth (PLAT-11). The demo sign-in with a fixed account list stays.
- Client-side navigation between published pages (PLAT-13).

---

## 7. Measurements to record (no targets)

Add a v2 section to FINDINGS.md:

- Postgres versus PGlite for page reads and `cms.find`, with p50 and p95 on each demo's heaviest page.
- The cost of fragments: round trips (must stay at 1) and read time for a page with nested fragments versus the same blocks inlined.
- The published JS baseline before and after PLAT-8.
- Each demo's per-page-type JS and HTML weight.
- Editor JS size before and after `@cms/ui`, and editor interaction timings on the newspaper homepage.
- The cost of image transforms: first request versus cached.

---

## 8. Milestones

Continue numbering from v1. Each milestone ends with `verify` green, the gallery updated (once REVIEW-1 exists) and a commit.

| # | Milestone | Exit criteria |
|---|---|---|
| **M11** | Postgres for real | PG-1 to PG-6. `verify` runs on Docker Postgres. Persistent dev databases |
| **M12** | `@cms/ui` and the editor shell | UI-1 to UI-6, REVIEW-1 to REVIEW-4. Every existing screen rebuilt. First gallery |
| **M13** | Viewport and style editor | VIEW-1 to VIEW-8; STYLEUI-1 to STYLEUI-6 and STYLEUI-10; then VIEW-9 and STYLEUI-7 to 9 as SHOULDs |
| **M14** | Content platform | PLAT-1 to PLAT-8, then 9 to 12 |
| **M15** | Fragments | FRAG-2 to FRAG-10, on the reference app |
| **M16** | Demo A: newspaper | DEMO-1 to DEMO-6 for news, plus all DEMO-NEWS |
| **M17** | Demo B: store | All DEMO-STORE |
| **M18** | Demo C: restaurant | All DEMO-FOOD |
| **M19** | Polish pass | UI-7 to UI-9, PG-7 and PG-8, REVIEW-5. A full gallery review against section 4; fix what doesn't meet it. Write the v2 FINDINGS |
| **M20** | Stretch | Per-scheme raw color overrides (VIEW-7), style-value parameters (FRAG-4), any remaining COULDs |

---

## 9. Owner decisions (resolved 2026-11-19)

| Question | Decision |
|---|---|
| Fragments/symbols in v2? | **Yes.** Section 5.5, milestone M15 |
| Third demo | **Restaurant/hospitality** (Demo C) |
| Images | **Openly licensed stock photos**, with a manifest |
| Editor look | **Light first**, with a polished dark theme as a user preference |
| Preview controls (added) | Device presets, free resizing, custom screen sizes, and a light/dark toggle for the rendered preview only (section 5.3) |
| Real auth and client-side navigation (added 2026-11-19, evening) | **Removed for now.** PLAT-11 and PLAT-13 are not built in v2 and are not deferred anywhere; they are listed under non-goals (section 6) |

---

## Appendix — What Builder's style panel taught us

From the owner's screenshots of Builder's style tab:

- **Keep:**
  - sectioned, collapsible groups;
  - token swatches named by role ("Primary on dark");
  - per-breakpoint visibility toggles;
  - compact paired inputs with inline labels ("auto · Width");
  - a raw-CSS escape hatch.
- **Fix:**
  - The CSS Properties list repeats properties already set by sections (`backgroundColor`, `marginRight`), so the same value can be edited in two places. → STYLEUI-6
  - "0px" looks the same whether set or unset, and token values ("L") sit next to raw ones with no visual distinction. → STYLEUI-3, STYLEUI-2
  - Internal ids ("Builder ID") and free-form tag names are exposed. → Section 4.8, STYLEUI-9
  - Shadow controls appear even when shadows are off. → Show controls only when they are relevant.
