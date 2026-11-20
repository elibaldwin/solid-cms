# Code-First Visual CMS — v3 Requirements: A Real Site's Content

Status: v3.0 draft (2026-11-20). Builds on [REQUIREMENTS.md](REQUIREMENTS.md) (v1), [REQUIREMENTS-v2.md](REQUIREMENTS-v2.md) (v2) and [v3-import-scoping.md](v3-import-scoping.md), which has the export's numbers and the gap analysis this document turns into requirements.

---

## 0. How to use this document

v1 proved the architecture. v2 made it a product. v3 points it at a mature, messy, real dataset: the full usafacts.org content export from Builder.io, about 57k entries, 37.5k pages and 1.4M blocks. The goal is to import all of it, and to find and fix what doesn't hold up.

- **v1 and v2 still apply.** Everything done stays done. `bun run verify` stays green and is never weakened. The working agreements (v1 section 11) and v2's editor UI principles (v2 section 4) carry over.
- **IDs and priorities** work as before: **MUST**, **SHOULD**, **COULD**, **FUTURE**.
- **Still no numeric performance targets.** Measure, record, and fix what is unworkable. "Unworkable" means it runs out of memory, can't finish unattended, or an interactive editor action takes seconds.
- **No silent loss.** Anything the importer can't carry over exactly is counted and reported (IMP-3). A transform that drops data without a report entry is a bug.
- **The real data is never part of `verify`.** The archives aren't in git, so a fresh checkout doesn't have them. `verify` tests the importer on synthetic fixtures shaped like the export (IMP-5). The full import is an opt-in, measured run.
- **Work through the milestones in section 8, in order.** They phase the import by page type, so the content-modelling problems come before the scale problems.

---

## 1. Goals

1. **A Builder.io importer** that takes the export archives and produces a working CMS site:
   - generated schema-as-code;
   - every entry, reference, fragment and asset loaded;
   - a report of everything that couldn't be carried over exactly.
2. **A CMS that can hold real-world content.** That means the platform features this dataset needs, built as general features, not one-offs for the importer:
   - richer rich text that keeps to the design system;
   - images that may live on other hosts;
   - the field types the data uses.
3. **Scale, measured and survived.** The system has to work at about 10 to 100 times the v2 demos' size: import, fetch, editor lists and search, the reference index, migrations, and the typed config.
4. **An editable imported site.** Every imported page opens in the editor. Components render as placeholders that show their props. Content can be edited, saved and published.

---

## 2. Fixed decisions (in addition to v1 section 4 and v2 section 2)

| Decision | Choice | Why |
|---|---|---|
| The import app | A new app, `apps/usafacts`, with its own database (`cms_usafacts`) and its own ports. It follows the demos' shape (`@cms/host`, `cms.config.ts`, migrations) | The import is a site like the demos, and it must not disturb them |
| The importer | A workspace package, `@cms/import-builder`: a general Builder.io importer. Site-specific choices live in the app's `import.config.ts`, not in the package | A reusable tool, and an honest test of the config API |
| Source data | `builder-export-<date>.zip` and `builder-assets-<date>.zip` in the repository root, gitignored. Never committed, never copied into fixtures, snapshots or the gallery. Commands that need them fail with a clear message when they're missing | They are a production export, and a fresh checkout must still verify |
| Generated code | The generated schema and components are committed. Generated files say so in a header and are never edited by hand. Hand-written overrides go in `import.config.ts` | Owner's decision. Schema-as-code means the generated config is the source of truth after import |
| Rendering | **Placeholders only.** Every imported component renders a labelled placeholder that summarizes its props, in both the preview and production. No usafacts.org code is ported | Owner's decision. Real renderers are FUTURE |
| Page phasing | Small and varied page types first; **answer pages (36k) last** | Owner's decision: modelling problems first, scale second |
| Brands | v2's "fictional brands only" rule doesn't apply to `apps/usafacts`. That app is a local import test bed, not a demo, and is never published | The content is real by design |
| Ids | Builder entry ids (32 hex characters) are kept as CMS entry ids, and Builder block ids as block ids | Re-imports stay idempotent, and references need no lookup table |

