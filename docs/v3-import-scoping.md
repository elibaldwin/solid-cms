# v3 scoping: importing the USAFacts Builder export

A first pass, written before any v3 requirements. Source: `builder-export-2026-11-19.zip` and `builder-assets-2026-11-19.zip` in the repository root, which are gitignored and must stay that way. The archives hold the owner's employer's production content. None of it goes into commits, test fixtures, snapshots or the gallery.

## 1. What's in the export

| | |
|---|---|
| Entries | 57,079 across 36 models (8 page models, 25 data models, 3 component models; 7 models are empty) |
| Pages | 37,537. Answer pages alone are 36,148 |
| Blocks | 1.43 million. Per page: median 41, p99 57, maximum 143. Nesting is at most 8 deep |
| Raw size | 1.52 GB of JSON. Answer pages are 1.50 GB of it, about 52 kB each |
| References | About 286k stored references; 664,048 counting the copies nested inside Builder's stale `value` snapshots. 64 point at entries that don't exist (50 of them to geo locations). 93 groups of entries reference each other in cycles, mostly a question and its default answer page. Chains run up to 11 entries deep |
| Registered components | 140, plus 7 used but not registered (ChartCard, BrandRefreshWrapper and others) and Builder's built-ins (Text, Image, Columns, Section, Symbol, Button, Embed, Custom Code) |
| Symbols | 66 entries. 36 are used, 194 times in all. 27 uses also carry an inline copy, and 1 points at a missing symbol |
| Assets | 2,509 distinct Builder asset URLs are referenced. The asset archive holds 4,708 downloaded files (243 MB). 951 downloads failed (694 errors, 257 404s), and 29 referenced URLs aren't in the manifest. There are also about 245,000 references to images on other hosts, mostly `cdn.usafacts.org` and `static.usafacts.org` |