---

## 3. Recommended approaches (deviate with a recorded reason)

- **Streaming.** Read each `ndjson.gz` file line by line. Memory must stay bounded regardless of model size: answer pages are 1.5 GB of JSON.
- **Two passes.** Pass 1 builds an index of ids, model, URL path and `lastUpdated`, and infers reference targets and field shapes from the stored values. Pass 2 transforms and loads.
- **Bulk loading** goes through a new storage-layer API (LOAD-1), not raw SQL from the importer, so tables, versions, `cms_refs`, the search index and invariants stay consistent. Batch in transactions, and consider `COPY` for the reference index.
- **Rich text conversion:** parse Quill HTML with a real HTML parser (for example `linkedom` or `parse5`) into the TipTap document schema. Never use regular expressions to rewrite HTML.
- **Color matching:** compare colors in a perceptual space (OKLab or CIEDE2000), not RGB distance.

---

## 4. The data, in brief

From the scoping pass ([v3-import-scoping.md](v3-import-scoping.md) has the details):

| | |
|---|---|
| Models | 36: 8 page models, 25 data models, 3 component models. 7 are empty |
| Entries | 57,079. Answer pages are 36,148, items in the CPI table 11,193, geo locations 5,308 |
| Blocks | 1.43M. Per page: median 41, maximum 143, at most 8 deep |
| Components | 140 registered, 7 used but unregistered, and Builder's built-ins |
| References | About 286k stored references (664k counting the copies nested inside Builder's stale snapshots), 64 dangling, and 93 reference cycles, mostly question ↔ answer page. Chains run up to 11 entries deep. None of the 34 reference fields in the schema names its target model |
| Rich text | 285k Text blocks and 32 rich text inputs of Quill HTML |
| Inline colors in rich text | 28.5k uses but only 52 distinct values. About 96% are five near-black text colors left over from pasting. Intentional ones are rare: palette highlights such as `Magenta.100`, plus 247 `data-highlight-theme` marks |
| Assets | 2,509 Builder asset URLs referenced, 4,708 files downloaded, 951 failed downloads, about 245k image URLs on other hosts |
| Palette | 15 `theme-color` entries, each a 20 to 1000 ramp (Green, Indigo, Purple, Magenta, Orange, Red, Grey, Blue, Yellow, Lavender…) |

---

## 5. Requirements

### 5.1 Platform extensions the data needs (`RT`, `MEDIA`, `FIELD`)

These are general CMS features. Each must be usable by any host, and be tested in the reference app or `@cms/core`, not only through the importer.

**Rich text that keeps to the design system (`RT`)**

- **RT-1 (MUST)** New marks and nodes:
  - underline, superscript and subscript;
  - headings at levels the field allows (`f.richText({ headings: [1, 2, 3, 4, 5, 6] })`, default 2 to 4 as now);
  - a **text color** mark and a **highlight** mark whose values are **design tokens only**, from a token group the field names (`colors: "palette"`, `highlights: "highlight"`);
  - a **text size** mark whose values are typography tokens.

  They render as classes or custom properties from the tokens, never as inline literal colors or sizes.
  - *Accept:* a document round-trip test for each mark and node. The editor's toolbar offers only the field's tokens. Published HTML contains no inline color or font-size literals.
- **RT-2 (MUST)** **Off-palette values are allowed only as visible legacy.** An imported color or size that matches no token is stored as a flagged legacy value. Its rendered output is unchanged, but the editor marks it ("Not in the design system"), offers to snap it to the nearest token, and lets you remove it. A content check (`cms check --content`) counts legacy values by entry.
  - *Accept:* e2e: a legacy color is shown flagged, snapping replaces it with the nearest token, and the count drops.
- **RT-3 (MUST)** **Paste and import normalization**, with rules the host configures:
  - colors within a threshold of the body text color, `windowtext` or `inherit`, and transparent or white backgrounds, are dropped as paste residue;
  - exact and near matches to tokens become token marks;
  - everything else becomes a legacy value (RT-2).

  The same normalizer runs on paste in the editor and in the importer.
  - *Accept:* unit tests on the five residue colors and the palette highlights listed in section 4, using synthetic HTML. A paste from a Google Docs fixture keeps bold, links and lists, and drops residue colors.
- **RT-4 (SHOULD)** Tables: a header row plus rows of cells holding inline content, with keyboard editing for adding and removing rows and columns.
- **RT-5 (SHOULD)** A semantic **highlight theme** mark (Builder's `data-highlight-theme`: DEFAULT, MAGENTA, BLUE, GREEN, PURPLE, INDIGO) that maps to tokens through host config.
- **RT-6 (COULD)** Indentation of paragraphs (Quill's `ql-indent-*`). Otherwise it's dropped and reported.

**Images from anywhere (`MEDIA`)**

- **MEDIA-1 (MUST)** An image field that holds either a library asset or a remote URL (`f.image()`, or an option on `f.asset`), with alt text, and width and height when known. The editor's image input has a "Library" choice and a "From a URL" choice, with a preview of the image.
  - *Accept:* e2e: setting each kind of image, saving and publishing.
- **MEDIA-2 (MUST)** `<Image>` (`@cms/solid/image`) renders a remote image as a plain `<img>` with `loading="lazy"`, its known dimensions, and no `srcset`. Library images keep their resized variants.
  - *Accept:* a server render test for both kinds.
- **MEDIA-3 (SHOULD)** An allow-list of remote image hosts in config. URLs from other hosts are refused on save with a clear message. The importer adds the hosts it meets to the generated config and reports them.
- **MEDIA-4 (SHOULD)** Non-image files (CSV, PDF, SVG) in the asset library, with a file field that also accepts a remote URL.

**Fields (`FIELD`)**

- **FIELD-1 (MUST)** A **color** field kind: a token from a named group, or a raw CSS color that is validated as one. Raw values follow RT-2's legacy treatment in the editor.
- **FIELD-2 (MUST)** Field and type names that aren't JavaScript identifiers (`"20"`, `"explanser-page"`, `"Chart wrapper"`) are supported through an explicit `key` or `label`. Alternatively the generator maps them to valid names and records the mapping. Whichever is chosen goes in DECISIONS.md.
- **FIELD-3 (SHOULD)** Multi-select (`f.multiSelect(choices)`), stored as an array of choices.
- **FIELD-4 (SHOULD)** A **raw HTML** component in `@cms/blocks` for content that can't be modelled (Builder's Custom Code and Embed blocks, which hold scripts and iframes). It's stored as is, shown in the editor as an inert placeholder with its source, and rendered in production only if the host opts in (`allowRawHtml`). Scripts never run in the editor's preview.

### 5.2 The importer (`IMP`, `GEN`, `MAP`, `LOAD`)

**Command and reading**

- **IMP-1 (MUST)** `cms import builder <export.zip|dir> [--assets <zip>] --app apps/usafacts`, with these subcommands:
  - `analyze`: writes the inventory and gap report without touching the database;
  - `generate`: writes the schema and components;
  - `load [--models …]`: transforms and loads;
  - `report`: shows the last run's report.

  It reads zip archives or extracted directories, and streams with bounded memory.
- **IMP-2 (MUST)** Pass 1 builds an index: every entry's id, model, path and `lastUpdated`; reference targets per field, inferred from the stored values (one target becomes `ref`, several become `refAny`); and every data key the schema doesn't declare, with how many entries use it.

**Generating the schema (`GEN`)**

- **GEN-1 (MUST)** Builder models become CMS types and page types.
  - Page routes are inferred from URL prefixes, for example `"/answers/*path"`.
  - Builder `model` fields (embedded copies of another model's schema) become objects.
  - `list` becomes an array of objects, and singletons stay types.
  - Undeclared keys used by more than a configurable share of a model's entries become generated fields in a "Legacy" group. The rest are dropped and reported.
- **GEN-2 (MUST)** Every registered component, every unregistered component that is used, and every Builder built-in that's used becomes a CMS component definition.
  - Props come from the inputs, with `friendlyName` as the label, `helperText` as help, `defaultValue` as the default, and `enum` as a select.
  - `uiBlocks` inputs become slots.
  - The renderer is the placeholder (fixed decisions).
  - Built-ins map to `@cms/blocks` where they correspond cleanly: Text to RichText, Image, Columns, Section to Box, Button, and boxes with no component to Box. Custom Code and Embed become FIELD-4's raw HTML block.
- **GEN-3 (MUST)** A field-type mapping table, applied by default and overridable per field in `import.config.ts`.
  - Builder types: `text`, `string`, `longText`, `richText`, `number`, `boolean`, `dateOnly`, `url`, `normalizedUrl`, `select`, `color`, `file`, `json`, `list`, `object`, `reference`, `model`, `uiBlocks`, `enum`, `enumMultipleSelect`, `html`, `code`.
  - USAFacts' plugin types: `Tags`, `CategoryTags`, `AudienceSelect`, `PageBannerIconPicker`, `ScaleContent*Config`, `*Selector`, `newsletterListSelect`, `gridPicker`, `BuilderQuery`, `uiSymbol`, `function`, `map`.

  The generated config lists each mapping it applied in a comment block at the top.
- **GEN-4 (MUST)** Tokens:
  - breakpoints matching Builder's, at 768 and 1025;
  - the 15 `theme-color` ramps as color tokens in a `palette` group;
  - text-size tokens for Quill's size classes;
  - highlight tokens.
- **GEN-5 (MUST)** The generated app typechecks, lints, builds, and opens in the editor with 140+ components in the palette. Record `tsc` time and editor build size against the reference app's.
- **GEN-6 (SHOULD)** JavaScript `showIf` expressions become declarative `showIf` where the pattern is simple (a field equals a value, or is set). Otherwise they're dropped and reported. Overrides can supply them by hand.
- **GEN-7 (SHOULD)** Re-running `generate` on the same export produces byte-identical files.

**Transforming (`MAP`)**

- **MAP-1 (MUST)** Values:
  - unwrap `LocalizedValue` (use `Default`);
  - references become ids, and nothing Builder stored *inside* a reference is imported: neither the `value` copy from an `includeRefs` read nor the `data` copy the Builder editor saves, and so none of the references nested inside those copies. They are stale snapshots of other entries, a by-product of how Builder stores references, not part of the entry. Only references in the entry's own fields and blocks become links, and the CMS resolves them when a page is read;
  - real cycles between entries (93 in the export, mostly a question and its default answer page pointing at each other) are imported as they are. They are legitimate links, and fetching stays bounded by projections;
  - Builder asset URLs become library assets when the file was downloaded;
  - failed downloads and URLs on other hosts become remote image URLs (MEDIA-1);
  - dates become CMS dates.
- **MAP-2 (MUST)** Blocks:
  - elements become blocks with their ids kept;
  - `component.options` become props, coerced to the generated field types;
  - `children` and list-of-elements options become slots;
  - `tagName` and the `id` property become STYLEUI-9 element choices and anchors;
  - `linkUrl` becomes a link prop where the component has one, and is otherwise reported;
  - the tracking-pixel block is dropped.
- **MAP-3 (MUST)** Styles. `responsiveStyles` are desktop-first (max-width) and become min-width styles: the base takes the small value, then a min-width override wherever the value changes. Property names go from camelCase to CSS. Values that match tokens become token values; the rest stay raw. `!important`, `calc()` and custom properties are kept if style validation allows them. If it doesn't, validation is widened deliberately, with a DECISIONS entry, or the value is reported.
- **MAP-4 (MUST)** Rich text: Quill HTML becomes rich text documents through RT-3's normalizer, with `ql-size-*` mapped to size tokens and `data-highlight-theme` to highlights. Anything left over is reported by kind. HTML strings in plain-text props stay text.
- **MAP-5 (MUST)** Symbols become fragments.
  - Symbol entries become fragment entries, and Symbol blocks become fragment instances.
  - A plain `state.x` binding on an inner prop becomes a fragment parameter (FRAG-4).
  - Expression bindings, inline copies and the missing symbol are reported. The missing symbol becomes a placeholder block.
- **MAP-6 (MUST)** Integrity:
  - dangling references are set to null and reported (`--dangling=stub` creates stub entries instead);
  - duplicate paths get a numbered suffix and are reported;
  - page-level code (`cssCode`, `jsCode`, `tsCode`, `httpRequests`, `customFonts`), block `animations`, `code`, `repeat` and `class`, and A/B `variations` are dropped and reported.
- **MAP-7 (SHOULD)** Links that should have been references become references.
  - USAFacts' `AnswerPagePointer` values (57) become ordinary references.
  - Snapshot objects standing in for references (SpotlightArticle's `page`) become references; their copied fields are dropped.
  - Path strings that name an imported page (`guideUrl`, `featuredUrl`, `relatedGuides[].url`, manual card URLs) become references when the path matches, and stay text when it doesn't. Unmatched paths are reported.

  This puts those links in the reference index, so where-used and cache invalidation see them.

**Loading (`LOAD`)**

- **LOAD-1 (MUST)** A bulk write API in `@cms/core` (for example `cms.importEntries(stream, options)`):
  - batched transactions;
  - entries first, then the reference index;
  - one version per entry, marked as imported;
  - Builder's created, updated and first-published times preserved;
  - entries published as they were;
  - search index and cache tags kept consistent;
  - every validation rule that a normal save applies.

  Entries that fail validation are skipped and reported, not loaded half-valid.
  - *Accept:* core tests show that the bulk API and per-entry saves produce identical rows for the same input.
- **LOAD-2 (MUST)** Idempotent and resumable. Re-running a load updates only entries whose `lastUpdated` changed and removes entries the export no longer has. An interrupted load resumes from where it stopped.
- **LOAD-3 (MUST)** Assets: the downloaded files go through the storage adapter into the library with their names, folders (from `library-folders.json`), types and sizes, deduplicated by Builder asset id. The inline SVG icons repeated in `PageBannerIconPicker` values become a single asset each.
- **LOAD-4 (MUST)** Phasing: `--models` loads a subset in dependency order, so section 8's milestones can import page type by page type.

**Reporting and checks (`IMP`)**

- **IMP-3 (MUST)** The import report (`import-report.json`, plus a readable summary), never committed while it contains content:
  - counts per model: read, loaded, skipped;
  - every lossy conversion by kind, with a count and up to 10 sample entry ids;
  - dangling references, broken assets, duplicate paths, unmapped components and props;
  - legacy rich text values (RT-2);
  - timings per phase.
- **IMP-4 (MUST)** Round-trip checks. For a sample of entries per model, compare the source with the loaded entry, field by field, through the mapping, and report differences that the report doesn't already explain. Fidelity is judged by data, not by appearance.
- **IMP-5 (MUST)** Synthetic fixtures in `packages/import-builder/fixtures/`: a small fake export written by hand or by a generator, never derived from the real content. It has the same file layout and shapes, and every hard case from section 4 and the scoping doc:
  - a dangling reference;
  - a reference cycle (a question and its default answer page);
  - a reference carrying a stale `value` snapshot with references nested inside it;
  - a duplicate path;
  - `LocalizedValue`;
  - a symbol with a simple and an expression binding;
  - Quill HTML with residue colors, palette colors, sizes and highlight themes;
  - desktop-first styles;
  - a tracking pixel;
  - an unregistered component;
  - a remote image and a 404 asset;
  - an undeclared key;
  - non-identifier names.

  `verify` runs `analyze`, `generate` (into a temporary app) and `load` against them, and checks the report's exact counts.
- **IMP-6 (MUST)** e2e on a fixture import: an imported page opens in the editor; placeholders show component names and props; a fragment instance edits its parameters; a rich text legacy value is flagged; a prop edit saves and publishes; the published page renders placeholders without console errors.

### 5.3 Data needs (`NEEDS`)

Placeholders don't render anything real, but the components they stand for read referenced and related data, and that's what tests the CMS's fetching. [usafacts-data-needs.md](usafacts-data-needs.md) catalogues what the live site reads, per page type and per component, with evidence from its codebase. It was read from a clone of the site's code (`~/work/cms-application`) and is the input to these requirements. No code is ported from that codebase.

- **NEEDS-1 (MUST)** The catalogue is encoded in `apps/usafacts/import.config.ts` as data needs per component and per page type. Generated definitions declare them:
  - reference props and page fields get projections of exactly the fields the site reads, including nested references (for example dataset → source → agency);
  - the site's component-level fetches become query props where they're queries over CMS content (reverse lookups such as "answer pages whose question is this page's question", lists by category, lookups by a key that isn't an id) or external fields where they're outside data.

  A component the catalogue doesn't cover keeps the generated default projection, which is the referenced entry's title and path.
- **NEEDS-2 (MUST)** Queries gain what the catalogue's section 6 needs and the CMS lacks. Each addition is recorded in DECISIONS.md:
  - `in`: the field's value is one of a list, from a prop or from the page;
  - `or` across conditions;
  - conditions on a field of a referenced entry (`geoLocation.type`);
  - `has any` and `has all` on list fields;
  - reverse reference filters up to two hops, through `cms_refs` (guides whose blocks reference an answer page whose question is this page's question);
  - counts of an entry's references by component;
  - **page-level queries** declared on the page type, so a result that several components read (sibling locations) runs once.
  - *Accept:* core tests for each, compiled into the page's one statement.
- **NEEDS-3 (MUST)** Placeholders show the data they received: each lists its resolved reference projections and its query results (a count and the first few titles), in the editor and in production. This makes the fetching visible and testable without real renderers.
  - *Accept:* e2e on the fixture import asserts the data appears, and changes when the referenced entry is published with a new value.
- **NEEDS-4 (MUST)** One round trip on real-shaped pages. The FETCH-2 harness runs on fixture pages built like the catalogue's busiest cases:
  - an answer page with its question, geo location, category and datasets (→ agency, source);
  - the sibling-locations and top-locations page queries;
  - the parent-guides two-hop reverse lookup;
  - an inline newsletter's nested reference;
  - a reference cycle.

  The test asserts exactly one statement, that cycles terminate, and that projection depth limits hold. On the full import, SCALE-2 records the statement's size and time per page type.
- **NEEDS-5 (SHOULD)** What has no static equivalent is listed in the catalogue with the reason, and left for the rendering phase (FUTURE). For example: a symbol chosen at request time, content transforms at render time, the site's own API endpoints, client-side fetches.

### 5.4 Scale (`SCALE`)

All of these run on the full import, outside `verify`, through `bun run import:full` and `bun run measure` in `apps/usafacts`. The results go in FINDINGS. Anything unworkable gets fixed, with the fix tested in `verify` at a smaller size.

- **SCALE-1 (MUST)** Import: time per phase and per model, peak memory, rows per table, database and media size.
- **SCALE-2 (MUST)** Reads: page fetch p50 and p95 for each page type, including the largest answer, article and basic pages; `cms.find`, filters and full-text search over 36k answer pages; where-used for the most-referenced entries (datasets and categories alone are the targets of about 170k of the 286k references).
- **SCALE-3 (MUST)** Editor:
  - ready time on the largest page;
  - entry list, search, filters and saved searches over 36k entries;
  - bulk publish of 1,000 entries;
  - the palette with 140+ components;
  - editor and preview bundle sizes.
- **SCALE-4 (MUST)** Migrations: rename a prop on `Spacer`, which has 542k uses on 37k pages, and run `cms migrate` to completion. Record the time and peak memory. If the row-by-row content pass (DECISIONS 0019) is unworkable here, rework it (batching, streaming, or SQL `jsonb` transforms where a step allows) and keep MIGRATE-1 to 8 green.
- **SCALE-5 (MUST)** Typed config: `tsc` time and editor IntelliSense responsiveness with the generated config. If inference over 140+ components is slow enough to hurt, find the type-level cause and fix it (for example, a wider type at the config boundary). Record it in SOLID-NOTES or DECISIONS.
- **SCALE-6 (SHOULD)** Re-sync: loading a newer export (simulated by changing `lastUpdated` on a fixture subset) touches only the changed entries.

---

## 6. Non-goals for v3

- Real renderers for usafacts.org components, or matching the site's look (FUTURE).
- Porting any usafacts.org application code.
- Live sync with Builder's API. The importer reads offline exports only.
- Builder custom code execution, data bindings beyond fragment parameters, animations, and A/B variations.
- Drafts and history from Builder: the export has published content only.
- Localization, multiplayer, other frameworks (as in v2).

---

## 7. Measurements to record (no targets)

Add a v3 section to FINDINGS.md:

- SCALE-1 to SCALE-6, as above, each with the dataset size it was measured at.
- The import report's totals: what was carried over exactly, and what was lossy by kind.
- Rich text: how many color and size values became tokens, were dropped as residue, or stayed as legacy.
- Byte size before and after the transform for answer pages: snapshots dropped, the icon deduplicated, pixels removed.
- The generated config: components, types, fields and lines, with `tsc` and build times.

---

## 8. Milestones

Continue numbering from v2. Each milestone ends with `verify` green, the gallery updated (the editor on imported content is fine to photograph) and a commit.

| # | Milestone | Exit criteria |
|---|---|---|
| **M21** | Importer foundation | IMP-1, IMP-2, IMP-5 (fixtures), IMP-3's report skeleton. `analyze` on the real export reproduces the scoping numbers |
| **M22** | Platform extensions | RT-1 to RT-3, MEDIA-1 and MEDIA-2, FIELD-1 and FIELD-2, then RT-4, RT-5, MEDIA-3, MEDIA-4, FIELD-3 and FIELD-4 as SHOULDs. Built and tested in the reference app first |
| **M23** | Generated schema | GEN-1 to GEN-5, GEN-6 and GEN-7 as SHOULDs. `apps/usafacts` exists, typechecks and opens in the editor empty |
| **M24** | Data, fragments and assets | MAP-1, MAP-5, MAP-6, LOAD-1 to LOAD-4, for every data model (agencies, sources, datasets, categories, questions, authors, theme colors, geo locations, CPI tables, configurations), symbols as fragments, and the asset library. IMP-4 on these |
| **M25** | Data needs | NEEDS-1 to NEEDS-4 and MAP-7, with NEEDS-5 as a SHOULD, on the fixtures and the data models loaded in M24 |
| **M26** | Page types, phase 1 | MAP-2 to MAP-4 for page, basic, guide, snapshot guide and tag index pages, then articles (682) and explainers (313). IMP-6 |
| **M27** | Page types, phase 2 | Scale-content templates (192), then **answer pages (36k)**. The full import completes unattended. SCALE-1 |
| **M28** | Scale | SCALE-2 to SCALE-6: measure, fix what is unworkable, write the v3 FINDINGS |
| **M29** | Stretch | RT-6, plus anything SHOULD left over |

---

## 9. Owner decisions (2026-11-20)

| Question | Decision |
|---|---|
| Rich text | **Extend the CMS's rich text** to cover what the data uses, and keep it in line with design tokens. Builder's editor didn't enforce the design system, so imported values that don't match tokens are resolved by normalization rules and visible legacy values (RT-2, RT-3) |
| Answer pages | **Import all 36k**, phased by page type, with answer pages near the end |
| Rendering | **Placeholders for every component** for now. Real renderers are a later phase |
| Generated config | **Committing it is fine.** The content is essentially public. The archives themselves stay gitignored |
| Images on other hosts | **Keep them as plain URLs.** The image component handles remote URLs as well as library assets (MEDIA-1, MEDIA-2) |
| How components use references | **In this round, as data, not rendering.** The live site's data needs are catalogued from its codebase and declared by the generated components (section 5.3). Placeholders show what they received |
| Builder's nested reference copies | **Not imported.** The copies Builder stores inside references are a by-product of how it stores them, not something to replicate (MAP-1) |

---

## 10. FUTURE (don't rule out)

- Real renderers for the most-used components (Text, Spacer, BigNumber, Chart wrapper), and then the rest.
- Answer pages modelled as template × location data instead of 36k materialized copies, with the importer able to produce either.
- A live Builder sync through its API, for a gradual migration.
- Proxying and resizing remote images through the CMS's image transformer.