**What makes answer pages large**, from a sample of 400:
- `FlourishLive.json`, the inline chart configuration: 43%;
- `GeoPickerTitle.pageBanner`, an inline SVG icon repeated on every page: 15%;
- reference snapshots (Builder's stale `value` copies): 8.5%;
- Text HTML: 4.4%.

Dropping the snapshots and Builder's tracking-pixel blocks (one per page, 37.5k in all), and storing the banner icon as an asset, would cut roughly a quarter.

**The answer pages are generated.** Each one references a `scale-content-template` (192 of them) and a `geo-location` (5,308 of them). Builder stores 36k materialized copies.

**Styling is light.** Apart from the tracking pixels, block styles are mostly `color`, `marginTop` and `minHeight`. 56 distinct properties are used in all. The look comes from component props, not from free styling, which suits this CMS's model.

## 2. Gaps: what the current CMS can't take as is

Ordered by how much data each one affects.

1. **Rich text.** There are 285k Text blocks and 32 rich text inputs, all Quill HTML. Rich text here is TipTap with paragraphs, headings 2 to 4, bold, italic, links, lists, images and embeds. Not covered:
   - underline (8.1k uses);
   - inline text color spans (29k);
   - background color (5.2k);
   - `sup` (322);
   - `ql-size-*` size classes (about 800);
   - `h1`, `h5` and `h6`;
   - indent classes;
   - `data-highlight-theme`;
   - tables (10);
   - `<script>` and `<iframe>` inside HTML strings (about 1.9k and 159).

   This needs a decision: extend the schema, or keep a legacy HTML block for imported text.
2. **Responsive styles are desktop-first.** Builder's `large` is the base, `medium` is max-width 1024px and `small` is max-width 767px. The CMS is mobile-first (min-width breakpoints, DECISIONS 0044). The conversion is mechanical: the base takes the small value, then min-width overrides where values differ. It needs breakpoint tokens at 768 and 1025. It also needs checking that raw values with `!important` (61), `calc()` and custom properties (`--bg-start`) pass style validation.
3. **Field types with no direct equivalent.**
   - `color` (13 fields): no color kind.
   - `model` (an embedded copy of another model's schema, such as `seoMetadata` and `answerCard`): becomes an object.
   - `longText`, `url` and `normalizedUrl`: become text and link.
   - `file`: becomes an asset. Many values are URLs on other hosts, so image fields would need an "external URL" case.
   - Custom plugin types: `Tags`, `CategoryTags`, `AudienceSelect`, `PageBannerIconPicker`, `ScaleContentPageConfig`, `newsletterListSelect`, `gridPicker`, `enumMultipleSelect`, about eight `*Selector` types, `BuilderQuery`, `uiSymbol`, `function`, `map`, `html` and `code`. Each needs a mapping, mostly to json, array, select or refs.
   - All 34 reference fields in `models.json` lack a target model. Targets have to be inferred from the stored values, and some fields will need `refAny`.
4. **Components are code here.** The CMS has no runtime registry (MODEL-1), so 140+ component definitions must be generated as TypeScript: props from the registry inputs, and slots from the 7 `uiBlocks` inputs. Renderers would be stubs. That's a real test of the typed config at about 5× its current size, both for `tsc` time and inference depth.
5. **Symbols become fragments.** Builder's symbol inputs and `bindings` (`component.options.text = state.title`) map well onto fragment parameters (FRAG-4). Expression bindings (`"<h4>" + state.title + "</h4>"`) don't map. Inline copies are dropped, and the missing symbol is reported.
6. **Referential integrity.** There are 64 dangling references, and the CMS has real foreign keys. The importer needs a policy: null them and report, or create stub entries.
7. **Duplicate paths.** Four paths appear twice among `scale-content-template` pages. A unique path per page type refuses them.
8. **Builder-only behavior with no equivalent.** Most is small, and all of it gets dropped and reported:
   - page-level `cssCode`, `jsCode`, `tsCode`, `httpRequests` and `customFonts`;
   - per-block `animations`, `code`, `repeat` and `class`;
   - `showIf` written as JavaScript (14 in schemas, more in the registry): editor-only, so nothing is lost from the data;
   - one A/B variation;
   - Custom Code (57) and Embed (122) blocks holding scripts.

   The `ABTestWrapper` component (3.5k uses) can come in as an ordinary component.
9. **Small cleanups:** `LocalizedValue` wrappers (5), plus data keys the schema doesn't declare (`url`, `state`, `themeId`, `inputs` and leftovers on most models).

## 3. Scale: what this tests that the demos don't

The demos and the large seed are "thousands of entries, hundreds of pages" (v1 DATA-7). This export is 57k entries, 37.5k pages, 1.4M blocks and over 600k reference rows.

- **The write path.** Saves go one entry per transaction, with validation, about 4 ms each on Postgres. That's fine for 57k rows, but the reference index and versions table grow by hundreds of thousands of rows. An import mode needs batching or `COPY`, without bypassing the storage layer's rules.
- **The migration content pass** runs row by row in JavaScript (DECISIONS 0019). Renaming a prop on a component used on 36k pages rewrites about 1.2 GB of JSONB.
- **The page statement** on real pages with hundreds of reference sites, and where-used queries against a large reference index.
- **Full-text search** (PG-7) over 37k pages; list screens, saved searches and bulk publish on 36k entries; the editor palette with 140+ components.
- **`tsc` and editor build time** with a generated config of this size.

## 4. Proposed import system

1. **Read.** Stream each `ndjson.gz` file and build an id index. Parse `models.json` and the component registry.
2. **Generate the schema** as TypeScript for a new app, for example `apps/usafacts`:
   - types and page types, with routes from the URL prefixes;
   - components with stub renderers that show their name and props, so the editor works;
   - fragments from symbols;
   - breakpoint tokens, plus `theme-color` entries as tokens if that fits.

   Every mapping choice goes into a table in the generated output.
3. **Transform each entry:**
   - unwrap localized values;
   - turn references into ids, and drop snapshots;
   - turn asset URLs into library ids;
   - convert Quill HTML to rich text documents;
   - turn elements into blocks: component names mapped, options coerced to props, `children` and `uiBlocks` into slots, styles converted to min-width, tracking pixels dropped;
   - turn symbols into fragment instances with parameters.
4. **Load in bulk, in two passes:** entries first, then references and versions. Use the storage layer's own tables and invariants. Make it idempotent and resumable, and able to sync again by `lastUpdated`, since the export supports incremental syncs.
5. **Assets:** load the 4,708 files through the storage adapter, with transforms by `sharp`. Treat failed downloads as missing, and decide whether images on other hosts stay as URLs.
6. **Report:** counts per model, and every lossy conversion by kind with sample ids. Also dangling references, broken assets and duplicate paths.
7. **Checks:**
   - a small deterministic subset imported inside `verify`, using synthetic fixtures shaped like the export, never its content;
   - the full import as an opt-in measured run, like `seed:large`, recorded in FINDINGS: import time, database size, page read p50 and p95, editor ready on the biggest page, list and search times, a migration content pass across 36k pages, `tsc` time.

**Not in scope:** porting the site's real components or matching its look. Pages render through stubs. Fidelity is judged by data round trips and the import report.

## 5. Viability

Viable, and a good test. Most of it is a transform, a bulk loader and config generation, and the model already has the right shapes (refs, refsAny, blocks with slots, fragments with parameters, assets, json). The risks are:
1. the rich text decision;
2. the typed config at 140+ components;
3. write and migration performance at 1.2–1.5 GB, which is the point of the exercise.

Rough size: similar to M14 plus M15. That's 1.5 to 3 of the CLI session's 5-hour windows, depending on how much rich text and how many real component renderers are in scope.

## 6. Questions for the owner before v3 requirements

1. **Rich text:** extend the CMS's rich text (underline, sup and sub, text color mapped to theme tokens, perhaps tables), or bring imported text in as a legacy HTML block?
2. **Answer pages:** import all 36k literal copies (the scale test), or also model them as template × location data (a better design, much smaller)? The literal import could come first.
3. **Rendering:** stubs only, or real renderers for a few of the most-used components (Text, Spacer, BigNumber, Chart wrapper)?
4. **The repository:** is it fine to commit the generated config? It names the site's models and components but holds no content. The data and assets stay gitignored.
5. **Images on other hosts:** keep them as plain URLs (they can't be downloaded offline), or require library assets?

The analysis behind this is a throwaway Python script (`analyze.py`) in this session's scratchpad, not in the repository.
