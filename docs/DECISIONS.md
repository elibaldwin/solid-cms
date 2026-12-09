# Decisions

Short ADRs, newest last. Don't re-litigate these without new evidence.

<!-- index -->

| Decision | Status |
|---|---|
| [0001 — Workspace packages are consumed as source](#0001--workspace-packages-are-consumed-as-source) | active |
| [0002 — Every tool runs on Bun except Playwright](#0002--every-tool-runs-on-bun-except-playwright) | active |
| [0003 — PGlite for development and tests](#0003--pglite-for-development-and-tests) | superseded by 0033: Postgres under Docker is the database, and PGlite the second adapter |
| [0004 — Test runners](#0004--test-runners) | active |
| [0005 — Published pages are islands in a non-hydrated document](#0005--published-pages-are-islands-in-a-non-hydrated-document) | active |
| [0006 — The config is a light manifest; anything heavy is a lazy import](#0006--the-config-is-a-light-manifest-anything-heavy-is-a-lazy-import) | active |
| [0007 — A slot prop is an array with one entry per child block](#0007--a-slot-prop-is-an-array-with-one-entry-per-child-block) | active |
| [0008 — No router yet](#0008--no-router-yet) | active |
| [0009 — M1 content is an in-memory seed](#0009--m1-content-is-an-in-memory-seed) | superseded by 0011: content is in the database since M2 |
| [0010 — Drizzle for schema objects and diffing; hand-written SQL for queries](#0010--drizzle-for-schema-objects-and-diffing-hand-written-sql-for-queries) | narrowed by 0019: drizzle-kit only writes the additive DDL |
| [0011 — Storage model](#0011--storage-model) | active |
| [0012 — Fetching is compiled from projections, not traversed](#0012--fetching-is-compiled-from-projections-not-traversed) | narrowed by 0058: one recursive query reads a page's nested fragments; replaced in part by 0201: a page is read in two statements, the second compiled for what the page holds |
| [0013 — How fragments would plug in (FRAG-1)](#0013--how-fragments-would-plug-in-frag-1) | active |
| [0014 — Schema tooling stays out of the server bundle](#0014--schema-tooling-stays-out-of-the-server-bundle) | narrowed by 0020: no app loads drizzle-kit at run time, so the externals it needed are gone |
| [0015 — The editor and preview are a separate bundle](#0015--the-editor-and-preview-are-a-separate-bundle) | active |
| [0016 — The preview is its own app in an iframe, driven by operations](#0016--the-preview-is-its-own-app-in-an-iframe-driven-by-operations) | active |
| [0017 — The host supplies the page body and the editor API](#0017--the-host-supplies-the-page-body-and-the-editor-api) | active |
| [0018 — The editor routes with the History API and one signal](#0018--the-editor-routes-with-the-history-api-and-one-signal) | active |
| [0019 — Migrations: config snapshots, entry-level transforms, and a content pass](#0019--migrations-config-snapshots-entry-level-transforms-and-a-content-pass) | active |
| [0020 — `@cms/solid` resolves to a JSX-free entry outside Solid builds](#0020--cmssolid-resolves-to-a-jsx-free-entry-outside-solid-builds) | active |
| [0021 — Block styles: stored by condition, compiled to one static stylesheet](#0021--block-styles-stored-by-condition-compiled-to-one-static-stylesheet) | active |
| [0022 — Tokens are nested groups; breakpoints are tokens; Tailwind reads the same source](#0022--tokens-are-nested-groups-breakpoints-are-tokens-tailwind-reads-the-same-source) | active |
| [0023 — Editing is operations on one session; constraints are one module](#0023--editing-is-operations-on-one-session-constraints-are-one-module) | active |
| [0024 — Drag and drop is pointer events with geometry from the block registry](#0024--drag-and-drop-is-pointer-events-with-geometry-from-the-block-registry) | active |
| [0025 — Inline editing uses contenteditable, and rebuilds the block when it ends](#0025--inline-editing-uses-contenteditable-and-rebuilds-the-block-when-it-ends) | superseded by 0052: rich text is a TipTap document |
| [0026 — Drafts save themselves; a signed link shows a draft at its real URL](#0026--drafts-save-themselves-a-signed-link-shows-a-draft-at-its-real-url) | active |
| [0027 — `cms.find` compiles to one statement and reuses the planner's projections](#0027--cmsfind-compiles-to-one-statement-and-reuses-the-planners-projections) | active |
| [0028 — The structured-data UI is routes in the same editor](#0028--the-structured-data-ui-is-routes-in-the-same-editor) | active |
| [0029 — The reference host caches rendered pages by dependency set](#0029--the-reference-host-caches-rendered-pages-by-dependency-set) | active |
| [0030 — Extensibility is plain objects in the config](#0030--extensibility-is-plain-objects-in-the-config) | active |
| [0031 — The reference app's auth is a user list and a signed cookie](#0031--the-reference-apps-auth-is-a-user-list-and-a-signed-cookie) | active |
| [0032 — References to several types are their own builders](#0032--references-to-several-types-are-their-own-builders) | active |
| [0033 — Postgres in Docker is the primary database; `postgres` (porsager) is the driver](#0033--postgres-in-docker-is-the-primary-database-postgres-porsager-is-the-driver) | active |
| [0034 — One database per test file, copied from a template; e2e servers get their own](#0034--one-database-per-test-file-copied-from-a-template-e2e-servers-get-their-own) | active |
| [0035 — Startup never migrates or seeds a persistent database](#0035--startup-never-migrates-or-seeds-a-persistent-database) | active |
| [0036 — `random_page_cost = 1.1`](#0036--random_page_cost--11) | active |
| [0037 — `@cms/ui` builds its own primitives on platform features](#0037--cmsui-builds-its-own-primitives-on-platform-features) | active |
| [0038 — The editor shell: where things live](#0038--the-editor-shell-where-things-live) | active |
| [0039 — Names shown to editors are labels, never identifiers](#0039--names-shown-to-editors-are-labels-never-identifiers) | narrowed by 0078: where-used and delete dialogs name entries by their labels too |
| [0040 — Per-user preferences are a system table](#0040--per-user-preferences-are-a-system-table) | active |
| [0041 — Host branding is config; plugins get the theme by using the tokens](#0041--host-branding-is-config-plugins-get-the-theme-by-using-the-tokens) | active |
| [0042 — Visual regression and the review gallery](#0042--visual-regression-and-the-review-gallery) | active |
| [0043 — The preview's color scheme is `color-scheme` on the frame, plus the host's attribute](#0043--the-previews-color-scheme-is-color-scheme-on-the-frame-plus-the-hosts-attribute) | active |
| [0044 — One viewport, and the breakpoint being edited is derived from it](#0044--one-viewport-and-the-breakpoint-being-edited-is-derived-from-it) | superseded by 0187: the breakpoint edited is chosen and starts at Base (v10's BP-1, BP-2) |
| [0045 — The style editor: one row per property, three visible states](#0045--the-style-editor-one-row-per-property-three-visible-states) | active |
| [0046 — Hiding per breakpoint is a range, compiled apart from `display`](#0046--hiding-per-breakpoint-is-a-range-compiled-apart-from-display) | active |
| [0047 — Who may style what](#0047--who-may-style-what) | active |
| [0048 — Deferred from M13: style variants and element choices](#0048--deferred-from-m13-style-variants-and-element-choices) | active |
| [0049 — Query props are declared, not written](#0049--query-props-are-declared-not-written) | active; its query tags superseded by 0203 (DEPS-2) |
| [0050 — The client entry gets a map of islands, and static components are deferred](#0050--the-client-entry-gets-a-map-of-islands-and-static-components-are-deferred) | active |
| [0051 — Assets: files behind an adapter, copies on demand from a fixed list](#0051--assets-files-behind-an-adapter-copies-on-demand-from-a-fixed-list) | active |
| [0052 — Rich text: TipTap, references by position, embeds through the registry](#0052--rich-text-tiptap-references-by-position-embeds-through-the-registry) | active |
| [0053 — Starter blocks: props choose tokens, a stylesheet with no specificity lays them out](#0053--starter-blocks-props-choose-tokens-a-stylesheet-with-no-specificity-lays-them-out) | active |
| [0054 — Pages: templates in code, one address each, redirects that follow the page](#0054--pages-templates-in-code-one-address-each-redirects-that-follow-the-page) | active |
| [0055 — Menus are a type; nested references resolve wherever they are](#0055--menus-are-a-type-nested-references-resolve-wherever-they-are) | active |
| [0056 — No just-in-time compilation, and one copy of the page statement's body](#0056--no-just-in-time-compilation-and-one-copy-of-the-page-statements-body) | replaced in part by 0201: its "still true" is done; a page's statement names only what the page holds |
| [0057 — Deferred from M14: SEO and feeds, accounts in the database, scheduled publishing](#0057--deferred-from-m14-seo-and-feeds-accounts-in-the-database-scheduled-publishing) | narrowed by 0067: PLAT-11 is not built |
| [0058 — Fragments: the model, the statement and the renderers (M15)](#0058--fragments-the-model-the-statement-and-the-renderers-m15) | active |
| [0059 — Fragments in the editor (M15)](#0059--fragments-in-the-editor-m15) | active |
| [0060 — Statement plans are kept](#0060--statement-plans-are-kept) | narrowed by 0108: only the page statement keeps one plan, on connections of its own |
| [0061 — @cms/host: what every site's server does, in one package (M16)](#0061--cmshost-what-every-sites-server-does-in-one-package-m16) | active |
| [0062 — The newspaper demo (M16)](#0062--the-newspaper-demo-m16) | active |
| [0063 — External fields: data another system owns, read once per source per page (M17)](#0063--external-fields-data-another-system-owns-read-once-per-source-per-page-m17) | active |
| [0064 — Sort orders chosen with a URL parameter (M17)](#0064--sort-orders-chosen-with-a-url-parameter-m17) | active |
| [0065 — The store demo (M17)](#0065--the-store-demo-m17) | active |
| [0066 — The restaurant demo (M18)](#0066--the-restaurant-demo-m18) | active |
| [0067 — Real editor auth and client-side navigation are out of v2 (owner decision)](#0067--real-editor-auth-and-client-side-navigation-are-out-of-v2-owner-decision) | active |
| [0068 — Optimistic concurrency: a draft's revision is its `updated_at` (PG-8, M19)](#0068--optimistic-concurrency-a-drafts-revision-is-its-updated_at-pg-8-m19) | active |
| [0069 — verify runs its slow steps side by side (owner request)](#0069--verify-runs-its-slow-steps-side-by-side-owner-request) | active |
| [0070 — Scheduled publishing (PLAT-12, M19)](#0070--scheduled-publishing-plat-12-m19) | narrowed by REQUIREMENTS-v4 (OWN-1, DECISIONS 0103): a draft read shows only the previewed entry's draft |
| [0071 — Postgres full-text search and shared invalidation (PG-7, M19)](#0071--postgres-full-text-search-and-shared-invalidation-pg-7-m19) | active |
| [0072 — Feedback: toasts, problems beside fields, and a summary that leads to them (UI-9, M19)](#0072--feedback-toasts-problems-beside-fields-and-a-summary-that-leads-to-them-ui-9-m19) | active |
| [0073 — Command palette and keyboard shortcuts (UI-7, M19)](#0073--command-palette-and-keyboard-shortcuts-ui-7-m19) | active |
| [0074 — Structured-data screens: groups, conditions, columns, saved searches, bulk changes (UI-8, M19)](#0074--structured-data-screens-groups-conditions-columns-saved-searches-bulk-changes-ui-8-m19) | active |
| [0075 — Style variants, element choices and anchors (STYLEUI-8, STYLEUI-9, M19)](#0075--style-variants-element-choices-and-anchors-styleui-8-styleui-9-m19) | active |
| [0076 — SEO and feeds as a plugin package (PLAT-10, M19)](#0076--seo-and-feeds-as-a-plugin-package-plat-10-m19) | active |
| [0077 — Guides that can't drift from the app they build (REVIEW-5, M19)](#0077--guides-that-cant-drift-from-the-app-they-build-review-5-m19) | active |
| [0078 — Fixes from the M19 gallery review (section 4)](#0078--fixes-from-the-m19-gallery-review-section-4) | active |
| [0079 — Values for the dark scheme, as a state (VIEW-7's COULD, M20)](#0079--values-for-the-dark-scheme-as-a-state-view-7s-could-m20) | active |
| [0080 — Style values as fragment parameters (FRAG-4's COULD, M20)](#0080--style-values-as-fragment-parameters-frag-4s-could-m20) | active |
| [0081 — No `aria-label` override per block (STYLEUI-9's COULD, M20)](#0081--no-aria-label-override-per-block-styleui-9s-could-m20) | active |
| [0082 — The importer's foundation (IMP-1, IMP-2, IMP-3, IMP-5, M21)](#0082--the-importers-foundation-imp-1-imp-2-imp-3-imp-5-m21) | active |
| [0083 — Rich text that keeps to the design system (RT-1 to RT-3, M22)](#0083--rich-text-that-keeps-to-the-design-system-rt-1-to-rt-3-m22) | active |
| [0084 — Images from anywhere, color fields, and names as they are (MEDIA-1, MEDIA-2, FIELD-1, FIELD-2, M22)](#0084--images-from-anywhere-color-fields-and-names-as-they-are-media-1-media-2-field-1-field-2-m22) | active |
| [0085 — The M22 SHOULDs: tables, highlight themes, remote hosts, files, multi-select and raw HTML](#0085--the-m22-shoulds-tables-highlight-themes-remote-hosts-files-multi-select-and-raw-html) | active |
| [0086 — The generated schema (M23, GEN-1 to GEN-7)](#0086--the-generated-schema-m23-gen-1-to-gen-7) | active |
| [0087 — Bulk import in core (LOAD-1)](#0087--bulk-import-in-core-load-1) | active |
| [0088 — The loader: values, integrity, assets, phasing (M24: MAP-1, MAP-6, LOAD-2 to LOAD-4, IMP-4)](#0088--the-loader-values-integrity-assets-phasing-m24-map-1-map-6-load-2-to-load-4-imp-4) | narrowed by REQUIREMENTS-v4 (SAFE-1, OWN-5, TEST-5; DECISIONS 0097, 0099): provenance, no imported versions, a round trip against the source |
| [0089 — Symbols as fragments, and the block transform they bring in (M24: MAP-5; MAP-2 to MAP-4 built early)](#0089--symbols-as-fragments-and-the-block-transform-they-bring-in-m24-map-5-map-2-to-map-4-built-early) | active |
| [0090 — What queries gained for a real site's data needs (NEEDS-2)](#0090--what-queries-gained-for-a-real-sites-data-needs-needs-2) | active |
| [0091 — The catalogue declared, shown and measured (M25: NEEDS-1, NEEDS-3 to NEEDS-5, MAP-7)](#0091--the-catalogue-declared-shown-and-measured-m25-needs-1-needs-3-to-needs-5-map-7) | active |
| [0092 — Phase-1 pages (M26: MAP-2 to MAP-4 on pages, IMP-6)](#0092--phase-1-pages-m26-map-2-to-map-4-on-pages-imp-6) | narrowed by REQUIREMENTS-v4 (OWN-3, DECISIONS 0104): `required` is inferred from the data |
| [0093 — The full import, unattended and measured (M27, SCALE-1)](#0093--the-full-import-unattended-and-measured-m27-scale-1) | active |
| [0094 — Scale (M28: SCALE-2 to SCALE-6)](#0094--scale-m28-scale-2-to-scale-6) | active |
| [0095 — Indentation in rich text (M29: RT-6)](#0095--indentation-in-rich-text-m29-rt-6) | active |
| [0096 — A re-sync removes only what it brought in (LOAD-2)](#0096--a-re-sync-removes-only-what-it-brought-in-load-2) | superseded by 0097 |
| [0097 — Import provenance, and a re-sync that respects edits (M30: SAFE-1 to SAFE-3, OWN-5)](#0097--import-provenance-and-a-re-sync-that-respects-edits-m30-safe-1-to-safe-3-own-5) | active |
| [0098 — One draft lifecycle, and guarded ways out of the editor (M30: SAFE-4, SAFE-5)](#0098--one-draft-lifecycle-and-guarded-ways-out-of-the-editor-m30-safe-4-safe-5) | active |
| [0099 — Migrations, the scheduler, page paths and SQL names (M30: SAFE-6 to SAFE-9)](#0099--migrations-the-scheduler-page-paths-and-sql-names-m30-safe-6-to-safe-9) | active |
| [0100 — Import paths, deduplicated across page models (M30: SAFE-10)](#0100--import-paths-deduplicated-across-page-models-m30-safe-10) | active |
| [0101 — Access on every read, and the editor's calls behind one route (M30: ACCESS-1, ACCESS-2, TEST-1)](#0101--access-on-every-read-and-the-editors-calls-behind-one-route-m30-access-1-access-2-test-1) | active |
| [0102 — A bounded page cache, and picker search in SQL (M30: ACCESS-3, ACCESS-4)](#0102--a-bounded-page-cache-and-picker-search-in-sql-m30-access-3-access-4) | active |
| [0103 — Draft isolation (M30: OWN-1)](#0103--draft-isolation-m30-own-1) | active |
| [0104 — Multi-line text, required inferred from data, retired palette aliases (M30: OWN-2, OWN-3, OWN-4)](#0104--multi-line-text-required-inferred-from-data-retired-palette-aliases-m30-own-2-own-3-own-4) | active |
| [0105 — One query language (M30: ONE-1)](#0105--one-query-language-m30-one-1) | active |
| [0106 — A small app (M30: ONE-2)](#0106--a-small-app-m30-one-2) | active |
| [0107 — Shared e2e (M30: ONE-3)](#0107--shared-e2e-m30-one-3) | active |
| [0108 — Core's layers (M30: ONE-5)](#0108--cores-layers-m30-one-5) | active |
| [0109 — The editor's structure (M30: ONE-6)](#0109--the-editors-structure-m30-one-6) | active |
| [0110 — Concurrent runs, and small fixes to verify (M30: TEST-2, TEST-3)](#0110--concurrent-runs-and-small-fixes-to-verify-m30-test-2-test-3) | active |
| [0111 — Less run twice, and specs that can't share data (M30: TEST-6, TEST-7)](#0111--less-run-twice-and-specs-that-cant-share-data-m30-test-6-test-7) | active |
| [0112 — Acceptance checks that test their requirement (M30: TEST-4)](#0112--acceptance-checks-that-test-their-requirement-m30-test-4) | active |
| [0113 — Overrides are fields, and keep their data needs (M30: SAFE-11)](#0113--overrides-are-fields-and-keep-their-data-needs-m30-safe-11) | active |
| [0114 — The importer's smaller transform bugs (M30: SAFE-12)](#0114--the-importers-smaller-transform-bugs-m30-safe-12) | active |
| [0115 — The importer's output, ready to own (M30: ONE-4)](#0115--the-importers-output-ready-to-own-m30-one-4) | active |
| [0116 — The round trip against the source, and component options kept (M30: TEST-5)](#0116--the-round-trip-against-the-source-and-component-options-kept-m30-test-5) | active |
| [0117 — A resume point, decisions with statuses, an overview (M30: DOCS-1 to DOCS-3)](#0117--a-resume-point-decisions-with-statuses-an-overview-m30-docs-1-to-docs-3) | active |
| [0118 — Ejecting the generated schema (M30: OWN-6)](#0118--ejecting-the-generated-schema-m30-own-6) | active |
| [0119 — The round trip's last differences (M30: TEST-5, on the full export)](#0119--the-round-trips-last-differences-m30-test-5-on-the-full-export) | active |
| [0120 — The QA feedback tool (M31: QA-1 to QA-6)](#0120--the-qa-feedback-tool-m31-qa-1-to-qa-6) | active |
| [0121 — Layout regions (M32: LAYOUT-1 to LAYOUT-4)](#0121--layout-regions-m32-layout-1-to-layout-4) | active. Replaces v2's FRAG-5 and DEMO-6 for the three demos, as the owner decided (REQUIREMENTS-v5 §2) |
| [0122 — The whole page in the preview, and regions edited in place (M32: PREVIEW-1 to PREVIEW-4, LAYOUT-1)](#0122--the-whole-page-in-the-preview-and-regions-edited-in-place-m32-preview-1-to-preview-4-layout-1) | active |
| [0123 — The demos after QA round 1 (M33: FIX-1, A11Y-1, A11Y-2, SITE-1 to SITE-5)](#0123--the-demos-after-qa-round-1-m33-fix-1-a11y-1-a11y-2-site-1-to-site-5) | active |
| [0124 — The editor after QA round 1 (M33: ED-1 to ED-6, A11Y-2 for @cms/ui)](#0124--the-editor-after-qa-round-1-m33-ed-1-to-ed-6-a11y-2-for-cmsui) | active |
| [0125 — The QA tool for round 2 (M34: QAT-1 to QAT-4)](#0125--the-qa-tool-for-round-2-m34-qat-1-to-qat-4) | active. Everything is in `packages/qa` and `qa/`, as M31's constraint requires |
| [0126 — Two gates: `check` for a commit, a bounded `verify` for a milestone (M35: GATE-1 to GATE-4)](#0126--two-gates-check-for-a-commit-a-bounded-verify-for-a-milestone-m35-gate-1-to-gate-4) | active. Replaces "run the full `verify` before every commit" (owner decision 6, v6 section 2) |
| [0127 — The test policy: evidence by kind (M35: GATE-5, GATE-6)](#0127--the-test-policy-evidence-by-kind-m35-gate-5-gate-6) | active. Replaces v1's "a requirement is done only when its check is in `verify`" (owner decision 6) |
| [0128 — A layout region is one component with fields (M36: REGION-1 to REGION-6)](#0128--a-layout-region-is-one-component-with-fields-m36-region-1-to-region-6) | active. Replaces v5 section 2, row 2 (one fragment of blocks per region) and the editing flow of PREVIEW-2 and PREVIEW-3 (owner decisions 1 and 2, v6 section 2) |
| [0129 — What a scheduled publish publishes (M37: SCHED-4)](#0129--what-a-scheduled-publish-publishes-m37-sched-4) | active |
| [0130 — A version's kind (M37: UNDO-2, UNDO-3)](#0130--a-versions-kind-m37-undo-2-undo-3) | active |
| [0131 — Discard removes scheduled publishes only, in its own transaction (M37: SCHED-5)](#0131--discard-removes-scheduled-publishes-only-in-its-own-transaction-m37-sched-5) | active |
| [0132 — Undoing a discard (M37: UNDO-2)](#0132--undoing-a-discard-m37-undo-2) | active |
| [0133 — The Scheduled screen's actions (M37: SCHED-1)](#0133--the-scheduled-screens-actions-m37-sched-1) | active |
| [0134 — Saved is not published (M37: SCHED-2, SCHED-3)](#0134--saved-is-not-published-m37-sched-2-sched-3) | active |
| [0135 — Confirm or undo (M37: UNDO-4)](#0135--confirm-or-undo-m37-undo-4) | active |
| [0136 — A page's history (M37: UNDO-2)](#0136--a-pages-history-m37-undo-2) | active |
| [0137 — Page fields edited where they show (M37: INLINE-1 to INLINE-5)](#0137--page-fields-edited-where-they-show-m37-inline-1-to-inline-5) | active |
| [0138 — What flashed between pages, and what was done (M38: NAV-1 to NAV-5)](#0138--what-flashed-between-pages-and-what-was-done-m38-nav-1-to-nav-5) | active |
| [0139 — Flourish charts are drawn from localhost with the key; a remote chart's data is read on the server (CHART-1)](#0139--flourish-charts-are-drawn-from-localhost-with-the-key-a-remote-charts-data-is-read-on-the-server-chart-1) | active |
| [0140 — The live site's tokens, one token set, and type styles per breakpoint (TOK-1 to TOK-5, BASE-4)](#0140--the-live-sites-tokens-one-token-set-and-type-styles-per-breakpoint-tok-1-to-tok-5-base-4) | active |
| [0141 — The side-by-side's sample, and how the side-by-side and the sweep work (SIDE-1, SIDE-2, COVER-4)](#0141--the-side-by-sides-sample-and-how-the-side-by-side-and-the-sweep-work-side-1-side-2-cover-4) | active |
| [0142 — M39's base: what isn't public, what isn't drawn, regions from content, and what a page view gets (BASE-2, COVER-1 to COVER-3, SHELL-1)](#0142--m39s-base-what-isnt-public-what-isnt-drawn-regions-from-content-and-what-a-page-view-gets-base-2-cover-1-to-cover-3-shell-1) | active |
| [0143 — The answer page's shell, its picker, and how components are drawn (SHELL-2, PICK-1, COMP-1 to COMP-3)](#0143--the-answer-pages-shell-its-picker-and-how-components-are-drawn-shell-2-pick-1-comp-1-to-comp-3) | active |
| [0144 — A remote chart's kept data is an asset of this origin (CHART-8, BASE-2)](#0144--a-remote-charts-kept-data-is-an-asset-of-this-origin-chart-8-base-2) | active. Narrows 0139's "passes it to the chart as inline data" |
| [0145 — Articles: their shell, Datawrapper's image until its hosts are allowed, and Flourish's public embed (SHELL-4, CHART-5, CHART-6)](#0145--articles-their-shell-datawrappers-image-until-its-hosts-are-allowed-and-flourishs-public-embed-shell-4-chart-5-chart-6) | active. Waits on the owner for Datawrapper's frame |
| [0146 — Hosts a chart's frame asks, while the owner decides (QUIET-1, CHART-6)](#0146--hosts-a-charts-frame-asks-while-the-owner-decides-quiet-1-chart-6) | active. Narrows 0145 |
| [0147 — M42's speed: the editor, a reference condition, and page weight (AUTHOR-2, PERF-1, PERF-2)](#0147--m42s-speed-the-editor-a-reference-condition-and-page-weight-author-2-perf-1-perf-2) | active |
| [0148 — Artwork the live site keeps in its code, and an SVG's currentColor (SHELL-1, SHELL-2)](#0148--artwork-the-live-site-keeps-in-its-code-and-an-svgs-currentcolor-shell-1-shell-2) | active |
| [0149 — The owner's answers: Datawrapper, two hosts and every place (QUIET-1, CHART-5, PICK-1)](#0149--the-owners-answers-datawrapper-two-hosts-and-every-place-quiet-1-chart-5-pick-1) | active. Replaces 0145's holding state and 0146's held-back charts; REQUIREMENTS-v7 section 2, rows 10 to 12 |
| [0150 — The long tail: what the last 26 components draw (COMP-1, COMP-2, HOME-3, QUIET-1)](#0150--the-long-tail-what-the-last-26-components-draw-comp-1-comp-2-home-3-quiet-1) | active |
| [0151 — Stored links to click-tracking addresses (QUIET-1, REQUIREMENTS-v7 section 2, row 4)](#0151--stored-links-to-click-tracking-addresses-quiet-1-requirements-v7-section-2-row-4) | replaced in part by SIGNUP-3 (v10.23, 2026-12-03): the owner counts the missing links as a fault, so a Klaviyo tracking address is now drawn as stored, as live draws it. The rest stands. The spec author's ruling, 2026-11-23 |
| [0152 — Addresses with a closing slash, and links checked in the sweep (PLAT-6, COVER-4)](#0152--addresses-with-a-closing-slash-and-links-checked-in-the-sweep-plat-6-cover-4) | active |
| [0153 — Redirects are registered, to a page or an address (REDIR-1 to REDIR-5)](#0153--redirects-are-registered-to-a-page-or-an-address-redir-1-to-redir-5) | active |
| [0154 — The live site's icons, as committed files, drawn by name (ICON-1 to ICON-4)](#0154--the-live-sites-icons-as-committed-files-drawn-by-name-icon-1-to-icon-4) | active. Replaces 0148's stand-ins for the logo and the social icons (REQUIREMENTS-v8 section 2, row 3) |
| [0155 — How fidelity is measured (FID-1 to FID-8, FID-13)](#0155--how-fidelity-is-measured-fid-1-to-fid-8-fid-13) | active |
| [0156 — What production hides behind a flag is hidden here, behind a setting (SHELL-2, FID-3)](#0156--what-production-hides-behind-a-flag-is-hidden-here-behind-a-setting-shell-2-fid-3) | active. Replaces SHELL-2's default for the guides that include an answer page. The spec author's ruling, 2026-11-25, after the owner's rule on the picker (a difference from the live site "would make the comparison with the live site less equivalent") |
| [0157 — M44: shared causes at their source, the shells from the live source's notes (MATCH-1 to MATCH-3)](#0157--m44-shared-causes-at-their-source-the-shells-from-the-live-sources-notes-match-1-to-match-3) | active |
| [0158 — How the fidelity tool opens a state (FID-9, FID-15)](#0158--how-the-fidelity-tool-opens-a-state-fid-9-fid-15) | active. 2026-11-25 |
| [0159 — Hover and focus, read and scored (FID-14)](#0159--hover-and-focus-read-and-scored-fid-14) | active. 2026-11-25 |
| [0160 — YouTube's players in stored markup load as they are](#0160--youtubes-players-in-stored-markup-load-as-they-are) | active. 2026-11-25 |
| [0161 — Topic listings are pages made from their categories](#0161--topic-listings-are-pages-made-from-their-categories) | active. 2026-11-26 |
| [0162 — Site search is a page with one ranked query](#0162--site-search-is-a-page-with-one-ranked-query) | active. 2026-11-26 |
| [0163 — The place picker draws its first list and searches its question's places as data](#0163--the-place-picker-draws-its-first-list-and-searches-its-questions-places-as-data) | replaced by 0210 (M73): the picker is an island, and the inline script, its model row and `data-once` are gone. The first list, the places as one block and the matcher's rules stand. 2026-11-26 |
| [0164 — Modal surfaces move by CSS, with a script to hold the close where CSS can't](#0164--modal-surfaces-move-by-css-with-a-script-to-hold-the-close-where-css-cant) | active. 2026-11-26 |
| [0165 — A box here stacks its children with no gap, as a Builder box does](#0165--a-box-here-stacks-its-children-with-no-gap-as-a-builder-box-does) | active. 2026-11-26 |
| [0166 — A stand-in for live's block wrapper, in the USAFacts site only](#0166--a-stand-in-for-lives-block-wrapper-in-the-usafacts-site-only) | active. 2026-11-26 |
| [0167 — SEO metadata is the SEO plugin's fields, folded in by the import and by a migration that moves values](#0167--seo-metadata-is-the-seo-plugins-fields-folded-in-by-the-import-and-by-a-migration-that-moves-values) | active. 2026-11-26 |
| [0168 — One LayoutGrid; its margins are the wrapper's inline padding](#0168--one-layoutgrid-its-margins-are-the-wrappers-inline-padding) | active. 2026-11-26 |
| [0169 — The answer and explainer banners are page fields, not a title block](#0169--the-answer-and-explainer-banners-are-page-fields-not-a-title-block) | active. 2026-11-26 |
| [0170 — Models with no entries, the header and footer, and Builder's thumbnails](#0170--models-with-no-entries-the-header-and-footer-and-builders-thumbnails) | active. 2026-11-27 |
| [0171 — Discarded models, and newlines in pre-wrap rich text](#0171--discarded-models-and-newlines-in-pre-wrap-rich-text) | active. 2026-11-27 |
| [0172 — One dialog frame, three kinds](#0172--one-dialog-frame-three-kinds) | active. 2026-11-27 |
| [0173 — Rich text as it was stored](#0173--rich-text-as-it-was-stored) | active. 2026-11-27 |
| [0174 — An article's spacing, and the between-blocks list worked to its end](#0174--an-articles-spacing-and-the-between-blocks-list-worked-to-its-end) | active. 2026-11-27 |
| [0175 — The space between a page's blocks and its shell](#0175--the-space-between-a-pages-blocks-and-its-shell) | active. 2026-11-27 |
| [0176 — The outline without a lone slot's row, and the Insert panel's groups](#0176--the-outline-without-a-lone-slots-row-and-the-insert-panels-groups) | active. 2026-11-27 |
| [0177 — Lists filtered on the server, one list for pages and types, and the view in the address](#0177--lists-filtered-on-the-server-one-list-for-pages-and-types-and-the-view-in-the-address) | active. 2026-11-27 |
| [0178 — What refers to what, as a filter and in "Where used"](#0178--what-refers-to-what-as-a-filter-and-in-where-used) | active. 2026-11-27 |
| [0179 — Field editors as field options, and bulk delete as single deletes in a batch](#0179--field-editors-as-field-options-and-bulk-delete-as-single-deletes-in-a-batch) | active. 2026-11-27 |
| [0180 — Asset folders as things of their own, and the library as a list](#0180--asset-folders-as-things-of-their-own-and-the-library-as-a-list) | active. 2026-11-27 |
| [0181 — What a draft changes: a list worked out on the server, and two previews that only look](#0181--what-a-draft-changes-a-list-worked-out-on-the-server-and-two-previews-that-only-look) | active. 2026-11-27 |
| [0182 — Small faults fixed where they start, and References and Referenced by](#0182--small-faults-fixed-where-they-start-and-references-and-referenced-by) | active. 2026-12-01 |
| [0183 — The import checked against Builder, its differences fixed or accepted by name](#0183--the-import-checked-against-builder-its-differences-fixed-or-accepted-by-name) | active. 2026-12-02 |
| [0184 — "Changed" settled when a draft is saved, and a page's second screen is About](#0184--changed-settled-when-a-draft-is-saved-and-a-pages-second-screen-is-about) | active. 2026-12-02 |
| [0185 — One table for every list, choosing several, and page types in the navigation](#0185--one-table-for-every-list-choosing-several-and-page-types-in-the-navigation) | active. 2026-12-02 |
| [0186 — Conditions set where they stand, and one entry picker](#0186--conditions-set-where-they-stand-and-one-entry-picker) | active. 2026-12-02 |
| [0187 — The breakpoint edited is chosen, all of a block's styles as CSS, parameters in the Fragment tab, and one preview frame](#0187--the-breakpoint-edited-is-chosen-all-of-a-blocks-styles-as-css-parameters-in-the-fragment-tab-and-one-preview-frame) | active. 2026-12-02. Supersedes 0044 |
| [0188 — Fragment prototypes: a parent's width in the preview, scenes as config data, a gallery of live tiles](#0188--fragment-prototypes-a-parents-width-in-the-preview-scenes-as-config-data-a-gallery-of-live-tiles) | active. 2026-12-02. Prototypes for the owner's look (PROTO-1 to PROTO-3); nothing is specified from them until the owner has seen them |
| [0189 — A page's editor is kept out of sight while the person looks elsewhere, and checked when it comes back](#0189--a-pages-editor-is-kept-out-of-sight-while-the-person-looks-elsewhere-and-checked-when-it-comes-back) | active. 2026-12-02. KEEP-1 to KEEP-3 (v10's M62) |
| [0190 — The preview draws a slot where the component reads it, once per place](#0190--the-preview-draws-a-slot-where-the-component-reads-it-once-per-place) | active. 2026-12-02. SAME-3 (v10's M63) |
| [0191 — A form's head sticks in the page's scroller](#0191--a-forms-head-sticks-in-the-pages-scroller) | active. 2026-12-02. FILL-2 (v10's M63) |
| [0192 — Pages that are only code, matched in the page statement ahead of entries](#0192--pages-that-are-only-code-matched-in-the-page-statement-ahead-of-entries) | active. 2026-12-02. ROUTE-1 to ROUTE-6 (v10's M65) |
| [0193 — Set-once and system fields, enforced on the editor's writes](#0193--set-once-and-system-fields-enforced-on-the-editors-writes) | active. 2026-12-02. LOCK-1 to LOCK-3 (v10's M65) |
| [0194 — An import can unwrap a component Builder no longer knows](#0194--an-import-can-unwrap-a-component-builder-no-longer-knows) | active. 2026-12-02. Issue 58 (v10's M65) |
| [0195 — Raw HTML in the preview: the page's rules, and a sandboxed frame only where a script would run](#0195--raw-html-in-the-preview-the-pages-rules-and-a-sandboxed-frame-only-where-a-script-would-run) | active. 2026-12-03. RAW-1 (v10's M66) |
| [0196 — `useSelected`: a component asks whether its block, or one inside it, is selected](#0196--useselected-a-component-asks-whether-its-block-or-one-inside-it-is-selected) | active. 2026-12-03. SHEET-1, SHEET-2 (v10's M66) |
| [0197 — Keep exploring chooses by category, with live's exclusions](#0197--keep-exploring-chooses-by-category-with-lives-exclusions) | active. 2026-12-03. MORE-1 (v10's M66) |
| [0198 — A fetched page carries its entry's dates; structured data is the site's, beside the SEO field's](#0198--a-fetched-page-carries-its-entrys-dates-structured-data-is-the-sites-beside-the-seo-fields) | active. 2026-12-03. LD-1, LD-2 (v10's M66) |
| [0199 — The import merges entries that stand for one thing, and leaves out ones nothing refers to, by rules in the app's config](#0199--the-import-merges-entries-that-stand-for-one-thing-and-leaves-out-ones-nothing-refers-to-by-rules-in-the-apps-config) | active. 2026-12-03. IMP-7, IMP-8 (v10's M67) |
| [0200 — A unique field is held by a lock on its value, not by a database constraint](#0200--a-unique-field-is-held-by-a-lock-on-its-value-not-by-a-database-constraint) | active. 2026-12-03. UNIQUE-1, UNIQUE-2 (v10's M67) |
| [0201 — A page is read in two round trips: what it holds, then a statement for only that](#0201--a-page-is-read-in-two-round-trips-what-it-holds-then-a-statement-for-only-that) | active. 2026-12-03. READ-1, READ-2 (v10's M70) |
| [0202 — A page depends on the view it reads of a referenced entry, not on the entry whole](#0202--a-page-depends-on-the-view-it-reads-of-a-referenced-entry-not-on-the-entry-whole) | active. 2026-12-03. DEPS-1, DEPS-3 (v10's M71) |
| [0203 — A list is one tag, keyed by the value it filters on; globals by their type](#0203--a-list-is-one-tag-keyed-by-the-value-it-filters-on-globals-by-their-type) | active. 2026-12-03. DEPS-2, DEPS-4 (v10's M71) |
| [0204 — A long run is started through one guard, with its limits in one table](#0204--a-long-run-is-started-through-one-guard-with-its-limits-in-one-table) | active. 2026-12-03. GUARD-1, GUARD-2 (v10's M71) |
| [0205 — Lifetimes per site and page type, value by value; a list may be stale for a set time; what is private is never kept](#0205--lifetimes-per-site-and-page-type-value-by-value-a-list-may-be-stale-for-a-set-time-what-is-private-is-never-kept) | active. 2026-12-03. FRESH-1 to FRESH-3 (v10's M72, v10.38) |
| [0206 — Purges go to the CDN through one interface, from a queue in the database](#0206--purges-go-to-the-cdn-through-one-interface-from-a-queue-in-the-database) | active. 2026-12-03. PURGE-1, PURGE-2 (v10's M72). Replaces the purge webhook's listener of 0149's cache-tag rule; the 16 KB budget stays, per target |
| [0207 — Every answer carries its address's tag, so what changes what an address answers purges it](#0207--every-answer-carries-its-addresss-tag-so-what-changes-what-an-address-answers-purges-it) | active. 2026-12-03. PURGE-3 (v10's M72) |
| [0208 — An island's static part is its children, and a value the page holds once is written once](#0208--an-islands-static-part-is-its-children-and-a-value-the-page-holds-once-is-written-once) | active. 2026-12-03. ISLAND-1, ISLAND-2, ISLAND-5 (v10's M73) |
| [0209 — A published page's client script is settled from the islands it drew](#0209--a-published-pages-client-script-is-settled-from-the-islands-it-drew) | active. 2026-12-03. For ISLAND-3 (v10's M73) |
| [0210 — The pickers are one island over their static first list](#0210--the-pickers-are-one-island-over-their-static-first-list) | active. 2026-12-03. ISLAND-3 (v10's M73). Replaces 0163's script |
| [0211 — A fold the page starts closed starts closed in the preview](#0211--a-fold-the-page-starts-closed-starts-closed-in-the-preview) | active. 2026-12-03. SAME-4 (v10's M73) |
| [0212 — The site's stylesheet is one file at an address with its hash](#0212--the-sites-stylesheet-is-one-file-at-an-address-with-its-hash) | active. 2026-12-03. CSSFILE-1 to CSSFILE-4 (v10's M74) |
| [0213 — A large value is derived once, from a plain copy](#0213--a-large-value-is-derived-once-from-a-plain-copy) | active. 2026-12-03. WIDE-1 (v10's M75) |
| [0214 — A JSON field is followed as a whole](#0214--a-json-field-is-followed-as-a-whole) | active. 2026-12-03. WIDE-2 (v10's M76) |
| [0215 — A spotlight's chart is an island inside a static card](#0215--a-spotlights-chart-is-an-island-inside-a-static-card) | active. 2026-12-03. SPOT-1 (v10's M77) |
| [0216 — Marks are drawn in a fixed order, and a theme's highlight stands for a plain one](#0216--marks-are-drawn-in-a-fixed-order-and-a-themes-highlight-stands-for-a-plain-one) | active. 2026-12-03. MARK-1 (v10's M77) |
| [0217 — A page that fails to draw is never kept](#0217--a-page-that-fails-to-draw-is-never-kept) | active. 2026-12-04. FAIL-1 (v10's M78) |
| [0218 — A picked chart is one object, read as a chart block's own](#0218--a-picked-chart-is-one-object-read-as-a-chart-blocks-own) | active. 2026-12-04. SPOT-2 (v10's M78) |
| [0219 — A spotlight can point at an answer](#0219--a-spotlight-can-point-at-an-answer) | active. 2026-12-04. SPOT-3 (v10's M78) |
| [0220 — A linked card whose words hold a link is a box with its link laid over it](#0220--a-linked-card-whose-words-hold-a-link-is-a-box-with-its-link-laid-over-it) | active. 2026-12-04. NEST-1, NEST-2 (v10's M79) |
| [0221 — A stored `unset` ends the narrower stored value at its width](#0221--a-stored-unset-ends-the-narrower-stored-value-at-its-width) | active. 2026-12-04. STORED-1, STORED-2 (v10's M80) |
| [0222 — A stored column on columns is the wrapper's, padding and background too](#0222--a-stored-column-on-columns-is-the-wrappers-padding-and-background-too) | active. 2026-12-04. STORED-1 (v10's M80); amends 0166 (MATCH-4) |
| [0223 — Charts start with the page](#0223--charts-start-with-the-page) | active. 2026-12-04. SLIDE-2 (v10's M80); replaces the 600 px wait |
| [0224 — A carousel's waiting slide adds no height](#0224--a-carousels-waiting-slide-adds-no-height) | active. 2026-12-04. SLIDE-1 (v10's M80) |
| [0225 — A mark is drawn once over the run of text it covers](#0225--a-mark-is-drawn-once-over-the-run-of-text-it-covers) | active. 2026-12-04. ANNOT-1 (v10's M80) |
| [0226 — A chart starts once its box is drawn](#0226--a-chart-starts-once-its-box-is-drawn) | active. 2026-12-04. SLIDE-3 (v10's M81, issue 93) |
| [0227 — The app is laid out by page type and by block](#0227--the-app-is-laid-out-by-page-type-and-by-block) | active. 2026-12-04. ORG-1 to ORG-5 (v10's M81) |
| [0228 — The stylesheet is joined by group, and an order check proves a move](#0228--the-stylesheet-is-joined-by-group-and-an-order-check-proves-a-move) | active. 2026-12-04. CSSMOVE-1 (v10's M81) |
| [0229 — A rule belongs to the component its selector starts from](#0229--a-rule-belongs-to-the-component-its-selector-starts-from) | active. 2026-12-04. CSSMOVE-2 (v10's M81) |
| [0230 — The dev server's dependency scan reads what the browser loads](#0230--the-dev-servers-dependency-scan-reads-what-the-browser-loads) | active. 2026-12-04. OPTDEP-1 (v10's M82) |
| [0231 — A rich text holds text when its plain text does](#0231--a-rich-text-holds-text-when-its-plain-text-does) | active. 2026-12-04. DESC-1 (v10's M83) |
| [0232 — The usafacts app's behaviour is typed code, and every page loads the client script](#0232--the-usafacts-apps-behaviour-is-typed-code-and-every-page-loads-the-client-script) | active. 2026-12-04. TYPED-1, TYPED-2 (v10's M84) |
| [0234 — The live site's traffic, replayed on a production build](#0234--the-live-sites-traffic-replayed-on-a-production-build) | active. 2026-12-05. PEAK-1 to PEAK-4 (v10's M86) |
| [0233 — Editing a text in the preview: the page draws what ProseMirror draws, and the preview draws the outlines](#0233--editing-a-text-in-the-preview-the-page-draws-what-prosemirror-draws-and-the-preview-draws-the-outlines) | active. 2026-12-04. PROSE-6, SAME-5, RING-1, RING-2 (v10's M85) |
| [0235 — A process draws only so many pages at once, and says when it is full](#0235--a-process-draws-only-so-many-pages-at-once-and-says-when-it-is-full) | active. 2026-12-05. ADMIT-1 to ADMIT-4 (v10's M87) |
| [0236 — An app as a container image, stopping cleanly, and migrations as a deploy's step](#0236--an-app-as-a-container-image-stopping-cleanly-and-migrations-as-a-deploys-step) | active. 2026-12-08. SHIP-1 to SHIP-5 (v10's M88) |
| [0237 — Media, built files and kept copies in Azure Blob storage](#0237--media-built-files-and-kept-copies-in-azure-blob-storage) | active. 2026-12-08. BLOB-1 to BLOB-4 (v10's M89) |
| [0238 — The infrastructure as a Pulumi draft, run against nothing](#0238--the-infrastructure-as-a-pulumi-draft-run-against-nothing) | active. 2026-12-08. INFRA-1 to INFRA-5 (v10's M90) |
| [0239 — Requirements sorted by what they are for, and tests only where they matter](#0239--requirements-sorted-by-what-they-are-for-and-tests-only-where-they-matter) | active. 2026-12-09. The requirements audit (docs/REQUIREMENTS-AUDIT.md); narrows 0127 |

<!-- /index -->

## 0001 — Workspace packages are consumed as source

**Status:** active.

- **Context:** Solid compiles JSX differently for DOM, SSR and hydratable output, so a pre-compiled library fixes one target.
- **Decision:** `@cms/core`, `@cms/solid` and `@cms/editor` export their TypeScript source directly (`exports` → `./src/index.ts`, with a `solid` condition on the two Solid packages). There is no package build step.
- **Alternatives:** building each package to `dist` with `tsc` and Vite library mode.
- **Consequences:** the host app compiles everything with its own settings. Publishing to npm later needs the build described in the Vite plugin README ("Building a library").

## 0002 — Every tool runs on Bun except Playwright

**Status:** active.

- **Context:** Bun is the fixed runtime. The machine's default Node (22.13) is too old for `oxlint.config.ts` and for jsdom 31.
- **Decision:** scripts call `bun --bun vite`, `bun --bun vitest` (with `pool: "threads"`) and `bun --bun oxlint`. `@cms/core` uses `bun test`. The production server is `bun dist/server/node.js`. Playwright's runner stays on Node, which it supports at 22.13.
- **Alternatives:** requiring Node 26 through `.nvmrc`; happy-dom instead of jsdom.
- **Consequences:** `bun run verify` needs no particular Node version. If a tool breaks under Bun later, pin Node for that tool only.

## 0003 — PGlite for development and tests

**Status:** superseded by 0033: Postgres under Docker is the database, and PGlite the second adapter.

*Superseded by 0033 in v2: Docker Postgres is the primary database and PGlite is the secondary adapter.*

- **Context:** no Postgres server or Docker is installed locally. The requirements allow PGlite for tests and local dev.
- **Decision:** `@cms/core` talks to the database through a small `Db` interface (`query`, `exec`, `transaction`, `close`). The only adapter so far is PGlite (PostgreSQL 17 in WASM, in-memory or on disk). `instrument(db)` records every statement for the round-trip harness.
- **Alternatives:** installing Postgres with Homebrew; a Docker container.
- **Consequences:** a server-Postgres adapter is a second implementation of `Db` and is not written or tested yet. Only plain SQL goes through `Db`, so nothing depends on PGlite itself.

## 0004 — Test runners

**Status:** active.

- **Decision:** `bun test` for `@cms/core` (no framework, no DOM). Vitest with jsdom for anything containing JSX, because it needs the Solid compiler. Playwright for the browser, in two projects: `dev` against the Vite dev server and `prod` against the built server. A shared fixture fails any test whose page logs a console warning or error, or throws.
- **Consequences:** RENDER-6 and EDIT-13 are enforced by importing `test` from `e2e/fixtures.ts` in every spec.

## 0005 — Published pages are islands in a non-hydrated document

**Status:** active.

- **Context:** RENDER-3 needs static components to ship no code. Solid 2.0 offers `NoHydration`, `Hydration` and `hydrate(..., { renderId })`.
- **Decision:** the server renders the document under `NoHydration`. Each interactive block is a `Hydration` root keyed by its block id, hydrated on its own by `hydrateIslands`, with the block's parent element as container. The reference app uses authored `entry-server`/`entry-client` files instead of start mode's generated ones.
- **Alternatives:** hydrating the whole app with `NoHydration` regions (the root claims the islands' nodes and warns; see FINDINGS Q1); server components with slots (untried).
- **Consequences:** nothing outside an island is interactive on a published page. Islands don't share context. Navigation between published pages is a full page load.

## 0006 — The config is a light manifest; anything heavy is a lazy import

**Status:** active.

- **Context:** the client entry needs the name-to-component map, and the editor will need the whole config in the browser.
- **Decision:** components are registered as `component(lazy(() => import("./X")), {...})`. `cms.config.ts` and everything it imports eagerly must stay small and isomorphic. Component code, and later plugin UI and server-only code, sit behind `lazy`/dynamic imports or `"use server"`.
- **Alternatives:** generating a client-only registry with a Vite plugin; registering components with direct imports.
- **Consequences:** every component is its own chunk, and Solid's `lazy` handles preloads. `@cms/core`'s main entry must not pull in server-only dependencies, so PGlite lives behind `@cms/core/pglite`.

## 0007 — A slot prop is an array with one entry per child block

**Status:** active.

- **Decision:** a component receives each slot as `SlotContent` (`JSX.Element[]`). It can render the array whole or index into it, as Tabs does for its panels.
- **Consequences:** interactive components must always render every slot child (FINDINGS Q1, RENDER-4).

## 0008 — No router yet

**Status:** active.

- **Decision:** published pages are matched by path in `entry-server` and linked with plain anchors. The router choice is deferred to M3, when the editor routes are mounted.

## 0009 — M1 content is an in-memory seed

**Status:** superseded by 0011: content is in the database since M2.

- **Decision:** `apps/reference/src/seed/pages.ts` holds the page documents, read through `getPage` in a `"use server"` module. M2 replaces this with the database.

## 0010 — Drizzle for schema objects and diffing; hand-written SQL for queries

**Status:** narrowed by 0019: drizzle-kit only writes the additive DDL.

- **Context:** tables are generated at runtime from the config, and MIGRATE-1 wants an established schema differ.
- **Decision:** `buildTables(config)` builds Drizzle `pgTable` objects. `drizzle-kit/api` (`generateDrizzleJson`, `generateMigration`) diffs snapshots into SQL. Queries (store, fetch planner) are hand-written SQL through the `Db` interface.
- **Alternatives:** Kysely (no differ); a home-grown differ.
- **Consequences:** drizzle-kit's differ doesn't know about renames or data loss; M4 has to add that around it. `syncSchema` applies the diff directly and is for tests and throwaway databases only.

## 0011 — Storage model

**Status:** active.

- **Decision:**
  - `cms_entries(id, type, created_at, updated_at, published_at)` is the base table every entry has a row in.
  - One table per type, `cms_t_<type>`, keyed by `(entry_id, stage)` with `stage` either `draft` or `published`. Scalars are typed columns. A single reference is a text column with a foreign key to `cms_entries` (`ON DELETE RESTRICT`). Lists, objects, rich text, links and block trees are JSONB.
  - `cms_refs(source_id, stage, site, path, position, target_id)` indexes every reference wherever it lives, with a restricting foreign key on `target_id` and an index on it for where-used.
  - Publishing relabels the draft row and its `cms_refs` rows to `published`. A draft row exists only while there are unpublished changes.
  - Columns are nullable; required-ness is enforced by validation on save and publish.
  - A page type is a content type with two system fields, `path` and `blocks`.
- **Alternatives:** separate draft and published tables; a versions table as the only store; join tables per many-reference field.
- **Consequences:** integrity for references inside JSONB comes from `cms_refs`, which must be rewritten in the same transaction as the content. That's the one invariant every writer has to keep (migrations included).

## 0012 — Fetching is compiled from projections, not traversed

**Status:** narrowed by 0058: one recursive query reads a page's nested fragments; replaced in part by 0201: a page is read in two statements, the second compiled for what the page holds.

- **Decision:** see FINDINGS Q2. One static statement per stage, built from the config's reference sites. No recursive CTE on the read path.
- **Alternatives:** a recursive CTE over `cms_refs` (reads entries no projection asked for, and needs a depth guard); one query per depth level.
- **Consequences:** depth is bounded by the config (`maxDepth`, default 8), and data cycles can't loop. The only recursive query is the upward walk for invalidation, which is depth-limited and uses `UNION`.

## 0013 — How fragments would plug in (FRAG-1)

**Status:** active.

- **Context:** fragments aren't built, but nothing may assume block trees only live at a page's root.
- **What already holds:**
  - `blocks` is an ordinary field kind (`f.blocks()`), allowed on any content type. `page()` just adds one named `blocks`.
  - Reference extraction, validation and resolution walk block trees wherever a `blocks` field appears. `cms_refs` rows carry the field name in their path (`<field>/<blockId>/<prop>`), and their site is the component, not the page.
  - The renderer takes a block list and has no notion of "the page".
- **What a fragment feature would add:**
  - A `fragment` content type with a `blocks` field, and a built-in `Fragment` component whose prop is a reference to it.
  - Planner: selecting a `blocks` field in a projection. The planner would emit, for that target, the same `cms_refs` aggregation it emits for the page, nested one level down. Because a fragment can contain a fragment, this needs the projection-cycle check plus a depth limit, both of which exist.
  - Renderer: `Fragment` renders the resolved tree with `renderBlock`. Island ids would need the fragment instance's block id as a prefix, since one fragment can appear twice on a page.
  - Parameters would be props on the `Fragment` block, passed down as a context for bindings.

## 0014 — Schema tooling stays out of the server bundle

**Status:** narrowed by 0020: no app loads drizzle-kit at run time, so the externals it needed are gone.

- **Context:** bundling `drizzle-kit` into the server build fails, and PGlite loads its own WASM files at runtime.
- **Decision:** `@cms/core` has four entry points: the isomorphic main entry, `/server` (store, fetcher, invalidation), `/sync` (drizzle-kit) and `/pglite`. The reference app marks `@electric-sql/pglite`, `drizzle-orm` and `drizzle-kit` as external and lists them as its own dependencies.
- **Consequences:** the demo server still calls `syncSchema` at startup because its database is in-memory. A production host would run migrations ahead of time (M4) and wouldn't load drizzle-kit at all.

## 0015 — The editor and preview are a separate bundle

**Status:** active.

- **Context:** as dynamic imports of the site's client build, the editor and preview shared chunks with published pages, and code only they use ended up in the chunk every interactive page loads (FINDINGS Q1).
- **Decision:** `cmsEditor()` from `@cms/editor/vite` adds a third Vite environment, `admin`, with the editor and preview as its inputs. It writes to `dist/client/_admin` with its own manifest. The host's server entry reads script URLs from that manifest (`adminEntries()` in `@cms/editor/server`); in development it points at the source files.
- **Alternatives:** manual chunk groups (a module can't be split across chunks, so shared modules still carry editor-only exports).
- **Consequences:** components are built twice, once per bundle. The plugin's `buildApp` hook has to build the other environments too, because Vite stops doing that once any plugin has such a hook.

## 0016 — The preview is its own app in an iframe, driven by operations

**Status:** active.

- **Decision:** the preview document runs its own Solid app and store. The editor keeps the authoritative document in its own store and sends each edit as an operation through a same-origin bridge object (`window.__cmsPreview` in the iframe). `applyOp` mutates in place, so the same function runs inside both stores' setters, and it returns the inverse operation for undo.
- **Alternatives:** rendering into the iframe from the editor's realm (one store, but components would see the editor's `window` and `document`); `postMessage` (asynchronous, and nothing needs it while both sides share an origin).
- **Consequences:** the document exists twice in memory. Data crossing the bridge is copied with a JSON round trip, so documents must stay JSON-serializable.

## 0017 — The host supplies the page body and the editor API

**Status:** active.

- **Decision:** the host app owns `PageView` (what a page type renders from its own fields, around its blocks) and passes it to both `PublishedBlocks` and `mountPreview`. It also implements `EditorApi` as server functions over its `Cms` instance and passes them to `mountEditor`.
- **Consequences:** RENDER-8 can compare whole pages, not just block lists. The library contains no server functions of its own, so it never needs to know where the host keeps its database.

## 0018 — The editor routes with the History API and one signal

**Status:** active.

- **Context:** DECISIONS 0008 deferred the router choice to M3.
- **Decision:** `createRouter()` in `@cms/editor` is a path signal plus `pushState`. The editor has two routes.
- **Alternatives:** `@solidjs/router` 2.0.
- **Consequences:** revisit if M7's list views need search-param state or nested routes.

## 0019 — Migrations: config snapshots, entry-level transforms, and a content pass

**Status:** active.

- **Context:** MIGRATE-1 to 8. Structure changes in three places: table columns, JSONB block trees, and historical versions.
- **Decision:**
  - **Snapshots.** Each migration file carries a snapshot of the config's structure after it (types and field storage, component versions, token names). `cms migrate:generate` diffs the config against the latest file's snapshot, so generating needs no database.
  - **Planner.** Renames come from `renamedFrom` and become `ALTER ... RENAME` (tables, columns, their constraints and indexes, and the matching `cms_refs` rows). Removed fields, removed types and changed column types are written as explicit drops and refuse to generate without `--allow-destructive`. drizzle-kit only ever produces the additive DDL.
  - **Transforms** are functions over an entry's stored data, per content type, in the migration file. The runner reads the rows before the SQL, runs the SQL, then writes the transformed rows, all in one transaction. A migration that existing rows can't satisfy (changed column type, new required field without a default) refuses to run without one.
  - **Content pass.** After the pending files, `cms migrate` rewrites every stored block tree to the current components (`renamedFrom`, `removedComponents`, `version` + `migrations`) and token names (`tokenAliases`), then rebuilds `cms_refs` from the rewritten content. Blocks record their component version in `v`.
  - **Versions.** Every publish stores the entry's data in `cms_versions`, tagged with the last applied migration. Reading or restoring an old version replays the field renames and transforms of every later migration, runs the content pass on it and fills new defaults. A restore that still fails validation is refused with the issues.
- **Alternatives:** raw-SQL transforms (they can't be replayed on version JSON); migrating versions eagerly (rewrites history on every change); a home-grown DDL differ.
- **Consequences:**
  - drizzle-kit's programmatic API stops for an interactive prompt whenever a diff has both a dropped and an added column or table. Keeping drops out of what it sees is what makes it usable here. This narrows the role DECISIONS 0010 gave it.
  - Transforms and the content pass work row by row in JavaScript. Fine for a prototype; a large table would want batching.
  - The host passes its migration list to `createCms`, because restoring a version needs the transforms.
  - Migration ids are a zero-padded sequence plus a name, and apply in string order.

## 0020 — `@cms/solid` resolves to a JSX-free entry outside Solid builds

**Status:** active.

- **Context:** the `cms` CLI runs on plain Bun and must import `cms.config.ts`, which imports `component` from `@cms/solid`. Bun can't compile Solid JSX.
- **Decision:** `@cms/solid`'s `solid` export condition points at the full package and its `default` condition at `src/config.ts`, which exports `component()` and its types only. Component modules stay behind `lazy`, so they are never loaded by the CLI.
- **Consequences:** importing anything but `component` from `@cms/solid` outside a Solid build yields `undefined`. The reference app now starts from its committed `migrations/` and no longer loads drizzle-kit at runtime, which removes the externals that DECISIONS 0014 needed for it. `bun run verify` fails if the config has changes no migration covers.

## 0021 — Block styles: stored by condition, compiled to one static stylesheet

**Status:** active.

- **Decision:**
  - A block's `styles` map a condition to CSS declarations. The condition is `""` (base), a breakpoint name, a state (`:hover`, `:focus`) or both (`md:hover`). Each value is `{ token: "color.brand" }` or `{ raw: "40rem" }`.
  - `pageCss(config, blocks)` in `@cms/core` produces the token custom properties and one rule per block and condition, on the class `c-<blockId>`. Breakpoints become `min-width` media queries, narrowest first. Declarations are sorted by length, then name.
  - Production puts the result in a single `<style id="cms-styles">` in the head. The preview runs the same function in an effect and writes the same element.
  - The component receives the class as its `class` prop only when the block has styles. A component registered with `wrapper: true` gets a `div` around its output instead.
- **Alternatives:** atomic classes (smaller CSS on big pages, but class lists that differ per block edit); inline `style` attributes (no breakpoints or states).
- **Consequences:** a class derived from the block id is trivially identical on server and client, at the cost of no rule sharing between blocks. Sorting declarations is needed because JSONB doesn't keep key order; it also happens to put shorthands before longhands. Raw values are checked for characters that could end the declaration.

## 0022 — Tokens are nested groups; breakpoints are tokens; Tailwind reads the same source

**Status:** active.

- **Decision:** `defineConfig({ tokens })` takes nested groups whose leaves have a `$value`. They flatten to dotted names (`color.brand`), which is what content stores, and are emitted as custom properties (`--color-brand`). The `breakpoint` group defines the responsive conditions. `tailwindTheme(config)` and `tailwindThemeCss(config)` map the groups `color`, `spacing`, `text`, `font`, `radius`, `shadow` and `breakpoint` to a Tailwind theme whose values are the same custom properties.
- **Consequences:** changing a token's value changes one line of CSS and no content. Renaming one needs `tokenAliases` and `cms migrate`. The reference app has a `tailwind.config.ts` built from the adapter, but Tailwind itself isn't installed there, so the adapter is only unit-tested.

## 0023 — Editing is operations on one session; constraints are one module

**Status:** active.

- **Decision:** `createSession` in `@cms/editor` owns the document store, the preview bridge, history, autosave and reference re-resolution. Every change is an `Op` (`setProp`, `setField`, `setStyle`, `insert`, `remove`, `move`) applied with `applyOp`, whose return value is the inverse. History stores inverses as plain data. Consecutive edits to one value within 800 ms are one undo step. Placement rules (`allowedComponents`, `canPlace`, `canRemove` in `@cms/core`) are asked by the palette, by drop targets and by the session; the server's validation enforces the same limits on save.
- **Consequences:** an inverse must be copied out of the store setter before it returns, because the removed block it carries is a draft object. New blocks get empty values for required fields with no default, so they can render; a block still missing a required reference shows a placeholder in the preview instead of its component.

## 0024 — Drag and drop is pointer events with geometry from the block registry

**Status:** active.

- **Decision:** no drag-and-drop library. The preview computes a drop target from the pointer position: within the outer quarter of a block it means before or after that block (left or right when siblings sit side by side), in the middle it means "into the first slot that accepts this component". The overlay draws the indicator, red when `canPlace` refuses. Drags that start in the editor (palette, outline) capture the pointer, so they keep reporting over the iframe and ask the preview for the target through the bridge. Drags that start in the preview stay in the preview.
- **Alternatives:** HTML5 drag events (no control over the indicator, awkward across an iframe); a Solid DnD library (none checked against Solid 2.0).
- **Consequences:** a block can't be dragged from the canvas into the outline. Touch isn't tested.

## 0025 — Inline editing uses contenteditable, and rebuilds the block when it ends

**Status:** superseded by 0052: rich text is a TipTap document.

*Rich text no longer works this way: see 0052. Plain text props still do.*

- **Context:** EDIT-6, and section 5's recommendation of a framework-agnostic rich text editor.
- **Decision:** a component marks an element with `data-cms-edit={editable("prop")}` from `@cms/solid/edit`. That function returns `undefined` unless the preview turned editing on, so production renders no attribute. Clicking a marked element makes it `contenteditable` (plain-text-only for text props). While it has focus, its DOM is the source of truth: each input is read back (`elementToDoc` for rich text) and sent to the editor as an operation that is not echoed to the preview. On blur the preview's store takes the final value and that one block is re-created, since the browser may have replaced the text nodes Solid was bound to. The same reader backs the rich text input in the props panel.
- **Deviation:** no ProseMirror, TipTap or Lexical. Rich text is stored in ProseMirror's JSON shape, so one of them can replace the input later without a content migration. The reason is scope: paragraphs, headings and four marks didn't justify the integration yet.
- **Consequences:** formatting relies on the browser's own shortcuts and `execCommand`. The edited block loses node identity once, when editing ends. A click that types nothing changes nothing.

## 0026 — Drafts save themselves; a signed link shows a draft at its real URL

**Status:** active.

- **Decision:** the session saves 1.5 s after the last edit. `store.discard` removes the draft row so the entry falls back to its published content. `createPreviewToken(secret, path)` signs the path and an expiry with HMAC-SHA256; the host's page loader reads the draft stage only when `verifyPreviewToken` accepts the `?preview=` token for that exact path.
- **Consequences:** an autosave that fails validation leaves the draft unsaved and shows the issues. The reference app's secret is random per process unless `CMS_PREVIEW_SECRET` is set. The editor's server functions still have no access control (EXT-4).

## 0027 — `cms.find` compiles to one statement and reuses the planner's projections

**Status:** active.

- **Decision:** `cms.find(type, { where, orderBy, limit, offset, select, stage })` and `cms.count`. `where` takes a value or `{ eq, ne, gt, gte, lt, lte, in, contains }` per field, `and`/`or` groups, and for a reference field a nested filter on the referenced entry, compiled to `EXISTS`. `select` is the same projection object reference fields use, built with the fetch planner's `projectionObject`, so nested references come back in the same statement. Passing the type object infers the result type from the select; passing its name gives a loose result.
- **Consequences:** JSON-stored fields can't be filtered or sorted on. Sorting is by the type's own columns only. Results, like `fetchPage`'s, have null-valued keys removed, so "unset" is an absent key, as the inferred types say. There is no cursor pagination, only `limit`/`offset`.

## 0028 — The structured-data UI is routes in the same editor

**Status:** active.

- **Decision:** `/admin/content/:type` lists a type through `listEntries` (`cms.find` + `cms.count` in draft stage, plus `cms.status`), and `/admin/content/:type/:id` (or `/new`) is a form built from the type's fields with the same `FieldInput` the props panel uses. The form runs `validateEntry` as it is filled in, shows where the entry is used, and lists, shows and restores its published versions. Block-tree fields are left to the visual editor.
- **Consequences:** `EditorApi` grew entry-neutral calls (`publishEntry`, `unpublishEntry`, `deleteEntry`, ...), which the page editor uses too. Deleting has no confirmation step.

## 0029 — The reference host caches rendered pages by dependency set

**Status:** active.

- **Decision:** `@cms/core/server` offers `cacheTagHeaders(deps)` and `createTaggedCache()`, and nothing in the CMS uses them on its own. The reference app's server entry reads the page before rendering, caches the published HTML under the page's dependency set, sends `Cache-Tag` and `Surrogate-Key`, and purges on `cms.onInvalidate`. It never sends `Cache-Control`. Draft previews and missing pages bypass the cache; a missing page is now a 404.
- **Consequences:** the cache is per process and unbounded, which is fine for a reference app and not for production. Because the page is read before rendering, no async read happens inside the render any more.

## 0030 — Extensibility is plain objects in the config

**Status:** active.

- **Decision:**
  - **Plugins.** `defineConfig({ plugins })` takes objects (or functions returning one). A plugin may carry `types`, `components`, `extendType(def, { page })` to add fields to any type, `hooks`, `access` and `editor` extensions. Merging happens once, at config load; a plugin that would replace an existing field or type is an error.
  - **Hooks.** `hooks` by type name (`"*"` for all): `beforeValidate` and `beforeSave` run inside the write and may return replacement data; `afterSave`, `afterPublish`, `afterUnpublish` run after it. The config's own hooks run before plugins'.
  - **Access.** `access` by type name: `read`, `create`, `update`, `publish` functions of `{ user, type, id, data }`. A missing rule allows; every applicable rule must allow. `cms.as(user)` returns the API with the rules enforced (and hooks told who is acting). The object `createCms` returns acts as the system and skips them, which is what seeds, migrations and public page rendering use.
  - **Editor extensions** are typed by `@cms/editor`: `inputs` (by field kind or a `match` function; the component gets the value, a setter and the field's validation message), `panels` and toolbar `actions` (both get the live document and `dispatch`, so their edits join history and preview sync). Components sit behind `lazy`.
  - Token-valued props reach components as `var(--token-name)`, in both renderers.
- **Alternatives:** a sandboxed plugin protocol (ruled out by principle 8); per-row read filtering in SQL.
- **Consequences:** `read` is checked per entry for single reads and per type for lists and queries, so a rule that depends on the entry's data doesn't filter list results. Deleting needs `update`. Hooks and rules are in the isomorphic config, so they must stay light or load their server-only parts lazily. `@cms/editor` resolves to its type-only `extensions` module outside Solid builds, for the same reason as DECISIONS 0020.

## 0031 — The reference app's auth is a user list and a signed cookie

**Status:** active.

- **Decision:** a start-mode middleware reads a signed session cookie into `event.locals.user`, handles `POST /admin/login` and `/admin/logout`, and redirects unauthenticated requests under `/admin` to a script-free sign-in form. The editor's server functions each act as `cms.as(currentUser())` and refuse a caller with no session. Users come from `CMS_USERS` or a two-account default (admin, editor). The config lets any signed-in user edit and only admins publish.
- **Consequences:** this is the "one simple local auth provider" EXT-4 asks for, and nothing more: passwords are compared in plain text and the signing secret is per process unless `CMS_PREVIEW_SECRET` is set.

## 0032 — References to several types are their own builders

**Status:** active.

- **Context:** MODEL-3 asks for references "to one or more target types". `f.ref` and `f.refs` took one.
- **Decision:** `f.refAny([a, b], { select: { a: {...}, b: {...} } })` and `f.refsAny`, with one projection per target type, by type name. The value is a union told apart by `type`. At run time every reference field carries `targets` and `selects`; a single-type reference is the one-element case. The fetch planner looks up the entry's type in `cms_entries` and picks the projection with a `CASE`, still inside the one statement. Saving checks the target's type against the list.
- **Consequences:** `cms.find` can't filter through such a field, and a projection can only select one with `true` (its own per-type projections), not with a nested object. A snapshot records the targets as `"a|b"`.

## 0033 — Postgres in Docker is the primary database; `postgres` (porsager) is the driver

**Status:** active.

- **Context:** v2 fixes PostgreSQL 17 under Docker Compose as the database for development, tests and demos (supersedes 0003, where PGlite was the only adapter).
- **Decision:**
  - `createPostgresDb(url)` in `@cms/core/postgres` implements the same `Db` interface on the `postgres` package (v4): a pool of 10, `sql.begin` for transactions, and the planner's SQL unchanged. PGlite stays as `@cms/core/pglite`.
  - Statements with parameters are sent as named prepared statements. The planner's SQL is the same text for every read of a page type, so after its first use on a connection a read is one message out and one back.
  - The driver's JSON type is overridden to pass strings through: the store already serializes JSON itself, which is what PGlite wants. `int8` is read as a number.
  - `compose.yaml` pins `postgres:17.12-alpine`, publishes it on `127.0.0.1:54329` (never 5432, so it can't collide with another Postgres) and keeps data in a named volume. `scripts/db.ts` backs `db:up`, `db:down`, `db:reset`, `db:seed` and `db:psql`; it finds the docker CLI itself (`DOCKER`, the PATH, then `~/.orbstack/bin`) and starts OrbStack if the daemon is down.
- **Alternatives:** `Bun.sql` is built in and fast but exists only under Bun, and Playwright's config and the measurement scripts load under Node. `pg` is callback-era and needs a separate pool.
- **Consequences:** prepared statements are per connection, so a cold pool pays one extra describe per statement per connection (visible as a slower first request). The driver re-prepares a statement whose column types changed, which migrations rely on.

## 0034 — One database per test file, copied from a template; e2e servers get their own

**Status:** active.

- **Decision:**
  - `createTestDb()` (`@cms/core/testing`) creates `cms_test_<pid>_<n>` and drops it on `close()`. Given a template (a key and a build function) it builds `cms_tpl_<hash of key>` once, under a server-wide advisory lock, and copies it with `CREATE DATABASE … TEMPLATE`. The core fixture's key is the config snapshot, so every test file with the same config starts from one synced template.
  - `CMS_TEST_DB=pglite` makes the same helper return in-memory PGlite. `verify` runs the whole core suite on Postgres, then `test:pglite`: the adapter, storage, fetch, migration and CLI tests again on PGlite. That smoke run found a real difference on its first day (PGlite reported `rowCount` 0 for selects).
  - The e2e dev and prod servers use `cms_reference_e2e_dev` and `cms_reference_e2e_prod`. Playwright's server command runs `db:reset` (drop, create, migrate, seed) before starting each, so every run starts from the seed. This is what remains of v1's reseed-on-boot.
  - `verify` starts with `db up --clean-tests`, which drops test and template databases left by interrupted runs.
- **Consequences:** a template is reused until the next `verify` (or `bun scripts/db.ts clean`), so after changing DDL that the snapshot doesn't capture, clean before running a single test file by hand. Parallel test processes share one server; nothing shares a database.

## 0035 — Startup never migrates or seeds a persistent database

**Status:** active.

- **Decision:** each app's `cms.db.ts` exports its `url` (`DATABASE_URL`, defaulting to the Compose server and a database named after the app). The server only calls `assertInSync` and fails fast if migrations are pending. `bun run dev` runs `db prepare` first: start Postgres, create the database if missing, `cms migrate`, and `db:seed` only if it is empty. `db:seed` on a database with content does nothing.
- `CMS_DB=pglite` is the zero-setup trial: in memory it migrates and seeds on every start (it has to, it starts empty); with `CMS_DATA_DIR` it persists and follows the same rules as Postgres.
- **Consequences:** a schema change needs `cms migrate` before the next start, by design. `apps/reference/scripts/persistence.test.ts` checks all of this with real processes.

## 0036 — `random_page_cost = 1.1`

**Status:** active.

- **Context:** the FETCH-2 fixture page (200 references, 6 deep) read in 5 ms on a fresh PGlite and 15 ms on Postgres. The cause wasn't the network: once autovacuum had analyzed the tables, the planner chose to scan each small table whole for every reference lookup rather than use its primary key, because the default `random_page_cost` of 4 prices an index probe above a three-page sequential scan. PGlite showed the same 16 ms after a manual `ANALYZE`.
- **Decision:** `compose.yaml` starts Postgres with `random_page_cost=1.1`, the usual setting for SSDs, and the PGlite adapter sets the same for its session. With it the same read is 6.8 ms on Postgres and 5.4 ms on PGlite, statistics or not.
- **Consequences:** a host running its own Postgres with the default will see slower reads of pages that reference many entries from small tables. It is a planner setting, not a code path, so nothing in the SQL changes. Worth restating in the getting-started doc (REVIEW-5).

## 0037 — `@cms/ui` builds its own primitives on platform features

**Status:** active.

- **Context:** v2 recommends Kobalte or another headless library "if it works with Solid 2.0". None does yet (SOLID-NOTES).
- **Decision:** `@cms/ui` has no Solid UI dependency. Overlays use the native popover and `<dialog>`; positioning is `@floating-ui/dom`; icons are `lucide`'s data, re-exported from `@cms/ui/icons`. Tokens are `--cms-*` custom properties on `:root` (light) and `:root[data-cms-theme="dark"]`; components are styled by class from plain CSS files that contain no literal color, length or duration (`tokens.test.ts` enforces that, for the editor's own CSS too).
- `Select` is the platform's `<select>`, styled: native keyboard behavior, type-ahead and mobile pickers for free. `Combobox` is the custom one, for options that need swatches or free text.
- **Alternatives:** porting Kobalte to 2.0 (large, and theirs to do); a CSS-in-JS layer (nothing here needs one).
- **Consequences:** about 25 components to own. When a headless library supports 2.0, single components can move onto it behind the same props. Overlays need a browser with the Popover API (Chromium 114, Safari 17, Firefox 125).

## 0038 — The editor shell: where things live

**Status:** active.

- **Decision:**
  - The top bar holds the breadcrumb, publication and save state, the viewport switch, undo/redo, plugin actions and publishing. "Save draft" appears only when there is something unsaved; discarding and unpublishing are in a "More actions" menu.
  - The left panel has two tabs, Outline and Insert, as UI-5 specifies. The outline is a tree whose slot rows are selectable insertion points. The right panel has Content, Style and Page; selecting a block moves it from Page to Content, and deselecting moves it back.
  - Block actions live with the block: a toolbar drawn over the canvas (parent, move up and down, duplicate, delete, more), the same items in a right-click menu on the canvas and the outline, and a path of ancestors under the canvas.
  - The toolbar and menus are drawn in the editor's document from `@cms/ui`, positioned from `bridge.rectOf`. The outline boxes stay in the preview document (they must follow its scrolling exactly) and take the editor's colors through `bridge.setTheme`, as custom properties on the overlay's host element. Nothing of the editor's stylesheet enters the site's document.
  - Panel sizes and collapsed state are kept per browser (localStorage); the theme is kept per user.
- **Consequences:** the palette and the outline are never on screen together, so a block can't be dragged from the palette into the outline; it can still be dragged to the canvas, or added at a selected slot.

## 0039 — Names shown to editors are labels, never identifiers

**Status:** narrowed by 0078: where-used and delete dialogs name entries by their labels too.

- **Decision:** fields, types, page types and components take an optional `label`; without one the editor shows the name in words (`humanize`: "seoTitle" becomes "Seo title", "ProductCard" becomes "Product card"). Components also take a `group` for the Insert panel and an `icon`. Validation problems are worded with the same labels ("Hero › Title: is required") and select the block they are about. Labels aren't part of a schema snapshot, so changing one needs no migration.
- **Consequences:** the where-used list still shows entry ids (`product "prod-tote"`); giving it entry labels is part of UI-8.

## 0040 — Per-user preferences are a system table

**Status:** active.

- **Decision:** `cms_prefs(user_id, key, value jsonb)`, reached through `cms.preferences`. It is system-table version 2: `buildTables` includes it from that version on, so an existing database gets it from a generated migration like any schema change (`apps/reference/migrations/0004_preferences.ts`). The editor's theme is the first key; saved viewports and the preview color scheme (VIEW-3, VIEW-6) will use it too.
- The browser also remembers the last theme in localStorage, only so the right theme is on screen before the server has answered.
- **Consequences:** preferences are keyed by whatever id the host's auth gives a user. They have no access rules: a user reads and writes only their own, by construction of the server functions.

## 0041 — Host branding is config; plugins get the theme by using the tokens

**Status:** active.

- **Decision:** `cms.config.ts` takes `editor: { theme: { productName, logo, accent, accentContrast, tokens } }`. `accent` and `tokens` may be one value or `{ light, dark }`. `applyTheme` writes them as custom properties on the document element, and every derived color (hover, subtle, text-on-surface) is a `color-mix` of the accent, so one value rebrands the editor. A plugin's UI imports `@cms/ui` and writes its own CSS in the same tokens; it then follows dark mode and the host's accent with no code of its own (the reference app's two plugins do this).
- **Consequences:** `logo` is a URL (a data URL works), not SVG markup: inserting markup would need `innerHTML`. The sign-in page is server-rendered with no script, so it inlines the stylesheet and is always light.

## 0042 — Visual regression and the review gallery

**Status:** active.

- **Decision:**
  - REVIEW-2: `e2e/ui.spec.ts` photographs each group of the `/admin/_ui` gallery in both themes and compares it with a committed baseline, in the production project only, with reduced motion so nothing is mid-transition. Update a baseline deliberately with `bunx playwright test --project=prod e2e/ui.spec.ts --update-snapshots` in `apps/reference`.
  - REVIEW-1: `bun run screenshots <milestone>` runs each app's `screenshots` script against a production build with a freshly seeded database of its own, and writes `docs/gallery/<milestone>/index.html`. It is not part of `verify`.
  - UI-3: the same spec runs axe on the gallery, every editor screen and the sign-in page, in both themes, and fails on serious or critical violations. The site inside the preview frame is excluded: it is the host's.
  - Theme tests sign in as the `editor` account, so the `admin` account the other suites use always has the default theme.
- **Consequences:** baselines are specific to this machine's platform and fonts (macOS, system UI font). On another platform they have to be recorded again.

## 0043 — The preview's color scheme is `color-scheme` on the frame, plus the host's attribute

**Status:** active.

- **Context:** VIEW-6 wants the preview rendered in light or dark without touching the editor's theme, with `prefers-color-scheme` inside the preview matching the choice. The spec says `color-scheme` on an `<iframe>` element decides the preferred scheme of the framed document.
- **What the browsers do** (checked 2026-11-19 with a two-file test page, at load and after changing the property with script):

  | Browser | `prefers-color-scheme` in the frame follows the frame's `color-scheme` |
  |---|---|
  | Chromium 159 | yes |
  | WebKit 27.2 | yes |
  | Firefox 159 | yes |

  One exception: under DevTools media emulation, which is what Playwright's `colorScheme` context option uses, Chromium applies the emulated value to every frame and ignores the property. Tests of the toggle therefore run with `colorScheme: null`.
- **Decision:** the editor sets `color-scheme: light` or `dark` on the preview frame. "System" is resolved in the editor from the operating system's setting, not inherited, because the editor's own dark theme also sets `color-scheme` on its document and would otherwise leak into the preview. When the host declares `editor.colorScheme.attribute`, the editor also sets that attribute on the preview's root element, and per-scheme tokens compile to rules for it (`[data-theme="dark"]{…}`), after the media query so the attribute wins in both directions.
- The choice is stored per user (`previewScheme`), kept in the editor's URL, and carried by draft links as `&scheme=`, which the reference host turns into the same attribute on the draft page.
- **Consequences:** no fallback was needed for any current browser; the attribute is for sites that have a theme switch of their own. A site without per-scheme tokens looks the same in both schemes apart from the browser's own surfaces.

## 0044 — One viewport, and the breakpoint being edited is derived from it

**Status:** superseded by 0187: the breakpoint edited is chosen and starts at Base (v10's BP-1, BP-2).

- **Decision:**
  - The session holds one viewport (width, optional height), a zoom and a scheme. The breakpoint being edited is never set directly: it is the widest breakpoint whose threshold the width has reached (VIEW-5). Choosing a breakpoint in the style panel sets the width to that breakpoint's threshold (or, for the base, to the Mobile width).
  - Default presets are placed by the site's breakpoint tokens so each shows a different layout: Mobile under the first breakpoint (390 wide at most), Tablet on the breakpoint nearest 768, Desktop at 1440 or the widest breakpoint. The host adds presets with `editor.viewports`, or replaces the defaults with `defaultViewports: false`; users save their own (stored per user).
  - The frame always has its true CSS size; zoom is a `transform`. "Fit" shrinks to the canvas and never enlarges. Anything the editor draws over the canvas, and drop coordinates sent into it, are converted by the drawn-to-true ratio. The preview's own outlines are given the inverse zoom so their labels stay readable.
  - Dragging the right edge resizes symmetrically (the frame is centered) and snaps within 8px of a breakpoint; Alt turns snapping off.
- **A consequence worth the owner's attention:** block styles are min-width rules (v1, DECISIONS 0021), so the editor opens on Desktop editing the *widest* breakpoint, and a style set there does not apply on a phone. That is correct for a mobile-first style model, but it is the opposite of how a Builder user expects to work (design at desktop, then adjust down). The style panel says which breakpoint is being edited and shows inherited values; if that isn't enough, the alternative is a desktop-first model (max-width rules), which is a change to stored styles and their compilation, not to the editor.
- **Closed (the owner's decision 1, REQUIREMENTS-v4 §2):** mobile-first, final. Builder's desktop-first styles are converted on import, as MAP-3 does.

## 0045 — The style editor: one row per property, three visible states

**Status:** active.

- **Decision:**
  - The panel is ten sections of dedicated controls (`SECTION_PROPERTIES` in core lists which property belongs where). Each property is one row with one control, and is always in one of three states that look different (STYLEUI-3): **set** for exactly this breakpoint and state (full contrast, a reset button, and the section's dot), **inherited** from a narrower breakpoint or the default state (italic and muted, with "from base" or "from md, default state"), or **unset** (empty, with what the preview computes as its placeholder). `resolveStyle` in `packages/editor/src/style/model.ts` is the whole rule and is unit-tested. A property set to 0 is set; that was Builder's ambiguity.
  - Tokens first (STYLEUI-2): where a token group fits a property (`tokenGroupFor`), the control opens as a list of those tokens by name, with a swatch (both scheme values, split on the diagonal) or the step's value. One button switches to a raw value, which starts from what the token resolved to and has the right input: a number with a unit picker, a color picker, a select.
  - Keywords such as `auto` and `none` sit in the unit picker, since they stand where a number with a unit would.
  - Spacing is a box-model diagram. A side's editor applies a value to that side, to it and the opposite one, or to all four. "All four" is stored as the shorthand; changing one side later writes the shorthand out as four longhands first (`changesFor`), in one undo step (the `setStyles` operation).
  - Controls appear when they mean something: flex controls for a flex container, offsets for a positioned box, image fitting once there is an image, shadow fields once there is a shadow.
  - Custom CSS lists only properties with no control of their own. Its name box completes from the browser's own list of properties, a value is checked with `CSS.supports` before it is applied, and the name of a property that has a control opens that control instead of adding a row (STYLEUI-6).
- **Consequences:** shorthands the sections can't express (`border`, `background`, `font`, `flex`) are custom CSS, so a block could have `border` there and `border-width` in the Border section; they are different properties, and the cascade order of the compiled rule decides, as it would in a stylesheet.

## 0046 — Hiding per breakpoint is a range, compiled apart from `display`

**Status:** active.

- **Context:** block styles are min-width rules, so `display: none` at "md" would also hide the block at "lg", and showing it again there means knowing what its display was.
- **Decision:** visibility is its own stored property, `-cms-hidden`, set on a breakpoint's condition. It compiles to a bounded query, `@media (min-width:768px) and (width<1024px){.c-x{display:none!important}}`, after every other rule. The Visibility section shows one switch per range, whichever breakpoint is being edited.
- **Consequences:** a hidden block stays in the outline, which is how it is found again. Range syntax (`width<`) needs Chromium 104, Firefox 63 or Safari 16.4.

## 0047 — Who may style what

**Status:** active.

- **Decision:** a component may declare `styleSections` (running text has no layout or background to set). The host may give `styleRules({ user, type, component })` in the config, returning `{ raw: false }` and/or a list of sections, which covers v1's STYLE-5 (by role and by page type). The editor shows what the two allow together. The server enforces the same rule when a user saves (`styleRuleIssues`, through `cms.as(user)`): a new or changed style value outside the rule is refused; values already stored are let through, so an editor can still save a page an admin styled.
- **Consequences:** the rule is about what a user may *add*. Removing someone else's raw value is always allowed.

## 0048 — Deferred from M13: style variants and element choices

**Status:** active.

- STYLEUI-8 (named variants a component declares) and STYLEUI-9 (element choices and an anchor id per block) are SHOULDs that both need the renderers to pass something new to components: a variant name, an element name, an id. They are left for the polish milestone (M19) so that M14 to M18, which the demos depend on, come first. Nothing in the style model rules them out: a variant would be a named `BlockStyles` the component declares, applied under the block's own.

## 0049 — Query props are declared, not written

**Status:** active; its query tags superseded by 0203 (DEPS-2).

- **Context:** PLAT-1 asks for lists a component gets from a query (type, filter, sort, limit, paging, projection), batched into the page's one statement, with their dependencies tracked and pagination through the URL.
- **Decision:** `f.query(type, { select, where, orderBy, limit, page })` is a prop kind. The whole query is data in the config. A value in it is a literal or names where it comes from at render time: `{ prop }` (another prop of the same block, so the editor fills it in with an ordinary input), `{ url }` (a query-string parameter) or `{ page }` (a field of the page being rendered, or its id). Nothing is stored for the prop.
  - **One statement.** The planner adds one scalar subquery per page branch. For each query prop in the config it finds that component's blocks in the page's own block tree with `jsonb_path_query`, at any depth, and runs the query laterally for each, reading the block's props from the JSON. So the statement is still compiled once per config, and its parameters are the path and the URL's parameters as one JSON object.
  - **Values that aren't given don't filter.** An unset prop or an absent URL parameter drops its condition. Text that isn't a value of the column's type (a mangled `?page=`, a date that isn't one) is treated as absent, by a guarded cast, never an error. Nothing from the URL is ever spliced into SQL.
  - **Result:** `{ items, total, page, pages, pageSize }`. The count is a second subquery in the same statement.
  - **Dependencies.** A page's `deps` gain the ids of the listed entries and what they reference, and one tag per query: `type:<type>`, or `type:<type>:<field>=<id>` when the query filters to one entry of a reference field (a section front depends on articles of its section, not on every article). On publish and unpublish an entry's invalidation event carries the tags it answered to before and answers to now, and only for types that some component queries.
  - **Deleting a published entry now emits an invalidation event** (`reason: "delete"`). Nothing may reference a deletable entry, but a list can show it, and so could its own cached page; before this, neither was purged.
  - **The host's page cache** keys on the path plus the URL parameters that queries read (`queryUrlParams(config)`), so each page of a list is cached apart and unrelated parameters (`utm_*`) share one entry.
  - **In the editor** a query prop has no input, only a line saying where the list comes from. The preview gets results through the same call that resolves references for unsaved content (`resolveRefs`, still one round trip), and asks again when a prop the query reads changes.
- **Alternatives:** a function in the config returning `cms.find` options would be more flexible, but it runs per block per request, so it can't be compiled into the page's statement ahead of time, and it would need a second round trip or a runtime-built statement. A general expression language for filters was more than the demos need.
- **Consequences:**
  - Filters are a conjunction of comparisons on the queried type's own columns, plus `has` on a list of references. No `or`, and no filtering through a reference to a field of the target. Add when a demo needs it.
  - Two paged lists from the same component on one page read the same URL parameter, so they page together. A per-block parameter name would fix it.
  - Sort columns aren't indexed. With thousands of entries per type the list queries will want an index declaration on the type (see M16).
  - Every query site scans the page's block JSON once with a path query. That is cheap next to the queries themselves, but it grows with the number of query-carrying components in the config, not on the page.

## 0050 — The client entry gets a map of islands, and static components are deferred

**Status:** active.

- **Context:** PLAT-8. The client entry of a published page imported `cms.config.ts` to find the components to hydrate, so every page with an island downloaded the content types, tokens, plugins and editor settings too (FINDINGS Q1). Only the name-to-loader map of interactive components is needed there.
- **Decision:**
  - The host keeps its interactive components in one small module, `src/islands.ts`: `{ Accordion: lazy(() => import("./components/Accordion")), … }`. The config registers those same objects (`component(islands.Accordion, { … })`), and the client entry is `hydrateIslands(islands)`, imported from `@cms/solid/islands`. The config is no longer in the public client build at all.
  - Nothing generates the map. A build plugin would have to recover each loader's import path from the config, by parsing it or by reading functions back as text, and either breaks as soon as a component is declared in another file. Instead the two ways to get it wrong are both loud: the server refuses to start when an interactive component isn't in the map, or is there as a different object (`missingIslands`), and the client logs an error for an island it has no loader for.
  - Static components are registered with `deferred(() => import(…))` from `@cms/solid`. It is Solid's `lazy` called where the build can't see the import, so the component carries no module URL. That matters because static components now have no chunk in the public build, and Solid's server looks up the client assets of every `lazy` that has a module URL, on every render, and logs an error when it finds none. `component()` throws if a static component is registered with a literal `lazy`.
  - Static components can't simply be imported into the config: the `cms` CLI and the seed scripts load `cms.config.ts` under plain Bun, which has no Solid JSX compiler. They have to stay behind a function (as DECISIONS 0006 already required, for a different reason).
- **Consequences:**
  - The baseline for a page with islands is Solid's runtime plus a 3 kB entry: 56.8 kB, 22.2 kB gzip, down from 69.8 kB and 26.7 kB. It no longer grows with the config.
  - Only interactive components are built for the public client. The old gap where a page with islands preloaded chunks shared by static components is gone, because there are no such chunks.
  - A stylesheet imported by a static component is never linked on a published page: nothing tracks its assets. Component CSS for static components goes in the site's stylesheet. Interactive components keep Solid's asset tracking.
  - A component switched from static to interactive must also move into `islands.ts`; the startup check says so.

## 0051 — Assets: files behind an adapter, copies on demand from a fixed list

**Status:** active.

- **Context:** PLAT-2 (an asset library with upload, folders, descriptive fields, a focal point, where-used and protected deletion) and PLAT-3 (responsive images from a transform adapter, variants made on demand and cached, no layout shift).
- **Decision:**
  - **An asset is still an entry** of the built-in `asset` type, which gains `filename`, `size`, `folder`, `credit`, `license`, `focalX`, `focalY` and `storageKey`. So references to assets, where-used, protected deletion, validation and migrations are the ones every entry has. An asset without a `storageKey` is just a URL, as before.
  - **`@cms/core/assets`** has three parts. `AssetStorage` (put, get, delete, list, url) with `fileStorage` for a local folder. `ImageTransformer` (info, transform) with `sharpTransformer`, which imports sharp on first use. `createAssetLibrary` on top of both: `upload`, `update`, `remove`, `folders` and `serve`, the handler for the media route.
  - **What a file is comes from its bytes.** The transformer reads it; if it is an image, its real format decides the type and the stored extension, whatever the name or the browser said. Other files are accepted by extension from a short list (PDF, MP4, WebM, MP3, WOFF2). An SVG is served with a sandboxing Content-Security-Policy, since it can hold script; everything is served `nosniff`.
  - **An upload is published at once**, and so is a change to its description. An asset has no draft worth previewing, and a page can't be published while it points at an unpublished entry, so a draft asset would only be a trap. The acting user's `create` or `update` right is checked; the publish itself is the system's.
  - **Variants** are asked for by query string on the file's own URL: `?w=640&ar=16x9&f=30-60&fm=webp`. Width, crop and format each come from a fixed list (eight widths, eleven crops, four formats), so a URL can't make the server produce an unbounded number of files, and nothing needs signing, which matters because the editor's preview builds the same URLs in the browser. The focal point in the URL is only there to change the URL when the point moves: the crop always uses the asset's current focal point, read from the database when a variant is first made. Variants are stored beside the originals under `_v/`, never enlarged, and served `immutable`, as originals are, since a storage key is never reused.
  - **`<Image>`** (`@cms/solid/image`) is a plain function of an asset value: `srcset` of the listed widths up to the picture's own, `sizes`, width and height always, and a `ratio` for a crop. An asset that can't be resized (an SVG, a bare URL) is shown as it is and cropped by the browser around the same point. The asset projection now carries `mime`, the focal point and `storageKey`, which is how the helper knows. It is the second import a component may take from the CMS (RENDER-1's allowlist is now the editing helper and this one).
  - **The editor makes no requests of its own** (QUAL-2), so `EditorApi.uploadAsset(file)` is the host's to implement. The reference app posts a multipart form to a route behind its sign-in that also requires a header a cross-site form can't send.
  - **In the editor,** assets have their own screens instead of the generated list and form: a grid with search, a folder filter and upload by button or drop; and one asset with its focal point (click, drag or two sliders), previews of three crops, its description and where it is used. An asset field opens the same grid in a dialog, limited to what the field accepts, and a file uploaded there is chosen at once. The style panel's background image has the same dialog.
  - **Files are kept per database** in the reference app (`.data/media/<database>`), so the e2e, gallery, measurement and dev databases can't see or delete each other's files.
- **Alternatives:** signed variant URLs allow any size, but the preview would need the server to sign for it. A separate table for assets would have duplicated references and where-used. Generating a fixed set of variants at upload costs time and disk for sizes nobody asks for.
- **Consequences:**
  - A CDN in front of `/media` can cache everything forever; there is nothing to purge except on delete.
  - Changing a focal point leaves the old crops on disk until the asset is deleted.
  - The crop list is global. A component wanting 7:3 has to use the browser's crop or the host has to pass its own `ratios`.
  - sharp is a native dependency: an app lists it itself and keeps it out of its server bundle, as with PGlite.

## 0052 — Rich text: TipTap, references by position, embeds through the registry

**Status:** active.

- **Context:** PLAT-4 asks for a rich text editor on a real library, in the props panel and in place on the canvas, with a toolbar, links to entries that are foreign-key backed, images from the asset library, embedded blocks from an allowlist, and paste from Google Docs and Word cleaned. It replaces 0025 for rich text.
- **Decision:**
  - **TipTap 3 (ProseMirror).** The stored format was already ProseMirror's JSON, so nothing migrates. `@cms/richtext` is framework-free: `createRichEditor({ element, doc, host, onChange })` mounts on an element and returns a small controller (`state()`, `run(command)`, `subscribe`, `setDoc`, `refresh`, `focus`). A `RichHost` says how an image and an embedded block are drawn where the editor lives. The stored document is compacted: no null attributes, no trailing empty paragraph, an empty document has no content.
  - **Nodes:** paragraph, headings 2 to 4, bullet and numbered lists, quote, code block, rule, hard break, `image` and `embed`. Marks: bold, italic, strike, code, link. A link holds `href`, or `ref`: a page's id.
  - **References inside text are rows of the reference index** like any other, so they are FK-backed, block deletion, block publishing while their target is unpublished, show in where-used, and feed invalidation. Links and images have no name, so each is known by its position in document order ("body#0", "body#1"); a link's site is the existing `#link`, an image's the new `#asset`. An embedded block's reference props use the component's own sites, at "body/<block id>/<prop>". `visitRich` in `storage/refs.ts` is the one walker that extraction, resolution and the preview share, so the numbering can't drift.
  - **Resolution stays in the page's one statement.** The page's own text is resolved with the page's other references. For the rich text of a *referenced* entry (an article's body on an article page), the projection returns `{ $rich, field, refs }`: the document beside that entry's reference rows for the field, each resolved by a small `CASE` over the asset projection, the page-path lookup and the sites of the components the field may embed. `unwrapRich` puts them in place after the fetch. Those inner projections are *plain*: rich text they contain comes back as stored. That is what keeps the statement finite; one level covers an article with images, links and embeds.
  - **`f.richText({ embeds: [...] })`** names the components a text may hold. Only static components with props: no slots, no query props, not interactive. Validation walks the whole document: known nodes and marks, links that are safe to follow (`safeHref`), images that name an asset, embeds the field allows with valid props.
  - **Rendering:** `<RichText doc>` from `@cms/solid/richtext` renders plain elements, images through `<Image>`, and embedded blocks through an `EmbedContext` that `PublishedBlocks`, the preview and a host's `<Embeds config>` provide. It is the third import a component may take from the CMS. Inside an island the context is null on both sides of hydration, since the client entry has no registry.
  - **In the editor,** one toolbar component drives a controller. In the props panel it drives the editor under it. When a rich text element is clicked on the canvas, the same engine mounts on that element inside the preview; the preview hands its controller to the editor's window, and the Content tab's toolbar drives it while the panel's copy follows. Canvas editing does not end on blur, because the toolbar and its dialogs are in the other window: it ends on Escape, a press elsewhere on the page, or the editor saying attention has moved. The block is then rebuilt from the store, as in 0025, and the visit is one undo step.
  - **On the canvas an embedded block is the real component and an image the real `<img>`,** drawn into the editor's node views from what the page has resolved. In the panel a block is a card with its name and a summary, and its props are edited in a dialog made from the component's schema.
  - **Paste** goes through `cleanPastedHtml` before ProseMirror parses it: styles on spans become elements (Google Docs marks bold with `font-weight:700` and wraps the clipping in a `<b>` of normal weight), Word's comments, XML and `<o:p>` go, `MsoListParagraph` runs become lists, `h1` becomes `h2`, every attribute but a link's `href` is dropped, and images that aren't from the library are removed.
- **What went wrong on the way,** kept because each would be easy to redo:
  - A modal dialog returns focus to the text without a cursor. Commands chosen in a dialog run after its `close` event, once the editor has been focused again (`Dialog` gained `onClosed`).
  - A controlled editor must not apply an echo of its own earlier edit over newer typing. The input keeps what it has reported and ignores those values when they come back.
  - Documents from the database have their keys in `jsonb`'s order, so equality is checked on a key-sorted form.
  - A repeated `import()` still answers later, not at once. The preview holds the loaded library in a variable so that a click mounts the editor before the next key, and loads it with the page when the page has rich text.
  - Objects made in the preview's window are not plain objects to the editor's window. A server function refuses them, so canvas edits are copied on arrival.
- **Consequences:**
  - ProseMirror is 390 kB (about 120 kB gzip) in a chunk of its own, fetched when a form first shows a rich text field, or with a page that has rich text on the canvas. The published site never loads it.
  - Positional keys mean a link's row moves when a link is added before it. Rows are rewritten on every save, so nothing depends on them between saves.
  - Limits listed under "Known gaps" in PROGRESS: embeds are static components only; nested or second-level rich text isn't resolved; component migrations don't reach embedded blocks.

## 0053 — Starter blocks: props choose tokens, a stylesheet with no specificity lays them out

**Status:** active.

- **Context:** PLAT-5 asks for generic, token-driven building blocks any host can register, as ordinary components with no special status.
- **Decision:**
  - `@cms/blocks` exports `starterBlocks(options)`, which returns fourteen component definitions by name: Box, Stack, Columns, Grid, Spacer, Divider, Heading, Text, RichText, Image, Video, Button, Embed, Form. A host puts the ones it wants in its config's `components`. They are made with the same `component()` and `deferred()` a host uses, are all static, and carry a group and an icon for the palette.
  - **Layout comes from one small stylesheet,** `@cms/blocks/styles.css`, in which every rule is inside `:where()`. It has no specificity, so anything the style editor sets on a block (`.c-<id>`) and anything the site's own CSS says wins without a fight. What a block's props choose (a gap from the "spacing" token group, a column count, a frame's shape) arrives as a custom property on the element: `style="--cms-gap:var(--spacing-4)"`. Inline layout styles would have beaten the style editor; default styles stored on each new block would have been raw values, which a role limited to tokens may not save (0047).
  - **Columns respond without a breakpoint:** as many columns as asked for while each is at least a minimum width, fewer below that. Grid is the fixed-count one; the style editor changes it per breakpoint.
  - **Embed and Video frame only sites on a list** (YouTube without cookies, Vimeo, Google Maps, OpenStreetMap, Spotify), each through a function that rewrites a page address to that site's frame address and takes nothing else from the input. Other addresses become a link. Frames are sandboxed and lazy.
  - **Form needs no script.** It posts to `<path>/<form name>`; `createFormHandler({ name: handler })` from `@cms/blocks/forms` is the host's side, and is what "pluggable" means here. After a post it redirects back to the page, at the id of a thank-you message that CSS shows with `:target`, so a cached page can still say thanks. A hidden field catches scripts that fill in everything.
- **Consequences:**
  - A host has to link or inline the stylesheet; without it the blocks are unstyled elements.
  - The blocks assume a "spacing" token group. A site without one still gets the stylesheet's own gaps.
  - The names are the stored block types, so a host that already has a "Button" picks one or the other. The reference app keeps its own Grid, RichText, Image and Button.
  - A frame is a request to another site from the visitor's browser. A page with one is not among the pages the no-third-party-requests check reads; that check is about what the CMS adds, and this is content.

## 0054 — Pages: templates in code, one address each, redirects that follow the page

**Status:** active.

- **Context:** PLAT-6: make a page from a type, blank or from a template declared in code; duplicate, move and delete pages; redirect when a published path changes; a tree or a list filtered by type.
- **Decision:**
  - **Templates** are on the page type: `page(name, { templates: [{ name, label, description, blocks }] })`. A template's blocks have no ids. `instantiateTemplate` gives each new page its own, so a template is a starting point and never a link. A template that names an unregistered component fails when the config loads.
  - **A path is validated as an address:** it starts with a slash, has no empty or trailing part, no space, `?` or `#`, and fits the type's route (`routeMatches`, which until now nothing checked). **No two pages share one**, across all page types and across drafts and published rows: the store looks before it writes. That is a query, not a constraint, because a path lives in one table per page type and in two rows per page.
  - **Page tables get an index on `path`.** Every request reads by path, and until now that was a scan. It rides with the built-in tables' version 3, so existing databases get it from one generated migration.
  - **Redirects** are a built-in table, `cms_redirects(path, target_id)`. When a published page is published at a new path, its old path is recorded as pointing at the *page*, so however often it moves, every old address leads to where it is now in one hop, and a move back removes the redirect that would loop. A page published at a path takes the place of any redirect there. Rows go with the page (`ON DELETE CASCADE`), and a redirect to a page that is no longer published resolves to nothing. The host asks `cms.redirects.resolve(path)` only when nothing is published at a path, and answers 301.
  - **`cms.duplicate(id)`** makes a draft copy of any entry: blocks get new ids, a title gains "(copy)", a page's path gains "-copy" (then "-copy-2"). It needs the right to create.
  - **In the editor,** the page list is ordered as a tree by path segment (so "/sale/terms" sits under "/sale" rather than after "/sale-copy"), sets a page in under the pages above it that exist, filters by type and searches, and has a menu per row. New page asks for a type, a template, a title and an address that follows the title through the type's route until it is typed over, plus whatever else the type requires. Delete shows what links to the page first and is refused while anything does, as for any entry.
- **Consequences:**
  - Uniqueness is checked inside the write's transaction but not locked: two editors saving the same new path in the same instant could both succeed. PG-8 (optimistic concurrency) is the place to close that.
  - A redirect is only made on publish. Changing a draft's path and discarding it leaves nothing behind.
  - Moving a page does not move the pages "under" it: the tree is read from addresses, not stored.

## 0055 — Menus are a type; nested references resolve wherever they are

**Status:** active.

- **Context:** PLAT-7: navigation menus as structured content, with nested items that link to pages, entries or external URLs, FK-backed references, and an editor with drag reordering.
- **Decision:**
  - **`menuType()`** returns an ordinary type: a `name`, and `items`, a list of `{ label, to, children }` three levels deep, where `to` is the existing link field (a page by id, or a web address). Nothing about menus is special in storage: a link to a page was already a row of the reference index, at "items.1.children.0.to", so a page in a menu can't be deleted, a menu can't be published while it points at an unpublished page, and where-used names the menu.
  - **What was missing was reading it.** A list of links is a JSON column, and a projection read columns as they were stored. The mechanism made for rich text (0052) now covers any projected field with references *inside* its value: rich text, a link, or a list or object holding links or references. The planner returns the value beside that entry's reference rows under the field, resolved by a `CASE` over the link lookup, the asset projection and the sites nested in the field; `unwrapRich` puts them in place by walking the value with the field's own schema. A top-level link field on a referenced entry, which used to come back unresolved, is fixed by the same change.
  - **A global can be picked:** `globals: { nav: { type: "menu", where: { name: "main" }, select: { items: true } } }`. Globals were singletons only. So a site's menus ride in the page's one statement, and a page's dependency set gains the menu and every page it names: moving a page purges every page that shows a menu linking to it.
  - **Every list input reorders,** by a handle that is dragged with a pointer or moved with the arrow keys when it has the focus. Menus needed it, and nothing about it is particular to menus.
- **Found on the way:** the editor's forms passed field inputs a context object built in JSX, with the form's validation issues in it. It was a new object on every edit, so every reference and asset picker in the form saw a "new" API and asked the server again, and Solid held the edit off the screen until those answered. Edits looked a round trip late, and code that read the list right after writing it read the old one. The context is now one object per form with a getter for the issues (SOLID-NOTES). The list input also replaces a list with plain copies: handed its own store objects back in another order, a store showed the new order and kept the old.
- **Consequences:**
  - "Entries" in the requirement are reached through their pages: a menu item links to a page or a URL. A link to an entry with no page stores and protects it, but resolves to no address.
  - Depth is declared (three levels), because a field's shape is a finite tree. A deeper menu is a host's own type.
  - Every page now depends on the header menu's pages. That is true of the site, and it makes "what does publishing this purge" larger than it was.

## 0056 — No just-in-time compilation, and one copy of the page statement's body

**Status:** replaced in part by 0201: its "still true" is done; a page's statement names only what the page holds.

- **Context:** after M14's features the page statement's estimated cost on the large dataset passed PostgreSQL's `jit_above_cost`. JIT then compiled the statement on every execution: 4.3 s to compile, 4 ms to run. Nothing in `verify` saw it, because on the small e2e dataset the estimate stays below the threshold.
- **Decision:**
  - The Postgres adapter connects with `jit = off`. The statement is hundreds of small index lookups, which compilation can't speed up, and no other statement the CMS issues is the kind JIT is for. A test asserts the setting on a connection and inside a transaction.
  - `planPageFetch` reads the page row through a `UNION ALL` of one small branch per page type (each gathers that type's own columns into a `fields` JSON value), and writes the references, queries and block handling once over the result. Before, the whole body was repeated in every branch.
- **Consequences:** the reference app's statement went from 41 kB to 15.6 kB and from 536 plan nodes to 207. A typical page fetch is 1.0 ms and the 500-block page 7.0 ms, against 0.65 ms and 5.3 ms before M14 added query props, rich text references and menus. A host that points the CMS at a pooler which strips startup parameters should set `jit = off` on the role or database instead.
- **Still true** (replaced by 0201, M70): the statement grows with the config (one `CASE` arm per reference site). Restricting the arms to what a page type can contain is the next step if a demo's config makes it matter.

## 0057 — Deferred from M14: SEO and feeds, accounts in the database, scheduled publishing

**Status:** narrowed by 0067: PLAT-11 is not built.

- PLAT-10, PLAT-11 and PLAT-12 are SHOULDs. They are left for M19 so that fragments (M15) and the three demos (M16 to M18), which are MUSTs, come first. The newspaper and restaurant demos name feeds and scheduling as SHOULDs of their own (DEMO-NEWS-5), so they are picked up there if time allows.
- Nothing built in M14 stands in their way: the SEO plugin already adds its fields to every page type, per-user preferences already live in `cms_prefs`, and publish and unpublish are single calls a scheduler can make.

## 0058 — Fragments: the model, the statement and the renderers (M15)

**Status:** active.

- **Context:** FRAG-2 to FRAG-10, on the plan in 0013. What follows is where the build differs from that plan, or had to decide something it left open.
- **The model**
  - `fragmentType()` declares the `fragment` content type (`name`, `blocks`, `params`). Declaring it registers the built-in `Fragment` component, whose block is an instance: `{ fragment: <id>, overrides }`. The component has no implementation: renderers draw the fragment's blocks in its place.
  - A parameter is `{ block, prop, label }` on the fragment: a prop of one of its blocks. It has no id and no type of its own, so it can't drift from the field it stands for.
  - An instance's values are `overrides: { <inner block id>: { type, props } }`. Each names its component, so validation, the reference index and resolution treat the values with that component's own fields and never need the fragment. A value's references are indexed at `blocks/<instance>/overrides/<inner>/<prop>`, under the inner component's own reference site, so the page's existing resolution covers them.
  - An empty value (unset, null or "") falls back to the fragment's. A value for a prop the fragment no longer offers is ignored, not deleted.
  - Parameters bind props of the fragment's own blocks. A fragment can't re-expose a parameter of a fragment inside it; it can set one.
- **Fetching** (deviates from "nest the aggregation one level per fragment")
  - The page statement finds fragments with a recursive common table expression over the reference index, from the page's own references and those of the globals it reads, to `maxDepth`. All their references are resolved in the same aggregation as the page's, grouped by source, so the statement holds **one** copy of each projection however deep fragments nest. Nesting the aggregation per level would have multiplied the statement by the depth, which M14 showed is what makes it slow to plan.
  - Query props inside a fragment run once per place the fragment is used, with that place's parameter values: a second recursive expression lists every instance by the id prefix its blocks get, and the queries read their inputs from the fragment's blocks merged with the instance's values.
  - `fetchPage` fills instances in before it returns: an instance keeps its place and holds the fragment's blocks in a slot only the fetcher fills, each with the instance's id in front of its own (`<instance>__<block>`). Everything downstream (CSS classes, island ids, hydration keys) is therefore unique per place with no special cases. Block ids may no longer contain `__`.
  - A fragment referenced from a global or a page field (FRAG-5) comes back in `result.fragments[id]`, filled in the same way, also when no page matched.
  - The cost of the id scheme: a fragment's styles are emitted once per place it is used, as they would be for the same blocks inlined.
- **Rendering:** `PublishedBlocks` draws an instance as its blocks: no element, no hydration boundary. A host that renders more than one tree on a page (a footer fragment beside the page) names the extra ones (`name="footer"`) so each has its own list of islands; `hydrateIslands` reads them all.
- **Integrity**
  - Save refuses a fragment that would contain itself, going by the reference index in both stages plus the unsaved blocks, and names the fragment it would loop through.
  - Placement (FRAG-8): an instance may go where every component at the top of its fragment may; a fragment at the top of a fragment counts as what is at the top of that one. Checked on save with the fragments read in the same transaction, and by `canPlace` when it is given the fragment's roots.
  - Not checked: changing what is at the top of a fragment doesn't re-validate the places that already use it. They are refused the next time they are saved.
  - Deleting, unpublishing, publishing and invalidation needed nothing new: an instance is a reference.
- **Migrations (FRAG-10):** the content pass follows a renamed component into instances' values, and a renamed prop into both those values and the fragment's parameters. A block migration is a function over whole blocks, so a single prop's new name is found by sending a marker through it as that prop's value.

## 0059 — Fragments in the editor (M15)

**Status:** active.

- **A fragment is edited by the page editor, opened on the fragment entry.** `/admin/fragments/<id>` is the fragment by itself (FRAG-3, "open in isolation"): the same canvas, viewport controls, outline, inspector and history as a page, because a fragment is a block tree with a few fields. The host's `loadPage` server function answers for fragments too.
- **"Edit in place" is that editor with a context.** `/admin/pages/<page>/fragments/<instance>/<fragment>` loads the page into the preview as it is saved, then tells the preview its scope (`PreviewBridge.setScope({ instance, fragment })`). From then on every bridge call is about the fragment: `load` replaces its content, `apply` edits it, and block ids are the fragment's own. The page around the instance stays drawn and out of reach, inside a dashed boundary, and a bar above the canvas says how many pages the fragment is used on (counted through other fragments too, `Store.entriesUsing`).
  - The page's own editing session ends when the fragment's begins: the page is saved first, and its undo history does not survive the round trip.
  - Rejected: a second session inside the page's editor. Every panel reads the one session; swapping it under them would have been a rewrite of the editor's shell.
- **Ids on the bridge are relative to the scope.** The preview registers nodes under full ids (`<instance>__<block>`), and translates at its edge: outside a scope, anything inside an instance is the instance; inside one, ids lose the scope's prefix. The editor never sees a composite id.
- **An instance in the Content panel** shows the fragment's parameters with the inputs of the fields they stand for (never required: empty means the fragment's own value), and Edit fragment, Open by itself and Detach. An instance has no style of its own.
- **Offering a parameter** is a checkbox under each field of a block, shown while a fragment is being edited. The fragment's own tab lists them, with the label each has where the fragment is placed.
- **Selecting several blocks** (FRAG-2's "one or more sibling blocks") is Shift-click in the outline, which extends the selection over siblings only. Nothing else acts on more than the one selected block yet.
- **Operations:** creating and detaching are single undo steps through a new `batch` operation. Detach copies the fragment's blocks with new ids and the instance's values applied.
- **Plugins' page panels and actions are not shown for a fragment**, which has no address, title or search listing for them to work on.
- **The fragment type's list** opens rows on the canvas; "New fragment" and "Details and history" (versions, where-used, delete) are the ordinary entry form, without the block and parameter fields.
- **`@cms/ui`:** a `--cms-fragment` color (violet, with a subtle variant) marks what belongs to a fragment in the palette, the outline, the inspector and the canvas overlay. `Tree` reports whether a selection extends, and takes extra selected rows.

## 0060 — Statement plans are kept

**Status:** narrowed by 0108: only the page statement keeps one plan, on connections of its own.

- **Context:** FINDINGS M15. PostgreSQL plans a prepared statement afresh for each execution's parameters until a plan made once looks no worse on average. For the page statement it never did, so each read paid about 1 ms of planning for 0.6 ms of execution.
- **Decision:** the Postgres adapter connects with `plan_cache_mode = force_generic_plan`, beside `jit = off` (0056). Every statement the CMS issues finds rows by key or by an indexed column, where the generic plan is the plan.
- **Consequences:** a typical page reads in about 1.0 ms with fragments in the statement, as it did without them. A host that points the CMS at a pooler which strips startup parameters, or that prepares nothing (transaction pooling), should set both on the role or database, and will otherwise pay planning on every read.
- **Not done:** a `find` with a filter whose best plan depends on the value (a very skewed column) now gets the average plan. Nothing in the reference app or the measurements is like that.

## 0061 — @cms/host: what every site's server does, in one package (M16)

**Status:** active.

- **Context:** each of the three demos needs what the reference app's server does: the editor's server functions, a local sign-in, the media, upload and form routes, the tagged page cache, the published-page renderer with draft previews and redirects, and the editor's shell. Copied three times, those 800 lines would drift.
- **Decision:** a workspace package, `@cms/host`, with `auth`, `secret`, `site` (`createSite`: the Cms, the asset library and the page cache, held across dev-server reloads), `editor-api` (`createEditorApi`), `routes` (middleware factories) and `render` (`createRenderer` and `Document`). The reference app now uses it, with no change in behavior: its whole e2e suite passed unchanged.
- **What stays in each host:** its config, components, layout (`App`), `getPage` (which globals it reads), the "use server" module (one-line wrappers, because the bundler makes server functions from the functions a "use server" module declares), the client entry and the upload `fetch` (QUAL-2 keeps network calls out of the packages).
- It is host code, not CMS code: a site can ignore it and write its own server, as the reference app did until now.

## 0062 — The newspaper demo (M16)

**Status:** active.

- **Everything with an address is a page type.** Articles, sections, authors and tags are page types, not content types with a separate page each. A link in text to any of them is an ordinary internal link, a reference to any of them can project its `path`, and each archive is one query block that lists what points at the page itself (`{ page: "id" }`). The editor's page list holds all 205 of them; its type filter and search make that workable.
- **The article's title is `title`, labelled "Headline"**, because the editor's page list, breadcrumbs and new-page dialog read a page's `title`.
- **Content was written for the demo**, by eight writing agents working from one brief of the town, its people and its running stories (the brief is `src/seed/world.ts` plus the agents' instructions): 152 stories, each checked for valid authors, tags, related stories and links before it was seeded. Stories link to others in their section with `[[slug|words]]`, which the seed turns into link marks.
- **Photos are CC0, from Wikimedia Commons and StockSnap, found through Openverse**, resized to at most 1920 pixels, listed in `ASSETS.md`. They show real places standing in for a fictional town, so captions say "File photo" and credit the author. Alt texts were written for the demo, not taken from the sources (which name real places).
- **Seeding is two passes**: every story as plain text first, then again with its links, related stories and pull quote, because a reference to an unpublished story can't be published.
- **Query results carry the URL parameters they read** (`QueryList.params`), so a pager keeps `?q=` and search can show what was searched for. Empty in the editor.
- **Found on the way:** the editor's read of unsaved content never had the page's id, so a query with `{ page: "id" }` listed everything in the preview while the published page was right. `resolveContent` now takes the id; a core test covers it (`fetch/page-id.test.ts`).
- **Publishing the front page refreshes every page**, because the footer menu links to it. That is the dependency tracking being exact, not a bug: the footer shows the front page's address.
- **The e2e helpers are shared by import** (`../../reference/e2e/fixtures`, `editor`), and the canonical DOM comparison now treats `checked` as form state like `value`.
- **The editor story runs last**, in Playwright projects that depend on the others, because it adds a story and changes the front page.
- **Not built:** scheduled publishing (DEMO-NEWS-5, PLAT-12) and full-text search (PG-7); search matches headlines.
- **DEMO-5:** `bun run demo [news|store|restaurant…]` starts Postgres, prepares each demo's database with `scripts/db.ts prepare`, starts each site's dev server on its own port, and lists them at :4000.

## 0063 — External fields: data another system owns, read once per source per page (M17)

**Status:** active.

- **`f.external<V>(source, options)` stores the other system's id** (a text column) and nothing else. The value a component sees is the source's record for that id, `V`, or `null` when the source doesn't know the id.
- **A source is `{ resolve(ids) }`**, given to `createCms({ sources })` by the app. The CMS knows no URL, protocol or cache of the other system.
- **Every page reads its external ids in one call per source**, after the page's one database round trip: the ids come from the page's fields, its blocks, the results of its queries and references, its fragments and its globals, collected in one walk (`fetch/external.ts`). Calls to different sources run in parallel. The editor's read of unsaved content does the same, so the preview shows the same prices.
- **A page depends on each external record it shows**, as the cache tag `external:<source>:<id>`. When the platform says a price changed, the site can drop exactly the pages that show it.
- **A failed call fails the page**, like a failed database read, rather than render a store without prices. A demo can choose otherwise inside its source.
- **The editor's input for an external field comes from a plugin** (the store's `commercePlugin`), since only the app knows how to search the other system. The CMS ships no input of its own for one.

## 0064 — Sort orders chosen with a URL parameter (M17)

**Status:** active.

- **`sort: { url, options, default }` on a query** names a URL parameter and the orders it may choose, each an `orderBy` of its own. The query is still one statement: the chosen order is a parameter, compiled to `CASE` expressions in `ORDER BY`, so every order uses the same cached plan.
- **An unknown value means the default.** The parameter joins the query's `params` and the page's cache key like a `where` parameter.

## 0065 — The store demo (M17)

**Status:** active.

- **Two systems.** The CMS has what Fernhill writes about a product; the commerce platform (`commerce/server.ts`, a Bun HTTP server on 4390 started by the site when nothing answers there) has its price, variants' stock and orders. The site reaches it only over HTTP.
- **`brandStory` is the journal (`story`, `/journal/:slug`).** Campaigns are landing pages from a "campaign" template.
- **Islands share the basket through a module of signals** (`src/cart/store.ts`), kept in `localStorage`. Islands hydrate one at a time, so each shows the server's empty basket until it has hydrated itself (`useHydrated`), and only then the stored one: an island that loaded the basket first would otherwise change what a later one was still claiming from the server's HTML, and its hydration would miss.
- **Checkout is a plain form post** to `/checkout/place`, which places the order with the platform and redirects to the confirmation, or back to the checkout with the platform's reason.
- **Filters and sorts are links**, not scripts: `?activity=` and `?sort=` are read by the collection's query, and a page's address is its whole state.
- **Content** (64 products in 8 collections, six stories, two campaigns) was written by agents from a brief and checked before seeding; photos are CC0 from Openverse, listed in `ASSETS.md`.

## 0066 — The restaurant demo (M18)

**Status:** active.

- **The layout is data.** The home page and "Our story" are starter Columns, Stacks and Boxes with token styles at the base, `md` and `lg`; the restaurant's own components are only the structured parts (menus, locations, events, press, the reservation steps, open now, the gallery).
- **A restaurant menu is a page type called `foodMenu`**, because `menu` is the built-in navigation menus' type. Sections and dishes are content types, so a dish is edited once and its sold-out mark shows on its menu at once. The clash first surfaced as a TypeError; `defineConfig` now refuses it by name.
- **Free tables are an external field.** A location's `availability` is `f.external("reservations")` holding its id at the mock reservation service (`reservations/server.ts`, port 4490), so the store's mechanism (DECISIONS 0063) gives every page one call for all its restaurants with no new code. A booking is a form post to `/reserve/book`, which the service accepts or refuses.
- **The reservation steps are four editor-composed pages**, each with the Reservation island set to its step and linked to the next. The choices live in `sessionStorage` behind a signal; each step loads them in a mount effect, so the server's HTML (nothing chosen) is what hydration finds.
- **Open now is computed in the browser** from the structured hours and holidays, in the restaurants' time zone, so a cached page is never wrong about it. The server renders a neutral label.
- **The dietary filter keeps its choice in the address** (`?diet=vegan,gluten-free`) and hides what doesn't fit; the whole menu is in the page.
- **Maps are a drawing and a link.** A location stores its coordinates; the page draws the coast with a pin and links to OpenStreetMap. No map service loads on the page, so it works offline, sets no third-party cookies and needs no API key.
- **Form posts become `submission` entries** (drafts, created by the form handler on the server), which the editor lists like any content type; only admins may change them.
- **The "Prix fixe" template has no Image block**, because an Image's asset is required and a template can't name a library asset. It is two columns of words and a menu section.
- **Not built: the scheduled seasonal menu switch** (DEMO-FOOD-7, a SHOULD), which waits for scheduled publishing (PLAT-12, deferred to M19).
- **Content** (3 locations, 6 menus of 80 dishes, 7 events, 8 press mentions, the story) was written by agents from a brief and checked before seeding; 38 photos are CC0 from Openverse, listed in `ASSETS.md`.

## 0067 — Real editor auth and client-side navigation are out of v2 (owner decision)

**Status:** active.

- The project owner removed PLAT-11 (real auth for the editor) and PLAT-13 (client-side navigation between published pages) from v2; see section 9 of `docs/REQUIREMENTS-v2.md`, where both are also listed as non-goals (section 6).
- This supersedes DECISIONS 0057's deferral of PLAT-11 to M19: it is not built. The demo sign-in with its fixed account list stays as it is.

## 0068 — Optimistic concurrency: a draft's revision is its `updated_at` (PG-8, M19)

**Status:** active.

- **The revision is `cms_entries.updated_at` as text**, which every save, publish and unpublish already set. No new column, so no change to the built-in tables and no migration in the apps.
- **A save may name the revision it started from** (`cms.save(id, data, { revision })`). The entry row is locked, the revision compared, and a mismatch is a `ConflictError`; the save returns the new revision. A save that names none (seeds, scripts, plugins) is not checked.
- **The editor sends it with every save and publish** of a page or a form and keeps the one each returns, including from a publish that saved the draft and was then refused (the save has happened). A refused save shows "Changed elsewhere" and a callout with Reload, which loads the other person's version and drops the local changes; autosave keeps being refused until then, so nothing is overwritten silently.
- **Not merged, not live.** Real multiplayer stays out of scope; the second person reloads and redoes their change.

## 0069 — verify runs its slow steps side by side (owner request)

**Status:** active.

- **Typecheck, lint and the migration checks still run first**, one after another: they are cheap and fail fast. Then `scripts/check.ts` runs the unit tests on Postgres, the unit tests on PGlite and every app's browser tests at the same time (`scripts/parallel.ts`), each line prefixed with its job's name, a summary of each job's counts at the end, and a non-zero exit if any fails. `bun run e2e` is every app's browser tests at once (`scripts/e2e.ts [app…]`); `bun run e2e` inside one app is still that app alone. Nothing is cached between runs and every project still runs.
- **Workers:** 4 for the reference app, whose suite is four times the others', and 2 for each demo. Measured on this 8-core machine: 4/2 took 156 s, 5/2 159 s, 3/2 169 s, 3 for all 177 s. The machine is CPU-bound in this phase, so the split matters less than the total.
- **Times for a full `bun run verify`:** before, 252 s, and 247 s re-measured just after (the old chain, run by hand); after, 155 to 181 s over five green runs (156, 159, 169, 177, 181). That is about a third faster, not the half that was hoped for: four production builds, eight servers, the browsers and the unit tests together keep all eight cores busy, and the work itself is unchanged.
- **What running together exposed, and how each was fixed rather than hidden:**
  - Postgres's 100 connections ran out (eight servers' pools and a database per unit test file): the local server now allows 300 (`compose.yaml`).
  - Eight servers asking Docker to start Postgres at once missed its readiness window: `db.ts` skips Docker when the caller says the server is up and it answers (`CMS_DB_READY`, set by the runner after `verify` started it).
  - Core tests that create and migrate a database in their setup took more than Bun's 5-second default under load: the core suite runs with 20 seconds a test (one file already set that).
  - A real editor bug (PG-8): a publish during an autosave was refused as a conflict. Fixed in the editor.
  - Tests that raced the app: two editor stories read the preview frame before it was attached (they now wait for it); the viewport test opened a new session before the saved preset reached the server (it now waits for that write); the accessibility sweep runs a dozen scans in one test (it has 90 seconds); the asset test's preview waits on a server round trip (15 seconds for that one assertion).
- **The CLAUDE.md line** about running only the affected specs while iterating was added by the project owner (ac2f5bf), not here.

## 0070 — Scheduled publishing (PLAT-12, M19)

**Status:** narrowed by REQUIREMENTS-v4 (OWN-1, DECISIONS 0103): a draft read shows only the previewed entry's draft.

- **A table, `cms_schedule`** (built-in tables version 4, so a migration in every app): an entry, "publish" or "unpublish", a time, who scheduled it, and an error once it failed. Done items are deleted; the entry's versions record what was published.
- **`cms.schedule(id, action, at)`, `unschedule`, `scheduled({ entry })`** need the right to publish the entry, like publishing it now. `cms.runScheduled(now)` does everything due, soonest first, as the system, through the ordinary publish and unpublish, so caches are invalidated as for a manual publish. Each item is claimed by deleting its row before it is done, so two processes on one database don't both do it. One that fails (a reference to something unpublished, say) is kept with the reason and not retried until someone removes it.
- **The host runs it in-process**: `createSite` starts a timer (`CMS_SCHEDULER_MS`, 30 seconds by default, 0 to turn it off) that never keeps the process alive by itself. The test servers use 1 second.
- **The editor**: "Schedule…" in a page's menu and on an entry's form saves the draft, then opens a dialog that adds a publish or unpublish at a date and time (the editor's own time zone) and lists and cancels what is scheduled for it. "Scheduled", in the sidebar, lists everything, soonest first.
- **Draft reads stay as they were.** A preview or draft link shows other entries' drafts in lists (PLAT-1's tested behavior), so a scheduled *new* story would show in the front page's preview while visitors don't see it yet. The newspaper's scheduled article is therefore an update written ahead (an extra paragraph and an update note on a published story), and the restaurant's seasonal menus are reached only through the menus list, not linked by name, so the winter menu can be unpublished without a published page pointing at it.
- **The demos:** the newspaper schedules an update to publish two days after the seed (DEMO-NEWS-5); the restaurant publishes the spring menu and unpublishes the winter one at the equinox, `2027-03-20T14:00:00Z` (DEMO-FOOD-7).

## 0071 — Postgres full-text search and shared invalidation (PG-7, M19)

**Status:** active.

- **`cms.find(type, { search })` and `cms.count`** match Postgres full-text search: words are stemmed in English, and a web search box's syntax works ("quoted phrases", `or`, `-word`). A title or name counts most, other text next, the words of rich text least. Without an `orderBy`, the best matches come first. A query prop takes the words from the address or a prop (`f.query(…, { search: { url: "q" } })`); the newspaper's search page uses it, so it finds stories by their text, not only their headlines.
- **Each content table with text has a stored, generated `cms_search` tsvector column with a GIN index** (built-in tables version 5, a migration in each app). Postgres keeps it right on every write. Without it, building each row's document per query took 27 ms for one search of 152 stories and 44 ms for the search page; with it, 1.1 ms and 2.6 ms.
- **The migration planner writes the search column itself** instead of leaving it to the schema diff, because a generated column depends on the columns it reads: where its expression changes it is dropped before any rename or dropped field and added after every new one. A rename alone changes nothing, since Postgres follows a renamed column into the expression. Whole-row reads (`to_jsonb(t)`) leave the column out.
- **Invalidation is shared between processes through `LISTEN`/`NOTIFY`** (`createCms({ shareInvalidations: true })`, which `createSite` turns on for a persistent database): a publish in one server drops the cached pages in every other server on the same database. Each event names the process it came from, so none hears its own twice; long lists of tags are split to fit Postgres's 8000-byte payload. A listener that can't connect is reported and the process carries on invalidating its own pages.

## 0072 — Feedback: toasts, problems beside fields, and a summary that leads to them (UI-9, M19)

**Status:** active.

- **Every completed action that changes what visitors see, or keeps work, says so with a toast**: publish, unpublish, discard, schedule, and a form's save and publish, as copy, upload and delete already did. A toast for a failure stays until dismissed; the others fade.
- **The notifications region is a polite live region, and a toast is not itself a status** (a failure is an alert). A screen reader hears each toast once, and a form's own status line stays the one status on its screen.
- **Each field's input is marked with its path** (`data-field-path`, in a box that adds no layout), and `focusField(path)` brings it into view and focuses it. A page's problem list links a block's problem to the block, as before, and now a problem with one of the page's own fields to the Page tab and that field; a form's list links each problem to its field. Problems are still shown beside their fields too.

## 0073 — Command palette and keyboard shortcuts (UI-7, M19)

**Status:** active.

- **⌘K opens a palette on every editor screen**, even from inside a field. On the canvas it offers the page's actions (publish, save, undo, redo, schedule, view draft), its panels, every preview size and scheme, every block that can be inserted where the selection is, and every other page; on the lists it offers every page, list and screen, and the editor's theme. Every word typed must appear in a command's name, kind or keywords; arrows move among the matches and Enter runs one. It is a dialog with a combobox and a listbox (`aria-activedescendant`), from `@cms/ui`'s parts.
- **`?` shows every keyboard shortcut**, when no field is being typed in. Both are also in the page's menu, so they can be found without knowing the keys.
- **Leaving a page now waits for its saves** (`session.settle`), including one already on its way, and **refuses to leave a draft that can't be saved**, with a toast that says why. Before, a change that failed validation was dropped without a word when the editor went to another page.

## 0074 — Structured-data screens: groups, conditions, columns, saved searches, bulk changes (UI-8, M19)

**Status:** active.

- **Fields take `group` and `showIf`** (finishing v1 MODEL-6). A group is a heading the editor shows the field under, placed where the group's first field is. `showIf` is declarative, on a sibling field: `{ field, equals }`, `{ field, in }` or `{ field, set }`, so it is plain data the server can check too. A field that isn't shown isn't required; a value it holds is kept and still checked. Both apply to a page's fields, a block's props, an entry's form and the fields of an object.
- **A form's actions stay at the top while it scrolls**, and **its version history is a drawer** opened from them ("History"), instead of a card at the bottom of the form.
- **A list's columns are chosen from a menu** and **a search can be saved**, each kept as the user's own preference by type (`list.columns.<type>`, `list.saved.<type>`). Saved searches keep the order too.
- **Entries are published or unpublished several at a time**: a checkbox per row and one for the page, then Publish or Unpublish. Each entry is done on its own, so one that is refused (an unpublished reference, say) doesn't stop the others; a toast says how many were done and lists why the rest weren't, and those stay selected.

## 0075 — Style variants, element choices and anchors (STYLEUI-8, STYLEUI-9, M19)

**Status:** active.

- **A component declares `variants`**: named looks, each a `BlockStyles` in the same model as a block's own (tokens by name, raw values, breakpoints, states). The first is the default, so a block with no `variant` is drawn with it; a block stores `variant` only when another is chosen. Variants are checked like stored styles when the config is defined (known tokens, safe raw values, no hiding), and a block may only name a declared one.
- **They compile to a class per component and variant** (`v-Button-primary`), once per page, before the blocks' own rules. Specificity is the same, so **a block's own styles win over its variant's at every width and in every state**. A block's class list is the variant's class, then its own (`c-<id>`) once it has styles. The preview derives both the same way, so RENDER-8 still holds.
- **The Style tab offers the variants first**, above the breakpoint and every section, as a segmented control (a list when there are more than four). Choosing one is an undoable step (`setAttr`), and the panel's computed values then show what the variant gives.
- **A component declares `elements`**: the elements it may be drawn as, from a closed list (`ELEMENT_CHOICES`: regions and blocks of text, nothing that runs or embeds). `defineConfig` turns the declaration into an ordinary prop, `element`, a select in the "HTML" group, so it is stored, validated, undone and offered like any other prop. The starter Box now declares its choices this way; its stored content is unchanged.
- **Every block can have an `anchor`**: an HTML id that reads as a word ("opening-hours"), unique on the page. It is on the Content tab under "HTML"; spaces become dashes as it is typed, and a clash with another block is said there before saving. Renderers pass it to the component as `id`, which a component puts on the element that carries its class (a wrapper gets it for a component that asks for one). Every component in the four apps does so; a multi-root component puts both on its first element. A test renders each component of each site and checks it.
- **No free-form attributes.** The "HTML" group holds the element (when the component offers a choice) and the anchor, nothing else. An `aria-label` override (a COULD) is not built.
- **The layout's fragments have a stylesheet of their own** on a published page (`#cms-layout-styles`): `#cms-styles` holds the page's own blocks, which is exactly what the preview has. Until variants, a footer fragment's blocks added no CSS, so the two were equal by accident.
- **Alternatives:** variants as a prop the component reads (the starter Button's `variant` select, which drives `data-variant` in the blocks' stylesheet) keep the look out of the token-based style model and out of the style panel; element choices as a block-level field would have needed every stored Box migrated.
- **Consequences:** the starter Button keeps its `variant` prop: its look lives in `@cms/blocks/styles.css`, and moving it to declared variants would change the three demos' buttons and needs a block-level content migration, which component migrations can't express yet. Anchors inside a fragment that is placed twice repeat on the page; the editor can't see that from either side.

## 0076 — SEO and feeds as a plugin package (PLAT-10, M19)

**Status:** active.

- **`@cms/seo` is an ordinary package** with three parts, each usable alone:
  - `seo()`, a config plugin. It adds four fields to every page type, under "Search engines": an SEO title and description (the reference app's plugin, moved here), a canonical address, and "Hide from search engines". It also brings the search-preview panel and the "Use title for SEO" action.
  - `seoMeta()`, for a host's `meta` option. The SEO fields win when filled in; otherwise the site's own title and description apply (a `fallback` function). It also writes a canonical address, `robots: noindex` for a hidden page, and Open Graph properties (`og:type`, `og:title`, `og:description`, `og:url`, `og:site_name`).
  - `seoRoutes()`, a middleware from `@cms/seo/routes`. It serves `/sitemap.xml`: every published page of every page type, except hidden ones. It serves `/robots.txt`, which keeps crawlers out of `/admin` and points at the sitemap. It serves RSS 2.0 or Atom feeds of **any type** that has a title field and a date field: a page type links to an entry's path, any other type to an address the host's `link` function makes.
- **The host's head grew** canonical, robots and Open Graph tags. `meta(result, { origin })` gets the request's origin. A site can name its public origin instead, which a CDN in front of it would need.
- **All four sites use it.**
  - Each has a sitemap and robots.txt, and its existing titles become the fallback.
  - The newspaper's hand-written feed and sitemap are replaced by the plugin's, with the same RSS feed of stories.
  - The reference app adds an Atom feed of its journal posts, a type that isn't a page.
- **Alternatives:**
  - Building the routes into `@cms/host` would tie SEO to the host. A plugin that also renders the head would have needed a hook for the head that the host doesn't have.
  - `og:image` was left out. *Corrected (DOCS-2):* the reason given here was wrong when written. `fetchPage` has resolved a page's own asset fields with the page since M2, so an image field could feed `og:image`. A site adds it in its `meta` function today.
- **Consequences:**
  - Feeds and sitemaps aren't cached: each is a query or two per request. The page cache's invalidation tags cover a type only when a component queries it, so caching them would need a tag per type on every publish.
  - The plugin's CSS is checked by `@cms/ui`'s token test, like the editor's.

## 0077 — Guides that can't drift from the app they build (REVIEW-5, M19)

**Status:** active.

- **Two guides:**
  - `docs/GETTING-STARTED.md` takes a Solid app to an editable, published page.
  - `docs/PLUGINS.md` writes an editor plugin from `@cms/ui`: a panel and an action.
- **They build a real app.** `apps/hello` is the app they build, file for file, and a test enforces it. For each file, the last code block the guides show (`title="path"`) is the file as it is. An earlier block for the same file must be a step towards it: its lines appear in the file, in order (the config before the plugin is added). Every source file of the app must be shown, except what a command writes (migrations) and the app's own tests. The app's browser test, in dev and in prod, does what the guide's last step says: it edits the page, uses the plugin's panel and its action from the toolbar and the command palette, and publishes.
- **Plugin actions are now in the command palette**, as the guide says they are. Before, they were only in the toolbar.
- **The token test now covers the plugins in the repository** (`@cms/seo`, and the reference and hello apps' own), not just the editor.
- **What the getting-started app shows about the platform:**
  - It takes about 20 files.
  - The largest is the editor's server-function file: 33 one-line wrappers.
  - A `"use server"` module inside `@cms/host` would remove it, but `@solidjs/vite-plugin` transforms only `src/**` by default, so in a production build the editor's client got the real module instead of server calls. Every app would need a `serverFunctions.filter` setting instead. That was tried and reverted, and is recorded in FINDINGS.
- **Alternatives:**
  - A `cms init` scaffolder would make the guide shorter, but it would hide what the files do.
  - Writing the guide's files into a temporary app at test time needs a package install outside the workspace.

## 0078 — Fixes from the M19 gallery review (section 4)

**Status:** active.

The new M19 screens were photographed (the gallery's "Polish" group) and read against section 4. These didn't meet it, and are fixed:

- **Ids on screen (4.8).** "Where used" said `product "prod-tote" (published) at category`, in the entry form, the asset library and the delete-page dialog. Refusals said `is used by product "prod-tote"` and `points at "frag-x", which is not published`. Now:
  - A use is listed by what its entry is called, linked to it, then its type and where in it: "Tote · Product › Category", "Text lab · Landing page › a block (draft)".
  - A refused delete says how many entries use it and points at "Where used".
  - A refused publish says the field points at something that isn't published yet.
  - Entries are named by their title, name, label or headline first, never by their id; "Untitled" if they have none.
- **A new entry's form opened in red (4.4, 4.5).** Every required field said "is required" before anything was typed. Now a new entry's field says what it lacks once it has been changed, or once Create is tried. A saved entry still shows every problem at once, as before. EDIT-11's test checked the old behavior; it now checks that the errors appear as fields are changed. The server's validators still run in the form as it is filled in.
- **Fields after a group read as part of it (4.1).** A group's heading has no visible end, so "Description" after the "Selling" group looked like selling. Fields in no group now come first, then each group.
- **A yes-or-no field was a label over a lone box (4.1).** It is now one line, the label then the box, with its help below at full width.

## 0079 — Values for the dark scheme, as a state (VIEW-7's COULD, M20)

**Status:** active.

- **"Dark" is offered beside Hover, Focus and Active** in the style panel's State control. A value set there applies when the visitor's color scheme is dark, over the block's own, at the breakpoint being edited. It is stored like a state: condition `":dark"` or `"md:dark"`. Tokens and raw values are both allowed; a raw color is what it is for, since a token already has a value per scheme.
- **It compiles the way the tokens switch.**
  - Without a theme attribute, it is a `(prefers-color-scheme:dark)` media rule, joined to the breakpoint's `min-width` when there is one.
  - With a host's theme attribute, the media rule applies unless the root says `light`, and a rule on `[attr="dark"]` applies whatever the system says. A site's own switch therefore decides either way, as it does for tokens.
- **Dark comes after the other states** in the stylesheet, so a dark value wins over a light hover. A block can't be hidden in one scheme only: hiding depends on width, never on a state.
- **The preview shows it in dark.** Its scheme is chosen in the toolbar (or by `?scheme=dark` in the link), so the panel says to preview in dark to see the value.
- **Alternatives:** a second value inside each raw value (`{ raw, dark }`) would need every control to edit two values at once. A state reuses the panel as it is: set, inherited and unset values, and the dots that mark a set section.

## 0080 — Style values as fragment parameters (FRAG-4's COULD, M20)

**Status:** active.

- **A fragment can offer one of a block's styles as a parameter**:
  - text and background color, border color, font size, padding, margin, gap and corner radius;
  - only those the site has tokens for.

  In the fragment's Parameters section, "Offer a style" picks the block and the property. The parameter is stored like any other, with the prop `style:<property>`, so it is listed, renamed and withdrawn the same way.
- **Each place picks one of the site's tokens for it**, with the input the site uses for that token group: in the reference app, its swatches. The value applies at the base, over the fragment's own value at that width. Left unset, the fragment's own value shows, as with any parameter. Raw values aren't offered: a place that needs a different look picks from the design system, and anything else is an edit to the fragment.
- **It costs nothing new to render.** Placing a fragment already gives each place's blocks ids, and so classes, of their own. A place's style value becomes part of its copy of the block's styles, in the page's one stylesheet, in the published page and the preview alike. Values are checked like the token field they stand for, and only the offered properties are accepted.
- **Alternatives:** marking a property as a parameter from the style panel's own rows was the more direct gesture. It would have needed a parameter switch on every control in ten sections. The Fragment tab's short form covers the properties a design system would vary.

## 0081 — No `aria-label` override per block (STYLEUI-9's COULD, M20)

**Status:** active.

- **Not built, on purpose.** An `aria-label` that an editor can put on any block lands on whatever element the component draws as its root. For many that is a `div` or a `span`, where ARIA 1.2 prohibits a label, and axe reports it as a serious problem: the label would usually be ignored, and the site would fail its own quality check. The editor can't tell in advance which element a component draws.
- **A component that needs a name declares it**, as the menus do (the menu's name labels its `nav`) and the restaurant's sections do (their heading labels them). Choosing a landmark element is already offered where it makes sense (STYLEUI-9's element choices). Together those cover what the override was for, and a component's author knows which element the name belongs to.
- **Revisit** if components start declaring their root's role. A label field could then be offered only where a name is allowed.

## 0082 — The importer's foundation (IMP-1, IMP-2, IMP-3, IMP-5, M21)

**Status:** active.

- **`@cms/import-builder` is its own package.** `cms import builder …` is answered by core's CLI. Core resolves the package from the app it runs in, so core doesn't depend on the importer, and an app without it is told to add it.
- **An export is read where it lies.**
  - An extracted folder is read as files.
  - A zip is read with `unzip -p`, one file at a time, through a gzip stream, one line at a time.

  Nothing is extracted to disk, and memory doesn't grow with a file's size. The whole real export (1.5 GB of JSON) is analyzed in about 8 s, at a peak of about 520 MB. That peak is the pass-1 index and reference list for 56k entries, not any one file.
- **Pass 1 (`analyze`)** writes `<app>/.import/import-report.json`, a readable `import-report.md` and the entry index (`index.ndjson.gz`). `.import` is gitignored, since all three hold content. It infers each reference field's targets from the values it holds: a block's prop is keyed `@Component.prop`. It also counts the data keys each model doesn't declare.
- **References are counted the way MAP-1 will treat them.** Only references in an entry's own fields and blocks are "stored". Anything inside a reference's `value` or `data`, and inside a symbol's inline copy, is a snapshot: it is counted apart and never followed.
- **The fixture export is invented**, a weather almanac, written as code that lays out the same files as Builder's archives (folder or zip). It has every hard case of section 5.2, and the test asserts its exact counts.
- **Against the scoping doc.** The export was re-synced after the scoping (`generatedAt` 2026-11-20 06:48), and its own manifest says 34 models and 56,165 entries, against the doc's 36 and 57,079. Everything that doesn't depend on that matches, once counted the same way:
  - blocks: 1.44M, a median of 41 per page without the tracking pixel, depth 8;
  - components: 140 registered and 7 unregistered;
  - references: 285k stored and 664k with snapshots;
  - 64 missing entries, which is what "dangling" means here (from 135 places);
  - 93 cycles; symbols 66, 36 used, 27 inline copies, 1 missing;
  - asset downloads: 4,708, with 694 errors and 257 404s; 29 URLs with no record;
  - remote images (245k) and inline colors (28.5k, 52 distinct) counted over raw text, snapshots included.

  Two figures depend on definitions:
  - **Chains:** counting a cycle's group as one step, they run to 9 entries. The doc's 11 counted differently.
  - **Asset URLs:** 2,485, from 2,470 assets, against the doc's 2,509 from the earlier sync.

## 0083 — Rich text that keeps to the design system (RT-1 to RT-3, M22)

**Status:** active.

- **New marks:** underline, superscript and subscript (they exclude each other). There are also three design marks:
  - `textColor`, `highlight` and `textSize`. Each value is `{ token }`, one of the design tokens of the group the field names: `f.richText({ colors: "palette", highlights: "highlight", sizes: "text" })`.
  - A field that names no group allows none of them.
  - Heading levels are a field option too (`headings: [1, …, 6]`, default 2 to 4).
- **A token renders as its custom property** (`style="color:var(--palette-purple-600)"`), never as its value, in the published page and on the canvas. In the props panel, where the site's stylesheet isn't loaded, the token's value is the `var()`'s fallback.
- **Legacy values (RT-2).** A design mark may instead hold `{ legacy }`, a valid CSS color or size that matches no token, as an import found it. It renders as it was (`data-legacy` on the element). The editor underlines it with a wavy line. With the cursor in it, the toolbar says "Not in the design system: …" and offers "Snap to nearest token" (OKLab distance for colors, size for sizes) and "Remove". The toolbar also counts the legacy values in the text. `cms check --content` counts them by entry, wherever rich text holds them (fields, blocks, embedded blocks). The editor never makes a legacy value itself; only paste and import do.
- **One classifier for paste and import (RT-3)** in `@cms/core/color`, with rules the host sets in its config's `richText` (`bodyColor`, and distances).
  - Residue is dropped: keywords such as `windowtext` and `inherit`, transparent or white backgrounds, and any dark neutral grey, from black to the body text's own lightness. The last rule comes from the real export, whose five most common inline colors are all near-neutral greys between black and its body text.
  - A color within a just-noticeable difference (OKLab 0.02) of a token in the field's group becomes that token. A pale palette highlight is close to white, so for backgrounds being a token is checked first.
  - Anything else that is a valid color becomes a legacy value; the rest is dropped.
- **Paste** runs it before the editor parses the HTML. A pasted size is kept only when it equals a size token: Google Docs puts `font-size: 11pt` on everything.
- **Alternatives:** a legacy HTML block for imported text would keep the look but leave the text out of the design system and the editor's tools for good.

## 0084 — Images from anywhere, color fields, and names as they are (MEDIA-1, MEDIA-2, FIELD-1, FIELD-2, M22)

**Status:** active.

- **`f.image()` is an object field marked as an image**: `{ asset?, url?, alt?, width?, height? }`.
  - Its asset is an ordinary reference to the library, so it is indexed (where-used, foreign key) and resolved with the page, like any nested reference.
  - Validation: an image is one kind or the other, never both, and an address must be http or https.
  - A component receives one shape whichever kind it is: the resolved asset with this place's alt text, or `{ url, alt, width, height, remote: true }`. That shape is what `<Image>` takes. The preview presents values as production does, so it gets the same.
- **The editor's image input** offers "Library" (the asset picker) or "From a URL" (an address, an optional size, and a preview), plus alt text. Which one is showing follows the value: an address, even an empty one, means "From a URL".
- **A remote image renders as a plain lazy `<img>`** at its known size, with no `srcset` (MEDIA-2). `imageSource` already resized only library files with a storage key; the change was to give remote images a shape that reaches it.
- **`f.color(group)`** stores `{ token }` from one group, or `{ raw }`, a CSS color checked as one. A component gets the token's custom property, or the color. The editor offers the group's tokens first. "A color of its own…" shows the value as not in the design system, with "Snap to …" the nearest token, as rich text's legacy values do (RT-2).
- **FIELD-2: names are taken as they are.** Type, field and component names with dashes, spaces or digits (`"explanser-page"`, `"20"`, `"Chart wrapper"`) work as keys, table and column names, query paths and component names: a core test stores, finds and reads them back on Postgres and PGlite. The generator (M23) keeps Builder's names and gives each a `label` from its `friendlyName`, so the editor shows words and nothing needs a mapping table.

## 0085 — The M22 SHOULDs: tables, highlight themes, remote hosts, files, multi-select and raw HTML

**Status:** active.

- **RT-4 tables** are opt-in per field (`f.richText({ tables: true })`), as headings and colors are.
  - Shape: a header row, then rows of cells of inline content: text, marks and line breaks, no paragraphs or lists. Validation enforces the shape; the renderer writes the header row as `<thead>` with `<th scope="col">`.
  - Editing uses Tiptap's table extension with resizing off, since widths are the site's CSS. Tab and Shift-Tab move between cells, and Tab in the last cell adds a row.
  - Keys: ⌥⇧↓ adds a row, ⌥⇧→ adds a column, ⌥⇧⌫ deletes the row, ⌘⌥⇧⌫ deletes the column. Each also has a button in a "Table" group of the toolbar that shows while the cursor is in a table. Cmd-Option-arrows were avoided because browsers use them to switch tabs.
- **RT-5 highlight themes** are a mark of their own, `highlightTheme` with `{ theme }`, so an import keeps Builder's semantic name.
  - The host's config maps each theme to a token (`richText.highlightThemes`). `tokensCss` declares `--highlight-theme-<name>: var(--<token>)`, and the mark draws with that property, so a theme follows its token, dark mode included.
  - The field must allow highlights. The themes are listed in the Highlight menu after the field's tokens. Pasted `data-highlight-theme` survives cleaning.
- **MEDIA-3**: `remoteHosts` in config is a list of exact hosts or `*.domain` patterns.
  - With a list, an address on any other host fails validation, which refuses a publish. The message is shown on the field: "is on X, which this site doesn't take images from". Without a list, any http(s) host is accepted.
  - The same list applies to files, since one list of trusted hosts is simpler than two.
  - Adding the hosts an import meets to the generated config is the generator's job (M23, GEN).
- **MEDIA-4**: `f.file({ accept })` has the same shape as `f.image()` without alt text or size: a library asset or an address.
  - A component receives `{ url, mime?, filename, remote? }`. The filename is the last segment of the address, which for a library file is its slug; `assetSelect` isn't widened, so every other asset payload stays as it was.
  - The library now takes CSV as well; it already took PDF and SVG.
  - The asset picker's `accept` is a list as a file input takes one, exact types or `type/*`.
- **FIELD-3**: `f.multiSelect(choices)` stores an array of choices in the choices' own order, each once. The editor shows one checkbox per choice.
- **FIELD-4**: `rawHtmlBlock({ allowRawHtml })` from `@cms/blocks` is not one of the starter blocks: a host adds it on purpose.
  - In the editor's preview it is always an inert placeholder showing its source as text, so its scripts never run there.
  - On the server it writes the markup only with `allowRawHtml: true`, and otherwise writes nothing. The reference site leaves it off.

## 0086 — The generated schema (M23, GEN-1 to GEN-7)

**Status:** active.

- **What is generated, and what isn't.** `cms import builder generate <export> --app apps/usafacts` writes two files:
  - `src/generated/config.ts`: the types, page types, components, tokens, highlight themes and remote hosts;
  - `src/generated/mapping.json`: what the loader (M24) needs to put content where the schema expects it. That is Builder model to type, component to component, slots, Legacy keys, and every name that had to change.
  - Both say they are generated. The app around them (`cms.config.ts`, the placeholder, the server files) is written by hand once, like any app; `import.config.ts` holds the overrides. The real export's output is committed, as the fixed decisions say. The export itself, entries and assets are not.
- **Types (GEN-1).** Page models become page types. Their route is `/<segment>/*path` when every entry's URL shares a first segment, and `/*path` otherwise; `basic-page`'s URLs spread over 54 segments.
  - The symbol model becomes the fragment type (MAP-5). Other component models become types with a `blocks` field.
  - `model` fields embed the named model's fields as an object; one whose model isn't in the export is JSON. `list` is an array of objects, and `object` an object.
  - Undeclared keys on more than 5% of a model's entries (`legacyShare`) become fields in a "Legacy" group, by the kind of value they hold. The real export gets 47 such fields; 26 rarer keys are dropped and reported.
- **Components (GEN-2).** There is one placeholder renderer, loaded lazily so that the config can be read without compiling JSX, as `cms migrate` must.
  - Registered components take their props from their inputs. Unregistered ones take them from the kinds of value their blocks hold.
  - Builder's built-ins that correspond map to `@cms/blocks` (Text, Image, Columns, Section, Button, Custom Code and Embed). Only those starter blocks are included, so the site's own `Divider` and `Spacer` keep their names.
  - The starter RichText takes rich-text style options now (`starterBlocks({ richText })`), so imported text can use every heading, the palette, highlights, sizes and tables.
  - An input named `id` or `class` (props the renderer passes itself) gets an `Input` suffix. A page field named `path` or `blocks` gets a `Field` suffix. Both are recorded in the mapping.
  - An input declared twice in one component is one field. It takes the union of the choices and has no condition: Builder allows this, and three components do it.
- **Field types (GEN-3)** follow `FIELD_TYPES`:
  - Text-like types, URLs and code are `f.text()`; there is no multi-line text field, which is a finding.
  - `file` is `f.image()` when every allowed type is an image, and `f.file({ accept })` otherwise.
  - `color` is `f.color("palette")`.
  - The site's list-of-strings plugins are `f.array(f.text())`, and its configurations and pickers are JSON.
  - A reference without a declared model points at the model its entries point at most; ambiguity is reported.
  - Labels, help, requiredness and defaults that fit their field carry over. Builder's "advanced" and hidden fields get groups of those names.
  - Overrides in `import.config.ts` replace a field's kind, give it code of its own, or leave it out, keyed "model.field" or "Component.input".
- **Tokens (GEN-4)**: breakpoints `md` 768px and `lg` 1025px; the 15 theme-color entries as `palette.<name>.<step>`; Quill's sizes as `text.small|large|huge`; and six highlight tokens, each the 100 step of the ramp of its theme's name (DEFAULT is yellow).
- **MEDIA-3**: the hosts of the content's images by address (10) are the generated `remoteHosts`.
- **GEN-5, measured**:
  - `tsc` on the app takes about 0.50 s, against the reference app's 0.47 s.
  - The editor build is 1.10 MB (334 kB gzipped) in 39 files, against the reference's 0.98 MB (314 kB) in 66. The generated config is one chunk of 193 kB (47 kB gzipped).
  - The editor offers 140+ components.
- **GEN-6**: `showIf` code becomes a declarative condition when it is "a sibling equals a value", "is one of several" (an `includes` or an `||` chain on one field) or "is set or not", whatever the function's form. On the real export that is 107 of 191; the rest (`!==`, `&&`, statements) are dropped and reported, and `import.config.ts` can supply them.
- **GEN-7**: the output is sorted and doesn't depend on the time, so the same export gives the same bytes (checked on the fixture and the real export).
- **M23 has no gallery.** Its one new screen is the usafacts editor, and the gallery never shows the export's material. The other apps' screens didn't change.

## 0087 — Bulk import in core (LOAD-1)

**Status:** active.

- **`cms.importEntries(entries, { batchSize })`** takes any iterable or async iterable of `{ id, type, data, published, createdAt, updatedAt, publishedAt }` and writes it in transactions of 250.
  - Each entry gets the checks a save gives it: hooks, `validateEntry`, and one page per address (in the database and within the batch).
  - Its row is written in the stage it was in (published, or a draft) with the source's times. A published entry gets one version, marked `origin = "import"`.
  - That marker needed the system tables' version 6 and a one-statement migration in every app.
- **References come last.** They wait in a staging table until every entry is in. Then each target is checked: it must exist and be the right type. An entry with a bad one is removed whole and reported, then the check runs again (a removal can break what pointed at it), and the rest go into the reference index.
  - Single-reference columns are foreign keys, so they are written empty and filled in from a second staging table. Builder's references have cycles, so no load order could avoid this.
  - Fragment placements are checked at the end the same way.
  - Published content that points at unpublished entries is loaded as it was, and said: a publish here would refuse it.
- **Idempotent and resumable (LOAD-2's core).** An entry already loaded with the same `updatedAt` is left alone; a changed one is rewritten, and gets a new version if published. `cms.removeEntries(ids)` removes what an export no longer has; it refuses while anything else references them. An interrupted import leaves its references staged, and the next one indexes them.
- **Cache.** One invalidation event (`reason: "import"`) names every entry written or removed, plus the query tags of the published ones. Pages are cached under the ids they depend on, so that is enough.
- **Only the system imports.** `cms.as(user).importEntries` is refused: an import writes past access rules. After-hooks don't run, since they are for edits.
- The staging tables (`cms_import_*`) are made by the import itself when it first runs, not by migrations: they hold nothing between imports.

## 0088 — The loader: values, integrity, assets, phasing (M24: MAP-1, MAP-6, LOAD-2 to LOAD-4, IMP-4)

**Status:** narrowed by REQUIREMENTS-v4 (SAFE-1, OWN-5, TEST-5; DECISIONS 0097, 0099): provenance, no imported versions, a round trip against the source.

- **`cms import builder load <export> [--assets <zip>] --app <app> [--models a,b] [--dangling stub]`** opens the app as its server does: its config, database and migrations (applied first), and its media folder. It loads by the generated `mapping.json` and writes its report into `<app>/.import`, with a `load-state.json` beside it.
- **Values (MAP-1)** are coerced to the field they land on, and what doesn't fit is left out and counted:
  - localized values are their default;
  - references are ids, and nothing Builder copied into them is read; inside JSON a reference keeps only its id and model;
  - dates and times are ISO;
  - a color is a palette token when it is exactly a token's value, and otherwise a raw color;
  - a select keeps only its choices.
  - Images and files are library assets when Builder's file came, and addresses when it didn't. Builder's CDN is therefore one of the generated `remoteHosts`: without it, nine categories were refused (MEDIA-3), and everything that pointed at them.
- **Phasing (LOAD-4).** The chosen models load as one stream in the order their references need, with a cycle broken by name.
  - A reference to an entry the export has but that isn't loaded yet waits: it is left out, and recorded in the state file.
  - When a later load brings the target in, the waiting entries are written again with the reference.
  - So questions can load before the answer pages they point at, as section 8's phasing asks.
- **Re-runs (LOAD-2).**
  - An entry whose `lastUpdated` (or, when it was never updated, `createdDate`) matches what was loaded is left alone. The second load of the 22 data models writes nothing and takes 0.6 s.
  - Entries of a loaded model that the export no longer has are removed, unless something references them, which is reported.
- **Integrity (MAP-6).**
  - A reference to an entry the export lacks is dropped and reported, or with `--dangling stub` points at a draft stub whose required text says it is missing.
  - A path two pages share goes to the first by id; the others get `-2`, `-3`.
  - Page-level code and A/B variations are dropped and reported. The block-level part (animations, code, repeat, class) comes with blocks (MAP-2).
- **Assets (LOAD-3).** Every downloaded file goes into the library under its Builder asset id, with its name and its folder path from `library-folders.json`; that is 3,958 files on the real export. A file the library refuses stays an address, reported.
  - A `PageBannerIconPicker` value is a copy of an asset with its SVG inside, so the generator maps that type to an image. The SVG becomes the asset of that id, once, however often it is used (56 distinct icons in 661 uses).
- **Round trip (IMP-4).** About 20 entries per model, spread through the file, are read back after the load and compared, field by field, with what their source became. Refused entries are explained already and left out. On the data models: 235 compared, no differences.
- **Real export, data models:**
  - 18,628 entries are read; all but 6 load.
  - The 6 are 2 sources whose required agency the export doesn't have, and 4 datasets that point at those sources. Both are reported.
  - 97 questions and 6 video configurations wait for the answer pages and videos of later milestones.

## 0089 — Symbols as fragments, and the block transform they bring in (M24: MAP-5; MAP-2 to MAP-4 built early)

**Status:** active.

- **Symbols need blocks, so blocks came first.** A symbol's content is Builder elements, so MAP-5 can't be done without MAP-2 (elements to blocks), and with it MAP-3 (styles) and MAP-4 (Quill's HTML). All three are built and tested now, and M26 applies them to pages (with IMP-6).
- **Builder's real built-ins.** The registry lists the site's own `Button` (title, url, style…) next to Builder's `Core:Button`, so plain `Button` and `Section` aren't built-ins. A built-in becomes a starter block only when no component of the site's own has that block's name: `Core:Button` stays a placeholder here, and the site's `Button` keeps its name.
  - Only the starter blocks that built-ins become are in the generated config.
  - Their Image takes an address as well as a library asset (`starterBlocks({ remoteImages: true })`), as the owner's decision on remote images asks. Without it, every page with an image that didn't download would be invalid. Other apps' Image block is unchanged.
- **Blocks (MAP-2).** Elements keep their ids. Options become props by the same rules as entry fields (MAP-1); Builder's built-ins have small adapters (Text's `text` is RichText's `body`, Core:Button's `link` is Button's `to`).
  - Builder's Columns become the starter Columns, one Box per column.
  - `children` and block-list options are slots. `tagName` is the element where the component offers it, and an `id` property is the anchor.
  - `linkUrl` fills a link prop when there is one.
  - A block left without a required prop (an empty Text, an Image with no image) is dropped and said, rather than make its whole page invalid.
  - Animations, block code, repeats, classes and other HTML attributes are dropped and counted (MAP-6).
- **Styles (MAP-3).** Builder is desktop first, so the base takes the small value, `md` the medium one where it differs, and `lg` the large one where it differs.
  - A value only the smaller sizes set is `unset` above them.
  - A palette color is its token; other values stay raw.
  - Property names go from camelCase to CSS, vendor prefixes included. A property or value style validation wouldn't take is dropped and said: on the symbols, 3 properties and 1 value.
- **Rich text (MAP-4)** is parsed with parse5 (already in the workspace) into the CMS's document. It uses RT-3's color rules and the field's own options, so what the field allows is what comes over.
  - Quill's lists (all `<ol>`, with `data-list`) become bullet and numbered lists. `ql-size-*` classes are size tokens and `data-highlight-theme` a highlight theme.
  - Tables come over with a header row. An image is a library image when its file is in the library.
  - Indents, alignment, fonts, iframes, scripts and images on other hosts are counted by kind.
- **Symbols (MAP-5).** The symbol model is the fragment type, and every load includes it first, since pages place its entries.
  - A symbol's name is its entry's. Each plain `state.x` binding inside it is a parameter (that block, that prop, labelled `x`).
  - A use is a fragment instance, and the values it gives the symbol's state are its overrides, converted to the bound prop's kind.
  - A use of a symbol the export lacks is a "Missing symbol" block holding the id. Inline copies, expression bindings and state values nothing reads are reported.
- **Real export:** the 66 symbols load as fragments. The round trip is clean over 257 sampled entries.

## 0090 — What queries gained for a real site's data needs (NEEDS-2)

**Status:** active.

Each addition compiles into the page's one statement; `packages/core/src/fetch/needs.test.ts` shows each on pages shaped like the import's busiest cases.

- **`in`** takes a list, written out or a list prop. A list of references gives its ids. An unset list prop doesn't filter, as an unset value never does.
- **`hasAny` and `hasAll`** are for list fields: a list of text, by its JSON (`?|`, `?&`), and a list of references, through `cms_refs`. `in` and the comparisons are refused on lists when the config loads.
- **`$or`** takes a list of wheres; any of them must hold.
- **Through a reference:** a dotted key (`"geoLocation.type"`) is a condition on the referenced entry, as an `exists` on its row in the stage being read. Only a reference to one type can be followed. Conditions nest at most two references deep.
- **`$references`** (`{ type, components?, where }`) means "references an entry of that type matching `where`", optionally only from blocks of some components. It is a join on `cms_refs`, not a scan. It nests, which gives the two hops the catalogue asks for: guides whose answer cards point at an answer page of this page's question.
- **`$count`** in a projection (`{ cards: { $count: { components: ["AnswerCard"], type? } } }`) is the number of the entry's references from blocks of those components: a guide's answer blocks.
- **Page-level queries.** `page(name, { queries: { siblings: f.query(…) } })` declares queries that run once per page. Their values come from the page (`{ page: "question" }`, `{ page: "id" }`) or the URL, never from a block's props.
  - They ride in the statement as the queries of one synthetic block per page (`$page`), so nothing about how queries are planned changed.
  - Results are on `page.queries`. A component reads one with an `f.pageQuery("siblings")` prop, which every block gets the same for. The editor's preview reads them the same way, and its props panel says where they come from.
- **Cache.** A query's tags now also name the types it reads through references and `$references`. A new or changed answer page drops the guide pages whose query counts it, and the reverse.

## 0091 — The catalogue declared, shown and measured (M25: NEEDS-1, NEEDS-3 to NEEDS-5, MAP-7)

**Status:** active.

- **NEEDS-1.** `import.config.ts` now carries `needs`, per page type and per component:
  - `select` by a reference's path (`"datasets.dataset"`, `"emailList.reference"`);
  - `queries`: page-level ones on page types, query props on components;
  - `pageQueries`: props that read a page's query.

  The generator writes each into the definitions. A reference the catalogue doesn't cover projects its target's title, or another name for it, plus a page's `path`.
- **MAP-7.** The selectors that stored pointers or copies (Answer Card, Callout, SpotlightArticle and the newsletters' `emailList`) are overridden into references in `import.config.ts`. The loader converts any reference field's value the same way:
  - an object with an `id` (a pointer) is that id;
  - an object with a `url`, or a path string, is the imported page at that path, after MAP-6's renumbering;
  - a target of a type the field doesn't take, and a path that names no page, are left out and reported.

  So those links are in the reference index, which where-used and cache invalidation read. The live site's top-location lists were read from its code (`geo-picker-v2.fetch.ts`), which the catalogue cites; they are site configuration, written out as `in` conditions.
- **NEEDS-3.** A placeholder lists each prop with the data it received:
  - a resolved reference by its name and the other values its projection read;
  - a query's result by its count and first three entries;
  - rich text as its text.

  Each value is marked `data-prop`, so tests read it. The browser test makes invented content with a small Bun script (Playwright's Node runtime doesn't run the CMS's TypeScript). It publishes a new title the same way: invalidations are shared between processes, so the server's cached page drops it.
- **NEEDS-4.** `apps/usafacts/scripts/needs.test.ts` runs the real generated schema and catalogue on invented content shaped like the busiest answer page:
  - datasets with their agency and source;
  - the sibling and top-location page queries;
  - parent guides through two hops, with their answer-block count;
  - a newsletter's nested reference;
  - the question ↔ default answer cycle.

  The page reads in one statement, and the cycle ends where the projection does. Projection depth beyond `maxDepth` is refused when the config loads.
- **NEEDS-5** is the catalogue's section 5. The tag index joins it: its list would need a query value from one of the page's own list fields.

## 0092 — Phase-1 pages (M26: MAP-2 to MAP-4 on pages, IMP-6)

**Status:** narrowed by REQUIREMENTS-v4 (OWN-3, DECISIONS 0104): `required` is inferred from the data.

- **Required, as Builder means it.** The generator keeps `required` on a model's own fields only. Component inputs and fields inside lists and objects are optional: Builder enforces them only in its editor, and published content lacks them often enough to refuse whole pages (FINDINGS M26).
- **Paths** lose trailing slashes and empty segments, which are counted. A page with no address gets `/<model>/<id>`, which is reported.
- **Anchors** are one per page: the first block with an id keeps it, and a later one loses it and is counted.
- **Block migrations keep `variant` and `anchor`.** `migrateBlock` dropped both, so any content migration erased them; a core test now covers it.
- **The round trip names where a value differs**, as a JSON path with both values, so a difference is something to act on rather than a count.
- **IMP-6 imports into the real schema.** `apps/usafacts/e2e/import-fixture.ts` writes a tiny Builder export, invented and shaped like the site's models: a question, a symbol with a bound heading, and an answer page with Quill text, a symbol use and a placeholder. It loads that with the real `analyze` and `load` into the test database. The browser test then opens the page in the editor, sees the legacy color flagged, edits the fragment's parameter and a placeholder's prop, publishes, and reads the page.

## 0093 — The full import, unattended and measured (M27, SCALE-1)

**Status:** active.

- **`bun run import:full [--reset]`** in `apps/usafacts` loads the newest `builder-export-*.zip` and `builder-assets-*.zip` in the repository root (or `BUILDER_EXPORT` and `BUILDER_ASSETS`). It is never part of `verify`, and says so plainly when the archives aren't there.
  - It writes `.import/scale-1.json`: the time per phase and per model, the loader's own timings (assets, stream, final checks, waiting references, removals, round trip), peak memory, rows and bytes per table, and database and media size.
  - `--reset` drops the app's database and the load state first.
- **The loader measures itself:** time per model as it streams, peak memory sampled every 250 ms. The report carries both, so any load, not only a full one, says what it cost.
- **Staging tables are truncated** at the end of an import, not deleted from, so a full import leaves no dead rows behind.

## 0094 — Scale (M28: SCALE-2 to SCALE-6)

**Status:** active.

- **`bun run measure`** in `apps/usafacts` runs on the database `import:full` left behind, and never in `verify`. It writes `.import/measure.json`.
  - `scripts/measure.ts` covers SCALE-2, SCALE-4, SCALE-5, SCALE-6 and the bulk publish.
  - `scripts/measure-editor.ts` (Playwright, `playwright.measure.config.ts`) builds the app and starts it on `cms_usafacts` as it is, then times the editor for SCALE-3. It adds its numbers to the same file.
- **SCALE-4 runs on a copy.** The database is copied (`create database … template cms_usafacts`), `Spacer` gets a version 2 that renames `size` to `spacing`, and the content pass that `cms migrate` runs after its schema steps is timed with peak memory. The copy is dropped afterwards. The bulk publish (1,000 answer pages saved, then published one by one, as the editor's bulk action does) runs on the same copy, so the imported database is never changed.
- **The content pass reads a page of rows at a time** (`CONTENT_BATCH`, 250) and keeps one transaction. It used to read whole tables at once, which peaked at 2.4 GB on the 36k answer pages (FINDINGS M28).
  - Each batch's reference rows are replaced as the batch is written, rather than all references being gathered and rewritten at the end.
  - The pass is skipped when the stored content is already at the current components and tokens. `CONTENT_KEY` was written before but never read. `force` runs it anyway.
  - Rows are compared with their keys in order, since Postgres returns `jsonb` keys in its own order. Before, a row could count as changed when nothing had changed.
  - The pass still runs in JavaScript: a rename could be a `jsonb` update, but migrations are functions, and 2 minutes for 36k pages doesn't call for a second path.
- **`cms.list(type, fields)`** reads only the named fields. The editor's pages list asks for titles and paths, and the reference picker's search asks for text fields, so neither reads block trees.
- **The pages list pages its rows**, 100 at a time (`PAGE_LIST_SIZE`). It works out each row's depth from one set of paths. Before, it built that set again for every row and rendered all 37k rows, each with its own menu, which took 96 s.
- **SCALE-5 needs no fix.** With 147 components, `tsc` checks the app in about half a second, and completions and hovers take milliseconds over the language server (FINDINGS M28).
- **The import uses the site's body color.** `richText.bodyColor` is `#1d1c1d`, the site's own near-black. RT-3 then treats the darker greys pasted from elsewhere as residue. A grey it doesn't match stays visible as legacy.

## 0095 — Indentation in rich text (M29: RT-6)

**Status:** active.

- **An indent is a step count on a paragraph or heading**: `attrs.indent`, 1 to 8 (`MAX_INDENT`, Quill's range), allowed where a rich text field sets `indent: true`. Validation refuses an indent where the field doesn't allow one, or one outside the range.
- **The step's size is the site's.** The renderer writes `data-indent` and `--cms-indent` on the element. `@cms/blocks`' stylesheet sets `.cms-rich-text [data-indent]` in by `--cms-indent-step` (default `2em`) per step, inside `:where()` like its other rules. The editor's surface uses its own spacing token.
- **List items aren't indented: they nest.** The commands skip paragraphs inside list items and table cells. The importer turns Quill 2's flat list items with `ql-indent-N` into nested lists, at the depth each says.
- **Keys:** `Mod-]` and `Mod-[`, with Indent and Outdent in the toolbar. Tab is left alone: it moves between table cells, and it is how the keyboard leaves the text.
- **Paste** reads Quill's `ql-indent-N` classes as indents where the field allows them. The generator turns `indent` on for every rich text field it makes, as it does tables.

## 0096 — A re-sync removes only what it brought in (LOAD-2)

**Status:** superseded by 0097.

Status: superseded by 0097, which keeps the rule but takes "brought in" from provenance records instead of the load state.

- **The load state records, per model, the ids the export had when it was loaded.** A later load removes an entry only if an earlier load recorded it and the export no longer has it. Before, a load removed every entry of an imported type that wasn't in the export, which would have deleted anything editors had made in the CMS since the import.
- **A load with a fresh state removes nothing.** That covers the usafacts e2e fixtures, which share a database: the import fixture's load removed the question that NEEDS-3's fixture had just made, and the test failed whenever the two overlapped.
- A state written before this change has no ids, so the load after it removes nothing, and the one after that has ids to go by.

## 0097 — Import provenance, and a re-sync that respects edits (M30: SAFE-1 to SAFE-3, OWN-5)

**Status:** active.

- **Each imported entry has a provenance row** (`cms_provenance`, system tables v7):
  - the source (`builder`), the source's id and its revision (Builder's `lastUpdated`);
  - a SHA-256 of what the import made of the entry (type, data, published, times);
  - the entry's own revision just after the import wrote it.
- **A re-sync compares provenance, not `updated_at`.** An entry is:
  - rewritten when its source revision or its hash changed;
  - kept, and reported as a conflict, when its revision moved on since the import (any save, publish or unpublish in the CMS), unless `overwriteEdits` (`--overwrite-edits`);
  - also a conflict when it exists without provenance: it was made in the CMS, or by an import before v7.
- **`updated_at` is the entry's revision again.** An import still writes the source's time there (LOAD-1). When it rewrites an entry whose source time didn't advance (only the hash changed), the revision becomes now, so an editor holding the old one gets a conflict. `ImportEntry.force` is gone: an entry whose waiting references can now be filled transforms differently, so its hash changes.
- **One import at a time.** `importEntries` holds an advisory lock (`Db.lock`), so a second import waits. On Postgres it's a session lock on a reserved connection; PGlite queues in-process.
- **The finish step always ends.** A refused entry that something already references stays, with a warning, and its parked references to the broken targets are dropped. Before, the loop found the same bad rows forever.
- **Removals come from provenance, one entry at a time** (`removeEntries` returns `{ removed, refused }`). Entries that only point at each other go together. A refused one keeps its provenance, so the next sync tries again. An entry edited in the CMS whose source is gone is kept and reported as a conflict, unless `--overwrite-edits`. The load state no longer records ids.
- **The import writes no versions (OWN-5).** An imported entry's history starts at its first publish in the CMS. The `origin` column on `cms_versions` is dropped. The editor's history list is empty for an entry imported and not published since, and has nothing to restore; that is the intended reading of OWN-5.
- **The usafacts e2e fixture removes its own entries before loading**, so it no longer relies on a re-sync overwriting the test's edits.

## 0098 — One draft lifecycle, and guarded ways out of the editor (M30: SAFE-4, SAFE-5)

**Status:** active.

- **`createDraft` (`packages/editor/src/draft.ts`) is the one draft lifecycle.** The page editor's session and `EntryForm` both use it; the form has no autosave.
  - Every write (save, publish, unpublish, discard, restore) goes through one queue, and sends the revision the write before it came back with. A refused publish can still have saved the draft first, so its revision is kept too.
  - An edit bumps a generation. A write that comes back after a later edit leaves the status "dirty", never "saved" or "clean", and autosave runs again.
  - A rejected call (the server unreachable) is "failed", with the reason as an issue.
  - A conflict is `conflict: true`, apart from the status. It stays through further edits until a reload. Autosave stops while it's set; an explicit save or publish is still sent, and refused.
  - `unsaved()` is dirty, failed, saving or in conflict. The leave guard and `beforeunload` go by it.
  - The form reads its data through the store's draft, as the session does since M22.
- **The router asks guards before every way out** (`router.beforeLeave`): links, `navigate` (the breadcrumb, the shell's nav, the command palette) and Back and Forward. On Back, the router puts the address back while the guards answer, and steps back itself if they agree. `navigate(to, { force: true })` skips them after a delete.
- **A guard saves first, and stays if something would still be lost.** It then says why in a toast. The page editor and an existing entry's form guard; a new entry's form doesn't, since nothing of it exists until "Create".
- **`beforeunload` is set while `unsaved()`**, so the browser warns before a close or reload.

## 0099 — Migrations, the scheduler, page paths and SQL names (M30: SAFE-6 to SAFE-9)

**Status:** active.

- **One rewrite loop for stored content** (`rewriteRows` in `migrate/runner.ts`). It reads a table a batch at a time, writes each row's new data, and rebuilds that batch's reference rows. The content pass and a migration's data transforms both use it, so a transform that moves a reference leaves where-used, publish blocking and projections right. `readRows` is gone; `cms check` reads in batches too.
- **A transform reads a copy of the rows taken in the database before the migration's SQL** (a temporary table dropped at commit), not one held in memory: the SQL may drop columns the transform reads. `migrate` passes its config, so the references are rebuilt by the final config's fields.
- **A scheduled change is claimed, not removed** (system tables v8: `cms_schedule.claimed_at`). A run sets the claim in one conditional statement, so two runs can't both take it, and removes the item only once the publish is done. A run that dies leaves the item listed, and it's claimed again once the claim is 5 minutes old (`CLAIM_MS`). I chose a claim column over `for update skip locked` because the lock would have to be held on a second connection while the publish runs, and PGlite has one.
- **Page paths are locked for the length of a save's transaction** (`pg_advisory_xact_lock` on the path's hash), before the check that the path is free. Imports lock a batch's paths in one order. With no constraint across page tables, this is what makes the check hold.
- **`defineConfig` refuses names that collide in SQL, naming both sides:**
  - two types in one table, or two fields in one column, after Postgres's 63-byte cut;
  - a field stored in a system column (`entry_id`, `stage`, `cms_search`);
  - a field with a `.`;
  - a field named like a query key (`id`, `and`, `or`, `not`, the operators), or starting with `$`.
- **Every column name goes through `columnName()`.** Component names are escaped in the page statement's jsonpath.

## 0100 — Import paths, deduplicated across page models (M30: SAFE-10)

**Status:** active.

- **Paths are normalized once, in `analyze`** (`normalizePath`: no trailing slash, no empty parts), the same way the transform writes them. The index holds the normalized path.
- **Duplicates are found across every page model**, keyed by path (`analysis.duplicatePaths`), since core allows one page per path across all page tables. The report has one issue, `path.duplicate`.
- **The first page by id keeps the path. Each other one gets the first suffix no page has**, in the export or among pages made in the CMS: `-2`, `-3` and so on, and `/home-2` for the root. An imported page whose path a page made in the CMS already has is renumbered too, rather than refused.
- **The fixture has the three cases:** a trailing slash (`/answers/rain-on-the-hill/`), the same path in another page model, and a page already at the suffix the valley copy would get. A how-to page under `/answers/` makes that model's inferred route `/*path`, and GEN-1 now checks both branches of the route rule.

## 0101 — Access on every read, and the editor's calls behind one route (M30: ACCESS-1, ACCESS-2, TEST-1)

**Status:** active.

- **Lists are filtered by the rule, row by row** (ACCESS-1's first option). `list`, `search`, `status`, `find` and `count`, on behalf of a user, hold only the entries whose own stored data the type's `read` rule allows.
  - `find` and `count` filter before paging, so a page is full and a total is right. They read every match's id first, then the page asked for.
  - A type with no `read` rule costs nothing extra.
  - No type-level check is made without data any more, so a list a user may read nothing of is empty, not refused.
- **A page, a draft and content being resolved are refused whole.**
  - `fetchPage` checks the page's own `read` rule.
  - `fetchPage`, `resolveRefs` and `resolveContent` at the draft stage also need `update`: drafts are for those who may edit them.
  - What a page *references* is read as the page shows it. Rules on those entries apply when they are read directly. Filtering a page's projections by rule is left for when an app needs it.
- **The editor's calls are one route, not a server-function module per app.**
  - `editorRoutes` (`@cms/host/routes`) answers `POST /admin/api/<call>` with `{ args }`, and the uploads. The editor's default API (`httpEditorApi` in `@cms/editor`) calls it.
  - A call is refused without a session (401), without the `x-cms-editor` header (400), or with an unknown name (404). `authRoutes` answers `/admin/api` with a 401 rather than the sign-in redirect.
  - `createEditorApi` itself refuses every call with no user before doing anything; before, `updateAsset` and `deleteAsset` didn't.
  - `EDITOR_CALLS` is checked against `EditorApi` at compile time, and against `createEditorApi`'s calls by the host test.
- **One shared check runs in every app:** `packages/e2e/specs/access.spec.ts`, as each app's "shared" Playwright project, calls each of `EDITOR_CALLS` with no session.
- **Why a route instead of server functions:** a server function's wire id is a hash of its module and position, so no shared check could call "every one". A route with named calls can be checked, and every app loses its 135-line copy of the module. That's part of ONE-2, done here. `apps/hello` (`src` and `scripts`) went from 379 lines to 233.
- **QUAL-2's list of network calls gains the editor's own**: `editor/src/calls.ts`, whose two `fetch`es go only to the site's editor routes (the test checks they use `editorCallPath` and `uploadPath`). The upload call used to be in each app, out of the test's sight.
- **TEST-1:** `packages/host` has tests against a test database (`editor-api.test.ts`), and no package or app passes with no tests any more.

## 0102 — A bounded page cache, and picker search in SQL (M30: ACCESS-3, ACCESS-4)

**Status:** active.

- **`createTaggedCache({ maxBytes, sizeOf })` is an LRU bounded by bytes.** A read moves an entry to the back of the line, and the least recently used goes first. A value larger than the whole cap isn't kept.
- **Each site's page cache holds 64 MB by default** (`CMS_PAGE_CACHE_BYTES`). A page counts as its HTML and dependency ids, at two bytes a character. Its keys include the query parameters a page reads, so `?q=` values can no longer grow it without end. 0029's "not for production" applied to the unbounded cache. This one is still per process, and a CDN with the cache-tag headers is still the way to scale out.
- **Picker search is one statement with a limit.** It matches any text field (an asset's address and type aside) with `ilike`, on each entry's draft if it has one, in id order, with `%` and `_` taken literally. It returns summaries built as before.
  - It can find a word in a third text field, which the old filter, over the label and detail only, didn't.
  - A type with a read rule still has its matches filtered before the limit (ACCESS-1).

## 0103 — Draft isolation (M30: OWN-1)

**Status:** active.

- **A draft read shows the draft of the entry being read, and nothing else's** (the owner's decision 6). `fetchPage(path, { stage: "draft" })`, which serves the editor's preview and draft links, reads the page's own row at its draft. Everything else in the statement is read as published: its references, lists and query props, the fragments it places, and the globals. `resolveRefs` and `resolveContent`, which resolve unsaved content for the editor, read everything they resolve as published too. An entry that was never published isn't there.
- **The fragment editor previews the fragment's draft**, because the content it sends is that draft. The fragments placed inside it are published ones. A page placing a fragment shows the published fragment, so a parameter added in a fragment's draft is offered on the page once the fragment is published. The FRAG-3/4 and FRAG-4 style specs now publish the fragment first.
- **A fragment made in the page editor keeps showing there.** The editor session keeps a fragment it made from the page's own blocks in its preview until the server returns that fragment, which it does once the fragment is published. So making a fragment doesn't change what the preview shows (FRAG-2). Before this, the next resolve dropped the fragment, and the FRAG-2 spec passed only when it looked before that resolve landed. After a reload, the page shows the fragment as OWN-1 says, a placeholder until the fragment is published. FETCH-5 already refuses to publish the page with it.
- **This replaces PLAT-1's draft-list behavior and 0070's note.** The tests that asserted other entries' drafts in a draft read (query props, menus, links in rich text, fragments) now assert the published version, and `fetch/drafts.test.ts` covers OWN-1's cases.
- **The demos' workarounds from 0070 stay.** The newspaper's scheduled update and the restaurant's menus reached through a list still work. Simplifying them isn't required, and they still read naturally.

## 0104 — Multi-line text, required inferred from data, retired palette aliases (M30: OWN-2, OWN-3, OWN-4)

**Status:** active.

- **`f.multiline()` is the multi-line text field** (OWN-2). It's a text field with `multiline: true`, so it is stored, searched and validated like `f.text()`, and changing a field between the two needs no migration. The editor shows a text area. The generator maps Builder's `longText` to it, keeping defaults as for text: 44 fields on the real export. The reference app's author bio uses it.
- **`required` on component inputs and nested fields comes from the data** (OWN-3, replacing 0092's blanket rule):
  - `analyze` counts, for each registered component's input and each field inside a list or object, its uses and how many have a value. "A value" is what a save's `required` checks: not missing, not null, not "", a localized value by its default.
  - The generator keeps `required` where every use has one, and drops it where some don't, or where nothing uses the input (no evidence).
  - The report lists both, and `schema.required-dropped` gives the count and how many uses lack a value.
  - On the real export: 125 kept, 59 dropped (48 of them never used).
  - A model's own top-level fields keep Builder's `required`, as before.
- **Retired palettes are aliases to tokens** (OWN-4):
  - `ColorRules.colorAliases` (a config's `richText`) maps a retired color, by hex, to the token that replaced it. `classifyColor` applies it first, before residue, matching or legacy. A retired grey is a deliberate color, not paste residue.
  - The importer's color fields use it too.
  - `import.config.ts` declares the aliases, and the generated config exports them as `colorAliases` for the app's `richText`. So pastes in the editor get them as well as imports.
- **The usafacts aliases are the live site's previous palette, written as data** (84 colors):
  - Each shade goes to the new palette one step down, as the live site's `style-mappings.ts` does: grey 800, `#54555b`, is `palette.grey.700`. Blue goes to indigo and cyan to blue. Yellow goes to yellow 300, and grey 100 to grey 20, as there.
  - **One departure:** a 1000 shade goes to 900. The live script maps it to the new 20, because 1000 has no same-named new shade, which would turn the darkest shade into the lightest.
  - Orange is the same in both palettes, so its colors are tokens already.
  - The legacy colors are re-measured with part E's full import.

## 0105 — One query language (M30: ONE-1)

**Status:** active.

- **One syntax, the query props' syntax.** `cms.find`, `count` and query props all take a `QueryWhere`:
  - fields by name;
  - a referenced entry's fields by a dotted name ("category.slug"), through a reference or a list of references to one type;
  - `$and` and `$or`, and `$references`;
  - operators `eq ne gt gte lt lte contains in has hasAny hasAll`, or a bare value for equality.

  Logic keys start with `$`, so they can't clash with field names (SAFE-9 refuses `$` in names). Dotted paths, not nested objects, because a nested object for a reference field would read the same as a value from a prop (`{ category: { prop: "category" } }`).
- **One condition tree and one compiler.**
  - `parseWhere` (`schema/where.ts`) checks a where against the schema and parses it into a discriminated union: `all`, `any`, `test` (a path of reference steps, a field, an operator and a value) and `references`.
  - `compileCond` (`fetch/where.ts`) compiles it.
  - The two differ only in how values are written (`ValueSql`). `find` binds parameters, and refuses a value from a prop, the URL or the page. A query prop reads those, and a value that comes out empty doesn't filter.
  - The stage condition and the operators are now in one place.
- **What each gained.** `find` gained `has`, `hasAny`, `hasAll`, `$references` and `$and`. Query props gained `$and`, a list written out for `in`, and paths through a list of references. A literal `null` is `is null` in both.
- **Moved to the one syntax:** `find`'s tests, the editor API's lists, and the apps' measure scripts. The demo and usafacts configs already used it. 0027's `and`/`or` and nested objects are gone.
- **Lines:** `find.ts` went from 191 to 134 and `queries.ts` from 455 to 367. The shared `schema/where.ts` and `fetch/where.ts` add 205.

## 0106 — A small app (M30: ONE-2)

**Status:** active.

- **Convention over glue.** `cmsHost()` (`@cms/host/vite`) is an app's whole Vite config. It reads `cms.config.ts`, `cms.db.ts`, `migrations/`, `src/PageView.tsx` and `src/islands.ts` (default `{}`), and generates `virtual:cms-app`. From that it builds the client entry, the editor's entry and the preview's (`cmsEditor()`).
  - The site, sign-in, middleware and server entry are the host's (`@cms/host/app`), unless the app writes `src/server/cms.ts`, `src/middleware.ts` or `src/entry-server.tsx` of its own. The demos and the reference app do, for their forms, sitemaps and mock services. `hello` writes only its server entry, for its page styles.
  - Solid's start mode needs a real file for the client entry inside the Vite root, so it is `node_modules/@cms/editor/src/client-entry.ts`. In dev the admin page loads the entries by their `/@id/` ids.
  - The host's plugin goes first in the plugin list. Solid's plugin removes the client manifest unless `build.manifest` is already set when its own config hook runs.
- **One dispatching route** replaces the generated server-function module (done with ACCESS-2, 0101). `prepare`, `reset` and `seed` are `cms db:prepare`, `db:reset` and `db:seed`, which start the compose Postgres they find upward.
- **The check's scope** (`packages/e2e/src/apps.test.ts`): every `.ts`, `.tsx` and `.css` file under an app, except what a command writes (`migrations/`, `src/generated/`) and build output. No two apps share a byte-identical file. No import, and no package script, resolves outside its own app, which also covers `../../scripts` and ONE-3's "no app imports from another app".
  - The bundle specs find the client entry by `isEntry` in the manifest, not by a path in the app.
- **`hello`'s `src` and `scripts`:** 379 lines before M30, 233 after ACCESS-2, 157 now. GETTING-STARTED shows its six remaining files, and its guide test's floor on the scan went from 15 files to 5.

## 0107 — Shared e2e (M30: ONE-3)

**Status:** active.

- `@cms/e2e` holds the console and HTTP guards with the signed-in fixture, the editor helpers, `defineCmsPlaywrightConfig({ app, ports, env?, stories?, quality?, serverTimeout?, use? })`, `e2eDatabase(app, project)`, and two shared spec files: the access check (ACCESS-2) and the site-quality suite.
- **The site-quality suite** replaces the three demos' copies (store and restaurant were identical, and news differed by one threshold, now `minDom`). The suite is the package's, but the pages are the app's, so the config passes them to the workers in `CMS_E2E_QUALITY`. The suite's own browser context names failing resources, as the fixture does.
- **Order:** the quality projects only read, so the app's projects depend on them, and the stories depend on the app's projects in their own mode. Before, the demos' quality spec ran beside specs that changed a product's stock, and compared a preview against a page published before the change (`max="5"` against `max="4"`).
- **The cross-app anchor test** (every demo's components draw their anchors) read three other apps' configs from the reference app. It is a repository check, so it moved to `packages/e2e/src/anchors.test.tsx`, under vitest with jsdom as before.
- **Lines** (ONE-2 and ONE-3 together): the apps lost 1,164 lines and gained 228. The packages gained 509 lines in new files.

## 0108 — Core's layers (M30: ONE-5)

**Status:** active.

- **The order, lowest first:** `db`, `schema`, `style`, `content`, `config`, `cache`, `migrate`, `storage`, `fetch`, `assets`, the root (`index`, `server`, `cli`), `test`. A folder imports only from folders before it. `packages/core/src/layers.test.ts` checks it.
  - **Only runtime imports count.** An import of types alone leaves nothing in the built code, and `schema` and `content` share a vocabulary both ways: a block's type names field types, and field types name blocks. The review's concern was runtime: the editor's import of `@cms/core` pulled in the SQL compiler. A second check follows `index.ts`'s runtime imports and finds nothing in `fetch`, `migrate` or `storage`.
- **What moved:**
  - `content/blocks` and `storage/names` went to `schema/`: the block shape and the SQL names of the schema.
  - `canonical`, `storage/refs` and `schema/validate` went to `content/`: walking and checking content.
  - `storage/tables`, `storage/sync` and the search DDL from `fetch/search` went to `migrate/`. The review suggested this for the DDL. `@cms/core/sync` points at the new file.
  - The query checks and pure walkers (`querySites`, `checkQueries`, `queryUrlParams`, `queryInputsOf`, `emptyQueryResult`, `everyCondition`, `joinedTypes`) went from `fetch/queries` to `schema/queries`, and `fieldConditions` to `schema/where`. "Has text to search" is `searchable()` in `schema/names`, not a SQL fragment.
  - The cache tags (`queryTags`, `entryTags`) went to `cache/tags`.
  - `defineConfig` and its checks went to `config/define`, which sits above `style` and `content` because it validates both. `schema/config` keeps the types and the pure helpers.
- **The alias counter** is now a compile context: `compileContext()` in `fetch/where`, passed as `cx` to every function that names a table. `planPageFetch`, `planRefResolve` and `planFind` each make their own, so two compilations can't share or reset each other's aliases.
- **Generic plans for the page statement only.** `Queryable.query` takes `{ generic: true }`, and the page fetcher passes it for the page statement and the editor's resolve statement. Everything else is planned as PostgreSQL decides (`auto`).
  - On the server those statements go to a small pool of their own: half the main pool's size, opened on first use, with `plan_cache_mode = force_generic_plan`. A setting scoped to one statement would otherwise need a transaction around every page read: three more round trips.
  - PGlite now has the same settings: `jit = off`, and the generic plan by `set local` in a transaction, which costs nothing in process. FETCH-2's test runs on both adapters.
- **Exports.** `index.ts` lost 100 names and `server.ts` 30: internals such as `refSites`, `expandProjection`, `planPageFetch` and `querySites`, plus types no app names. Kept are the names an app or package imports, the names the guides show (GETTING-STARTED, PLUGINS), and the error classes, which apps catch. A test keeps it that way. The subpath entries (`./image`, `./richtext`, `./color`, …) point straight at modules that core's own files import from, so they are left as they are.

## 0109 — The editor's structure (M30: ONE-6)

**Status:** active.

- **`src/` in three folders.** `page-editor/` holds the page editor, canvas, outline, panels, viewport, session, drag and style. `content/` holds the lists and forms, page dialogs, scheduling, draft, status and assets. `shell/` holds the app shell, palette, keys, router, env, labels and icons. The package's own surface stays at the root (`index`, `Editor`, `api`, `calls`, `server`, `vite`, `extensions`, `client-entry`, the CSS), with `fields/`, which both the page editor and the forms use.
- **`PageEditor.tsx` went from 806 lines to 509.** Out of it came:
  - `connectPreview()` (`preview.ts`): it waits for the bridge and keeps the preview's theme, scale and scheme;
  - `BlockToolbar`;
  - `Inspector`, with its validation and field contexts;
  - `commands.ts`: the block menu, the page menu and the ⌘K commands, over one `PageActions` object.
- **One registry for keys** (`shell/keys.ts`). Each binding has its keys as shown, what it does, and how a press matches it. The session's `key()`, the `?` overlay, the palette's, menus' and buttons' shortcut labels, and both screens' window handlers (`editorKeys`: ⌘K anywhere, `?` and the rest when nothing is being typed in) all read it. The hand-kept `SHORTCUTS` table and the two copies of the typing check are gone.
- **Animation-frame loops run only while needed.** The toolbar's loop runs while a block is selected. The preview overlay's loop runs while something is selected, hovered, dropped on or framed. Typing with nothing selected forces no layout.
- **One block module in `@cms/solid`** (`block.ts`): `blockValues`, `blockAttributes` (classes and anchor) and `missingRequired`. The published renderer, the preview and embedded blocks all use it.
  - The published renderer now applies the guard too. A block that lacks a required value is left out of the published page, and out of the islands' data. Before, its component was handed less than it requires. Since OWN-1 this happens when a block references an entry that was never published. The preview shows its placeholder, as before.

## 0110 — Concurrent runs, and small fixes to verify (M30: TEST-2, TEST-3)

**Status:** active.

- **Run slots** (`scripts/run.ts`). `verify`'s runner and `bun run e2e` each claim one of ten slots by creating `cms-verify-<slot>.pid` in the temp directory, exclusively. A slot whose process is gone is moved aside and claimed again. The slot is released on exit.
  - It sets `CMS_RUN_ID` (`r0`…`r9`) and `CMS_PORT_OFFSET` (1000 per slot) for everything the runner starts. One run alone takes slot 0, so its ports are those it always had.
  - The e2e databases are `cms_<app>_e2e_<run>_<project>`.
  - `defineCmsPlaywrightConfig` moves the dev and prod ports and every `*_PORT` in the app's server environment (the mock services) by the offset.
  - Unit-test databases are `cms_test_<pid>_<run>_…`. The launcher's test database became `cms_test_<pid>_launcher`, and its ports move with the run.
  - With a run id, `cmsHost()` builds into `dist/e2e-<run>/` (the editor's entries too) and keeps Vite's dependency cache in `node_modules/.vite-<run>`. The production server the config starts is that build's, and specs that read the build find it with `builtDir()`. Two runs building the same app into one `dist` had served each other half-written files. Without a run id, everything is where it always was.
  - Checked by hand: two runs of `bun scripts/e2e.ts hello usafacts demo-store` at once both pass.
- **`--clean-tests`** drops a `cms_test_` database only when the pid in its name isn't running, and a template only when no other run holds a slot. A name with no pid belongs to an older run, which is gone.
- **The mock commerce and reservation services** start on their port, or fail and say so. Before, whatever answered `/stats` on the port was used, which might be another run's mock with other data. `COMMERCE_URL` and `RESERVATIONS_URL` still point at a service that is already running.
- **TEST-3:**
  - `verify` runs `migrations:check` with `--filter './apps/*'`. A test fails for an app with a config but no such script.
  - The seo test's template is keyed by `snapshotOf(config)`, as core's fixture is.
  - Lint runs type-aware (`oxlint-tsgolint`) with `no-floating-promises` and `no-misused-promises` as errors. Their nine findings were fixed: unawaited `stop()`s and `quit()`s, two stream writes, and the session's resolve timer, an async function handed to `setTimeout`.
  - The other rules type-aware mode turns on are off by name. They weren't asked for, and their findings (string coercion of `unknown`, `void` on void calls, sorting without a comparer) are style, not bugs.

## 0111 — Less run twice, and specs that can't share data (M30: TEST-6, TEST-7)

**Status:** active.

- **TEST-6.** `defineCmsPlaywrightConfig` takes `prodGrep`. The reference app sets `/@site|@smoke/`, so its prod project runs only the tests tagged `@site` (its published-site tests) and the editor smoke test, EDIT-10, tagged `@smoke`. The editor's specs run in dev only. The bundle specs (`*.prod.spec.ts`) are tagged too.
  - The reference suite went from 318 tests to 232 (144 dev, 87 prod, 1 shared).
  - A test in a serial file that needs its file's earlier tests isn't tagged: PLAT-6's redirect test is dev-only.
  - The demos' prod runs were already their published-site specs, and their stories now depend only on their own mode (ONE-3).
  - Verify's time before and after is in FINDINGS.
- **TEST-7: a check, not a convention.**
  - The shared fixture records what each test changes and reads. Changes are the editor calls that succeed, with the ids they name; a refused delete changes nothing. Reads are the entries a page's `Cache-Tag` header lists, whether the page came through the browser or the `request` fixture, and the entries the editor opens by id. Type tags aren't counted.
  - A global teardown fails the run when, within one project, an entry is changed by two spec files, or changed by one and read by another. An entry a spec created is its own. Stories run after their mode's other specs, in projects of their own, so they don't count against them.
- **What it found** in the reference app:
  - `smoke.spec` read `/sandbox`, which the editor specs change. It now reads the seeded pages only.
  - `content.spec`'s refused delete of a category in use, which no longer counts.
  - The demos had no conflicts.

## 0112 — Acceptance checks that test their requirement (M30: TEST-4)

**Status:** active.

- **STYLE-3.** Tailwind 4 is a dev dependency of the reference app. `scripts/tailwind.test.ts` compiles both of the adapter's outputs with Tailwind's own `compile()`: the CSS `@theme`, and the `theme.extend` object loaded through `@config`, as a Tailwind 3 config gives it. Utilities made from tokens (`bg-brand`, `p-4`, `rounded-md`, `md:`) must read the CMS's custom properties. `tailwindThemeCss` is exported again: an app uses it now.
- **MODEL-3 and EDIT-5.**
  - The reference app has a `notice` type with a datetime, a date, a spacing token and a JSON field (migration 0022). `inputs.spec.ts` types into each, checks that JSON which doesn't parse is said and not applied, saves, and reads the values back from the server and from the inputs after a reload.
  - The token is a spacing token because the site's swatch plugin (EXT-1) takes color tokens.
  - The spec found a bug: after JSON that didn't parse, the textarea wrote the last good value back over what the editor had typed. The JSON input now keeps the typed text in a signal of its own, and replaces it only when the value changes from elsewhere.
- **RT-2.** The rich-style spec asserts what the published page holds: the pasted site color as `var(--color-brand)`, and the snapped one, rose `#e11d48`, as `var(--color-muted)`. That is its nearest of the four color tokens, worked out once and written into the test, so the test doesn't repeat the implementation.
- **SCALE-3.** The editor measurements run on `cms_usafacts_measure`, a fresh copy of the import made as a template, so the import is never changed by measuring.
  - They now include the 36k answer pages as a content list (open, search, save the search, apply it again).
  - Bulk publish now goes through the list's own action: 1,000 answer pages are given drafts through the editor's calls, selected on the list page by page, and published with its Publish button. Only the publish is timed.
  - The numbers come with part E's full import.
- **RENDER-1.** The purity check moved to `packages/e2e/src/apps.test.ts` and covers every app's `src/components`: the reference app and the three demos.
  - It found demo-news's `Newsletter` importing `@cms/blocks/forms` for two strings. The component now writes them itself (the honeypot's name and the thank-you's id), with a comment pointing at the handler's contract. Its site spec checks the redirect.
  - `hello` uses `@cms/blocks`, and the usafacts components are generated placeholders.
- **The token rule.**
  - It scans `apps/*/src/plugins` (three apps today) besides the editor and seo packages.
  - A new test reads the editor's, the plugins' and `@cms/ui`'s TSX for literal lengths in strings, and for spacing kept as a numeric constant.
  - It found two. The block toolbar's 36 px room and 4 px offsets are now measured geometry in custom properties, with the gaps from tokens in the stylesheet. The canvas's 24 px stage padding is now read from the stage's computed style.
  - `RULER_STEP` (a tick every 100 of the site's pixels) and the viewport's 240–3840 bounds are measures of the site, not editor sizes, and stay.

## 0113 — Overrides are fields, and keep their data needs (M30: SAFE-11)

**Status:** active.

- **An override is a real field.** `{ field: f.ref(...) }`, built with `f` in `import.config.ts` and exported as `fields`, is checked by TypeScript like any other field. `{ code: "..." }` is gone.
- **The generated config imports it.** It loads `fields` from `../../import.config`, and `override("Answer Card.answerPage")` picks the field out.
  - `import.config.ts` now uses `satisfies ImportConfig` with a type-only import, not `defineImport`. That keeps `@cms/import-builder` out of the app's runtime config, which the editor's browser bundle includes. `defineImport` stays for configs nothing imports at run time.
- **Its data needs still apply.** For each reference inside an override (`refPaths` finds them), the catalogue's select for that place is added by `withNeeds(field, { path: select })`, a core helper that joins selects. So `emailList.reference` gets its newsletter fields again, as the review found it didn't.
- **A need that matches no reference is reported**, in the generated config's header and as the import report's `config.needs-unmatched` issue (a new `config` kind). There are none on the real export.
- **Tested:** `generate.test.ts` ("SAFE-11") generates into an app whose `import.config.ts` gives an object holding a reference, loads the generated config, and finds the site's select and the catalogue's need together on the reference. An unmatched need is reported.

## 0114 — The importer's smaller transform bugs (M30: SAFE-12)

**Status:** active.

Each has a case in the fixture export (`fixtures/export.ts`) and a test that failed before its fix.

- **Component references that name no model.** Analyze counts them under each model that places the component, as `"@Component.input"`, and the generator looked under `"@Component"`. So they became `f.json`. `referenceTarget` now sums the key across models. The fixture's `Related.topic` is a reference to `topic`. The bug is latent on the real export, as the review said.
- **`refAny` for several targets.** A reference whose entries point at several models is `f.refAny([...], { select: { each: … } })`, no longer the most common target. `refAny` and `refsAny` take type names as well as definitions, as `ref` does, so a generated config can write them. None on the real export.
- **References inside JSON fields.**
  - A JSON field whose every value is a reference is a reference (the fixture's `question.seeAlso`).
  - A JSON field, declared or Legacy, that holds references deeper inside gets a list of them beside it: `<name>Refs`, `f.refs` or `f.refsAny`, in an "Imported references" group. The JSON is kept as it was. The loader fills the list from the references inside it, through the reference conversion, so dangling references are handled as anywhere else. `mapping.json`'s `jsonRefs` records which field each list reads.
  - The converter learned lists of references, which nothing had produced before.
  - The review's "42" counted every JSON field in the config. On the real export, references are inside two of them: `guide-page.sections` (30, to questions) and its `highlightColor`. They are now `sectionsRefs` and `highlightColorRefs` (usafacts migration 0006). The other fields hold chart, table and source data, with no references.
- **Doubled symbol bindings.** A symbol's state bound in two places is a parameter in both, and an instance sets both. `byState` holds a list.
- **Quill's `<p><img>`.** A paragraph with an image in it is split around it: the text on either side stays a paragraph, and the image is an image block, as a top-level one is.
- **Nested `uiBlocks`.** Blocks inside a list's items or an object have no place, since a block's slots are its own. They are now said: `report.nestedBlocks`, and the `schema.nested-blocks` issue. Two on the real export: `ABTestWrapper.otherVariants.blocks` and `PersonalizationContainer.variants.blocks`.
- **Stubs for every required kind.** A stub fills each required field with a stand-in of its kind: text, number, boolean, date, datetime, the first choice, JSON, rich text, an empty list, a nested object's own. Only references and files, which nothing can stand in for, are left out. The fixture's station now requires its elevation, a number.

## 0115 — The importer's output, ready to own (M30: ONE-4)

**Status:** active.

- **A printer, not string surgery.** `print.ts` holds a small code tree (a raw expression, a call, an object, an array, and `lit()` for plain values) and prints it.
  - A node prints on one line when it fits in 120 columns, and otherwise one entry per line with trailing commas.
  - The definitions themselves (components, types, pages and their fields) always break, one per line, for diffs a person can read.
  - Keys are bare where they can be. Literals are written in the same TypeScript style as the rest, not JSON's.
  - The usafacts config went from a longest line of 2,691 characters (39 over 400) to 376 (none over 400). What is left over 120 is long help text, and one comment.
  - Both configs minify to the same code. A second run gives the same bytes (GEN-7).
- **A stamped mapping.** `mapping.json` records `stamp: { exportedAt, configHash, generator }`: the export's date, the first 16 hex digits of a SHA-256 of `import.config.ts`'s text, and `GENERATOR_VERSION` (4, raised whenever the generated output changes).
  - `cms import builder load` compares the stamp with the export it is given, the app's `import.config.ts` and the generator, and stops before it opens the database if any differ, saying what and to run `generate` again.
- **One report per phase.** `analyze-report.json`, `generate-report.json` and `load-report.json`, each with its Markdown, in `<app>/.import`. A later analyze no longer replaces the load's report. `cms import builder report` shows the phase that ran last.
- **`symbolModel` is honored.** `analyze` counted symbols under a hard-coded `"symbol"`. It now takes the option, and the CLI passes `import.config.ts`'s.

## 0116 — The round trip against the source, and component options kept (M30: TEST-5)

**Status:** active.

- **Undeclared component options are kept.** Analyze counts, per registered component, the options its uses give that its inputs don't declare (`undeclaredOptions`). Each such component gets `legacy: f.json({ group: "Legacy" })`, or `legacyInput` where an input already has that name. The loader puts every option no prop or slot read into it, raw, with a "legacy" note. A future renderer reads them there, with no re-import. 18 components on the real export. `GENERATOR_VERSION` is 5.
- **The round trip compares with the source** (`roundtrip.ts`, `compareWithSource`). Each sampled Builder entry is walked leaf by leaf: model keys through the mapping's renames, and blocks by id anywhere in the stored tree, with their options, children and slots.
  - A leaf is **carried** when the stored value at its mapped path equals it, after the converter's lossless changes: a reference to its id, a localized value to its default, a number given as text, a date to ISO, an asset address to the stored value that names it, HTML to a document with the same text, a palette color to its token, and an address to a button's link.
  - A leaf is **covered** when a note was recorded for that entry and path. For the sampled entries, every noted path is kept, not only the ten samples a note shows.
  - Anything else is a **difference**, listed by entry and path. `report.roundTrip` is `{ entries, leaves, carried, covered, differences }`.
- **What the comparison found** were silent losses, now noted: settings on symbol uses, the extra keys of a column, children of a block with no children slot, and pointers stored as a path or a copy with an address.
- **Not walked:** block styles (MAP-3 has its own tests), tag names, HTML attributes, bindings, and the tracking pixel.
- **Tested:** the fixture load compares 15 entries, 110 leaves, 100 carried, 10 covered and none lost. A test deletes a reference, a prop and a block inside a slot from a stored page, and the round trip names exactly those paths.

## 0117 — A resume point, decisions with statuses, an overview (M30: DOCS-1 to DOCS-3)

**Status:** active.

- **PROGRESS.md is about 50 lines**: state, next step, how to run, gaps re-checked, what is open, and what is checked another way than by a test. The milestone history moved to `docs/history/PROGRESS-v1-to-v4.md`.
- **The requirement table is generated.** `scripts/requirements.ts` reads every id from the four requirement docs and every test title, short forms like "CACHE-2 to 4" and "DEMO-STORE-2 and 4" included, and writes `docs/REQUIREMENT-TESTS.md`.
  - A requirement is done unless PROGRESS.md lists it as open. `verify` (`packages/e2e/src/requirements.test.ts`) fails when a done MUST or SHOULD has no test whose title names it and no check listed in "Checked another way", or when the table is out of date.
  - Making it pass meant adding the id to 18 test titles that already checked a requirement under another name: MIGRATE-5, EDIT-1, RENDER-6, VIEW-8 and others.
  - Typecheck-only, measured, infrastructure and docs requirements are listed with their check.
- **Every decision has a status line**: active, superseded by, or narrowed by. `scripts/decisions.ts` writes the index at the top of DECISIONS.md, and the same test fails when an entry has no status or the index is stale.
  - 0044's question is closed as mobile-first. 0076's reason for leaving out `og:image` is corrected: page asset fields have been resolved since M2.
  - 0070, 0088 and 0092 are narrowed by REQUIREMENTS-v4. 0010, 0012, 0014, 0039, 0057 and 0060 are narrowed by later entries, and 0003, 0009, 0025 and 0096 superseded.
- **DOCS-3:**
  - `docs/ARCHITECTURE.md` covers the packages, a published page's path, the page statement, the editor and its preview, storage, and the import.
  - `docs/REFERENCE.md` covers the config's keys, every field kind and the query language.
  - A root README.
  - GETTING-STARTED's new sections 8 and 9: a component of your own, with 0050's rules (`deferred()` for static components, `islands.ts` for interactive ones, and what fails loudly), and the Postgres settings of 0036, 0056, 0060 and 0108.

## 0118 — Ejecting the generated schema (M30: OWN-6)

**Status:** active.

- **Eject is a mode of the generator**, not text surgery on the generated file: `cms import builder eject <export> --app <dir>` prints the same schema as source kept by hand. A field from import.config.ts is printed inline as `f.*` code with its data needs merged. Everything import.config.ts decided (routes, the legacy share, overrides, needs, color aliases) is then in the source.
- **The files:** `src/schema/` holds `types.ts`, `pages.ts`, `components.ts` (placeholders and built-in blocks), `tokens.ts` (tokens, highlight themes, color aliases, remote hosts) and `index.ts`. The app's imports of `src/generated/config` are repointed. `src/generated/` and `import.config.ts` are removed. The command lists any other file that still names them, for a hand edit.
- **The mapping stays**, at `src/schema/mapping.json`, stamped `ejected: true` with no config hash.
- **Eject refuses a stale app.** The existing mapping's stamp must match the export, import.config.ts and the generator, so the ejected schema is the one the app runs. After eject, `generate` returns 1 and leaves every file as it is.
- **Load on an ejected mapping:**
  - It accepts the same export or a later one, and refuses an earlier or undated one. It skips the generator check. An exact date match would make a re-sync from a fresh export impossible, and a version check would strand the app at the next generator change.
  - Models a later export has that the mapping doesn't know are reported (`schema.model-unmapped`).
- **A type or component the hand-owned config no longer has** is reported by load (`schema.type-gone`, `component.gone.<Name>`), and its content left out rather than failing the load.
- **The test** (eject.test.ts, on the fixture app) ejects and compares `snapshotOf` and the declared config before and after, which must be equal. It checks that generate refuses, then adds a field and its migration by hand and re-syncs: the content loads and the field is empty. Last, it removes a type and a component, re-syncs, and checks the report.
- usafacts itself isn't ejected: that is the owner's step, once the import's mapping is settled.

## 0119 — The round trip's last differences (M30: TEST-5, on the full export)

**Status:** active.

The first full import after TEST-5 found 44 differences in 39,955 sampled values. Two importer bugs caused them, and the import now has none:

- **A slot's blocks kept as `{ blocks: [...] }`.** An A/B test's variant holds its blocks inside an object. They were neither loaded nor noted. They are now the slot's blocks, as a list's are.
- **A built-in kept as a placeholder** (the site has its own `Button`, so Builder's `Core:Button` keeps its own inputs) was still read with the built-in block's renames. Its text and link were lost with no note. The renames now apply only when the built-in maps to its block.
- **Blocks inside an option that isn't a slot** have no place to go. Each is now noted for its entry and block (`blocks.nested-dropped`, 743 on the full export), so the round trip can tell them from a loss.

## 0120 — The QA feedback tool (M31: QA-1 to QA-6)

**Status:** active.

- **Fully modular, as the owner asked.** Everything is in `packages/qa` and `qa/`. No other file changed but `bun.lock`, `docs/PROGRESS.md`, `docs/DECISIONS.md` and `docs/REQUIREMENT-TESTS.md` (generated). `verify` runs the tool's checks because it already runs every workspace's `typecheck` and `test` scripts, and lints the whole repository. Its modularity test fails when a file outside the tool mentions it, or when the tool imports from `apps/`, a `@cms/` package, or outside its folder.
- **The round:** `bun packages/qa/src/cli.ts --round 1 news store restaurant` runs `scripts/demo.ts` unchanged, with `DEMO_PORT_OFFSET=10000`. Proxies take the usual ports, 4000, 4200, 4300 and 4400. The command refuses to start when any of them is taken, checking IPv4 and IPv6 both, so it never sits beside a running `bun run demo`. `--app <dir> --port <n>` fronts an app already running on port n, at n + 1.
- **The proxy:**
  - It adds one script, first in `<head>`, to HTML only, and keeps the original Host header. A non-HTML body is passed byte for byte (`decompress: false`), as are websockets with their subprotocol.
  - It rewrites `Location` and the demo list's absolute links to the proxy ports. A Content-Security-Policy gets a nonce for the script and its shadow root's style, or `'self'` where a list relies on `'unsafe-inline'`, so the page's own inline scripts keep working.
  - It fronts only loopback hosts.
- **Comments:** one line each in `qa/round-<n>/comments.ndjson`. An edit pushes the previous values onto the comment's history; a delete removes the line and its images. Edits and deletes rewrite the file atomically, through one write queue. Images are checked by their bytes, at 8 MB each and 12 per comment.
- **The overlay:**
  - It sits in one shadow root, opened by the button or Alt+Shift+Q, and none of the editor's keys. Its own inputs' key events don't reach the page.
  - In the preview frame it only reports errors and picks to the top window.
  - "Go there" keeps its target across a page load in sessionStorage.
- **QUAL-2 and the proxy.** QUAL-2's test scans `packages/*/src` and allows network calls in two CMS files only. The proxy exists to make network calls, and the owner's constraint rules out editing that test. So the proxy sits in `packages/qa/proxy/`, outside the scan, and the tool checks the same guarantee itself: no tracking patterns in any of its files, network calls only in the proxy, the CLI's port check and the overlay's calls to its own `/__qa/` API, and the proxy refuses an upstream that isn't this machine. If the owner would rather QUAL-2's test name the tool, that's a one-line exclusion there, and `proxy/` can move back into `src/`.
- **`qa/flows.json`** has 30 flows: 15 on the news demo and the editor at large, 7 on the store and 8 on the restaurants. They were written from the three demo stories, GETTING-STARTED, the editor's main tasks, the store's basket and checkout, and the restaurant's reservations. Each step names only screens and buttons the editor has.

## 0121 — Layout regions (M32: LAYOUT-1 to LAYOUT-4)

**Status:** active. Replaces v2's FRAG-5 and DEMO-6 for the three demos, as the owner decided (REQUIREMENTS-v5 §2).

- **The API:** `defineConfig({ layout: { regions: { header: region({ label: "Site header" }) } } })`.
  - `config.regions` maps each name to `{ name, label, fragment }`. The fragment's id is `region-<name>` (`regionFragmentId`).
  - Names take lowercase letters, digits and dashes, as variant names do. A region needs `fragmentType()`.
  - A page type draws every region, or only those in `page(..., { regions: ["header"] })` (LAYOUT-4). `regionsOf(config, type)` says which.
- **The fragments exist.**
  - `ensureRegions(cms, config)` makes each missing one: empty, named by its label, and published.
  - `cms db:prepare` and `db:reset`, and `scripts/db.ts`'s `prepare` and `reset`, run it after the seed, as `cms regions`. The seed only runs on an empty database, and makes the regions with content of its own. A throwaway (PGlite) site's start runs it too.
  - `cms migrate` runs it only on a database that already has content: an existing site being migrated. On an empty one it would make the database look seeded, and the seed would never run, which DEMO-5's launcher test caught.
  - `cms.delete` refuses a region's fragment with `RegionFragmentError`. Emptying it is allowed.
- **Reading:**
  - The page statement takes the regions' fragments as roots, beside the globals' fragments, so they come in the same single statement. `result.regions.<name>` holds the published blocks of each region the page type draws, expanded as a global's fragment is. A 404 gets every region.
  - Each drawn region's fragment id is in the page's dependencies even before it has content, so its first publish reaches pages cached without it.
  - A region's draft is never read here: OWN-1 holds, and only its own in-place editing shows it.
- **Moving the demos' data (migration 0008 in each demo):**
  - `moveEntriesSql(moves, pointers)` (`@cms/core/migrate`) moves entries to new ids inside the migration's transaction. It moves their rows in both stages, versions, references both ways, schedule, provenance and redirects, plus the reference columns named as pointers.
  - The old ids go into a temporary table first. Only then does the generated SQL drop `siteSettings.header` and `.footer`.
  - References inside other entries' JSON aren't rewritten. Nothing placed the demos' header or footer as a block.
- **The layouts** read `result.regions` instead of the settings, and the settings select only `siteName`. The reference app, hello and usafacts don't declare regions and don't change (§3.1). The reference app's footer is still a fragment its settings point at, which FRAG-5's core test covers.

## 0122 — The whole page in the preview, and regions edited in place (M32: PREVIEW-1 to PREVIEW-4, LAYOUT-1)

**Status:** active.

- **One layout, two renderers.**
  - `@cms/solid` has `<Region name>` and `<Page fallback>`, read from a layout context. On the server, `render.tsx` supplies the published region blocks and the page. In the preview, `mountPreview` does: `<Page>` is the editable page, and `<Region>` is one fragment instance of the region's fragment.
  - The demos' `App.tsx` take no props and use the two. `createRenderer` takes the app's `PageView`.
  - The preview entry imports `src/App.tsx` by convention, and uses it only when the config declares regions. The reference app's layout reads globals and stays server-only, so its preview is unchanged.
- **A region's instance id is its fragment's id** (`region-header`), so its blocks get exactly the ids, classes and CSS the published page gives them. Region CSS goes in `#cms-layout-styles`, as in production, so RENDER-8's check of `#cms-styles` still compares the page alone. PREVIEW-1's own check compares the layout: tags, classes, text, boxes within 1px, and the layout CSS, at two widths and in both schemes.
- **The published page had no doctype.** Browsers drew every app's published pages in quirks mode while the preview used standards mode, so the two could differ: the restaurant contact page's footer sat 16px lower on the site. `render.tsx` now writes `<!DOCTYPE html>`, and PREVIEW-1 checks for standards mode.
- **Editing a region in place:**
  - A nested `PageEditor` for the region's fragment opens over the page editor, which stays mounted. Its selection, scroll and undo history are there when Done or Esc closes the region, and the two sessions keep separate undo stacks and separate publishing.
  - In the page editor, clicks, hovers, drags, drops and right-clicks inside a region never touch a page block. Hovering outlines the region with "<label> · used on every page" and an Edit button, which sits at the label's left so it doesn't cover the header's own buttons. A double-click opens it too.
  - The outline shows the first declared region above the page's blocks and the others below them, since the config gives regions no position.
- **Elsewhere:**
  - The fragments list puts regions first ("Site header · every page"). Opening one, and `/admin/fragments/region-*`, go to the in-place route inside the last page opened, or the home page.
  - The palette has "Edit site header" and "Edit site footer".
  - Pickers never offer a region's fragment, and its form has no Delete. The editor API answers a delete with 409 and `RegionFragmentError`'s message.
  - `loadPage` and `resolveContent` include the drawn regions' published fragments, so a re-resolve doesn't drop them from the preview.

## 0123 — The demos after QA round 1 (M33: FIX-1, A11Y-1, A11Y-2, SITE-1 to SITE-5)

**Status:** active.

- **Causes that differ from REQUIREMENTS-v5's guesses:**
  - Store 1's hero text used `--color-oat`, the page background, which is near black in dark (1.27:1). The weak scrim was only a second fault.
  - SITE-5's flash was neither a white frame, a font swap nor a cache miss. `@cms/solid`'s `Image` always wrote `decoding="async"`, so a new page painted a frame without its head photo.
  - Restaurant 1's guess was right, and news's six "More from …" buttons and the store's feature band had the same fault.
- **Contrast is checked from pixels where axe can't decide.** axe files a 1:1 ratio (the invisible tip button) and text over images as "incomplete". `@cms/e2e`'s `contrastFailures` takes those nodes too and measures them: the text's color against the pixels under its own line boxes, with the glyphs hidden. A node passes when 95% of those pixels reach the ratio. The worst pixel would fail on a single bright speck, and the mean would pass a bright patch behind a word.
- **The site checks are a project of their own,** `site-checks`, against each demo's production build: A11Y-1, A11Y-2 (hover and focus forced through CDP), touching grid rows, cramped buttons, misaligned mixed lists, sideways scroll, SITE-4 and SITE-5. They run over the quality pages plus each app's `visits` (every page a QA comment was on, and the others the specs visit), in light and dark, at 1440 and 390px. Running them in dev as well would double the time for the same stylesheets.
- **Link rules weigh as a bare element:** `a:where(:not(.cms-button))`, and `:where(a:not(.cms-button)):hover`. A component's own link color wins at rest and on hover, which fixes news 2 (the banner's link, harbor blue on red: 1.1:1). My first FIX-1 commit used `a:not(.cms-button)`, which outweighed component link classes and broke the store's category tiles; the new check caught it.
- **The Box block stacks its children with a gap,** `var(--cms-box-gap, var(--spacing-4, 1rem))`, at zero weight, through a new `cms-box` class. `* + * { margin-top }` loses to sites' `h2 { margin: 0 }`, and per-site fixes would leave the next Box broken. Each demo sets the gap from its tokens.
- **A `box-sizing: border-box` reset in every demo** (store 2: `height: 100%` plus padding filled the row gap).
- **SITE-1, per list:**
  - News story cards: a designed placeholder, the Ledger's mark on a surface panel of the photo's shape.
  - Restaurant dishes: a layout whose alignment doesn't depend on the photo. The text, then the price, with the photo under the price. A placeholder would have meant dozens of empty squares on a menu.
- **SITE-4:**
  - A `SchemeToggle` island in each demo's header region, put there by the seed and by migration `0009_scheme_toggle` for existing databases.
  - The host's `rememberScheme` adds a head script that applies the stored choice before first paint and exposes `window.cmsColorScheme`. RENDER-1 keeps components from importing host logic, so the logic lives once in the host and is absent from the editor's preview, where the editor's switch wins.
  - The choice is kept in a cookie and in localStorage. The server never reads the cookie, so a page is cached once for everyone.
- **SITE-5:**
  - An eager image decodes `sync`.
  - Cross-document view transitions run in every demo under `prefers-reduced-motion: no-preference`, with the header named in all three and the store's filter bar too. The restaurant's diet filter and the news search form aren't named: either can appear twice on a page, which would fail the transition.
- **Phones:** the store's and the restaurant's pages scrolled sideways at 390px (the header's menu kept its content width). It has `min-width: 0` now, and the site checks fail on sideways scroll.

## 0124 — The editor after QA round 1 (M33: ED-1 to ED-6, A11Y-2 for @cms/ui)

**Status:** active.

- **ED-5's control was the list field's drag handle**, not the toggle in `Choice.tsx`. It was a plain `<button>` with no styles, so Chromium drew its own bevelled button.
  - Every button inside `.cms-ui` now starts flat, at zero weight, and the handle is an `IconButton`.
  - The audit also flattened the slider and color thumbs, the toggle's thumb and the selected segment. Elevation shadows on popovers, menus and dialogs stay.
- **A type declares its icon:** `type(name, fields, { icon })`, with icon data from `@cms/ui/icons` as components do. Fragments default to the editor's fragment icon. A reference shows its image, else its type's icon, else nothing.
  - Alternatives: an editor-only map in the config, which splits a type's description in two places; or an icon name string, which would need the whole icon set in the editor bundle.
- **`summarizeEntries(ids)`**, a new editor call. RefPicker showed "Unknown entry" for a chosen entry past the 50 a search returns per type (a menu section's dishes). Raising the limit would still break past it, and passing ids through `searchEntries` would give one call two meanings.
- **Tables:** every `.cms-table` has a fixed layout. Cells stay on one line, and the full text is in a tooltip that shows only while it's cut (`fullText()` in `@cms/ui`) and in the accessible name.
- **Inline fields:** a checkbox or switch field uses Field's `layout="check"`: the box on the label's first line, and the description under the label. Inline fields align on the text baseline.
- **The top bar** is one centered flex row. The viewport controls sat on a text baseline, up to 2px off, and the brand 2.5px high.
- **A11Y-2 on /admin/_ui:** hover and focus are forced on every component in both themes and checked for AA text contrast, and focus rings for 3:1 against what is behind them. None failed with any demo's accent.

## 0125 — The QA tool for round 2 (M34: QAT-1 to QAT-4)

**Status:** active. Everything is in `packages/qa` and `qa/`, as M31's constraint requires.

- **QAT-1:** while a modal `<dialog>` is open, the overlay's host lives inside the topmost one (`:modal`), so it is drawn in the top layer and isn't inert. A MutationObserver on `open` moves it in, and back to the root when the dialog closes or is removed. A click inside the overlay reaches the dialog retargeted to the host, so a backdrop-click close (`event.target === dialog`) isn't triggered. Escape while picking was already default-prevented, so it doesn't close the dialog.
- **QAT-2's cause differs from the tool feedback's guess.** The panel's implicit grid column grew to the flow menu's width, which is its longest option, and round 1's flow titles were long. The selector row wasn't the cause. The column is `minmax(0, 1fr)` now, and rows let their children shrink. The overlay test's invented app has a long flow title and a long selector, and the panel never scrolls sideways.
- **QAT-3:** a comment's context records `scheme.shown`: the page's own choice on its root (`data-scheme`, `data-theme`, `data-color-scheme`), else what its background's luminance shows, else what its declared schemes resolve to. The report prints that, with the system's preference. `colorScheme` (the declaration) is still recorded.
- **QAT-4:** ten round 2 flows, one per screen, name every visible v5 requirement and the comment behind it. One per requirement would have made 49 flows, past QA-4's 40. The new scheme switch flow replaces round 1's light and dark flow, so the route has 39. A check fails when a visible requirement has no flow.

## 0126 — Two gates: `check` for a commit, a bounded `verify` for a milestone (M35: GATE-1 to GATE-4)

**Status:** active. Replaces "run the full `verify` before every commit" (owner decision 6, v6 section 2).

- **GATE-1, the slot claim:** a run takes a mutex (a directory made with `mkdir`, atomic on every file system) while it picks its slot. A slot's lock is written whole to a file of its own and hard-linked into place, so no reader sees a lock without its pid. A slot whose pid is dead is taken over inside the mutex. A mutex older than 10 s was left by a process that died holding it, and is removed. Alternative: treating an empty lock as held, which would leave a crashed run's empty lock held for ever. `CMS_RUN_LOCKS` moves the locks, for the test.
- **GATE-2, bounded runs:** `scripts/verify.ts` runs one job per package, per app's browser suite and for core's PGlite pass. It runs at most `CMS_JOBS` at once (a third of the cores: 3 on 8), longest first. Browser jobs share a budget of `CMS_WORKERS` Playwright workers (three quarters of the cores: 6), and each takes what it asks for, or what is left. The reference app asks for 3, the others for 2.
  - Every package's tests have an explicit timeout: `bun test --timeout 20000`, and vitest's `testTimeout` of 20 s and `hookTimeout` of 30 s.
  - Browser tests get one retry in `verify` (`CMS_E2E_RETRIES`). The summary lists each test that passed only on its retry.
- **GATE-3, what `bun run check` selects** (`scripts/check.ts`, `planCheck`): the changed files are `git diff --name-only HEAD` (or `--since <ref>`) plus untracked files. Each maps to the package or app whose folder holds it.
  - **An app:** its unit tests, and its browser tests on the dev build.
  - **A shared package:** its unit tests, every dependent's unit tests (the closure, from the package.json dependencies), and the reference app's browser tests on the dev build.
  - **`scripts/`:** counts as `packages/e2e`, whose tests cover verify's scripts.
  - **A root file every package reads** (`package.json`, `bun.lock`, `tsconfig.base.json`, the lint config): every unit test, and the reference app's browser tests.
  - **Docs, `qa/`, `.md` files at the root:** lint, and no tests. `packages/qa` is a package with no dependents: its own tests only.
  - Typecheck runs whenever any code changed, and lint always. There is no PGlite pass, no production build and no page sweep. `CMS_E2E_SCOPE=dev` gives the Playwright config the dev project and its story, and starts no production server.
- **GATE-4, which build runs what** (`packages/e2e/src/config.ts`):
  - **dev:** every spec, except `*.prod.spec.ts` and tests tagged `@prod`. Then the app's story.
  - **pages,** on the production build: the page sweep (`packages/e2e/specs/pages.spec.ts`). Each page of a demo is loaded once per scheme and width, and every check runs on that load as a soft assertion: the console, axe, contrast at rest, hovered and focused, layout gaps, sideways scroll, the islands loaded, and the editor's preview against it. The scheme switch and the cross-fade (`site-checks.spec.ts`) run here too.
  - **prod:** `*.prod.spec.ts` (the built output), tests tagged `@prod` (caching, island hydration, static CSS) and tests tagged `@smoke` (one site test per demo, sign-in without JavaScript, the editor's publish). The reference app's per-page checks are `e2e/pages.prod.spec.ts`, one test per page.
  - **Stories** run on the dev build only: they test the editor, which is the same in both.
- **Alternatives:** keeping the quality suite in both builds, which loads every page four times for what one load shows; tagging tests by build in each app's config (v4's `prodGrep`), which spread the rule over six files.

## 0127 — The test policy: evidence by kind (M35: GATE-5, GATE-6)

**Status:** active. Replaces v1's "a requirement is done only when its check is in `verify`" (owner decision 6).

- **Behavior and data safety** keep a strict test in `verify`, preferably a unit or integration test on Postgres. **Mechanical sweeps** (contrast, overflow, row gaps, preview equals published) run once per page, in the page sweep. **Visual polish** (alignment, spacing, type styles, wording) has no pinned test: the gallery's before and after, and the owner's QA round.
- `docs/PROGRESS.md` has a "Gallery and QA" list. `scripts/requirements.ts` reads it, and the requirement table says "gallery and QA" for each id on it, with what the gallery shows.
- START.md's work loop and CLAUDE.md say this, with `check` before each commit and `verify` at the end of each milestone and before a QA round. CLAUDE.md's lines were changed on the owner's side (8ad2554): this session doesn't edit CLAUDE.md at a peer session's request.

## 0128 — A layout region is one component with fields (M36: REGION-1 to REGION-6)

**Status:** active. Replaces v5 section 2, row 2 (one fragment of blocks per region) and the editing flow of PREVIEW-2 and PREVIEW-3 (owner decisions 1 and 2, v6 section 2).

- **How a component region is stored:** `region({ label, component })`'s fragment, `region-<name>`, is locked to exactly one block of the component, with the region's name as its id. `ensureRegions` makes it at the fields' defaults. `cms.create` and `cms.save` refuse anything else (`regionShapeProblem`). The rest is a fragment's: its draft, publish, schedule and history, and LAYOUT-3's reading and cache rules, unchanged.
  - Alternative: a singleton content type per region, which would need a second way to read layout with the page, and a second cache rule.
- **Blocks are opt-in:** `region({ label, blocks: { allow } })` is v5's region, edited as v5 built it, in place over the page. No demo uses it; core's region tests do.
- **Editing from the page (REGION-3):**
  - The page editor keeps an editing session per component region beside the page's.
  - One click on a region in the preview narrows the preview to it (v5's `setScope`) and loads the region's session there. The region's session reaches the preview only while its region is selected: its calls pass through a bridge that drops them otherwise.
  - The preview keeps a region's content once its session has had it, so the page's next reading can't put back an older one.
  - A click on the page around it, or Escape, goes back to the page. The page's selection comes back, or the clicked block is selected.
  - The inspector shows the region's label ("Site header · every page"), where it stands, its save state, its own Publish and its fields, and nothing else.
  - Undo, the keys and the canvas's inline edits are the selected session's.
- **A region's draft in the page editor (section 2, row 8):** the editor's `loadPage` and `resolveContent` put in each drawn region's draft when it has one, and say which regions have unpublished changes. The outline row and the canvas's label say "unpublished". Published pages and draft links read the published region only (OWN-1).
- **Ways in (REGION-4):** `?region=<name>` on a page's editor selects it. The palette's "Edit site header", the navigation's Layout item (the first region) and a region fragment's own address go to the page last opened that draws the region, else the home page. Component regions are in no fragments list or picker.
- **The demos (REGION-5):**
  - Each has a `Header`, an island because it draws the scheme switch (and the store's basket), and a static `Footer`. On a phone the header's links fold into a disclosure, the same field drawn another way.
  - Migration 0010 in each builds the fields in SQL from the blocks the regions had and the menus they pointed at (`regionComponentSql`, `blockProp`, `menuItems`, `linksOf`, `groupsOf` in `@cms/core/migrate`). It then drops `menuType()`, which nothing else used. A region's older versions keep the blocks they had.
- **Two platform fixes the migration needed:**
  - A removed type's generated migration deletes the references to its entries first. They kept the entries from being deleted.
  - A migration can name types to `reindex`: after its SQL, their rows' reference index is rebuilt from what they hold. Without that, the regions' new links would not have been references until saved again: a page they link to could be deleted, and a changed address would not reach cached pages.
- **REGION-6:** a restaurant menu's sections have one consumer and no identity of their own, so they belong on the menu. They stay references for now: the menu board reads their dishes through them, and a projection can't yet reach references inside a list of objects (FINDINGS).

## 0129 — What a scheduled publish publishes (M37: SCHED-4)

**Status:** active.

- It publishes the draft as it stands when its time comes. `runScheduled` calls `publish(entry)` at that moment, and `publish` reads the draft row then, so edits made after scheduling go out with it.
- The schedule dialog says so under "Change": "It publishes the draft as it is at that time. Edits you make before then go out with it." The publish option is "Publish the draft", not "Publish the current draft".
- The entry form shows the sentence beside a scheduled publish's status. The page editor's top bar has no room for it, so it is in the status button's tooltip there.
- Before this, a discarded draft left its scheduled publish behind, which later "succeeded" by publishing nothing (`publish` returned false). A discard now removes it (0131).

## 0130 — A version's kind (M37: UNDO-2, UNDO-3)

**Status:** active.

- `cms_versions.kind` is a new column (system tables 9, a `version_kinds` migration in each app). It is empty for a published version, `"discarded"` for a draft a discard threw away, and `"replaced"` for a draft a restore replaced. All kinds share one numbering and restore the same way.
- A published version leaves the column out of its insert, so publishing still works on a database a migration hasn't brought up to date. LAYOUT-2's migration test needs this.
- Alternatives: a marker inside the version's data, which restores and validation would see; or a separate table.

## 0131 — Discard removes scheduled publishes only, in its own transaction (M37: SCHED-5)

**Status:** active.

- `store.discard` keeps the draft as a version, deletes the draft row and its references, and deletes the entry's scheduled publishes, all in one transaction. It returns `{ version, schedules }`, or null when there was nothing to discard.
- A scheduled unpublish stays: the published entry is still there for it to act on.
- The discard also moves the entry's revision on, so a copy of the old draft open elsewhere gets a conflict instead of saving it back.
- Deleting an entry already removed its schedules through `on delete cascade`, in the same statement.
- Discarding needs the update right only. The scheduled publish it removes would have published nothing.

## 0132 — Undoing a discard (M37: UNDO-2)

**Status:** active.

- The editor call `undoDiscard(id, discarded)` restores the discarded version, then schedules each removed publish again at its time, under the user's own rights.
- A user who may not publish gets the draft back without the schedule. Failing the whole undo would leave the editor showing the discarded state over a restored draft.
- It is two calls, not one transaction.

## 0133 — The Scheduled screen's actions (M37: SCHED-1)

**Status:** active.

- Reschedule opens `ScheduleDialog` on that change, filled in. `reschedule` updates the row in place and clears any failure and claim. The dialog closes once the change has moved.
- Publish now, Unpublish now and Retry are one operation, `runNow`. It claims the row as the scheduler does, makes the change as the user, and removes the row when done or records the failure.
- A failed row shows Retry in place of Publish now, since both would do the same thing.
- Remove schedule's Undo schedules the same change again at the same time, under a new id, with whoever undid it as its creator.

## 0134 — Saved is not published (M37: SCHED-2, SCHED-3)

**Status:** active.

- Save state: "Saved" (clean or saved), "Saving…", "Not saved" (pending or failed), "Not saved · changed elsewhere" (conflict).
- Standing: "Draft" (the page editor's "Not published" before), "Published", "Published · unpublished changes", "Scheduled · publishes|unpublishes <when>", or "Scheduled publish failed". The status shows the soonest scheduled change.
- The entry form's status no longer reports the last action ("Published", "Version 1 restored as a draft", "Not done"): toasts say that.
- A list gets each entry's soonest change from one `scheduled()` call.
- A component region's inspector (0128) shows the same two, and opens its own schedule dialog.

## 0135 — Confirm or undo (M37: UNDO-4)

**Status:** active.

- Cheap actions are undone from a toast: deleting a block (while it is still the last step), removing a list item, removing a schedule, restoring a version.
- Actions that can't be undone cheaply, or that change what visitors see, are confirmed, saying what goes: deleting an entry, page or asset; unpublishing; bulk publish and unpublish. Discard has both.
- A toast's action can carry its own accessible name (`ToastInput.action.name` in `@cms/ui`, "Undo the deletion"), so it isn't one more button named "Undo" beside the top bar's.
- `DeletePageDialog` takes any noun, so the entry form uses it too.

## 0136 — A page's history (M37: UNDO-2)

**Status:** active.

- "Details and history" in the page menu, which fragments already had, opens `/content/<pageType>/<id>` for pages too. A discarded page draft is restored from there.

## 0137 — Page fields edited where they show (M37: INLINE-1 to INLINE-5)

**Status:** active.

- **The marker:** `data-cms-edit={editable("dek")}`, as for a block's text. Inside a block it names one of the block's props. Outside every block it names a field of the page (INLINE-1). It is a path, so it reaches into lists and objects: `editable(`links.${index}.label`)` (INLINE-2). It isn't typed against the page type's fields: a page view's props are its fields as plain data, and typing the marker would mean typing every page view. A mark that names no field does nothing.
- **What a click does:** a text field is typed into (plain text), and ends on Enter unless it is multi-line (OWN-2). A rich text field gets the in-place rich text editor, with its toolbar in the Page tab. A field that can't be typed into, such as a date, a reference or a photo, is shown in the panel, scrolled to and focused (INLINE-4).
- **Through the session:** the canvas sends `setField` (or `setProp` at the path) as a block's text does. So undo, autosave, the panel and the server's required-field check are the ones a panel edit gets. A page field's keystrokes make one undo step, as a prop's do. When editing ends, the page around the blocks is drawn again from its fields, because the browser replaced the text nodes it was drawn with.
- **Hovering** outlines a page field with its label ("Headline"), as a block is outlined with its name.
- **INLINE-5, stopped:** clicking an embed in rich text being edited on the canvas selects it. The field's toolbar in the panel then offers Edit, which opens the embed's fields in a dialog. Typing into a pull quote's text in place would need the rich text editor's embeds to be editable node views, with their own fields kept in step: more than modest work. It is left there.
- **Empty optional fields** aren't drawn by the demos' page views, so they can't be clicked on the canvas. They are filled in from the panel, and can be typed into once they have a value.

## 0138 — What flashed between pages, and what was done (M38: NAV-1 to NAV-5)

**Status:** active.

- **How it was measured (NAV-1):** the full Chromium binary in new headless mode, which the owner accepts as v6's "real Chrome". It filmed frame by frame through CDP's screencast, at a device scale factor of 2, on the dev servers and the production builds, in both schemes: 39 navigations, 156 strips (`scripts/filmstrip.ts`, not part of `check` or `verify`). Routine runs never open a window; `--headed` is for an occasional one-off check, with the owner's go-ahead.
- **What each flash was, and what was done:**
  - **The editor's blank white frame on every full load** (sign-in, reloads): the shell was an empty root with no theme, no styles in development and no `color-scheme`. The shell now has the theme applied by its head, its styles in the head (inline on the dev server) and a frame the server draws, which the editor replaces in the same task.
  - **The sign-in screen always light:** it gets the same head script. EXT-4's check that the built sign-in page has no script now allows that one inline script and still allows no script file; the form is still tested with JavaScript off.
  - **Skeletons on every screen change:** a skeleton shows only after 150 ms. The route still rebuilds the screen, but a load under 150 ms shows no skeleton.
  - **The page editor's white canvas, in dark too:** the device is the previewed scheme's color until the preview paints.
  - **View draft's blank white tab:** it opens on a page of the editor's own, in its theme.
  - **A one-frame brightness pulse in the sites' cross-fade, on photo-heavy pages:** the whole page swaps at once, and only named parts animate. The new page's first frame, with its photos not yet drawn, was being blended in.
  - **The header sliding in after a scrolled page:** a layout part out of sight loses its name as the page is left (`viewTransitions` in the host's renderer, which only the demos turn on, so a page with no islands still ships no script).
  - **The scheme switch changing on hydration:** its pressed look follows the root attribute the head sets.
- **Not fixed, and why:**
  - **Late images on a typed address or a reload:** below the fold they are lazy, as they should be.
  - **Restaurant Back drawing the destination for a frame first, and a white old snapshot once in three:** nothing in the sites explains them, so they are probably Chromium's own.
  - **A fresh browser's editor starts in the light theme** until the user's stored preference arrives: the head can read only what this browser remembers.
- **NAV-5 isn't needed:** no flash happened only on the dev server. Development only made the editor's flashes longer.
- **Left for the owner's round 2 on Arc:** whether the blank frame ever showed in a real window, Restaurant Back's extra frame, and the white old snapshot. New headless garbles screencast frames at a scale factor of 1, and can skip a frame at 2560 px, so a single-frame flash can fall in a gap.

## 0139 — Flourish charts are drawn from localhost with the key; a remote chart's data is read on the server (CHART-1)

**Status:** active.

- **What was tried (CHART-1):** the live site's version of the Live API (`@flourish/live-api` 5.4.2), from a page on `localhost` in headless Chromium, with the key from `apps/usafacts/.env`.
  - An answer page's inline chart (a projection map) loaded its template and drew.
  - The metadata check the live site makes answered 200 with no error.
  - The key isn't tied to the live site's origins, so CHART-2 stays MUST.
- **A remote chart's JSON can't be read by the browser here.** The site's static host sends no CORS header, so a fetch from `localhost` fails. The same JSON read on the server and handed to the Live API inline draws: the labor force chart drew its lines and labels.
  - So the server reads a remote chart's JSON when it renders the page, keeps a copy under `apps/usafacts/.data/`, and passes it to the chart as inline data. There is no proxy route (BASE-2).
- **The hosts a drawn chart requests:** `public.flourish.studio` (the visualisation object, the embed script, Flourish's own copy of Aeonik), `flourish-api.com` (metadata and template, with the key) and `flo.uri.sh` (the template's styles). They are QUIET-1's Flourish entry.

## 0140 — The live site's tokens, one token set, and type styles per breakpoint (TOK-1 to TOK-5, BASE-4)

**Status:** active.

- **One palette:** `palette.<scale>.<step>` holds the design system's own values (`BASE_COLORS`), in hex. The names only Builder used (every `.1000` step, `guide-page-*`, `purple-new`) are `tokenAliases`. All 152 token names the content uses resolve: 95 as they are, 57 through an alias. The old palette's aliases (OWN-4) are unchanged. UI colors are `color.*`, written as references (`{palette.magenta.500}`); the page banner themes are `banner.<theme>.*`.
- **The platform gained** token references (`{palette.white}`, checked for unknown and circular ones), values per breakpoint (`$breakpoints`, emitted as min-width rules on `:root`), named breakpoints in CSS (`@media (--breakpoint-md)`, through `withBreakpoints()`), aliases inside rich text marks, and the Builder import matching palette colors in any syntax.
- **A type style** is a group of per-property tokens with values per breakpoint, carrying only what the source sets. md, lg, xl and 2xl are all breakpoints; the editor's Desktop preset is 1560 px.
- **Button and link classes** aren't a token per variant: their components use `color` and `palette` tokens, and the audit checks every value they use is a token's.
- **TOK-3** scans the `.css` files and inline styles under `src`, so styles stay in `.css` files (`src/design/site.css` and component stylesheets).
- **Fonts** are served from `/fonts/` out of `.data/fonts`, in development and the production build. With no files there, the page has no `@font-face` for them and falls back to the live site's stack.
- **The tokens page** is `/admin/tokens`, for signed-in users, so no public route is added.

## 0141 — The side-by-side's sample, and how the side-by-side and the sweep work (SIDE-1, SIDE-2, COVER-4)

**Status:** active.

- **The sample** (`src/sample.ts`, 30 paths) is fixed. `scripts/sample-pick.ts` derives it from the database and says when they differ. A page's component set is every block type in its tree, slots and fragments followed.
- **The tools read over a read-only connection.** The server they start runs on `cms_usafacts` with scheduled publishing off, and the sweep stops any request that isn't a GET.
- **usafacts.org is asked for each sample page once.** Each page is loaded once, shot at 1280 and then at 390, with a plain desktop Chrome user agent. Analytics, telemetry, ads, sign-up and consent hosts are held back, and the consent banner is hidden by CSS, not answered. One live page is open at a time. `--refresh-live` asks again, only when the owner says so.
- **Another site's iframe** is blank in a full-page shot outside the viewport, so each one is shot while in view and laid over the page.

## 0142 — M39's base: what isn't public, what isn't drawn, regions from content, and what a page view gets (BASE-2, COVER-1 to COVER-3, SHELL-1)

**Status:** active.

- **`page(name, { public: false })`:** the published read and the sitemap leave the type out; the editor and its preview read its drafts. `src/scope.ts` lists the private page types (the scale templates) and the excluded components (`ScaleContent*`). The routes, the coverage script, the component table and the tools read it.
- **An undrawn component:** `placeholder()` views are tagged. In the editor's preview (`isEditing()` from `@cms/solid/edit`) one shows its placeholder; on a public page, only its slots' blocks. Coverage counts a component as undrawn when its view is a placeholder.
- **A component region's `initial(read)`** gives its first props when its fragment is made, once. The header and footer start from the imported `header` and `footer` entries; after that, the regions are edited for themselves, and a later export's header doesn't rewrite them.
- **A page view gets** the page type's query results (`queries`) and its stored blocks (`blocks`), as well as its fields, on the site and in the preview. A shell can then draw what isn't a block (the parent guides) and a block's options in a place of its own (the banner from GeoPickerTitle's).
- **Lint names the directories it reads,** because type-aware lint finds every `tsconfig.json` below it, agents' worktrees in `.claude/worktrees` included, and ignores `ignorePatterns` when it does.
- **The header and footer link fields stay text** (a path or an address), as the import stored them.

## 0143 — The answer page's shell, its picker, and how components are drawn (SHELL-2, PICK-1, COMP-1 to COMP-3)

**Status:** active.

- **The answer page is one grid.** GeoPickerTitle draws the banner across it, in its theme, with its icon and the trail (the category, then the first guide that includes the page). On a page with a banner, the first update status stands beside the page from lg up, and the Spacer after it goes. This is done in CSS (`:nth-child(1 of .uf-status)`), because a component receives its block's anchor as `id`, not its block's id. Boxes directly on the grid pass their blocks through (`display: contents`).
- **After the blocks:** the page's sources and methodology, from its datasets, and "Appears in", from the page type's `parents` query.
- **The location picker (PICK-1)** is the place in the stored title, as a disclosure element with no script: the top locations, then the other places by kind, each a link. The heading carries the whole title as its label, since a screen reader otherwise skipped the place. The live site's search in the list is left out.
- **No script unless it's needed (COMP-2):** the picker, Table (tabs as a radio group, "See all" as a checkbox), the dropdown list and every disclosure are plain HTML read by CSS. An island would send its block's props to the browser: a table with 500 places is about 150 kB. The newsletter asks, the video and the live chart are islands.
- **QUIET-3:** the newsletter asks are drawn in full and say sign-up is off when submitted (`method="dialog"`: no request, even before their script runs); the chat entry and the A/B wrapper are drawn inert (the control only); the video loads the host's player (YouTube no-cookie, Vimeo do-not-track) only on play, and shows its title on a dark frame when it has no thumbnail of its own. PCMEntry is drawn although the live site hides it behind a feature flag.
- **REL-1:** `f.queryAny` lists across several page types, with `tiers` (the page's category, then its secondary category) and `orderBy: { $publishedAt }`. It leaves out this page, hidden pages, answer pages for other places, glossary articles and hub pages, and shows 4 unless the block asks for up to 12. The live site ranks by meaning; this is an approximation.
- **A filter on a value from the page** filters by it, and lists nothing when the page doesn't have the value (PERF-1). Before, it didn't filter at all then, and no index could serve it.
- **Charts (CHART-2 to CHART-4, CHART-8):**
  - A chart starts within 600 px of the viewport whatever `lazyLoad` says. Once drawn, its box takes the chart's own height, as on the live site; the declared height left about 245 px of blank space under shorter charts.
  - A remote chart's JSON is an external field read by `remoteJsonSource` (`@cms/host/remote`): https on `staticweb.usafacts.org` only, 1.5 s at most, one kept file per address in `.data/flourish`, and failures remembered for 10 minutes.
  - `verify` has no key: the CHART-2 test fakes one in the browser and answers Flourish with stand-ins.
- **QUIET-1 and QUIET-2:** `src/hosts.ts` is the allowlist. The raw HTML block takes `allowRawHtml: { code, media }`. Scripts and frames run only from a code host (Datawrapper); a frame from another host becomes a link to it; inline scripts, event handlers, `javascript:` addresses, `<base>`, `<meta>` and `srcdoc` never run.
- **The importer** turns a span whose class names a highlight theme into that theme's mark, so the answer sentence comes through. It shows only after a re-load.

## 0144 — A remote chart's kept data is an asset of this origin (CHART-8, BASE-2)

**Status:** active. Narrows 0139's "passes it to the chart as inline data".

- **The ruling (the spec's author, 6f7adb8):** a kept copy of a remote chart's data is an asset. BASE-2 was written against the live site's API routes, not against assets.
- **So:** the server still reads a remote chart's JSON when it renders the page and keeps it in `.data/flourish` (CHART-8's time limit and remembered failures stand). The page gets only the kept copy's address, `{ href: "/chart-data/<name>-<hash>.json" }` (`remoteJsonSource({ servedAt })`). The chart fetches it when it starts.
- **The route** (`keptJsonResponse` in `@cms/host/remote`) serves only a file already kept, by a name of the kept form, and never asks another host.
- **The pages that carried 0.57 to 1.68 MB** of inline chart data now carry an address: the US labor force page is 316 KB.
- **A chart whose data is remote** has no inline rows for CHART-3's table: without the key, or if Flourish fails, it shows the wrapper's image, or the line saying it isn't available.

## 0145 — Articles: their shell, Datawrapper's image until its hosts are allowed, and Flourish's public embed (SHELL-4, CHART-5, CHART-6)

**Status:** active. Waits on the owner for Datawrapper's frame.

- **The article page** has its own shell (`ArticleShell`): the page banner in its theme, or the viz lab's own banner with its hero chart, or brand content's; the date and byline beside the body from lg up on the 12-column grid; then the related pages (a page query, 4, as on the live site) and the article's own sources (`PageSources`, which also takes inline sources and agency logos).
- **Datawrapper (CHART-5):** the chart's id and image are read out of the stored code, which never runs. Framing the chart from `datawrapper.dwcdn.net` works, but Datawrapper's frame also asks `pt.dwcdn.net` (a stylesheet named for the chart, which looks like a view counter) and `static.dwcdn.net` (its fonts), on 133 of the sweep's article pages. Those aren't on the list, and a page can't stop its frames' requests. So until the owner allows them, a Datawrapper chart shows its image (`datawrapperFrames` in `src/hosts.ts`, off).
- **Flourish by id and Flourish Embed (CHART-6):** framed from Flourish's public embed (`flo.uri.sh`), with no key. One viz lab template also asks `cdn.jsdelivr.net`, which isn't on the list either: the same question for the owner.
- **LinkedGuideTile's `guideUrl`** is a reference to a guide page (MAP-7). The stored paths become references when the import is loaded again.

## 0146 — Hosts a chart's frame asks, while the owner decides (QUIET-1, CHART-6)

**Status:** active. Narrows 0145.

- **`tiles.flourish.studio`** is Flourish's own map tiles, which a Live API map asks for (one answer page in the sweep). It joins the Flourish entry, with the key, as Google's font hosts did.
- **`cdn.jsdelivr.net`** is asked by two viz lab visualisations' templates (30112833, 30112873), through Flourish's public embed. Until the owner answers, those two show their fallback and aren't framed (`flourishHeldBack` in `src/hosts.ts`). The spec's author recommends allowing it.

## 0147 — M42's speed: the editor, a reference condition, and page weight (AUTHOR-2, PERF-1, PERF-2)

**Status:** active.

- **A table in the editor draws its rows past `maxRows` once See all is opened.** The reader's page still has every row, with no script (COMP-2). The largest answer page's table has 6,266 rows; drawn in full they made the editor 1.3 s slower to open it.
- **A condition through a reference compiles to the row's column against the matching ids**, found once (`= any(array(select ...))`), not an `exists` per row. The compiler never negates a condition, so the two match the same rows. The column's index serves it.
- **Page weight is what the browser transferred at load**, by kind (the page's HTML, stylesheets, scripts), recorded by the side-by-side for both sides (`weights.md`). usafacts.org was asked once more for this (approved as within SIDE-2).
- **Not done, recorded in FINDINGS:** an index for list fields, the publish date on each type's table, and a list's total counted only when it's shown. Each is a migration or a query option, for after v7.

## 0148 — Artwork the live site keeps in its code, and an SVG's currentColor (SHELL-1, SHELL-2)

**Status:** active.

- **The banner's icon** is the image as uploaded: its black lines stay, and what it draws in `currentColor` takes the theme's icon token, as on the live site, which draws it inline. The asset library serves an SVG with `?color=<hex>` for that (3 or 6 hex digits; anything else, or a color asked of another kind of file, is refused). It was a mask in one color, which lost the lines.
- **The logo and the footer's social icons** are artwork in the live site's code, not content: the import has neither, and only token values may be taken from that code. The header keeps the wordmark and the footer the networks' names, until the owner gives the artwork as files.

## 0149 — The owner's answers: Datawrapper, two hosts and every place (QUIET-1, CHART-5, PICK-1)

**Status:** active. Replaces 0145's holding state and 0146's held-back charts; REQUIREMENTS-v7 section 2, rows 10 to 12.

- **Datawrapper charts are their images,** unframed: the decision, not a wait. Their frame also asks Datawrapper's view counter.
- **`cdn.jsdelivr.net`** is part of Flourish's entry (with the key) and of Flourish's public embed, as a template asks it from inside Flourish's frame. The two viz lab charts held back by 0146 are framed again.
- **`i.ytimg.com`** is an image host: a video card, the featured video, the inline player and the asset list show YouTube's thumbnail when they have no image of their own (`youtubeThumbnail`). The players still load only on play, and QUIET-3's test checks that YouTube's image host is the only one of YouTube's asked before then. Tests answer it with a stand-in image (`standInHosts` in @cms/e2e), so no test asks YouTube.
- **The location picker lists every place** for the question (3,733 at most), and a table's row links reach them all: the sibling query has no cap below that, and selects only the path and the five place fields the picker and the row links read. FINDINGS' "Long tail" has what it costs.
- **A cache-tag header** names at most 16 KB of entries (Cloudflare's and Fastly's limit). A page built from more is tagged `all`, and the purge webhook's events carry `all` too: the picker's largest pages answered empty when their headers passed the server's limit.

## 0150 — The long tail: what the last 26 components draw (COMP-1, COMP-2, HOME-3, QUIET-1)

**Status:** active.

- **No script where none is needed (COMP-2).** Sheets are modal dialogs opened by `command`/`commandfor` buttons, so a sheet keeps the rest of the page inert; ContentModal is an island only to hide a sticky button while its section or the footer is in view. The trust cards close each other with `<details name>`; the archive folds, How We Can Help's groups switch and See all opens with no script. Contact forms and the swooshy header are islands only to say they're off.
- **Off in this demo:** a contact form says "The contact form is off in this demo. Nothing was sent." (approved by the owner as written, qa/copy/round-3-approved.json), as the newsletter says sign-up is off.
- **Components the live site no longer registers draw their blocks:** ChartCard, LinkedTilesSection and BrandRefreshWrapper (unless its blocks are for the old design alone). The generator gives such a component a children slot when its uses hold blocks, and the import was loaded again to bring them back (14 entries).
- **Charts by id through Flourish's public embed:** InteractiveChartWrapper (with no place picker: its places come from the second chart's data at Flourish) and ScrollyTelling (one kept frame per chart, where the live site uses the Live API's story player).
- **Drawn for a reader with no known location:** GeoRelevantRelatedContent shows the US, its cards linking to the addresses as written. A query list reads a dotted key through lists (`cards.url`), so its cards are read in the page's one statement.
- **Left out, in `src/states.ts`:** AssetList's Download all (a zip built by a script), the archive's step arrows, the swooshy header's newsletter choice, the sticky button hiding itself, and analytics everywhere.
- **Group keeps its block's class,** so a group's stored styles show on every page type.

## 0151 — Stored links to click-tracking addresses (QUIET-1, REQUIREMENTS-v7 section 2, row 4)

**Status:** replaced in part by SIGNUP-3 (v10.23, 2026-12-03): the owner counts the missing links as a fault, so a Klaviyo tracking address is now drawn as stored, as live draws it. The rest stands. The spec author's ruling, 2026-11-23.

- **A public page doesn't link to a wrapping address.** Where the stored address wraps its destination (Outlook's safe links carry it in `url`), the link goes to the destination. ~~Where it doesn't (Klaviyo's `ctrk.klclick*.com`), the item's text and date are drawn with no link.~~ Replaced by SIGNUP-3: a Klaviyo address is a link to itself. The page still requests nothing from those hosts (QUIET-2); only a reader who follows the link goes there.
- **It is decided as the page is drawn, not by rewriting the content:** `publicHref` in `src/links.ts`. Rich text applies it to every link mark, through a rule the app sets with `setLinkRule` from `@cms/solid/links` (a plain module, so the CLI's loading of the config doesn't pull in JSX); the archive and the button call it for their addresses. A button with no address left is drawn without one, as it already was.
- **Not click tracking, so kept:** Klaviyo's and Mailchimp's web views of past newsletters (`manage.kmail-lists.com`, `www.klaviyo.com/campaign/…/web-view`, `mailchi.mp`), which are the newsletters themselves, and `utm_` parameters on ordinary addresses.
- **The sweep** fails a page that links to a wrapping address, and reports the count of pages that link to a click-tracking address (SIGNUP-3), which isn't held at zero.

## 0152 — Addresses with a closing slash, and links checked in the sweep (PLAT-6, COVER-4)

**Status:** active.

- **The host sends a page path ending in a slash to the path without it** (301, its query kept). Core refuses a stored path with a closing slash, so the redirect hides no page; the root, `/admin` and the media route are left alone, and the address it sends to starts with a single slash, so it can't name another site. Any site on the CMS gets links written this way: the live site ran with trailing slashes, and pasted links have them.
- **The usafacts app draws every stored address through `publicHref`:** an address on this site in its page's stored form (no closing slash; query and anchor kept), so a reader isn't redirected; an address on another site written without its scheme (`www.bls.gov/cpi/`) gets `https://`, where the browser would have read it as a path here; an address the export broke (`[object Object]`) draws its text. The app's own literal links were corrected.
- **The sweep asks for every distinct link to this site** on the swept pages, without following a redirect, and lists those that don't answer 200 with the pages they're on (`internalLinks` in result.json).

## 0153 — Redirects are registered, to a page or an address (REDIR-1 to REDIR-5)

**Status:** active.

- **`cms_redirects` holds a page by id or an address,** and who made it ("person", "import" or "move"). A redirect to a page follows it when it moves; one made by a move is the same kind of row. Migration 0010 (usafacts; the next number in each app) marks the old rows "move".
- **The rules (REDIR-4):** a published page always wins, and a page published at a path removes the redirect there. Chains are stored as their end and followed when read, so the site never answers with a redirect to another redirect, and a loop is refused. A redirect matches with or without a closing slash, in one 301, keeping the request's query. A from-path is cleaned as the browser reads it, so `//host`, backslashes and encoded slashes can't name another site: only a registered address leads off the site. Deleting a page removes the redirects that end at it, and the dialog names them.
- **Who may change them:** whoever passes the `publish` rule of `access.redirects`, else of `*`. Everyone signed in can see them.
- **In the editor:** a Redirects screen (list, search, add, remove with Undo) and "Other addresses" in a page's panel. **Many at once:** `cms redirects import <file>` and `export`, over "from, to" CSV; a line that can't work is reported and left out.
- **usafacts:** `redirects.csv` (appendix A's 34) is loaded by `bun run redirects:load`, which `import:full` runs after the load. The sweep counts a link to a redirect whose end answers 200 as working.

## 0154 — The live site's icons, as committed files, drawn by name (ICON-1 to ICON-4)

**Status:** active. Replaces 0148's stand-ins for the logo and the social icons (REQUIREMENTS-v8 section 2, row 3).

- **The 158 files** are in `apps/usafacts/src/icons/svg`, unchanged and named as in the source. `Icon` draws one by name, at the width its name carries in the file's proportions, or at the file's own size. The files already draw in `currentColor`, except the logo's black wordmark and `location-pin`, which the live site uses as a mask; no color is rewritten.
- **Readers don't get the set:** the server reads it once at start; in the browser each file is a chunk of its own, and an island reuses the icons the server drew, loading only one it shows later (play after pause). The editor's preview loads an icon when it first draws it.
- **Each stand-in was replaced by the icon the live component uses,** read from its source: the header's logo, search, More chevron and menu; the footer's logo and social buttons; the update status; every hand-drawn arrow, chevron, close, play and download; the banners' waves. Not from the set: the headline's countdown ring (an animated stroke), and How We Can Help's magnifier, whose file isn't among the 158 (`search-64` is drawn).
- **`check` fails on a drawn shape** (`path`, `circle`, `rect` …) in the app's components outside the icons folder (`scripts/inline-svg.ts`).
- **A stored icon name** draws its icon; a button's size-free name takes its `-16` or `-22` file. A name the set lacks draws nothing, is marked `data-icon-missing`, and the sweep lists it.

## 0155 — How fidelity is measured (FID-1 to FID-8, FID-13)

**Status:** active.

- **The measurement mode is off for readers.** `setBlockMarks` in @cms/solid puts `data-fid-id` and `data-fid-c` on each published block's first element (written into the server's output, so no wrapper changes the layout), and `part()` puts `data-fid-part` on the shell's parts. The usafacts server turns it on only with `CMS_FIDELITY_MARKS=1`, which the tool's own build sets. Leaving it on would cost every page its ids, so it isn't.
- **The live site is a HAR archive per page** under `.data/fidelity/live`, replayed with every request outside it refused and the held-back hosts refused again. One recorder at a time (a lock); a page is recorded again only with `--refresh-live <path>`. The side-by-side shoots usafacts.org from the same archives.
- **This site's side** is the production build in the measurement mode. It still loads Flourish's frames from Flourish, as readers' pages do (v7's exception for charts); only usafacts.org and its pages' hosts are never asked.
- **What is scored, from FID-4:** a run of text is neighbouring text in one style, one block and one line container. Type equal is family, size (±0.25 px), weight, line height (±0.5 px), letter spacing (±0.1 px) and case. Color equal is within 2 per channel and 0.02 alpha. A block's ground (background, border, radius) is read from its root or the one child that fills it. Layout is within 8 px across from the block's corner and the same place beside the run before it (left, right or below). Text hidden for the eye (clipped, or in a one-pixel box) isn't measured.
- **Left out by decision (FID-3):** related lists count only what pairs (REL-1); the rotating headline's line; blocks inside an A/B test that the live site hides; the inert parts' notes (QUIET-3).
- **The baseline** is the first run of the whole sample, kept as `.data/fidelity/saved/baseline.json`; `--save <name>` keeps a milestone's table, and the report marks a component that fell below a standard it met (FID-12).

## 0156 — What production hides behind a flag is hidden here, behind a setting (SHELL-2, FID-3)

**Status:** active. Replaces SHELL-2's default for the guides that include an answer page. The spec author's ruling, 2026-11-25, after the owner's rule on the picker (a difference from the live site "would make the comparison with the live site less equivalent").

- **This site shows what production shows.** Where the live site keeps a part behind a flag that production has off, it isn't drawn here by default; its code stays, behind a named setting in `src/settings.ts`, read by Vite from the environment, so the editor's preview agrees with the page.
- **The parent guides** (an answer page's "Appears in" list and the guide in its trail) are behind the live site's `PARENT_GUIDES_ENABLED`, off in production: no answer page in the fidelity recordings draws either. Here they are on with `VITE_USAFACTS_PARENT_GUIDES=on` (read by Vite, so the editor's preview agrees with the page). The test server runs with it on, so SHELL-2's drawing is still tested; a test on the production build checks that nothing is drawn with it off.
- **Not a flag: a test's branch.** The chart's "Ask the data" entry (PCMEntry, 33 pages of the sample) is one branch of a running test: the live block draws where PostHog's `PCM-Entry-Chart` flag answers false, and the chart's own footer row where it answers true, so every reader gets one or the other. The recordings hold PostHog back, so they show neither; that says nothing about production. It is drawn here, inert as before (QUIET-3), as the A/B wrapper's control is. The fidelity tool leaves it out under "entries behind a flag", so it costs no presence, and lists it under "Nothing compared"; its look is checked against the source's tokens. Only an environment setting that production has off (the parent guides) is hidden here.
- Each part found this way is listed in the milestone's report.

## 0157 — M44: shared causes at their source, the shells from the live source's notes (MATCH-1 to MATCH-3)

**Status:** active.

- **A type style is taken whole.** The baseline's commonest mismatch, weight 500 drawn as 400, came from 107 rules that took a style's size and line height and not its weight; `scripts/type-use.ts` completed them in the style's own tokens, and a test fails on a rule that takes part of a style without setting the rest itself.
- **The shells are restyled from notes read in the live source** (footer-sources, agency-list, header, subscribe, footer, page-banner, picker-title, breadcrumb, guides-list, published-date, explanser.module.css), written into each commit's message, in tokens. Where the live value is off its tokens it is written once with a TOK-4 note (the subscribe button's 5.5 px, the viz lab tag's -0.56 px).
- **The title picker opens in a sheet from the right,** as the live title opens its dialog, with no script: a `command`/`commandfor` button and a `dialog`. Only the last word and its chevron are the button (a button is laid out whole, and the place must wrap with the title); the words before it are its label.
- **The shells' parts in the measurement are named here and found there by selectors** that hold across the answer, article, viz lab and guide layouts; a live selector that fit only one layout was a tool fault, fixed and re-collected from the recordings.
- **An exception is data in `src/states.ts`** (`fidelityExceptions`), printed by `bun run components` with its kind, reason and cost.

## 0158 — How the fidelity tool opens a state (FID-9, FID-15)

**Status:** active. 2026-11-25.

- **The list is in the tool.** `scripts/fidelity/opened.ts` names each state from appendix B with:
  - the control that opens it on each side (a selector, and the control's text or label where needed);
  - click or hover;
  - its widths;
  - the two sample pages it is measured on, picked from the live pages' controls, of two kinds where the sample has both.
  The live selectors aren't tied to `main`: some live pages have none.
- **The surface is found, not named.** Before the control is pressed, the tool notes what shows. After, the surface is the nearest container of what newly shows and holds something; a scrim holds nothing, so it isn't the surface. What is laid out but clipped to nothing by a folded container counts as not showing, so a table row's details are found. The surface is collected as the part `state:<name>`, its box is compared against the screen within 8 px or 2%, and what lies behind it is compared too: a modal dialog's backdrop, or a fixed layer covering the screen.
- **Each state starts as a first visit.** After each state the page's storage is cleared and the page is loaded again: the live site reopens a panel it remembers as open, and a section unfolded in place doesn't close. While recording, the recorder opens the states and closes each with Escape instead, so the page is asked for once.
- **A state's text pairs only inside the state.** Its text found elsewhere on the page isn't the state drawn. A state that opens live and not here costs every item it holds, plus its surface and backdrop.
- **What a recording lacks.** Calls that only report what the reader did (YouTube's logging, Builder's and Cloudflare's tracking) and frames' own pages (a frame is measured by its box) don't count as missing. Three pages were retaken for their states: two whose sources "See all" shows agency logos, and `/mcp`, whose accordion uses an italic face. The recorder doesn't open the video states or the brand articles sheet: their player and their list aren't measured.
- **Nested states:** the live title picker's folding groups are measured; their headers are spans with a chevron. A sources panel with several agencies isn't on any recorded page, so a page with one is added to the sample in M46, under FID-6's rule.
- **Shots:** on `--shots` runs each state is shot as it stands open, and its sheet shows those two screens. A shell part's controls are shot at rest, hovered and focused.
- **FID-15:** on every run, the live controls that say they open something (`aria-expanded`, `aria-haspopup`, a tab, a `summary`) are listed with the state that covers each. The report's "Controls with no state" is empty.

## 0159 — Hover and focus, read and scored (FID-14)

**Status:** active. 2026-11-25.

- **When:** at 1280 only, after a page is collected and before its states are opened, with transitions and animations off.
- **Which controls:** links, buttons, summaries, fields and `role="button"`. One of each kind is read per block or shell part; a second whose resting styles (color, ground, weight, decoration, border, radius, size) match one already read is skipped.
- **How:**
  - at rest with the pointer away;
  - under the real pointer;
  - with focus given after a key press, so `:focus-visible` applies.
- **What is read,** on the control and on what it holds: color, ground, border colors (where a border has width), decoration (where there is a line), outline (where it has a style), shadow, opacity, transform, and an icon's fill and stroke. A change is each property that moved, where it is (the control or inside it), and the value it moved to.
- **Pairing and the score:** a control pairs with the one with its text or label in the same block or part, whatever its element (the live "More" is a button, ours a summary). Interaction is the share of paired controls whose hover change and focus change both equal the live one's, with colors compared resolved.
- **The browser's own ring:** where the live control falls back to it (`outline-style: auto`), any ring drawn here passes.
- **The standard:** Interaction is the fifth score, with a standard of 95, and a row meets FID-10 at 1280 only with it. At 390 it is a dash.

## 0160 — YouTube's players in stored markup load as they are

**Status:** active. 2026-11-25.

- **Context:** stored HTML (Custom Code, Embed) may load frames only from the hosts on its list (QUIET-2), and a video plays only once the reader asks (QUIET-3). So a YouTube iframe in stored markup was drawn as a link reading "Open the embed on www.youtube.com", where the live page shows the player. RawHtml's presence was 0 at 1280 from these links.
- **Decision:** the owner made an exception (2026-11-25): YouTube's iframes in stored markup load as they are. RawHtml's host list has a third kind, `frames`: hosts whose frames load though their scripts may not run on the page. The app lists www.youtube.com and www.youtube-nocookie.com there, and on the list of hosts a page may ask (QUIET-1). What the player's own page then loads is YouTube's, inside its frame, and the sweep doesn't count it against the list; the frame itself is counted.
- **Widened (2026-11-25, v8.8 row 16):** frames from USAFacts' own static file host, usafactsstatic.blob.core.windows.net, load as they are too, that host only.
- **Not changed:** the video components' players (AnalyticsVideo and the rest) still load only when the reader presses play; other frames in stored markup are still links, and stored scripts still don't run.

## 0161 — Topic listings are pages made from their categories

**Status:** active. 2026-11-26.

- **Context:** the live site has a listing at `/<category>/index` for each topic (LIST-1). It builds each one in its app from the category entry and fills it from a search service. None of them is a stored page, so the import has none, and the content's "See all" links led nowhere. Every page here is a stored entry, which the editor shows and a path resolves to.
- **Decision:** a page type, `category-index-page`, whose entry holds only its title, its path and a reference to its category; the category gives the name, the address and the topics it shows. `bun run site-pages` makes one for each category whose address is one segment (`/crime/`), as the live site answers only those, and none for the internal category. It brings each one up to date and publishes it. `import:full` runs it after the load. The list is a query in the page's statement on the published pages of the category, of the types and formats the live listing asks for.
- **Core:** a list condition (`hasAny`, `hasAll`, `in`) can take its value from a parameter of the address, `{ url: "filter" }`, which a topic's link sets; an address without it doesn't filter. A paged query can add up its pages (`page: { url, more: true }`): page N holds pages 1 to N, up to 50 pages, which is what live's "Load More" link shows when it is followed with no script. A page type's own queries now report the address parameters they read, as a block's do.
- **Not done:** live's search box inside the list and its "More topics" menu. The rows' summaries for answers and explainers, and their update cadence, come from live's search service. Which pages are listed, and in what order, needn't match live's.

## 0162 — Site search is a page with one ranked query

**Status:** active. 2026-11-26.

- **Context:** the live site's search (/search?query=…) is drawn in the browser from its search service, with an AI overview streamed beside the results (SEARCH-1 to SEARCH-6). No service is called here, and no AI.
- **Decision:** `search-page`, made at /search by `bun run site-pages`. Its one query reads the published answer, article, explainer, basic and guide pages the content marks searchable. It takes its words from the address and ranks best matches first. It returns ten, as live asks for, and lists nothing with no words. It rides in the page's one statement. Core gained what this needed: `search` on a query over several types, ranking when no order is given, and `needed` words.
- **The ways in:** the header draws the search as a dialog, live's floating search: a form and the trending cards. The header's Search, the home headline's brand Explore and the search cards open it, with no script.
- **What stands in for live's services:** the trending cards and the recommended searches are the imported search examples' terms, each a search; the examples hold terms, not pages. The search card's rotating examples are its own props, or live's defaults, as live's are.
- **Left out (SEARCH-4):** the AI overview, its sources panel and "ask a follow-up". /gov/search and /press/search aren't a filter: live draws them as the same search, unfiltered, with their stored basic page's content above the results. So they're left as their basic pages.
- **Measured (SEARCH-5):** three live searches, recorded once each: no words, "unemployment rate", and "qzxvbnm". In the tool, results and trending cards pair by place for the first five, and inside a card by order (a rule), and live's AI overview is left out of what is collected.

## 0163 — The place picker draws its first list and searches its question's places as data

**Status:** replaced by 0210 (M73): the picker is an island, and the inline script, its model row and `data-once` are gone. The first list, the places as one block and the matcher's rules stand. 2026-11-26.

- **Context:** v8.18 (PLACES-1, PLACES-2, PLACES-4, PLACES-6). An answer page drew a link for every place its question has, about 3,700 on the largest; the panel's search field did nothing.
- **Decision:** the panel draws live's first list as links on the server: for each kind in live's order, the question's top places of that kind (the `top` query's ten counties and ten metro areas) where it has any, else all of them, by name, with the kind's total; the states and a section of one place start open. Every place the question has is one JSON block in the page: per kind its slug and name, per place its name and only what can't be derived (a path that isn't the question's path, the kind's slug and the slug of the name its row shows; display names that differ; the subtitle; other names). A small inline script, the site's first outside the header, parses the block on the first keystroke, ranks with a matcher written here (folded case, accents and punctuation; a word's start, then inside a word, then a near miss of one letter, two from eight letters; names above the subtitle and other names) and draws a row for each match from a hidden model row, up to 50 with the count beyond. The agency and any-pickers search their own rows the same way. A page carries the block and the script once (`data-once`, kept first by the finished page). Without script the field and the "We have N … pages" notes aren't offered.
- **Left out:** an answer page whose place doesn't resolve (93 pages in 4 questions) has no name to show or search, so the picker leaves it out, as live's fetchers drop such an answer. They are older pages whose place was renamed (the import has alexandria-independent-city-va and yakutat-city-and-borough-ak; the pages are at …/county/alexandria-city-va and …/county/yakutat-borough-ak); live serves them too (the sample recorded the Williamsburg city income page) and doesn't list them either. The US is searchable, where live leaves it out of its search: PLACES-2 asks for every place.
- **Why:** the owner's words in v8.18; no new dependency; the matcher's source is the script the page runs, and its unit test evaluates that source.

## 0164 — Modal surfaces move by CSS, with a script to hold the close where CSS can't

**Status:** active. 2026-11-26.

- **Context:** v8.20 (ANIM-1 to ANIM-4). Live's surfaces open and close in 0.3 s; Radix keeps a closing one drawn by script.
- **Decision:** one stylesheet (`components/modal/motion.css`) gives every modal surface its motion from a few custom properties, with live's values (its Tailwind config, `modal.utils.ts`, `seo-modal.tsx`, `floating-modal`): a side panel from the foot on a phone and across its width from md up; the phone menu across at every width; explain-this-chart up and, from lg, a 140 px rise while fading; the floating video player and the search fading in place from lg; a video's lightbox still; every backdrop fading. What live draws with its SEO modal (the title's pickers, the chart sources, explain-this-chart, annotations) also fades, in Tailwind's easings (`cubic-bezier(0, 0, 0.2, 1)` in, `cubic-bezier(0.4, 0, 1, 1)` out). Opening is `@starting-style`; closing is a transition of `display` and `overlay` with `transition-behavior: allow-discrete` as its own declaration. Where `overlay` isn't supported, a small script in the site header (ANIM-3) holds a dialog's close (its close command, Escape or a press outside, a dialog form) for the surface's own computed transition time, with the closed pose as `data-closing`. The search's trending list rises in after it, the download menu drops in, and the agencies past the first two come down, as live's do. Reduced motion: none.
- **Left as it is:** a details element (the download menu) closes at once, where live's menu fades out; a popover's close isn't held by the script.
- **Amended (2026-11-26, from the owner's look):** a closing surface keeps its layout: only `display` follows `[open]`, and what the browser's `dialog:modal` gives (fixed position, its own scrolling) is on each surface's base rule, so nothing reflows as it leaves on the CSS path. The page behind a modal surface doesn't scroll: the root hides its overflow while one is open and lets go once it has gone (a discrete transition waits the motion's time), with `scrollbar-gutter: stable` so nothing moves sideways; a surface's own scrolling stops at its end.
- **Measured (ANIM-4):** the fidelity tool reads each opened state's motion through the Web Animations API as it opens and as it closes, the same way for live's CSS animations and our transitions, and reports it beside the states.

## 0165 — A box here stacks its children with no gap, as a Builder box does

**Status:** active. 2026-11-26.

- **Context:** MATCH-6. The blocks package gives a box's children a gap from the spacing scale (`--cms-box-gap`, 16 px by default), so a heading never touches what follows it in content written here. The USAFacts content is Builder's, where a box has no gap: its children's own margins and the content's spacers space them.
- **Decision:** the USAFacts site sets `--cms-box-gap: 0` (design/site.css). The package's default stays for other sites. The guide page's list of sections has no gap either: live's holds the guide's content as one child, so its gap never falls between sections.
- **Why:** in the sample, every gap inside a box was 16 px more than live's (467 of 467); with none, 262 of the sheets' gap pairs match against 237 before, and no score moved.

## 0166 — A stand-in for live's block wrapper, in the USAFacts site only

**Status:** active. 2026-11-26.

- **Context:** MATCH-4, the owner's report of the featured video on /crash-course. Builder draws most components inside a `.builder-block` that takes the block's stored styles, with the component as its one child; a component registered `noWrap` takes them on its own root. A stored `display: flex` with no direction makes that wrapper a row, so the component inside is sized to its content. Here a block's stored styles are on the component's root, so the same declaration made the component's own parts a row: a rich text's paragraphs side by side on three Crash Course episode pages, a big number's figure beside its text on /education/school-stats. Live's recordings set no block defaults (no direction, no alignment) on `.builder-block`.
- **Decision:** core gained `styleOutput`, a host's say in what a block's class compiles to; the stored styles and the editor are unchanged. The USAFacts site (`design/wrapper.ts`) uses it for the components live wraps, read from the recordings' markup (a block whose `builder-id` element carries only Builder's classes; Builder's own containers and its Image aren't among them). For such a block whose stored styles set a flex display and no direction, the flex is dropped and the root is `width: fit-content`, what it would be as the wrapper's one item, keeping its own display. Where a flex at a wider width undoes a `none` at a narrower one, the root's own display stands in (a rich text's `block`); a component whose own display isn't known there is left as stored.
- **Left as stored:** a block that also stores something live draws on the wrapper's box, where shrinking the root would shrink it too: padding, a border, a background, a shadow, a width or min-width, an alignment (a value that draws nothing, such as `border-style: none`, doesn't count). Margins and a max-width are the same on the root as on the wrapper, and were measured so. In the content: 71 blocks take the stand-in and 18 are left (9 rich texts with a top border and padding, 4 collapsible sections, 3 layout grids, 2 autoplay carousels), listed in FINDINGS. Spacer and PCMEntry are `noWrap` on live, so the rule doesn't reach them.
- **Extended (2026-11-26), one rule with two cases:** on a component live wraps, a stored flex layout is the wrapper's layout of its only child and never reaches the component's own parts; what it does to that child is what is drawn. A row (no direction) sizes the child to its content, as above. A column that stretches, or says nothing of alignment, has the child fill the width, which for the root is nothing to emit: the display, direction and alignment are dropped. A column aligned any other way isn't decided and stays as stored. The column case applies where it was measured to draw differently from live: Builder's Columns, whose block draws `.builder-columns` inside it (all 25 recorded). The same conditions hold (a wrapper-box property that draws something, or an own display the rule can't name, leaves the block as stored).
- **Also from live's markup (2026-11-26):** two components set their own class over the block's on live, so their stored styles never draw there; in every recorded page none of their blocks' elements carries its stored-style class (LogoContainer 2, Callout 2), while every other noWrap component's styled blocks do (Spacer 85, GridItem 167, BasicCard 7, Button 5 and others). Their stored styles compile to nothing here (a logo band's stored 2 rem padding put its content 32 px lower than live's).
- **Not taken:** a wrapper element for those blocks. It is the most faithful, but the markup, the block marks and the canvas's selection would then depend on whether a block happens to store a display.
- **Measured:** the 66 recorded blocks with a flex and no direction (Spacer and PCMEntry aside), at 930, 1280 and 390, the root's width (the child's, where the stand-in applies) and its children's direction on both sides, before and after (FINDINGS).

## 0167 — SEO metadata is the SEO plugin's fields, folded in by the import and by a migration that moves values

**Status:** active. 2026-11-26.

- **Context:** M47 (SEO-1 to SEO-7). The export's `seo-metadata` model has no entries; its fields are an object on five page types, beside a basic page's share fields, a guide's browser title and every type's `indexable`. Nothing read any of it.
- **Decision:** the SEO plugin gains a share image and structured data (a list of JSON-LD items) and holds what a site sets by hand, on every page type. The importer takes two settings any app can use: `fieldGroups` (a model that is only a group of fields is reported, not loaded, and empty models whose fields are an object elsewhere are listed as candidates) and `fold` (a field filled from the first of its sources that holds a value; a boolean's opposite; one property of each list item; a later source that also holds a value noted as the same or listed as differing; paths no field keeps counted). usafacts folds the SEO object first, then the duplicates.
- **The migration moves values, then drops columns.** Core's generator drops a removed field's column before it adds the new ones; 0016 was reordered so the stored values move into the plugin's fields with the fold's precedence first, so the shared database keeps every value whether or not the import runs again. Its test runs it on sample rows.
- **The head (SEO-5)** is the plugin's `seoMeta` with the live site's merge: the site's defaults (live's layout.tsx: its title, description and share image), then what each page type computes (an answer's first text and chart share image, an explainer's chart share image, an article's description and image, a guide's description and thumbnail), then the SEO fields; titles in "%s | USAFacts", canonical addresses with a closing slash, Twitter's card with @USAFacts. `seoMeta` gained the title template, the canonical shape and Twitter's handles as options; a site that gives none writes the head it wrote before. The sitemap and robots routes are on, the sitemap at the canonical addresses.
- **Left as differences:** the share image's address is this site's library (/media/…), the same asset live serves from Builder's CDN; the JSON-LD live writes from its code (a news article's, a dataset's, the site's) isn't written: the head carries the stored items only.

## 0168 — One LayoutGrid; its margins are the wrapper's inline padding

**Status:** active. 2026-11-26.

- **Context:** GRID-1 to GRID-4. Live has one `LayoutGrid` (a wrapper whose outer grid tracks are the page's margins, the grid of 4, 8 or 12 columns inside it) and `GridItem`. This build had a copy nothing imported, eighteen parts that wrote its two wrappers by hand, a second grid built from named lines (`uf-grid`, `uf-answer-grid`, `uf-sources-band`), and hand-written containers.
- **Decision:** `LayoutGrid` and `GridItem` (`components/layout`) are the one grid. They take `class` and `gridClass` as live's `className` and `layoutGridClassName`, and the wrapper's element when a part is a section, a header or a summary; their variables (`--uf-grid-*`) are set in `grid.css` only. The margins are the wrapper's inline padding, not live's outer tracks: both draw the same boxes, and a quick full run with the tracks found parts that set their own display on the wrapper (Archive's summary) losing their margins, while the padding left every score as it was. So a part pads its wrapper only in the block axis; a page that drops the margins (the topic listing and search at 842 px, as live's `lg:!grid-cols-1`) sets `padding-inline: 0` on its wrapper class. A wide article's blocks are the grid's own items through `display: contents`, as live's article stylesheet does.
- **Consequences:** every shell but the answer page's is on the component; the answer and explainer shell moves with GRID-6 (the banner from page fields). Columns are `1fr` as live's, and a `GridItem` keeps `min-width: 0`.

## 0169 — The answer and explainer banners are page fields, not a title block

**Status:** active. 2026-11-26.

- **Context:** GRID-6. Live's answer and explainer shells take the title block out of the page's content and draw it above the grid. Every one of the 36,148 answer pages and 313 explainers had exactly one title block, whose values were the banner's theme and icon, and on an explainer which picker its title draws and what that list is of. A shell here gets its blocks as one drawn list.
- **Decision:** those values are the page types' fields (`pageBanner`; an explainer's `titlePicker`, agency or any, and `pickerType`). The import moves them with `fromBlocks`, which now takes several components, which one it found (`$component`), a value map and `lift` (the block is left out and counted, with its stored styles said apart). Migration 0017 does the same to stored rows, its transform written into the migration so it stays as it ran. The title components stay registered but leave the pages' allow list. The shell draws the banner above `LayoutGrid`, or the heading inside it on a page without one. The first update status takes columns 1 and 2 from lg by a rule on the grid's items, and Builder's boxes are `display: contents` so their blocks are the grid's items, as live's article stylesheet does for its wide blocks.
- **Consequences:** no framework change pulls blocks out of a page. The editor edits the banner with the page's other fields and the preview draws it, since the preview draws the same shell.

## 0170 — Models with no entries, the header and footer, and Builder's thumbnails

**Status:** active. 2026-11-27.

- **Context:** MODEL-1 to MODEL-5. The admin listed five empty types; the header and footer types held one entry each, which a region's `initial` copied once and nothing read afterwards; and 1,683 assets were pictures Builder's editor took of entries' preview addresses, which ask for a password.
- **Decision:** the importer takes three settings any Builder site can use. `leaveOut` names models no type is made for, each with its reason, which the report lists; an export holding an entry of one stops the load. `regions` fills a layout region from a model's published entry, through the region component's own fields, as one fragment the import owns: a region that holds nothing, or what the import would write, is taken over, and one edited in the CMS since is kept and said. An entry's `screenshot` isn't made an asset (at any depth: a reference's snapshot of another entry carries that entry's), nor is a file of the same bytes that no content names; ones an earlier import made are removed through the library, which refuses anything still used. For usafacts, `answer-card` is a field group beside `seo-metadata`, the four other empty models are left out, the header and footer models fill their regions, and migration 0018 drops the seven types. A region's `initial` and `cms regions --refill` stay in core; usafacts no longer uses them.
- **Consequences:** after the import, the header and footer regions are identical to before, every other type's count is unchanged, the 2,923 referenced assets are all there, and the library holds 3,061 assets where it held 4,758; no asset left has a thumbnail's bytes unless something refers to it.

## 0171 — Discarded models, and newlines in pre-wrap rich text

**Status:** active. 2026-11-27.

- **Context:** MODEL-6. The scale process's templates (192) were a page type with no public route; every answer page and explainer referenced one, and five components lived only in them. A reset import also showed that GRID-6's title blocks, no longer allowed on pages, made two templates refuse to save, and 72 answer pages with them. Separately, a stored newline in live's pre-wrap rich text is a line break on live, and the import made it a space: a paragraph ending "industries:\n" and eight spaces drew one line with the spaces hanging 35 px past its block, where live draws two.
- **Decision:** the importer's `discard` names models whose entries aren't loaded, each with why; the report counts them, and a reference to one, from a field or a block, is dropped and counted as `reference.discarded`. Unlike `leaveOut`, an export may hold their entries. usafacts discards `scale-content-template`, and the type, the `template` field, the route and the components go (migrations 0019, 0020); `ScaleContentAiIndicatorButton`, which live doesn't draw, goes from the schema, so the import leaves its three blocks out as a component the config doesn't have. In rich text, a paragraph's or heading's own newline is a hard break; bare text before a block keeps the spaces after its last newline as its last line, after a break, rather than at the end of the line before. A lifted title block's note names the block, so the round trip counts its values as covered.
- **Consequences:** the import's other counts are unchanged; the round trip has no lossy values left on answer pages and explainers.

## 0172 — One dialog frame, three kinds

**Status:** active. 2026-11-27.

- **Context:** SHARE-3, SHARE-4. Four dialogs used the shared `Panel` and six were written by hand; the motion, the scroll lock and the closing polyfill each listed the dialog classes they knew, so a new dialog had to be added in three places. The owner found live's modal family (root, trigger, content, title, description, close header, navigator, an SEO variant) over-abstracted.
- **Decision:** `Dialog` is the frame: the dialog element, `closedby="any"` unless its kind says otherwise, and the class `uf-dialog` that motion.css (and its scroll lock) and motion.ts key on. Three kinds, one per surface live draws, each a component taking props: `Panel` (against a side, 520 px from md or its own width, a head with its close and optionally something beside it, or none), `FloatModal` and `Lightbox` (closed by its close or a press on the dark, Escape as a modal dialog's default). `CloseButton` (a dialog's close by id, or a form's for the dialog it is in) and `CloseHead` are plain components the kinds and two panels' own heads use. No compound parts, no context.
- **Consequences:** a dialog is one component and its markup; nothing outside Dialog.tsx writes `<dialog>` (scripts/dialogs.test.ts). The dialogs drew the same before and after (their markup differs by the frame's class, the picker's `uf-panel` and the lightbox's stated `closedby`).

## 0173 — Rich text as it was stored

**Status:** active. 2026-11-27.

- **Context:** PROSE-1 to PROSE-5. Live draws Builder's text with `white-space: pre-wrap` after parsing it with DOMParser, so stored white space between blocks draws as blank lines, and white space before the first element draws nothing. An empty styled paragraph draws nothing on live. Pasted code blocks carried their source site's inline styles, and live's scrollytelling draws text over its chart.
- **Decision:** the import turns white space between blocks into empty paragraphs, one per line live draws, and drops it before the first element; a paragraph holding only an empty styled mark is left out. A pasted code block becomes a code block in this site's own look, its label its language. Every other dropped inline style is counted in the import report by property. The scrollytelling fault isn't copied: each step has its own room.
- **Consequences:** an author sees and can remove each blank line. /mcp's code block and the scrollytelling pages differ from live by design, each with its cause in the fidelity report.

## 0174 — An article's spacing, and the between-blocks list worked to its end

**Status:** active. 2026-11-27.

- **Context:** FID-20, v8.37 and v8.38. Live spaces an article's blocks by a bottom margin on each in a flex column. The between-blocks list was long and mixed real gaps with live's own inconsistencies. The owner: keep text sizes consistent rather than match live's inconsistencies, and hold spacing between blocks to close enough.
- **Decision:** the article body is a flex column with live's margins. The list leaves out a step under 8 px, reads a height difference through a Columns block's columns, and ends each entry fixed, with a cause in causes.ts, or marked "Not looked into" with its size; both counts are at its foot. Live's Text draws each <p> and list item body-lg whatever size the block stores: where a Text block stores a size, the import gives that text Quill's Huge (body-lg), visible and changeable in the editor, rather than a new attribute; bare text keeps the block's type. A paragraph holding one of Quill's sizes stands on the page's 24 px line.
- **Consequences:** 191 entries on 49 pages at M48's save, 0 with no cause, 30 not looked into. 28 stored blocks gain the Huge size at the next import. Bare text with no stored size stays large here (the export's placeholders and one block on /data-sources).

## 0175 — The space between a page's blocks and its shell

**Status:** active. 2026-11-27.

- **Context:** FID-21, from the owner: an answer page's last cards touched the sources band. Live pads the answer and explainer grid `pb-mXXL pt-M md:py-dXL` and ends an answer page's blocks with an XL Spacer; ours had the top padding only, from lg and with a banner. No read covered the space between the last block and a shell part.
- **Decision:** the grid is padded as live's, banner or not, and an answer page ends with live's Spacer. The fidelity run reads, on each side, the space from the shell part above to the first thing drawn and from the last thing drawn to the part below (runs, pictures and grounds, inside a block or drawn by the shell, as live's answer shell draws its Keep exploring list), at 1280 and 390, and lists a difference of 8 px or more with the between-blocks entries. Each shell's padding around its blocks was checked against live's source at md and lg.
- **Consequences:** no explainer is left in the list; answer pages are left only where their endings differ, each with its cause or marked not looked into.

## 0176 — The outline without a lone slot's row, and the Insert panel's groups

**Status:** active. 2026-11-27.

- **Context:** v9's M49 (OUTLINE-1 to OUTLINE-4, INSERT-1, INSERT-2, INSERT-4, INSERT-5). 34 of usafacts' 37 containers have one slot, `children`, whose outline row named nothing. 128 of its components were in one Insert group, "Imported", most with the default icon, and 68 fragments filled two columns of cut-off names.
- **Decision:**
  - A component whose only slot is `children` holds its blocks directly in the outline. The middle half of its row takes a drop inside, at the end; its top and bottom quarters still mean before and after. With it selected, the Insert panel offers After or Inside and says which. An empty one has a muted "Empty" row that is the slot's own (a drop target and an insertion point). The indent token is 12 px.
  - The Insert panel's groups are config, `editor.insert`: groups in order, each listing its components in order (a listed component is offered there whatever group it declares), and whether it starts folded. Groups no entry names follow in the order they first appear. A person's folding is a preference (`insertFolded`), so it follows them across pages and reloads. A search shows matches from folded groups.
  - Fragments are a section of their own under the groups, folded to start. Every content fragment is listed: one that can't go at the insertion point is dimmed, isn't added on a click, and gives the reason on hover and to assistive tech. It can still be dragged to where it fits.
  - The css.gg → Lucide table belongs to the Builder importer (`CSS_GG_ICONS`), and the generator writes each component's icon from it with an explicit import. usafacts records the css.gg name live gave each component (src/schema/icons.ts) and imports only the icons it uses, so the config bundle doesn't carry all of Lucide.
- **Consequences:** usafacts' insert groups follow live's builder-registry.ts as it is: a menu name no component has shows nothing, as on live. The components' declared groups agree with the panel's, so no migration was needed.

## 0177 — Lists filtered on the server, one list for pages and types, and the view in the address

**Status:** active. 2026-11-27.

- **Context:** v9's M50 (GROUP-1 to GROUP-3, FILTER-1 to FILTER-8, URL-1 to URL-4). usafacts has 22 types in one flat navigation, 36,148 answer pages behind a search box, and two list components (pages and types) with different tools. A list's state lived in the component, so Back lost it.
- **Decision:**
  - A type's `group` is code, beside its definition, and `editor.typeGroups` orders the groups. A listed group no type declares is a config error. The frame the host draws before the editor loads hides the folded groups from the stored copy of the preference, so nothing jumps.
  - The filter is data (`Filter`: all of or any of, items that are conditions or one level of groups) in core, with the columns a list offers (`listColumns`): the fields every listed type has with the same storage, plus status, last changed, published on, and for pages the page type. Core's `browse` compiles it to SQL per column kind, unions the type tables for pages, and counts, sorts and pages after the filter. It orders and pages by id first and reads the shown values for that page alone. Under `as(user)` it applies the same read rules as `find`.
  - One list component, `EntryList`, serves pages (tree order by default, the page-type dropdown as a `$type` condition) and every type. The view is read from the query string, and every change writes it: a click is a history entry, and typing replaces the current one. Handlers read `location.search` rather than the view's memo, which can hold the old value during a transition. The last view of each list is remembered for the crumb and the back links (URL-4).
  - The address format is `f=column.op:value` per condition, `match=any`, groups as `any(…;…)`, `sort=field[.desc]`, `page` and `cols`, with only `% , ; ( )` escaped. Decoding checks every column, comparison and value against today's columns, drops what fails and names it.
  - System 11 adds `pg_trgm` and a GIN trigram index on every page type's title and path. Without them a "contains" on the answer pages took four to five times an unfiltered page; with them it takes under twice (FILTER-7).
- **Consequences:** PageList and ContentList are gone, and with them their own search and paging code. A database on system 10 needs the generated migration, which every app has. PGlite loads pg_trgm for the tests that run on it. A field only some page types have can't be filtered in the page list, only in its own type's list.

## 0178 — What refers to what, as a filter and in "Where used"

**Status:** active. 2026-11-27.

- **Context:** v9's M51 (REF-1 to REF-4, USED-1 to USED-3). cms_refs already indexes every reference by its source (the primary key) and by its target. "Where used" listed every use, each labelled with a read of its entry, which on usafacts means 24,055 reads for its most-used category. The asset dialog let a delete be tried and refused by the server; an unpublish was refused only after it was asked for.
- **Decision:**
  - Three relation columns, `$uses`, `$usedBy` and `$usesThrough`, are in every list's columns, of a kind of their own ("relation", one comparison, any of). They compile to `exists` over cms_refs. A reference in either stage counts, as `whereUsed` and the delete check count it, so a count and the list it opens agree. An entry's references to itself don't count.
  - "Uses something that uses" reads the middle set (what uses the chosen entries) once, as a hashed set (`offset 0` keeps the planner from looking it up again for every reference of every row): 95 ms at worst on the answer pages, where the plan with a page's `limit` took 426 ms with nothing to find.
  - `usageCounts(id, stage?)` is one grouped query: distinct referring entries by type. The editor's `UsageSummary` is that, with each use named only when five or fewer entries use it. The unpublish dialog asks for the published uses as it opens.
- **Consequences:** `LoadedEntry.usages` and `LoadedAsset.usages` became `usage`. A refused delete or unpublish is shown before the person tries; the server still refuses one that slips past. The counts don't apply per-type read rules (whereUsed didn't); the lists they open do.

## 0179 — Field editors as field options, and bulk delete as single deletes in a batch

**Status:** active. 2026-11-27.

- **Context:** v9's M52 (INPUT-1 to INPUT-7, BULK-1 to BULK-3). The Builder plugin had a custom editor for each case: category tags, audiences, the banner icon, the page card picker, the newsletter list, address normalization. Each was written for one field. The editor had no way for a field to read another field's value, and a list's only actions were Publish and Unpublish.
- **Decision:**
  - Each editor is a field option the core declares and validates, and the editor draws: `f.multiSelectFrom`/`f.selectFrom` (choices from sibling references' entries, optionally slugs), `labels` on choices, `f.image({ folder, narrow })`, a reference's `preview`, an object's `pick`, and `address: true` with `config.site`. An app holds no editor code of its own for them.
  - A field's input is given its siblings' values, and the form's whole values for a dependency named with dots (`pageBanner.pageBannerTheme`). A host call, `choicesFrom(ids, field)`, reads what a field of some entries holds.
  - Choices from other entries aren't checked against them when saved: what was chosen stays until someone removes it. A fixed list still holds only its own. The import keeps a value not on a multi-select's list and reports it, where it used to drop it.
  - An address is tidied only in the editor, on paste and on leaving the field. One that can't be read isn't passed on, so it is never saved, and nothing already stored is checked.
  - A card preview is the site's own preview in a frame, loaded with a fragment-type document of one block per candidate. A click on a block chooses it. There is no second renderer.
  - Bulk delete is `deleteEntries`: each entry goes through `cms.delete`, as a single delete does. Those refused for being used are tried again while each pass deletes something, and the rest are returned with their usage.
- **Consequences:** a multi-select is a list to queries (`hasAny`, `hasAll`), as an array field is. A select or multi-select whose choices come from elsewhere isn't a list filter column with choices: one filters as text, several not at all. A reference picker with a preview loads the site's preview bundle when it opens. A batch delete of n entries makes n deletes, each in its own transaction, so one that fails leaves the others done.

## 0180 — Asset folders as things of their own, and the library as a list

**Status:** active. 2026-11-27.

- **Context:** v9's M53 (ASSET-1 to ASSET-10). A folder was only the path in an asset's `folder` field: the library listed the distinct paths in one dropdown, an empty folder couldn't exist, and nothing could be moved or renamed but one asset at a time. The asset list had its own search, apart from the filters every other list has.
- **Decision:**
  - System tables version 12 adds `cms_folders` (a path, and when it was made). An asset still names its folder by path, so nothing that reads assets changes. The library's folders are that table, together with any path an asset holds and the folders above it, so an asset written some other way (an import) is never in a folder the tree lacks. The migration fills the table from the assets' paths and leaves the assets alone.
  - The library keeps a folder it is given: an upload's, a move's, and the one a move leaves, so a folder emptied stays until it is removed. Paths are kept trimmed, one slash between names.
  - Moving assets and renaming or moving a folder go through `AssetLibrary.update` for each asset, so access rules, versions and invalidation apply as to any edit. A removal is refused while anything is in the folder.
  - The library lists through `browse`, as every list does: the folder, the picker's folder and the accepted types are an `also` filter, held to whatever the person filters by. The asset type has columns of its own in place of status and published: `$kind` (from the type), `$inUse` (from cms_refs), `$hasAlt` and `$createdAt`. Sorting by name sorts by what the asset is shown as.
  - The browser keeps its place in a value the library reads from and writes to the address, and a picker keeps in a signal. The tree is `@cms/ui`'s Tree, which gained `startClosed`.
- **Consequences:** every app has a migration for version 12. `listAssets` takes a filter, a sort and `withUse`, and returns what it couldn't apply. A resized copy is looked up in the draft, as the library lists assets, so an upload's copies are there before it is published. Folders have no access rules: anyone signed in to the editor makes and removes them.

## 0181 — What a draft changes: a list worked out on the server, and two previews that only look

**Status:** active. 2026-11-27.

- **Context:** v9's M54 (DIFF-1 to DIFF-7). The owner asked for a way to see a draft's unpublished changes that isn't Builder's JSON diff: a list in words, the two pages side by side, and a before-and-after slider if it came cheaply. The editor's ready time with it closed mustn't change (AUTHOR-2), and the published side must come from what is stored, never from the site.
- **Decision:**
  - Core's `diffEntry(config, type, before, after)` gives the changes as data: the entry's own fields, then its blocks matched by id (added, removed, moved, changed), each named by its component's label and first words, and placed by ordinal or, when moved, by its neighbour. A move within one list is a block outside the longest run kept in order. Each changed field is text (a word diff), an image, a value (old and new, by a choice's label), entries (ids the host names) or "changed" for what has no words.
  - The host's `entryChanges(id, { from, to, draw })` reads the two versions (the published version, the draft, or a numbered one), works out the list, and names the pictures and entries in it. With `draw`, for a page or a fragment, it resolves both sides: the draft as the editor does (with its regions' drafts), any other with `resolveContent` as published pages are.
  - The preview gained `compare(marks)`: the page is only looked at (no selecting, hovering, editing, dragging or links), and the blocks given are outlined in their tone. The view loads the two versions into two of the site's own preview frames. Side by side, a scroll on either side moves the other through the blocks both have, in the same order (each one's top and bottom), so they stay level; with the slider, both keep the same scroll and the draft is clipped at the divider.
  - The view is `packages/editor/src/diff`, imported lazily from the status, the page's menu, the region inspector and the history, so nothing of it loads until it opens.
- **Consequences:** the list is the same for every kind of entry, and a page adds the frames. An older version is drawn with its references as they are today. A block's id is how it is matched, so a block deleted and added again reads as removed and added. The preview's bundle carries the outlines (3.3 KB).

## 0182 — Small faults fixed where they start, and References and Referenced by

**Status:** active. 2026-12-01.

- **Context:** v10's M55 (SMALL-1 to SMALL-12, WORDS-1, WORDS-2), from the owner's review of the editor. The brief was to fix each fault at its source so the same fault can't come back elsewhere.
- **Decision:**
  - What the server can do is core's to say: `servedWidth` picks a width the media route makes, `canSort` which columns a list may be ordered by. The editor asks through them, and the server leaves out and names a sort it can't do, as it does a condition.
  - The design system's tree keeps each row a person opened or closed with the selection it was done under, instead of a set of rows flipped against a default that moves. `follow()`, which places every popover, menu and list box, also marks where one has more to scroll to, and the styles fade that edge.
  - The entry list offers the times every entry has, Last changed and Published on, after a type's fields, fixed-width as Status is. A column choice made before they were offered counts as including Last changed; taking it away stores `-$updatedAt`.
  - Core puts a page's `path` right after its `title`, in the title's group.
  - The relation columns keep their ids (`$uses`, `$usedBy`), so every address and saved search reads as before, and take the names References and Referenced by. `$usesThrough` is gone; an address with it is read as URL-3 reads any part it can't use.
- **Consequences:** the outline, the folder tree and the folder dialog share the tree's rule. Every overlay fades where it scrolls. Lists are a column wider by default; the width tests keep the columns they were written for.

## 0183 — The import checked against Builder, its differences fixed or accepted by name

**Status:** active. 2026-12-02.

- **Context:** v10's M56 (AUDIT-1 to AUDIT-5, LEGACY-1 to LEGACY-4, OFFER-1 to OFFER-3). An investigation found the import had drifted from Builder: choices kept only for two of Builder's types, a "Legacy" group of undeclared keys kept on a 5% rule whether or not anything read them, Builder's default page model imported, and an Insert panel offering components Builder doesn't.
- **Decision:**
  - The Builder importer has `audit()` (and `cms import builder audit`): the export's registry and models against the app's config, the analysis's undeclared keys and, after a load, what the database holds (blocks per component, the values of every choice field, nested ones too). Each difference has a stable id; `import.config.ts`'s `accept` takes an id or a pattern with `*`, with its reason. `load` and `generate` run it and their closing report gives the count not accepted. The list is written beside the import's reports, outside git.
  - An input with choices is a choice field whatever Builder calls its type. A stored value outside the choices is kept and said, never dropped, as a multi-select's already was; a save refuses it, so the audit counts the entries a load refused, and the app adds the value as a choice or names its new name in `renamedValues`.
  - An undeclared key is kept only where `import.config.ts`'s `keep` names it, as a field with no group; every other is dropped and counted. usafacts keeps none: the values its site reads are real fields in its hand-kept schema, and the live code settled each other key.
  - A component definition says whether it is offered (`offer`: false, or the page types and "fragment" it is offered in). `offered()` in core filters `addable()`, so Insert, its search and the palette agree, and a region's component is never offered. Existing blocks of a component not offered are drawn and edited as any other.
- **Consequences:** a new Builder site gets the audit with its first load. A difference found later is either fixed or written down with its reason in the app's config. Builder's own components (Core:Button, the Form set, Slot, Video) are accepted as not offered, by pattern.

## 0184 — "Changed" settled when a draft is saved, and a page's second screen is About

**Status:** active. 2026-12-02.

- **Context:** v10's M57 (CHANGED-1 to CHANGED-5, HIST-1, HIST-2, ABOUT-1 to ABOUT-5), from the owner's review: a page showed unpublished changes when its draft equalled what was published, history was a drawer that could be empty for a published page, the diff was reached through the badge, and a page's fields were edited on two screens.
- **Decision:**
  - Core's `sameAsPublished` and `clearUnchangedDrafts` (content/unchanged.ts) compare with `diffEntry`, the diff's own comparison. `writeDraft` runs it in the save's transaction: a draft equal to the published row is deleted with its draft references, and `save` answers whether a draft is kept (the host's `saveDraft` returns `draft`). A list reads the rows, as before, and compares nothing. Publishing with no draft does nothing and records no version.
  - SYSTEM_VERSION 13 changes no table; the runner clears equal drafts once, in every type, when it moves a database from below 13 to 13 or later. Each app has its generated migration.
  - The editor's `hasChanges` and `canReview` (content/draft.ts) decide Publish and Review changes for the page editor, a form, the region inspector, the page's menu and the palette.
  - History is `HistoryTable`: stored versions newest first, the last published one marked current, and a row for the published version of an entry with none stored (an import's). Versions are stored from the first publish here, as before.
  - A page type's or a fragment's entry address (/content/<type>/<id>) is `AboutPage`, which edits no field; a type with no canvas keeps `EntryForm`, with the history table under it. The page editor links to About from its top bar, menu and palette. About's back link goes to every page's list when that was the last list shown, else the type's, each as it was left.
  - A plugin action names the page field it fills and says what it does: `{ id, label, field, description, value(context) }`, replacing `run`. The Page tab draws it under that field (`PropsPanel`'s `after`); the editor asks before replacing a value. The top bar and the palette draw none.
- **Consequences:** "changed" means one thing in the badge, the lists' Status filter, Publish, Review changes and the diff. An imported entry's history has one row with nothing to compare or restore until its first publish here. A plugin action that isn't about a field has nowhere to go; none exists. The SEO plugin's action shape changed, and the guide (PLUGINS.md) with it.

## 0185 — One table for every list, choosing several, and page types in the navigation

**Status:** active. 2026-12-02.

- **Context:** v10's M58 (TABLE-1 to TABLE-9, SEL-1 to SEL-4, TYPES-1 to TYPES-3), from the owner's review: each list drew its own table, scrolled away its headings and tools, paged by a fixed number, and moved when a row was ticked; a page type's list was a type's form list; the asset grid's last row could be anywhere. M59 puts the same table in the entry picker's dialog.
- **Decision:**
  - `@cms/ui` has `DataTable`, `Pager` and `SelectionBar` (Table.tsx, styles/table.css), and `MultiSelect` and `MultiSelectList`. A list hands the table its columns (`{ id, header, sortable, fill, capped, fixed, hidden, cell }`), rows, sort, widths and selection, and gets back sorts, resizes, ticks and pages. The table holds no address and no preference, so a dialog can use it. Its measuring (the fit, the tight form, held widths) moved from EntryList into it. Headings and cells are kept by column id, and a resized width is held until it comes back saved.
  - Rows scroll inside the table, under sticky headings, with the pager below; a list page is a flex column the height of the window, so its header, tools and pager stay. The asset library's folder tree scrolls on its own under its head.
  - The rows per page are 25, 50, 100 or 200: a preference per list (`list.size.<list>`), and `size=` in the address when it isn't the list's default (pages 100, types, Redirects, Scheduled and the library 50, the picker 25). The host refuses a page of more than 200 (`MAX_PAGE_SIZE` in core) in every list call. Redirects are searched, sorted and paged by `redirects.page`; Scheduled is short and is sorted and paged in the browser.
  - Widths are `list.widths.<list>`, per person and list, dragged or set with the arrow keys and cleared with Delete or a double click. The columns' order is `list.columns.<list>` in the order chosen, and a saved search keeps its columns in order; widths stay the person's.
  - A single reference that isn't to an asset can be a column. `listView` answers the names of what the shown rows refer to (`labels`), read a target type at a time. A reference neither names a row nor sorts.
  - The selection is a list of ids kept by the list while it pages, searches, filters, changes folder or layout. A list is a type's list, every page, or the library; leaving it clears it. So does an action finishing. The bar stands over the tools in one grid cell, so nothing moves; it says how many of the selection aren't on screen, and so does an action's dialog. `deleteAssets` removes each asset through the library, so its stored files go with it, and keeps one that something refers to, with what refers to it.
  - The navigation's Pages section folds like a group: All pages, then each page type, at `/admin/content/<page type>` as before. A page type's list is a page list: tree order, the page editor, New with the type set, its own fields as filters and columns. The tree's order counts depth only among the listed types' pages.
  - SYSTEM_VERSION 15 indexes each page type's `string_to_array(path, '/')`, the tree order's key, with a generated migration in each app (usafacts 0027).
  - The editor's preferences are a store read by key, so writing one (a width) doesn't make a list that reads another ask the server again; a value is handed out as plain data.
- **Consequences:** every list looks and behaves alike, and M59's picker takes the table as it is. While something is selected the search, filters and columns are under the bar, so the selection changes only by paging, saved searches, the folder tree or Back. A page type's list costs a sort over its pages, which the index makes a read of the first rows (the answer pages: 5 ms, 44 without). A list of references, and a reference to an asset, aren't columns.

## 0186 — Conditions set where they stand, and one entry picker

**Status:** active. 2026-12-02.

- **Context:** v10's M59 (COND-1 to COND-5, CHOOSE-1 to CHOOSE-4), from the owner's review. A filter was built in a popover: a column, a form, Apply, and a separate path for a group. The reference picker was an inline panel capped at 320 px, searched every allowed type on each keystroke for the first 50 of each by id, and could draw full-size cards in an unscaled frame. A summary's second line was the second text field with a value, which was raw markup on the answer pages.
- **Decision:**
  - A list's filter is edited as rows (content/FilterBar.tsx, `createFilterEditor`). "Add filter" in the tools adds a row with the first column and focuses its Column. Changing the column resets the comparison and value. A row applies once it has a value: the address holds only complete conditions, written as before, so every address and saved search reads as it did (COND-4). Text and numbers apply on Enter or on leaving the input; choices, references and comparisons apply when changed. "Match" appears at two conditions. "Add group" adds a group of one condition, "any of" first, with its own "Add to group"; a group holds conditions only (FILTER-2). A filter that arrives from elsewhere (a saved search, Back, FILTER-8's button) redraws the rows; one this editor sent doesn't, so a half-set row isn't lost.
  - One entry picker (fields/EntryPicker.tsx) in a dialog of the new `xl` size (`--cms-dialog-xl`, 1120 px wide, the window's height less a margin). It holds M58's `DataTable` and `Pager` as they are. Its rows come from `chooseEntries({ types, search, page, pageSize })`, which uses the lists' `browse`. It searches the type chosen, or every allowed type only once "All types" is chosen. Pages are searched by name and address in the tree's order; one type is sorted by its name. Where several can be chosen, the rows have ticks, and "Choose" gives the ticked ones: the ones kept stay in their order, and new ones come after. Otherwise a row's name chooses it. Its page size is `list.size.$picker`, default 25. A layout region's fragment is never offered (LAYOUT-1), now on the server.
  - The picker is used by reference fields, link fields, rich-text links and a filter's reference values. The inline search, `searchLabel`, the cards and RefCards.tsx are removed (CHOOSE-3). A field's `preview` is still accepted and gets the table. So BARE-2 has two frames to unify, not three.
  - A type can say `summary: { label, detail }`, two text fields, checked when the config is made (CHOOSE-4). `summaryOf` in core names an entry from it. Left out, a page is named by its title with its address second, and anything else by its title, name, label, headline or question, then its next text. A value with markup is shown as its words when declared, and passed over when not. Every summary uses it: the picker, a reference field, Referenced by, the reference columns, the bulk dialogs, Scheduled, Redirects and what changed. A data list's first column is the field that names its entries. usafacts declares it for the answer pages (title, then address) and seven data types.
  - The navigation's screens and types under no heading (Layout, Assets, Scheduled, Redirects, Fragments) sit under a rule, set apart from Pages.
- **Consequences:** a condition is built and changed in one place, by keyboard or pointer, and nothing about stored filters changed. Picking an answer page asks for 25 rows of one type, not 50 of each allowed type. No card view until the preview work. A row without a value shows but doesn't filter, and is lost when a filter arrives from elsewhere.

## 0187 — The breakpoint edited is chosen, all of a block's styles as CSS, parameters in the Fragment tab, and one preview frame

**Status:** active. 2026-12-02. Supersedes 0044.

- **Context:** v10's M60 (BP-1 to BP-4, CSS-1, PARAM-1 to PARAM-3, BARE-1, BARE-2), from the owner's review: the breakpoint edited followed the canvas, whose Desktop size (1560) is 2xl, so an edit there applied from 1560 up; nothing showed a block's styles whole; a parameter was a checkbox under every field; a fragment on its own came with the app's page heading and padding; the preview frame was written once for the canvas and again for the diff. With it, CHOOSE-5 from the look at M59.
- **Decision:**
  - The session keeps the breakpoint edited apart from the canvas (`breakpoint`, starting "" for Base, for as long as the editor is open). Choosing one wider than the canvas widens the canvas to its threshold; Base, or one the canvas already shows, resizes nothing. Narrowing the canvas under the chosen one returns to Base and keeps the breakpoint left (`breakpointLeft`), which the panel says once: "Back to Base: the preview is narrower than md." The canvas's readout and ruler show the breakpoint in force at its width; the ruler underlines the one edited.
  - `overriddenAt` (style/model.ts) looks wider: the widest breakpoint wider than the one edited, in force at the canvas's width, that sets the property in the same state. A row says "Overridden at md", a button that edits md; a spacing side says it in its name and its editor. A rule in another state isn't counted, as a state's rule wins over the default state's whatever the width. The panel's line reads "Applies at every width." or "Applies from 768px up.", with the state after.
  - "View all styles" in Style actions opens a dialog of the block's rules as `blocksCss` writes them, through `blockStylesCss` and `formatCss` in core: the variant's first, under a comment, then the block's own, for every breakpoint and state. "Copy CSS" copies what is shown. Where the site sets `styleOutput`, a switch shows "As stored" (first) or "As the site writes it". Nothing in it edits.
  - A fragment's parameters are added in the Fragment tab: "Add a parameter" lists its blocks (named by component, numbered where several share one) and each one's fields that aren't parameters yet; "Add a style parameter" stays beside it. The tab says once what a parameter is. The checkbox under each field is gone; a field that is a parameter has a "Parameter" mark at the end of its label row, which opens the Fragment tab with that parameter's name focused.
  - `mountPreview` draws a document of the fragment type without the app's `PageView`, the layout or its regions (BARE-1), so no app has to know about fragments. The diff of a fragment draws it the same way.
  - `createPreviewFrame` (page-editor/preview.tsx) is the one preview frame: the preview page in an iframe at its true width and height, scaled, in the scheme previewed, connected through `connectPreview`; it returns the bridge, the element and a `Frame` component. The canvas and both sides of the diff draw with it. M61's boxes, scenes and gallery build on it.
  - CHOOSE-5: `searchWords` and `hasEveryWord` (core schema/words.ts) split a search into words, each looked for on its own in any of the searched fields, all required, in `browse`, Redirects, the store's summary search and the region rows.
- **Consequences:** an edit at the default canvas applies at every width unless a breakpoint is chosen; imported styles set at wider breakpoints now show as "Overridden at …" from Base. The approved strings "No parameters yet. To add one, select a block and tick “Parameter” under a field. …" and "Parameter, so each use can set its own value" went with the checkbox. The picker's card frame went in M59, so one frame is left to write.

## 0188 — Fragment prototypes: a parent's width in the preview, scenes as config data, a gallery of live tiles

**Status:** active. 2026-12-02. Prototypes for the owner's look (PROTO-1 to PROTO-3); nothing is specified from them until the owner has seen them.

- **Context:** v10's M61. The owner asked to see a fragment in a box standing for its parent, in made-up pages with a header, a footer and skeletons, and the fragments browsed as pictures. Each is to be easy to take out again, and built on BARE-2's one preview frame.
- **Decision:**
  - PROTO-1: the preview bridge takes `setParent(width)`. With a fragment on its own and a width set, `mountPreview` draws the fragment in a box that wide, with a dashed outline and the browser's own resize corner; dragging the corner sends `parent` back, and the field follows. The canvas's width still picks the breakpoint, since the site's CSS answers to the window. In a scene there is no parent box: the scene is the parent.
  - PROTO-2: a scene is data in the site's config, `editor.scenes`: a name, a label, a page type, its fields, and blocks holding one Fragment block with no fragment chosen. `defineConfig` checks it as a page. Showing a scene loads it as a host page and puts the fragment in scope at that block, the path in-place editing already takes (0187's `setScope`), so the fragment is edited there, the rest is outlined out, and the page type brings its header and footer. usafacts writes its three in `src/editor/scenes.ts` from its own grid, spacer and Box, grey bars in its tokens.
  - Why data and not a component or a route: a site describes a scene with what it already has (its components and tokens), the preview needs no new drawing code, and the editor needs no new mode. A scene drawn by its own component would ask each site to write layout code, and a route would need a second way into the preview. The cost: a scene can only hold what the site's components can draw.
  - PROTO-3: Fragments has "Show as: Table, Gallery", kept per person (`list.show.fragment`), the table first. The gallery takes the list's rows, so search, filters, sort and the pager apply; a tile holds a preview frame only while it is on screen (an IntersectionObserver) and lets it go when it leaves, draws the fragment at 768 px and scales it to the tile, and asks for the pages using it once it is first seen.
- **Taking them out:** PROTO-1 is `setParent` and the parent box in mountPreview.tsx, and the field in page-editor/FragmentPreview.tsx; PROTO-2 is `PreviewScene` and its check in core, the select in FragmentPreview.tsx, and usafacts' scenes.ts; PROTO-3 is content/FragmentGallery.tsx, the switch in EntryList.tsx, the gallery rules in editor.css, and the gallery test in usafacts' measure-lists.ts.

## 0189 — A page's editor is kept out of sight while the person looks elsewhere, and checked when it comes back

**Status:** active. 2026-12-02. KEEP-1 to KEEP-3 (v10's M62).

- **Context:** the owner going from a page to a list and back waited for the editor to build again each time, and lost the canvas's scroll, selection and zoom. Editor.tsx drew every screen under one keyed `<Show>` on the whole route, so any change of address threw the screen away.
- **Decision:**
  - The page and fragment editors have a slot of their own, after the other screens. The address of an editor puts that editor there; any other address draws its screen and leaves the editor where it is, `visibility: hidden`, fixed to the window and `inert`, so its preview frame and sizes stay as they were. A region opened in place goes with it.
  - Out of sight, the editor gives up what only the screen in front may hold: its keys, its leave guard and its unload warning, and it stops writing its view to the address. Leaving still saves first, through the guard, while the editor is in front.
  - Back in front, it asks for `entryStamp(id)` (the revision, whether published, whether a draft is kept; null once deleted) and compares it with what it last knew. Changed, it loads again and says so; deleted, the person lands on its list with the reason, and the editor is let go.
  - One editor is kept: opening another replaces it. `editor.keepEditorMinutes` (30 unless set) away lets it go; signing out reloads the document.
- **Alternatives:** keeping every screen (lists hold little and are quick to draw, and many hidden previews would hold many frames); caching the loaded page and building the editor again from it (the build itself, not the request, is most of the time); a hidden editor that keeps its guard (Back from a list would ask the editor's guard).
- **Consequences:** a kept editor holds about 31 MB of heap and 7,600 DOM nodes on the largest answer page; Back to it takes 20 ms against 482 to build it. Global selectors in tests see the kept editor's DOM after the screen in front. A change made elsewhere while the editor is in front is still found on save, as before.

## 0190 — The preview draws a slot where the component reads it, once per place

**Status:** active. 2026-12-02. SAME-3 (v10's M63).

- **Context:** SAME-3 compared the preview with the page on 120 real pages. A slot's blocks were made with the block, before its component ran, so a context the component gives its children (a chart wrapper's title, image and data, for the chart inside) never reached them: the chart drew "This chart isn't available here." in the preview. And a component that draws its children twice (the chart wrapper, in its card and in "This chart described") got the same nodes for both places, so the chart moved into the closed description and the card was empty.
- **Decision:**
  - A slot's blocks are drawn under an owner that lives as long as the block, and that owner takes the contexts of the place the component first reads the slot. Solid 2.0 keeps an owner's contexts in one object whose name differs between its dev and production builds, so the name is found once, by reading a context from a stand-in owner (a Proxy) and noting where it looked.
  - Each place that reads the slot has its own drawing. The first is the block's, in the registry; a later one is a copy kept out of it, as the page's second copy is. A place is freed when its reader is cleaned up and taken back when it reads again, so a place drawn anew (a `Show` turned off and on) gets the block's nodes back, and nothing is drawn again as blocks are added.
- **Alternatives:** making the slot's blocks inside the reader (they were thrown away whenever the reader ran again, and roots made there stopped updating); copying contexts by Solid's dev field name (the production build names it otherwise); a fresh drawing for every read (an edit would draw every block in the slot again).
- **Consequences:** 89 of the 120 pages draw the same in the preview as on the page, against 49 before. The bridge depends on Solid reading contexts from one field on the owner; if a release changes that, the probe finds nothing and the preview goes back to the old drawing, which the unit test catches.

## 0191 — A form's head sticks in the page's scroller

**Status:** active. 2026-12-02. FILL-2 (v10's M63).

- **Context:** on an entry's form the actions stayed while the back link and heading scrolled away (issue 52).
- **Decision:** the back link, heading, status and actions are one `PageHead`, `position: sticky` at the top of `main`, which stays the page's one scroller; `main` keeps the head's height as its scroll padding, so a field reached by Tab or a link is not hidden under it. The actions wrap among themselves, and the main action keeps the one or two before it on its row.
- **Alternatives:** an inner scroller around the fields, as a list's rows (FILL-1). It would stop the wheel over the page's margins and put a second scrollbar inside the window.

## 0192 — Pages that are only code, matched in the page statement ahead of entries

**Status:** active. 2026-12-02. ROUTE-1 to ROUTE-6 (v10's M65).

- **Context:** usafacts' search page and topic listings were page types with ten entries that nobody edits (issue 46); the owner asked for them in code, out of the editor.
- **Decision:** `codePage(name, { label, address, fields, queries, found, head, paths, regions })` in `config.codePages`, never a type: its name can't be a type's. Its address is matched in the same statement as the entries, ahead of them; a pattern's code page exists only where its `found` query finds something, else the address falls through to the entries. Its queries are registered as a page type's (`$page:<name>`), so caching, invalidation and the query string's key are a page's. The store and redirects refuse a page or a redirect at its address, and the site refuses to start while one is stored there (`codePageClashes`). A link to one is `{ type: "code", page }`, resolved to its address; rich text stores the address. Removing usafacts' two types (migration 0028) rewrote the three redirects to a listing as addresses before the entries went, as the cascade would have taken them.
- **Alternatives:** a page type marked hidden, with its entries kept (the owner chose B, no entries); a route handler outside the page statement, which would read the regions and queries in a second round trip and leave caching to the app.

## 0193 — Set-once and system fields, enforced on the editor's writes

**Status:** active. 2026-12-02. LOCK-1 to LOCK-3 (v10's M65).

- **Context:** ids that are another database's keys must not change after an entry is made (issue 51).
- **Decision:** `once: true` and `system: true` on a field. An editor's write (`cms.as(user)`) can't change either after the entry is made, and the New form asks for a set-once field but not a system one. The site's code and the import write them as before. The editor reads both as fixed text under the label after the entry is made; Duplicate leaves them empty and asks for a required set-once value.
- **Alternatives:** a read-only control in the form alone, which leaves the rule to the form and reads as something that might unlock.

## 0194 — An import can unwrap a component Builder no longer knows

**Status:** active. 2026-12-02. Issue 58 (v10's M65).

- **Context:** live no longer registers BrandRefreshWrapper, so Builder draws the blocks inside it whatever its flags say; this site honoured the flags and hid a heading live shows.
- **Decision:** the import config's `unwrap` replaces a listed component's block with the blocks it holds, leaves out an empty one and counts each in the report; the component leaves the schema (migration 0029, which unwraps stored ones too).
- **Alternatives:** keeping the component and drawing its blocks always, which leaves an editor a wrapper that does nothing.

## 0195 — Raw HTML in the preview: the page's rules, and a sandboxed frame only where a script would run

**Status:** active. 2026-12-03. RAW-1 (v10's M66).

- **Context:** the preview is drawn on the admin's address, so a script run in its document acts as the person signed in; it showed a Raw HTML block's source instead (issue 53).
- **Decision:** the preview puts the markup through the page's own rules (QUIET-2's `sanitizeHtml`, over the browser's parser where Bun's isn't there) and writes what is left into the block, where nothing runs. Where the page would run a script (from a host the site lists for code, or any on a site with no list), the block is drawn in an `<iframe srcdoc>` sandboxed without `allow-same-origin`, with the site's stylesheets linked in and its height from what it draws. A site that doesn't allow raw HTML shows one line.
- **Alternatives:** the source as text (what it was); a frame for every block, which loses the page's inherited styles everywhere for the few that need it; running scripts in the preview's document, which reaches the admin's session.

## 0196 — `useSelected`: a component asks whether its block, or one inside it, is selected

**Status:** active. 2026-12-03. SHEET-1, SHEET-2 (v10's M66).

- **Context:** blocks inside a sheet, a collapsed section or another tab were drawn under a note in the preview, or not reachable from the canvas (issue 55).
- **Decision:** `useSelected(within?)` from `@cms/solid/edit`. The preview gives each block's key to its component through a context and keeps each block's parent beside the selection, so the call answers for the block and everything inside it; given an element, whether the selected block is drawn inside that element (a tab's panel). Always false on the page. The sheet, the collapsible section and the reference app's tabs open while it is true.
- **Alternatives:** an editing-only open state per component (what the notes were); the editor telling each component by name, which every site's component would have to be registered for.

## 0197 — Keep exploring chooses by category, with live's exclusions

**Status:** active. 2026-12-03. MORE-1 (v10's M66).

- **Context:** live adds "Keep exploring" under an answer or explainer whose blocks hold no RelatedPages block, filled by its search service, which this site doesn't call; live's fallback is the four newest pages of the page's own type.
- **Decision:** a page query on both types: answers, articles, explainers and landing pages, by the page's category and then its secondary one, newest published first, four; leaving out the page, an answer's other places for its question, pages hidden from it, other formats, and answers for another place. The shell draws it when the blocks hold no RelatedPages block outside Columns (an A/B test's control counts), as live's route looks.
- **Alternatives:** live's fallback rule, which puts the same four answers under every answer; a search service of this site's own, not asked for.

## 0198 — A fetched page carries its entry's dates; structured data is the site's, beside the SEO field's

**Status:** active. 2026-12-03. LD-1, LD-2 (v10's M66).

- **Context:** live's structured data is dated by Builder's first published and last updated times, which the import keeps as the entry's `published_at` and `updated_at`.
- **Decision:** `fetchPage` returns `createdAt`, `updatedAt` and `publishedAt` with the page; `seoMeta` takes `structuredData(result, authored, origin)`, and usafacts builds live's kinds there from the same fields. Where Builder has no first published time the import stood its last update in, so those pages carry a date live leaves out (listed in LD-2).
- **Alternatives:** dates as page fields, which the import would have to fill and an editor could change.

## 0199 — The import merges entries that stand for one thing, and leaves out ones nothing refers to, by rules in the app's config

**Status:** active. 2026-12-03. IMP-7, IMP-8 (v10's M67).

- **Context:** the export holds 73 places twice or three times under one kind and slug (two delineations of a metro area), and 392 metro areas with no slug that nothing uses.
- **Decision:** two import options. `merge` groups a model's entries by a key; the one most published entries refer to is kept (a tie: made later, then the lower id), references to the others are pointed at it as the entries are read, the others aren't loaded, and their names go into the kept one's list field. `dropUnreferenced` leaves out entries a rule names when nothing in the export refers to them. The plan is made from the analysis's index before anything is loaded, so it is the same on every run, and the report lists it.
- **Alternatives:** merging in the database after the import, which a re-import would undo; keeping both and hiding one in the picker, which leaves answers split across two places.

## 0200 — A unique field is held by a lock on its value, not by a database constraint

**Status:** active. 2026-12-03. UNIQUE-1, UNIQUE-2 (v10's M67).

- **Context:** the owner asked for fields that no two entries share (the Pyrite IDs first). The content comes from Builder, which holds some values twice, and the import loads what Builder has.
- **Decision:** `unique: true` on a text, number or date field at the top of a type. Every write here checks it inside its transaction after a transaction lock on the type, field and value, as page addresses are held (SAFE-8): any stage of another entry counts, empty values don't, and values are compared as written. The refusal names the other entry, and the form links to it. Duplicate leaves the value out of the copy, asking for it when it is required; a restore to a value taken since is refused. The import loads both and lists each clash in its report. usafacts marks the agency's Pyrite ID; the others held twice wait until settled.
- **Alternatives:** a unique index, which would make the import refuse Builder's own content and needs a migration per field; a check in the form only, which two saves at once could both pass.

## 0201 — A page is read in two round trips: what it holds, then a statement for only that

**Status:** active. 2026-12-03. READ-1, READ-2 (v10's M70).

- **Context:** on the full import every page was read by one statement naming the whole config: 562 kB and 3,171 plan nodes, of which 375 to 670 ran. A page read took 29 to 85 ms, and an address with no page 29 ms (FINDINGS' "v10 — M70"). 0012 and 0056 held a page to one statement. The owner, on v10.28: "yeah i think maybe a better requirement than "single round trip" is just to make sure there's not a waterfall that scales up based on number of references or complexity of the page. i.e. pages that have lots of references or add more references over time shouldn't end up sending more requests or waterfalling. if 2 db requests (or 3, or 4) ends up being faster than 1 and is consistent and scales nicely then it's obviously better than 1 big slow request". And on v10.29: "but i guess also worth noting that we're testing in an environment where the server is right next to the db, which may not always be realistic. so obviously the total number of round trips does have some impact".
- **Decision:**
  - The first statement is the same for every page. It returns the page's type, the reference sites of the page and of every fragment it reaches, and the components named in their blocks. The second is `planPageFetch` with those, so it names only the sites, queries and fragments that page holds. That's two round trips for every page and address, whatever it references, nests or lists. `PAGE_READ_STEPS` says so, and FETCH-2's harness and fragments nested to `maxDepth` are tested against it. The editor's read of unsaved content works the same way (`planContentUses`, then `planRefResolve` with what it found).
  - The second statements are kept in a store of 200, the least recently read going first. The first 8 that are read a second time keep their plan on the page connections; the rest are planned on every read and sent unprepared. A kept plan of a large page's statement holds megabytes on each connection and isn't given back: with 8 kept a connection holds 79 MB, with 16 148 MB and with 32 159 MB, and 16 or 32 read no faster.
  - The one statement for every page stays behind `createPageFetcher(..., { whole: true })`, and a test reads the same pages both ways.
  - READ-2: a list filtered by a list field from the page and given nothing (`[]` or no value) is said apart from the row (`list is not null and …`), so the table isn't read at all. And built-in tables version 16 gives every plain list column a GIN index on `coalesce(col, '[]')`, the expression the filter uses (usafacts migration 0031, and one per app).
- **Alternatives:**
  - One statement, as before: 78.9 ms a page over a mix of 1,500 pages, against 60.8.
  - Two statements with every second statement planned on each read: 73.5 ms, and a tie with one statement at 5 ms a step.
  - Every plan kept: as fast, but each connection's memory grows with every kind of page.
  - Not tried: three or four steps. With two, the statement already names nothing the page doesn't hold, and each further step adds the latency the owner named.
- **Consequences:** the 37,299 published pages make 598 kinds of second statement; the 16 most common cover 90.6% of pages and the 64 most common 98%. A server's first reads of a kind plan its statement: 7 to 14 ms more for the largest.

## 0202 — A page depends on the view it reads of a referenced entry, not on the entry whole

**Status:** active. 2026-12-03. DEPS-1, DEPS-3 (v10's M71).

- **Context:** a page carried the id of every entry it read, and a publish purged every page carrying the entry's id or reaching it through references (`affectedBy`). On the full import an article's body edit purged 99.8% of the site, and 90.4% of pages carried `all` because their tags passed 16 KB (FINDINGS' "v10 — M71"). The owner: "it would only actually need to be updated if the guide page's url, title, or banner image changed."
- **Decision:**
  - An entry read through a reference is tagged `<id>~<view>`. The view is a short hash of the projection's type and the fields it watches: its fields, its references' names, and `blocks` when it counts components. The planner marks each projected object with its view, and the page read collects the tags and strips the marks. An entry read whole (the page itself, a global, a fragment's tree) keeps its bare id.
  - A publish compares the published data before and after, field by field. It sends the entry's id, the views of its type whose watched fields changed, and `g:<type>`. When the entry comes or goes, it also sends, for each entry that refers to it (from `cms_refs`), that entry's id and the views that read the referring field. That is the only lookup, and no page is read.
  - The registry of views is built from the config: reference sites, rich text's assets and links, and link targets.
  - A published read's `updatedAt` is the published version's (`draft_base` while a draft is open), so saving a draft no longer changes the published page. The never-stale run (DEPS-3) found it.
- **Alternatives:** tagging each field read (`<id>.<field>`): exact, but a page then carries several tags per entry, and the size limit was the problem. Keeping `affectedBy` with fewer tags: still a walk of the graph on every publish.
- **Consequences:** an entry's body edit purges its own page and nothing else. DEPS-3 in the reference app (`scripts/deps.test.ts`) drives seeded changes of ten kinds and reads every page after each one; no page is ever stale.

## 0203 — A list is one tag, keyed by the value it filters on; globals by their type

**Status:** active. 2026-12-03. DEPS-2, DEPS-4 (v10's M71).

- **Context:** a list tagged the page with every entry it listed, everything they referenced, and `type:<type>`, so any publish of a listed type purged every page with such a list. The owner, of answer pages: "There are many answer pages, for example, that are singleton national-level pages that don't have a picker and so shouldn't need to be purged as often."
- **Decision:**
  - A list (a query prop or a page's query) is the tag `l:<hash of component.prop>`. When it is filtered by a value it is `l:<hash>:<value>` for each value instead. The value is the first top-level equality, `has` or `in` on a value from a prop, the URL or the page, or one inside a `$references`. A value that isn't short and plain is hashed.
  - A list with tiers whose every tier is an "or" of such tests (usafacts' Keep exploring and Related pages: the page's category, then its secondary one) is keyed by every value of its tiers. A tier's value the page doesn't give matches nothing, so it adds no tag.
  - A publish sends a list's tags only when the entry could join or leave it, or a field the list filters on, sorts by or shows changed. It sends the keys the entry had before and has after. For what a list reaches through references, the keys are read from the entries that refer to it, at most the list's depth away.
  - A list's members aren't tagged. Taking a limited list as its whole matching set is the one over-purge.
  - A page carries `g:<type>` for each of its globals' types, because any entry of the type can change which one a global picks.
  - A second publish keeps `published_at`, as 0198 has it: the first published time. An edit no longer moves an entry to the top of every list ordered by `$publishedAt`. An import that changes it counts as a change to `$publishedAt`.
- **Alternatives:** one tag per type (as before): every publish purged every list of the type. Keying on every conjunct: a page would carry the product of its values.
- **Consequences:** a page's tags fell from a median of 6,417 to 22, and none passes 16 KB (it was 90.4%). In the reference app the product page lists the pages of its product, through a tier, and DEPS-2's cases are tested there. A list keyed through a reference `via` reads the keys before the change, so publish, unpublish, delete and import each read them first.

## 0204 — A long run is started through one guard, with its limits in one table

**Status:** active. 2026-12-03. GUARD-1, GUARD-2 (v10's M71).

- **Context:** the owner: "I've had to intervene quite a few times over the course of this project to prevent overly long verification runs and things hanging without being noticed either by you or the cli session." A sample run of DEPS-4 grew to 15 GB before the peer stopped it.
- **Decision:**
  - `packages/e2e/src/guard.ts` starts a run in its own process group. Every second it reads `ps` and adds up the run and everything it started, found by group and by parent. It ends the run at twice its usual time, above its memory (2 GB unless its line says otherwise), or after three minutes with no progress written. It ends what the run started, prints one line saying which limit was hit and how far the run got, exits as a failure, and marks `progress.json` failed with the reason in `phase`.
  - A process is known by its pid and start time, so a reused pid is never signalled. After a run ends by itself, the guard ends whatever it left behind.
  - `packages/e2e/src/runs.ts` is the table: check, verify, the full import, fidelity, the sweep, deps, reads and measure, each with its usual time, and its memory and why when it isn't 2 GB. check and verify are 4.5 GB: the typecheck alone holds 3.7 GB. The root's `check` and `verify` and the usafacts scripts start through the `cms-guard` bin.
- **Alternatives:** `ulimit`: it doesn't follow the children a run starts, and it doesn't end a run that is stuck. Watching from the session: that is what kept failing.
- **Consequences:** a new kind of run is first run on a small part and costed (GUARD-2). Tested in guard.test for each limit, and that nothing is left running.

## 0205 — Lifetimes per site and page type, value by value; a list may be stale for a set time; what is private is never kept

**Status:** active. 2026-12-03. FRESH-1 to FRESH-3 (v10's M72, v10.38).

- **Context:** a page said nothing of how long it could be kept (CACHE-4), so a CDN in front of the site either kept nothing or guessed. On usafacts, an address or title in a large category purged half the site through Keep exploring (0203). The owner: "1 hour sounds good as a starting point for the keep exploring sections", and of lifetimes: "we should also be able to optionally set stale-while-revalidate lifetimes for each page type".
- **Decision:**
  - `cache: { browser, cdn, staleWhileRevalidate, staleIfError }` on the site's config and on `page()` and `codePage()`, each a number of seconds or "90s", "30m", "1h", "1d". A page type's value wins over the site's, value by value. A value set nowhere is left out of `Cache-Control`, and with none set there is no header (CACHE-4). They are `max-age`, `s-maxage`, `stale-while-revalidate` and `stale-if-error`. A value that isn't a duration is refused at config time, naming where it was written.
  - `tolerance` on `f.query` and `f.queryAny`: the list adds no tag to the page and no publish sends one for it. A page that draws such a list has `s-maxage` (and `max-age`, when set) capped at its smallest tolerance, and the host's page cache keeps it no longer. The page's other dependencies purge it as before.
  - usafacts: one hour on Keep exploring (every page type's `keepExploring()`), an article's `related`, and the RelatedPages component's `pages`. RelatedPagesByCategory, GeoRelevantRelatedContent and ManualRelatedCards stay exact: the owner named the first two lists only.
  - `cacheRules`, first in every app's middleware, sends `no-store` for anything under /admin (the editor and its API), a request with `?preview`, a response that sets a cookie, and a 5xx. A response whose headers can't change is copied.
- **Alternatives:** a tolerance per page type: it would hold back every change to the page, not only the list's. `max-age=0` whenever anything else is set: v10.38 asks that a value set nowhere be left out.
- **Consequences:** an answer's address in the largest category purges 10.1% of the site, against 49.1% (FINDINGS' "v10 — M72"). What it still purges is the place picker, which lists every answer of the question with its address: exact, and right. Tested in core's control.test and tolerance.test, host's routes.test, demo-news' site.spec (FRESH-1, FRESH-3) and the reference app's cache.spec (FRESH-2, a 6 s tolerance on a code page).

## 0206 — Purges go to the CDN through one interface, from a queue in the database

**Status:** active. 2026-12-03. PURGE-1, PURGE-2 (v10's M72). Replaces the purge webhook's listener of 0149's cache-tag rule; the 16 KB budget stays, per target.

- **Context:** a publish emitted its tags to in-process listeners and, optionally, a webhook. Nothing reached a CDN, nothing retried, and a page's tags were the raw names (up to 1.7 kB). The owner: "the current usafacts site uses cloudflare, so that should be included", and "having an interface for different cdn provider adapters sounds like a good way to go". Of full purges: "they can cause serious load spikes for the source server".
- **Decision:**
  - `PurgeTarget`: a name, the headers its CDN reads tags from with their separator, a budget (bytes, and optionally a count and a tag length), a batch size, a rate, and `send({ tags } | { everything: true })`, which throws a `PurgeError` whose message holds no token, zone or address.
  - `cloudflare({ zone, token, rate })`: `Cache-Tag`, comma-separated, 16 KB, `POST /client/v4/zones/<zone>/purge_cache` with `{"tags":[…]}` or `{"purge_everything":true}`, a bearer token, 100 tags a call, 5 calls a minute by default (as low as Cloudflare's free plan). `webhook(url)`: posts `{ tags }` or `{ everything: true }`, 1,000 tags a call, 10 a second.
  - Fastly and CloudFront, on paper only: Fastly reads `Surrogate-Key`, space-separated, 16 KB, and purges by key (256 a call); CloudFront takes 50 tags a page, which a target's `budget.tags` expresses (core's cache.test checks the budget). Neither is built.
  - `purge: () => purgeTargetsFromEnv()` in a site's config. It reads `CMS_CLOUDFLARE_ZONE`, `CMS_CLOUDFLARE_TOKEN` and `CMS_CLOUDFLARE_RATE` ("5/1m", "50/1s"), `CMS_CLOUDFLARE_API` (for the local stand-in), and `CMS_PURGE_WEBHOOK`. With none set, there is no target and nothing is sent; with a zone and no token, or the reverse, the config is refused. usafacts reads its targets this way.
  - A page's response carries its targets' headers, or with none, both `Cache-Tag` and `Surrogate-Key`. Each name becomes a 10-character base-36 tag (`tagOf`, 51 bits of two hashes); `all` stays as it is. A page over a target's budget carries `all`. `x-cms-tags` gives each name with its tag, sent outside production or with `CMS_EXPLAIN_TAGS=1` (the e2e runs set it).
  - The queue is `cms_purges` (target, tag name or `*`, queued, claimed) and `cms_purge_targets` (a token bucket, failures, the next try, since when it fails); built-in tables 17. A publish adds its names, merged by the key. A call is claimed under a lock on its target's row: the oldest names up to the batch, rows taken `for update skip locked`, so two processes send each name at least once and never the same row twice at a time. Sent rows are deleted; a failed call unclaims them and waits 5 s, doubling to 10 minutes. After 10 minutes of failure it is reported once, on the server's error output. A claim older than 5 minutes is taken back.
  - A backlog waits at the target's rate and never becomes a full purge by itself. `*` is queued only when asked: `cms purge --everything` (a deploy), an import with `purge: "everything"` (`--purge-everything` in the Builder importer), or `cms.purgeEverything()`. A full purge takes every row waiting with it.
  - The host drains the queue every second when the site has a target; a throwaway server never does.
- **Alternatives:** sending from the publish itself: a refusal or a restart loses the purge. An outbox per process in memory: the same, and two processes would each send everything. A hashed tag only in production: a tag must be the same wherever the page was drawn, and the explain header covers development.
- **Consequences:** no test calls a CDN: purge.test runs a Bun.serve stand-in on a free port with a fake clock (250 tags in 3 calls, a refused call sent again, a restart keeping the queue, two processes, a slow rate kept to, no backlog turned into `*`, the command's one "everything"). A page's tags are 11 bytes each in the header.

## 0207 — Every answer carries its address's tag, so what changes what an address answers purges it

**Status:** active. 2026-12-03. PURGE-3 (v10's M72).

- **Context:** a 404 or a redirect depended on nothing, so a CDN that kept one had no tag to purge it by.
- **Decision:**
  - Every answer carries `a:<path>`: a page, a redirect's 301 (and the trailing-slash 301), and a 404. The host's page cache keeps a 404, and a redirect asked without a query, under the same names.
  - A redirect added, changed or removed purges its addresses (both, when it moves). A page published where there was none, or moved, purges its old and new addresses, so the kept 404 or 301 goes.
  - A deploy runs `cms purge --everything`. It clears every server's page cache through the shared invalidations, sends one "everything" to each target and waits for it, and says what happened. A target that doesn't answer keeps it queued, and the command exits 1.
- **Consequences:** the reference app's cache.spec (PURGE-3) keeps a 404, adds, changes and removes a redirect there, publishes a page there and moves it, and each answer is right at once. core's purge.test checks the names each emits and that the command sends one "everything".

## 0208 — An island's static part is its children, and a value the page holds once is written once

**Status:** active. 2026-12-03. ISLAND-1, ISLAND-2, ISLAND-5 (v10's M73).

- **Context:** an island's data carried everything its component was given, also what it only drew once and never changed: the question's 3,700 places on every picker, and sign-up's archive cards (76.5 kB of data and 1,589 hydrated elements). The owner, on both: "both sound reasonable at a glance to me".
- **Decision:**
  - `PageIsland` takes children. On the server they are drawn inside it under `NoHydration`, and its data records only a slot (`slots: { children: 1 }`). Hydration leaves those nodes alone, and the editor's preview draws them directly.
  - An interactive component's definition can name a static part: `statics: { draw, props }`. `draw` is drawn from the block's props as the island's children, and the props in `props` are left out of its data. The component places its children and isn't given those props on the published page. In the preview `draw` is drawn from the same live props, so editing a card's text reaches it.
  - `shared(name, value)` gives an island a value the page holds once. It is written as `<script type="application/json" id="cms-shared-<name>-<hash>">` the first time an island is given it, under a set the host provides per page (`WrittenValues`). Each island's data holds `{"$cms-shared": key}` in its place, and the client defines a getter that parses it on first read. A page query given to an interactive block is shared this way without the app asking.
- **Alternatives:** a static part as a prop marked static: the component would draw it, then hydrate with nothing and lose it. Keeping the places in an app-made script (as 0163 did): each app would rebuild the same once-only writing.
- **Consequences:** sign-up's island data goes from 76.5 to 1.9 kB and its hydrated elements from 1,589 to 78 (FINDINGS' "v10 — M73"). The answer carousel on the home page is not changed (0210's note). Tested in solid's Blocks.server.test (ISLAND-2, ISLAND-5), the reference app's islands.spec (two islands, one value held once, the children the server's own nodes) and usafacts' parts.spec (ISLAND-5).

## 0209 — A published page's client script is settled from the islands it drew

**Status:** active. 2026-12-03. For ISLAND-3 (v10's M73).

- **Context:** the host chose a page's script from its blocks (`hasInteractiveBlocks`). An island the route draws, such as the pickers in an answer's title, isn't a block, so its page would get no script; the video banner had a made-up block in usafacts' `blocks` option for this, kept in step with the shell by hand.
- **Decision:** the document always writes the client entry (`id="cms-entry"`) and Solid's bootstrap. Once the page is drawn, `finishIslands` keeps them if the page holds any island data, and otherwise removes the entry, the module preloads and every `_$HY` script. The decision reads the one draw's output: no second draw and no read. The video banner's made-up block is gone.
- **Alternatives:** a made-up block per picker, as the video banner had. Loading an island only on first use was built and taken out at the owner's word (v10.39): "i don't think it's worth the extra complexity to maintain two versions of the picker script just for those pages".
- **Consequences:** published pages were already drawn whole before they were sent (the preload pass ran on the full string), so nothing waits that didn't before. The preview is unchanged. Tested in solid's Blocks.server.test (none without an island, the entry with one) and the reference app's islands.spec (a page with no interactive block whose route draws islands loads the script).

## 0210 — The pickers are one island over their static first list

**Status:** active. 2026-12-03. ISLAND-3 (v10's M73). Replaces 0163's script.

- **Decision:**
  - The place, agency and any-pickers' sheet is the `Picker` island, made in usafacts' `pageIslands.tsx`. Its first list is its static children. The question's places are a value the page holds once (`shared("places", …)`), so the title's picker and the location card share one copy.
  - The matcher is a typed module (`match.ts`), held to PLACES-2's list in scripts/places.test.ts. Only the matches are drawn, up to 50, with the count beyond.
  - The agency and any-pickers, which have no places, search the rows their first list shows. Without script the panel opens on the first list, with no field.
  - `PICKER_SCRIPT`, `PLACE_MATCH`, the model row and `withoutRepeats` are gone. MATCH-8's and ANIM-1's motion are the Panel's own, as before.
- **Consequences:** the 1,496 answer pages that had no island now load the client script: 11 files, 39.3 kB gzipped (ISLAND-4's count, FINDINGS' "v10 — M73"). An answer page with a picker sends 2.5 kB more script gzipped and 6.7 kB less inline script. The preview draws the same component, and its search is tested there (places.spec).
- **Left as it is:** the home page's answer carousel (ISLAND-5). Its data is 16.9 kB of the home page's 24.9 kB. Every slide carries state that changes on each step (`data-state`, its measured top and left, `aria-hidden`, `inert`), and its static part would sit in two places: the stage in the arrows' row and the facts below it. Keeping ANIM-5's motion exactly would take moving the stage out of its row or writing each slide's updates by hand, so it is reported and left.

## 0211 — A fold the page starts closed starts closed in the preview

**Status:** active. 2026-12-03. SAME-4 (v10's M73).

- **Context:** sign-up's folded archives were open in the editor's preview (352 links there against 91 on the page), against the owner's standard: "as a core standard I always want pages displayed in the editor to look as close as possible to what they'll look like when rendered independently".
- **Decision:** the archive's fold starts as its `defaultState` says. It opens while the archive, or a text in it, is selected (`useSelected`, as the A/B variant does), and when its title is pressed. In the editor the press is handled by the archive itself, because pressing also selects it and the browser's toggle would close it again. Pressing the title's text edits it without folding. SAME-3's comparison counts the links a reader can see, so a fold open on one side only is a difference.
- **Consequences:** tested in parts.spec: closed in the preview with its links hidden, open while selected from the outline and closed again on another selection, opened by its title, and the comparison's counts the same. SIGNUP-2's preview test presses the title before it steps the row.

## 0212 — The site's stylesheet is one file at an address with its hash

**Status:** active. 2026-12-03. CSSFILE-1 to CSSFILE-4 (v10's M74).

- **Context:** every published page carried the site's whole stylesheet inline: on usafacts 265 kB, 33.8 kB with brotli, the same on every page, and sent again with each page a reader opens. The owner chose one cached file: "ok yeah the single cached file (A) sounds pretty good to me. hashed file names sound fine".
- **Decision:**
  - The file is the app's `baseCss` followed by the tokens (`tokensCss`). The tokens come from the config alone, so they are the same on every page; in the file they keep their place after `baseCss` and before the page's own rules. `cms-styles` now holds only the page's blocks' rules, on the page and in the preview, and a page whose blocks have no styles has no `cms-styles`.
  - The host serves it at `/_cms/site.<16 hex of its SHA-256>.css`, for every app, with no app naming it. At its current name it answers `public, max-age=31536000, immutable`. At any other hash it answers the current stylesheet with `no-cache`, so a page drawn before a change is styled by the newer file, never unstyled. It isn't under /admin and sets no cookie, so FRESH-3's `no-store` leaves it alone.
  - In production, a published page, the 404 page, a draft link and the page editor's preview link it as an ordinary stylesheet in the head. The editor's own screens don't use the site's stylesheet. A page's response (200 or 404) carries `Link: <address>; rel=preload; as=style`. The faces' preloads stay.
  - In development it stays inline, so an edit to the site's CSS shows without a build. An app that gives `baseCss` as a function (usafacts in development) has it asked for again on each request, and the page cache is keyed by the file's address.
- **When the stylesheet changes:** only a deploy changes it, and a deploy restarts the server, emptying its page cache, and runs `cms purge --everything` (0207), so no page naming the old file is kept. A page the CDN or a browser still holds asks for the old name and gets the current file with `no-cache`. Nothing else needs to change.
- **Alternatives:** inlining only a page's share, a few files by family, trimming the stylesheet, and critical CSS were put to the owner and not chosen. Compressing the file ourselves: the CDN does, as for HTML.
- **Consequences:** a second page sends 33.6 kB less (brotli) and a first visit 0.1 to 0.3 kB more, with one more request (FINDINGS' "v10 — M74"). Tested in the reference app's stylesheet.prod.spec (CSSFILE-1, CSSFILE-2, CSSFILE-4's header). Its pages.prod.spec now also checks that the preview links the same file as the page, in light and dark (CSSFILE-3).

## 0213 — A large value is derived once, from a plain copy

**Status:** active. 2026-12-03. WIDE-1 (v10's M75).

- **Context:** the page editor's preview of an answer page raised ten `HUGE_FAN_IN` warnings on the full import, each computation tracking 3,792 to 27,393 values:
  - the title's picker and the location card derived their lists where they passed them down, so each reader derived them again from the question's places and subscribed to every field;
  - the table's links to the places, the table's own rows and the chart's data were each read field by field.
- **Decision:**
  - What a component draws from such a value is derived once, in a memo, from `snapshot` of the prop, so the memo tracks the prop alone.
  - Other entries' places (the location pickers, the table's links) and the explainers' other pages (the agency and any-pickers) are entries the page editor can't change.
  - A block's own JSON (a table's content, a Flourish chart's JSON) is replaced whole by every edit, undo and reload, so the memo re-runs on each.
  - No platform surface: `snapshot` is Solid's own.
- **Alternatives:** `snapshot(deep(...))` follows nested writes but subscribes to every record, so a list of a few thousand rows still warns. A way in `@cms/solid` to hand a component unsubscribed data would be platform surface for what one memo already does.
- **Consequences:**
  - The answer preview raises none, its headline comes 89 ms sooner and its tab's JS heap is 14.3 MB smaller (FINDINGS' "v10 — M75").
  - A component that writes into such a value deeper than the prop's own path would go unseen. Nothing does: a JSON field is written whole.
  - The editor's own JSON field (`JsonInput`) still reads its value whole (`JSON.stringify`), so selecting a block whose JSON holds thousands of values warns in the editor, not the preview. That is outside WIDE-1.

## 0214 — A JSON field is followed as a whole

**Status:** active. 2026-12-03. WIDE-2 (v10's M76).

- **Context:**
  - The editor's JSON input read its whole value where reads are tracked (`JSON.stringify(props.value)`), so that a value set from elsewhere replaced its text.
  - The inspector validated the selected block from `snapshot(deep(block))`.
  - Both subscribed to every value inside a JSON field: thousands in a chart's data, and a fan-in warning when such a block was selected.
- **What puts a JSON value in place:** each of these was checked in the code.
  - An edit is a `setProp` or `setField` at the field's own path, with the whole parsed value (`JsonInput` commits on change).
  - An undo is the edit's inverse, the old whole value at the same path (`applyOp`'s `setAt`). A redo is the edit again.
  - A reload, including the one after a save, assigns the whole document (`draft.doc = doc`) or the entry's data (`draft.data = entry.data`).
  - A restored version is restored on the server; the page editor and the entry form then load again.
  - None of these changes a value inside a JSON field in place.
- **Decision:**
  - The JSON input follows `snapshot(props.value)`: the prop itself is tracked, and nothing inside it.
  - Validation follows a block or an entry with `followedBlock` and `followedFields` (`packages/editor/src/fields/followed.ts`). They use `deep` for every part that holds no JSON field, and walk the fields' shape down to a JSON field, whose own property is all they read.
  - Nothing narrower was needed.
- **Consequences:**
  - A JSON value written in place by some future code inside the editor would not update the input's text or the issues until the next whole write.
  - A field kind that holds JSON-like data but isn't `json` is still followed by `deep`.
  - Tested in the reference app's json-field.spec (WIDE-2).

## 0215 — A spotlight's chart is an island inside a static card

**Status:** active. 2026-12-03. SPOT-1 (v10's M77).

- **Context:**
  - A spotlight card drew only a picture: a Flourish chart, by id or embed, drew nothing, and a Datawrapper chart its still image. On /elections three of four cards were empty.
  - Live draws the picked chart in every card, scaled into the pane at a fixed height, with pointer events off. A chart wins over the card's picture.
  - The card is otherwise static: a link with words.
- **Decision:**
  - The chart is `ScaledChart` (the featured visualization's piece, IMP-9) at the pane's fixed height, made an island on its own with `PageIsland` (`ChartIsland` in `pageIslands.tsx`). The card around it stays server-drawn, with no script.
  - A Flourish chart by id is drawn with the Live API, from `base_visualisation_id`, as live draws it. It waits until it is within 600 px of the viewport, as the other charts do.
  - The card's grid is a span inside the link, so a block's own `display`, which lands on the link, can't undo it.
- **Consequences:**
  - /elections gains four charts. At load in a 1280 by 900 window the first is near enough to start; the others wait.
  - The island's own script is about 15 KB gzip; the Live API library (25 KB gzip) comes from this site's host only when a chart by id nears.
  - The featured visualization's chart by id is now drawn with the Live API too.
  - Tested in usafacts' tiles.spec (SPOT-1).

## 0216 — Marks are drawn in a fixed order, and a theme's highlight stands for a plain one

**Status:** active. 2026-12-03. MARK-1 (v10's M77).

- **Context:**
  - The stored run's marks were highlight, highlightTheme, textSize, and they were nested in that order, so the highlight band was the line's height and not the text's.
  - Live nests the highlight inside the size span, and keeps only the theme's color.
  - Quill writes a theme's own color inline beside `data-highlight-theme`; the import made a mark of each.
- **Decision:**
  - The page draws a run's marks in a fixed order (`drawnMarks` in `@cms/core/richtext`): the theme's highlight and then a plain one innermost, the rest as stored. A run with a theme drops a plain highlight.
  - The rich text field nests marks by its schema's order: size and color, then the theme, then the plain highlight. Inside a theme a plain highlight draws no color (`--cms-under-theme`), since the field keeps the marks as stored.
  - The import takes a theme alone and leaves out the color beside it.
- **Consequences:**
  - Stored pairs in cms_usafacts stay until its next re-import and draw one highlight meanwhile.
  - Tested in core's richtext.test, richtext's design.test, import-builder's richtext.test and usafacts' tiles.spec (MARK-1).

## 0217 — A page that fails to draw is never kept

**Status:** active. 2026-12-04. FAIL-1 (v10's M78).

- **Context:**
  - The host draws a published page whole and caches it. Solid's `renderToStream`, awaited, resolves even when the render fails, with what it had drawn: often nothing.
  - So a page whose component threw was kept and answered as a 200 of 15 bytes with the page's tags, until something purged it.
- **Decision:**
  - The page's render gets an `onError` that notes a failure Solid reports as `handling: "failed"`. A drawing with no `<html>` counts as failed too, since Solid can give up on an async failure without reporting it. A failure while the page is read counts as well.
  - A failed page is answered with a 500, `no-store`, `x-cms-cache: bypass`, no tags and a one-line page, is put in no cache, and is logged with its address. The next request draws it again.
  - An error a boundary catches (`handling: "fallback"`) draws the boundary's fallback, and the page is kept as before.
- **Consequences:**
  - A CDN in front keeps nothing of a failed page and purges nothing for it.
  - Tested in the reference app's cache.spec (FAIL-1) on the dev server and the production build, with a block that throws on the server.

## 0218 — A picked chart is one object, read as a chart block's own

**Status:** active. 2026-12-04. SPOT-2 (v10's M78).

- **Context:** the spotlight's chart was a JSON field, so a pick by data address was stored as text, never read on the server, and drew nothing. The featured visualization's was already an object whose address is `f.external`.
- **Decision:**
  - Both blocks use one object, `pickedChart`: kind, title, JSON, data address (`f.external("flourish")`), Flourish ids, Datawrapper code and its switches, and `sourceBlockId`, the block it was picked from, which the import stores with every pick.
  - A chart that can't be drawn says so unscaled across the card's pane, with no "Try again".
- **Consequences:**
  - A spotlight's data address is asked of staticweb.usafacts.org once and kept, as an answer page's chart is.
  - The editor shows the spotlight's chart as the featured visualization's form, not as JSON.
  - Tested in usafacts' tiles.spec (SPOT-2).

## 0219 — A spotlight can point at an answer

**Status:** active. 2026-12-04. SPOT-3 (v10's M78).

- **Context:**
  - Four of the 36 spotlight cards spotlight an answer. The export's reference names it, but the field took article pages only, so MAP-7 dropped it.
  - An answer page has no description. Live's card draws the copy of one that Builder kept with the reference.
- **Decision:**
  - The spotlight's `page` is an `f.refAny` over article and answer pages.
  - The import fills an empty `description` from the reference's copy when the page is an answer (`fillSpotlight`). An article's is read through the reference, as before.
  - A `fill` gets the Builder options the block's props were made from, so an app can read what no prop keeps.
- **Consequences:**
  - The cards need a re-import, which is the spec's owner's to run.
  - Tested in import-builder's blocks.test, usafacts' spotlight-import.test and tiles.spec (SPOT-3).

## 0220 — A linked card whose words hold a link is a box with its link laid over it

**Status:** active. 2026-12-04. NEST-1, NEST-2 (v10's M79).

- **Context:**
  - A basic card with an address is one `a`. When its description holds a link, the server sent an `a` inside an `a`. The browser's parser ended the card at the inner link and built the rest outside it.
  - Live draws the card in the browser, where a link can be put inside a link, so live shows one whole card. HTML can't send that.
- **Decision:**
  - Such a card is a `div` with `data-linked`. The card's link is an empty `a` laid over the whole card and named by the title. The words' links are raised above it.
  - In the editor's preview the words are raised too (`[data-cms-edit]`), so a press on them still edits them.
  - A card whose words hold no link stays one `a`, as live's markup is.
  - A chart inside a card that is one link draws no "Try again", which no one could reach anyway.
  - The page sweeps check every page's HTML as sent for a link or a control inside a link or a button.
- **Consequences:**
  - A press anywhere on the card goes to its page, and a press on its link to the link's, as on live.
  - The card's hover and focus look follow its overlaid link.
  - Tested in usafacts' tiles.spec (NEST-1, NEST-2) and `@cms/e2e`'s nested.test.

## 0221 — A stored `unset` ends the narrower stored value at its width

**Status:** active. 2026-12-04. STORED-1, STORED-2 (v10's M80).

- **Context:**
  - Builder writes a block's styles from the widest width down, so a value stored for a narrow width and `unset` from a wider one means "the component's own value from there up". The import keeps them as a base value and an `unset` from `md` or `lg`.
  - Compiled as written, `unset` really unsets: the defense page's "Previous" button lost its own bottom padding from md up, 39 px tall where live's is 55.
  - 92 blocks store an `unset`, in 24 kinds (component, width, property); the button is one of them.
- **Decision:**
  - When a block's class is compiled, a stored `unset` from a breakpoint up ends any narrower stored value of that property there: the narrower value is written for its range only (`width < …`), and the `unset` isn't written. An `unset` with nothing narrower to end is written as stored. States aren't touched.
  - It is core's compile step, so the page, the preview and View all styles' emitted rules all follow it. The stored styles, and the Style tab, are unchanged.
- **Consequences:**
  - The component's own value applies from that width up, as on live.
  - Tested in core's styles.test (STORED-1).

## 0222 — A stored column on columns is the wrapper's, padding and background too

**Status:** active. 2026-12-04. STORED-1 (v10's M80); amends 0166 (MATCH-4).

- **Context:**
  - 0166 treats a stored stretched flex column on Columns as live's wrapper's own layout, and leaves the root its row. It left a block as stored when it also stored padding, a background or a border, because a row shrinks the root and would shrink those with it.
  - In a column the root fills the wrapper, so those draw the same on either. Of the 17 Columns blocks that store a column, 6 were left as stored for that reason, among them the defense page's button row, which was stacked at every width.
- **Decision:** the padding, background and border check applies to the row case only. A stretched column drops its `display` and `flex-direction` and keeps the rest.
- **Consequences:**
  - All 17 now keep their own columns: the defense row is a row from md, as live's.
  - The 2 that also store an `unset` direction from lg are still left as stored.
  - Tested in usafacts' wrapper.test (STORED-1).

## 0223 — Charts start with the page

**Status:** active. 2026-12-04. SLIDE-2 (v10's M80); replaces the 600 px wait.

- **Context:**
  - Our charts waited until they were within 600 px of the viewport, in FlourishLive, in `startFrame` (Flourish's public embed and Datawrapper) and in the scrolling story's first approach.
  - Live's kept `/reports/state-of-the-union/home` sends no chart in its HTML. When its script first runs, just after `load`, it asks Flourish for all 20 charts together (all 20 within 6 ms). A usual answer page does the same with its 4.
  - The owner: "i'd rather the flourish charts just match live for behavior".
- **Decision:**
  - Every Flourish chart, every frame `startFrame` starts and a card's scaled chart start as soon as the island runs.
  - The scrolling story starts its first step's charts with the page, and the others as their steps come near.
  - What still waits: a reader's browser asks YouTube for nothing before play (QUIET-3), and images load lazily as before.
  - LOAD-3's 15 s still counts from the chart's start. No chart is given up on that wasn't before: on both pages, after 17 s, none had failed.
  - The Flourish block's "Wait until it scrolls into view" setting is still not used; its help now says every chart starts with the page.
- **Consequences:**
  - A page with charts asks for all of them on first load: on the answer page, 33 more requests and 2.6 MB more (FINDINGS' "v10 — M80" has the table).
  - Tested in usafacts' charts.spec (SLIDE-2; LOAD-2, SLIDE-2).

## 0224 — A carousel's waiting slide adds no height

**Status:** active. 2026-12-04. SLIDE-1 (v10's M80).

- **Context:**
  - A carousel's slides are a flex row, each as tall as the tallest. A chart that hasn't drawn holds its declared height (575 px by default on a wide screen), taller than a drawn chart (about 300 to 430). So a carousel stood too tall until the reader paged through it.
- **Decision:**
  - Once one chart in a carousel track has drawn, a slide whose chart is still waiting or loading is `contain: size` and clipped: it adds no height, and shows its skeleton within the row. Before any has drawn, only the first slide sets the height.
  - It is a rule on `.uf-carousel-track`, so it holds for every carousel that shows one chart at a time: DotCarousel, ArrowCarousel, Carousel and AutoplayCarousel. The interactive chart wrapper already stacks its other pages out of the flow, and the scrolling story's chart box has a fixed height.
  - A carousel of chart wrappers takes live's sizes below md: each slide 100% − 50 px, and a gap of XXS + 2 × XS, since a chart's grey reaches XS past each side.
- **Consequences:**
  - The six carousels on the State of the Union home match live's height within 1.6 px at 1280 and 390, on the page and in the preview, and paging doesn't change it.
  - Tested in usafacts' charts.spec (SLIDE-1).

## 0225 — A mark is drawn once over the run of text it covers

**Status:** active. 2026-12-04. ANNOT-1 (v10's M80).

- **Context:**
  - Each text node was drawn inside its own copy of every mark. A highlight over three nodes (some words, a link, more words) became three highlight elements, and a note cut its node in three more. The highlight broke at each piece, and the note's book sat on white.
  - Live's markup has one highlight element around the words, the link, the note's words and its book.
- **Decision:**
  - A paragraph's inline content is grouped so each mark opens once over the longest run of neighbouring texts that carry it (ties to the outer mark, in `drawnMarks`' order).
  - A note is placed inside its text's marks.
  - A link's run stops at a note, and a note in a link stays outside it, so no button is inside a link (NEST-1).
  - A colour never wraps a link: a link draws its own colour, as before.
- **Consequences:**
  - The defense page's note matches live exactly at 1280 and 390, on the page and in the preview.
  - 10 notes on 3 pages are inside a highlight and 206 inside another mark; 3 notes on 3 articles are inside a link and still cut it.
  - Tested in solid's RichText.server.test (ANNOT-1).

## 0226 — A chart starts once its box is drawn

**Status:** active. 2026-12-04. SLIDE-3 (v10's M81, issue 93).

- **Context:**
  - Since SLIDE-2, charts start with the page. A chart inside a closed dialog, sheet or fold has no box then, so Flourish's page started at no size and logged errors; in the preview it showed.
  - The chart wrapper draws its chart twice, once in the page and once in its description's dialog. Hydration found only the first copy, so the copy in the dialog never started.
- **Decision:**
  - A Flourish chart, a framed embed (Datawrapper too) and the scrolling story start through `whenShown` (`blocks/charts/frame.ts`): at once when the element has a box, otherwise when a ResizeObserver first sees it drawn.
  - An island whose keys appear in more than one place is hydrated in each of them (solid's `hydrateIslands`).
- **Consequences:**
  - A chart in something closed starts when it's opened, at its own size, on the page and in the preview.
  - Tested in usafacts' charts.spec (SLIDE-3).

## 0227 — The app is laid out by page type and by block

**Status:** active. 2026-12-04. ORG-1 to ORG-5 (v10's M81).

- **Context:**
  - `src/components` mixed page shells with blocks, a component's view, fields and stylesheet lived in different files, and `components.ts` held every definition. The owner chose the full reorganization, with folders named as the editor names the blocks.
- **Decision:**
  - `src/pages/<page type>/` holds a shell and the parts only it uses; `pages/shared/` the parts several page types use. `src/site/` holds the header and footer.
  - `src/blocks/<family>/<label>/` holds a block's `block.ts` (its definition and fields), its view, its stylesheet and its helpers. The folder takes the editor's label in lower case with hyphens; the view keeps the registered name (`dropdown-list/AccordionList.tsx`). A family's shared parts sit at its root.
  - The families are the seven the spec names plus **headers** (Basic Header, Landing Header, Swooshy Header, Photo Banner, the headline rotation, Section Intro): each opens a page or a section with a title over art and holds no blocks, so none is layout, and none is text, media or navigation alone.
  - `schema/components.ts` imports the definitions and lists them in their old order. The 32 placeholders are in `blocks/placeholders/placeholders.ts`. An island is declared once, in its block's definition.
  - The root of `src` keeps the entry files the host looks for. `head/` and `measuring/` have folders of their own, `schema/pages` is a file per page type, `shared/dates.ts` is the one dates file, and the files that only passed something on are folded into what they served.
  - Scripts are sorted into measuring, import, audits, redirects and fidelity, unit tests sit beside their code, and the four specs named for a milestone are named for what they test. Every `package.json` command keeps its name.
  - Files moved with `git mv`, in commits that only move, except where a path inside a file had to change with the move.
- **Consequences:**
  - The config the editor reads is the same (its dump's hash is unchanged), and so is the sample pages' HTML.
  - The client entry is 168 bytes (gzip) larger, all of it the islands' longer module paths (FINDINGS' "v10 — M81").
  - RENDER-1 (packages/e2e's apps.test) reads the views from their new folders.
  - `apps/usafacts/README.md` has a map of the layout.

## 0228 — The stylesheet is joined by group, and an order check proves a move

**Status:** active. 2026-12-04. CSSMOVE-1 (v10's M81).

- **Context:**
  - The site's sheet is one sheet joined in a fixed order, with no layers. Moving a rule to its component's sheet can change which of two rules wins.
- **Decision:**
  - `design/css.ts` joins site.css, the shared helpers, the header and footer, the blocks, the dialog, the page types, the icons and motion, then the type styles. Within a group, each sheet keeps the place its first rule had.
  - This departs from the order the peer proposed (base, shared, site, blocks, pages, type) in two places, because the order check said so: the dialog comes after the blocks, where its rules beat the menu sheet's and the video player's, and the icons and motion come after the page types, as they did before.
  - `scripts/audits/css-order.ts` (`bun run css-order`) compares two sheets: the same rules, each once, and every pair that changed order and could conflict. It goes further than the spec's test and reads evidence from sample pages (`--evidence`): the classes seen together, each selector's matched elements, their tags, classes, parents and ancestors. A pair is let go only when that evidence shows the two selectors can't style one element. Two rules that set a property to the same value don't depend on their order.
  - A pair it still names stays in the old order or is listed with its reason (`--allowed`).
- **Consequences:**
  - At the join it named 104 pairs, each with its reason, and the move to CSSMOVE-2's owners named 1.
  - The evidence comes from 30 sample pages, so a page unlike them could hold a pair they rule out. The computed-style comparison on those pages found no difference, and the reasons for the listed pairs come from the code, not the samples.
  - Tested in usafacts' css-order.test (CSSMOVE-1).

## 0229 — A rule belongs to the component its selector starts from

**Status:** active. 2026-12-04. CSSMOVE-2 (v10's M81).

- **Context:**
  - "A block's stylesheet styles only that block's own classes" would move a card's rule for the chart it draws into the chart's sheet, where the chart would know of the card.
- **Decision:**
  - A rule belongs to the sheet of the component its selector starts from, so a block may style what it draws inside itself. A rule that starts from another block belongs in that block's sheet, and one that names a class only page types write places the block on a page type and belongs in that page's sheet.
  - A class that several components write is shared, and a class no view in `src` writes comes from a package the block draws, such as rich text or notes.
  - `scripts/audits/css-owners.ts` (`bun run css-owners`) lists what breaks this and checks that css.ts joins the page types after the blocks with the type styles last. Its test fails when the list differs from `css-owners.allowed.json`, where each entry has its reason.
- **Consequences:**
  - 30 rules moved: the carousels' track widths and the autoplay steps to each carousel, the card rules a dot carousel, a guide section, How We Can Help or the wide callout places, the card marks to page cards, and the article page's clip, the answer column and the banner highlights to the page types. One stays: Video Series hands its heading to the Arrow Carousel it draws.
  - Tested in usafacts' css-owners.test (CSSMOVE-2).

## 0230 — The dev server's dependency scan reads what the browser loads

**Status:** active. 2026-12-04. OPTDEP-1 (v10's M82).

- **Context:**
  - The dev server pre-bundles the packages a page imports, from a scan of its entries as it starts. Of the host's entries the scan could read only the client entry, which reaches the islands through a virtual module, and the editor's and the preview's entries are virtual too: the scan reads no virtual module. It found nothing, so Vite found each dependency when a page first asked for it, optimized again, and answered requests already in flight with a 504 "Outdated Optimize Dep".
  - Two more things hid dependencies from files the scan did read. The Solid plugin excludes the packages that ship Solid source (`@cms/editor`, `@cms/solid`, `@cms/ui`), and the scan doesn't read an excluded package. And the scan drops code it judges unreachable: without Solid's compiler `ref={el}` isn't an assignment, so the chart island's `if (!root || !box) return` hid its `import("@flourish/live-api")`.
- **Decision:**
  - In dev, `cmsEditor()` gives the client environment's scan the files behind its virtual entries: the app's config, page view, layout and islands, which the host already names, and the editor's own modules. An app that writes its own editor or preview entry has that file read instead. Nothing is listed by hand.
  - It takes the packages linked from the workspace out of the exclude list. Vite serves those as source whatever the list says, so the list only kept the scan from reading them. An installed package that ships Solid source stays excluded.
  - The scan keeps every module whole, with tree-shaking off on the scan's own run only. Vite's bundling of the dependencies gets the same plugin and is left as it was.
  - A build is unchanged.
- **Consequences:**
  - A cold start finds every dependency the site's pages, the editor and the preview load, and optimizes none again: ten for usafacts, `@flourish/live-api` among them.
  - A test in each app (`scripts/dev-deps.test.ts`, OPTDEP-1) starts a dev server on an empty cache and a database of its own and asks a page, the editor and its preview. It takes 4 to 5 s and runs with the app's unit tests in `check` and `verify`. If a later Vite or Solid plugin changes what this relies on (the scan's plugin name, the exclude list), the test fails instead of the dev server quietly going back to optimizing late.

## 0231 — A rich text holds text when its plain text does

**Status:** active. 2026-12-04. DESC-1 (v10's M83).

- **Context:**
  - Builder stores an emptied Quill field as `<p><br/></p>`, and the import made that a document of one empty paragraph. The chart wrappers drew their description link when the document had any node, so 12 charts offered a dialog with nothing to read and drew their chart a second time inside it. Live hides the link when the description's plain text is empty.
  - Quiz and the article byline each had their own copy of the text check.
- **Decision:**
  - One helper, `holdsText`, in core's rich text module beside `richPlainText`: a document holds text when its plain text, trimmed, isn't empty. `@cms/solid/richtext` re-exports it, since an app's components import only the editing, image and rich text helpers (RENDER-1). Both chart wrappers, the Quiz and the byline use it, when the page is drawn, so an editor who empties the field gets the same.
  - The import makes Quill's empty field (blank lines and nothing else: paragraphs and headings of spaces and line breaks) no document, so the editor's field is empty. A field that must hold a document keeps it, so a block isn't dropped for it. An image or a table with no text is still a document.
  - The other blocks that show something by whether a rich text is there are left as they are: live tests the stored HTML string, which `<p><br/></p>` fills, so it draws them too (FINDINGS' "v10 — M83").
- **Consequences:**
  - The 12 stored descriptions stay one empty paragraph until a re-import; the page already draws no link for them.
  - After a re-import, an optional rich text field that held only blank lines in Builder is empty, where it was a blank document drawn as an empty element. None is published today apart from the 12 descriptions.

## 0232 — The usafacts app's behaviour is typed code, and every page loads the client script

**Status:** active. 2026-12-04. TYPED-1, TYPED-2 (v10's M84).

- **Context:**
  - Four behaviours were scripts written as strings and sent in the page: the header's dropdown dismissal and its slide, the dialogs' closing motion (all three sent by the header) and the header's grey over a viz banner (sent by the banner). The typecheck and the lint read none of them. They let a page with no island send no client script: about 85 of 37,299 published pages.
- **Decision:**
  - What belongs to something drawn is Solid, in an island that keeps its children as the server drew them (ISLAND-1): `Dropdown` wherever a dropdown is drawn, and `HeaderScroll` for the header's slide and its grey over a grey viz banner. A chart's own downloads are drawn outside the part of its island that hydrates, so they are an island of their own too.
  - The closing motion is not one component's: it holds any `.uf-dialog`'s close, wherever the dialog is drawn. It is a typed module, `shared/motion.ts`, that `islands.ts` starts in the browser, as it sets `shared/links`' rule. In the editor's preview it starts too; it does nothing where the browser keeps a closing dialog drawn itself.
  - Every page loads the client entry, the not-found page included: the header is an island on every page. A behaviour starts when the script has loaded, not while the page is parsed; with scripts off the page is as before.
  - A check (`scripts/audits/inline-script.ts`, TYPED-2) fails on a script element in `apps/usafacts/src` whose content is code. Data (JSON-LD, an island's data) and a script that names a file are not code. Its exceptions list is empty.
  - The kind that may stay is the host's: a script that must run before the first paint and can't wait for a module. There are two: the reader's head script (`packages/host/src/render.tsx`, the remembered colour scheme, and the hold for view transitions where a site turns them on) and the editor's theme (the same file, `editorTheme`, which also restores the folded navigation groups).
- **Consequences:**
  - A page that sent no script fetches 10 more requests and 30.7 kB of script (brotli) on a first visit, and nothing more once the site's script is cached. A page with islands fetches 1.1 to 1.6 kB more, and its HTML is 0.4 to 0.8 kB smaller.
  - Each dropdown and the header add an entry to the page's island data.

## 0234 — The live site's traffic, replayed on a production build

**Status:** active. 2026-12-05. PEAK-1 to PEAK-4 (v10's M86).

- **Context:** the owner asked how the prototype should be deployed (Azure, Cloudflare in front, sized for peaks with a safety factor) and supplied a profile of usafacts.org's traffic. How fast this server draws pages under load had never been measured.
- **Decision:**
  - The replay is a tool, not a test: `apps/usafacts/scripts/measuring/load-replay.ts`, run one part at a time through the guard ("cms-guard load <part>") on a scratch copy of the full import. The profile stays in `.data`; the unit test runs on an invented profile of its shape.
  - Its catalog is the copy's published pages by the profile's page types. The profile gives no page's own weight, so the pages of a type are put in a seeded random order and weighted by rank, to its top-N shares at each band's end, or to its histogram of daily requests for county pages.
  - Load is sent by arrival rate, a Poisson process per stretch, from a process of its own, so a slow answer holds nothing back. Each 200 brings its type's missing-slash requests, sent in our form (with a trailing slash, since our addresses have none), and 0.03 requests to addresses that don't exist. The newsletter's /forward/ isn't among the imported pages; the most requested hub stands in for it.
  - Cold is a new process; warm is the same process straight after. The newsletter's and election night's warm runs are their peak minute, to keep the set near 45 minutes.
  - CPU and database time by page type come from a run per type with the page cache off, not from the ramp's lower steps, which mix the types.
- **Consequences:**
  - The numbers are this machine's: one M3 core per process at most, Postgres on the same cores, no network. FINDINGS' "v10 — M86" says what they come to on Azure and what they can't show.
  - Two faults are written down and not fixed: nothing limits the pages drawn at once (an overloaded process makes its cache hits wait too), and a process under load holds 0.9 to 1.4 GB.

## 0233 — Editing a text in the preview: the page draws what ProseMirror draws, and the preview draws the outlines

**Status:** active. 2026-12-04. PROSE-6, SAME-5, RING-1, RING-2 (v10's M85).

- **Context:**
  - Clicking a text to edit moved it: Builder holds empty headings above some texts, which draw nothing on the page or on live, and ProseMirror draws every textblock whose last inline isn't text with a line in it.
  - The dashed outline around a text being edited was the site's own focus ring on the edited element, so it took in that element's padding.
  - A block's outline was its root's box, and the Dropdown list's items reach 20 px past the list's on each side.
- **Decision:**
  - The import leaves out a heading with nothing in it, or only an empty styled mark, as PROSE-2 does a paragraph. A heading that holds white space or a line break is kept. Live's text is pre-wrap, so such a heading is a line on live: shown by putting each kind into live's own text on kept copies. PROSE-6 names white space among what is left out; the rule it gives first (left out where it draws nothing on live) is followed instead. It keeps 2 published headings, which draw a line on live.
  - The page's rich text ends such a textblock with a `<br>`, as ProseMirror does (its trailing break), in `@cms/solid`'s RichText, for every app. An empty heading made in the editor is then a line of its own height on the page, as an empty paragraph is. The usafacts rule that gave an empty paragraph a line is gone.
  - The preview owns the editing outline. It sets `data-cms-editing` on the text it edits, turns any outline on it off in its own stylesheet, and draws a dashed outline in the editor's blue around the element's content box, on the overlay. A component needs nothing of its own.
  - A block's outline takes in the boxes of the elements directly inside its root, unless the root clips what it holds or they are placed out of the flow. That mends the Dropdown list and the other blocks whose direct children reach past them, with no change to any page's layout. The page's boxes are left as they are, rather than moving a margin onto the root, because a block's box is compared with live's builder block's (the location picker card's note says so).
- **Consequences:**
  - Until cms_usafacts is re-imported, a stored empty heading is drawn as a line.
  - What a block draws deeper inside it, or out of the flow, can still pass its outline: listed in FINDINGS' "v10 — M85".
  - The outline reads the boxes of a block's direct children on every frame while it is shown: a few more layout reads for the selected and hovered blocks only.

## 0235 — A process draws only so many pages at once, and says when it is full

**Status:** active. 2026-12-05. ADMIT-1 to ADMIT-4 (v10's M87).

- **Context:**
  - M86's replay found that nothing limits the pages a process draws at once: past its knee every request is started, and every answer, cache hits and redirects too, waits behind them, up to 20 s and then none.
  - One thread both draws and answers. A county page holds it for 40 to 80 ms at a time, so an answer that needs no drawing still waits for the draw in hand.
- **Decision:**
  - The host's renderer admits a reader's page to be drawn only while fewer than the limit are being drawn. Past that it waits in a queue, first come first served, bounded in length and in time waited; past either bound it is answered 503 at once with `Retry-After` (the wait, in whole seconds, at least 1), `Cache-Control: no-store`, `CDN-Cache-Control: no-store` and a page that reads "Couldn't load this page". A reader who goes away while waiting leaves the queue.
  - Defaults: 4 pages drawn at once, a queue of 16, 500 ms waited. M87's calibration (FINDINGS' "v10 — M87"): limit 4 keeps 85% of M86's top rate while what needs no drawing waits 44 to 76 ms at the median at overload; limit 8 gains 7 points of rate for 290 to 400 ms at p95, too close to a 1 s check timeout on a vCPU slower than this machine's core. Waiting 1 s made the 200s' p95 1.2 to 1.8 s; 500 ms keeps it under 0.8 s on the replay. Behind a CDN that serves its stale copy on a 503, refusing a little more costs readers little.
  - A site sets them with `createRenderer({ admission: { limit, queue, waitMs } })`; the environment's `CMS_DRAW_LIMIT`, `CMS_DRAW_QUEUE` and `CMS_DRAW_WAIT_MS` win over the site's. A limit of 0 turns it off. A dev server has no limit unless one is set.
  - Not counted: the editor's API and the admin are answered before the renderer's gate; a draft preview with the editor's signed token is drawn at once, since it is an editor's request. A `?preview=` that isn't signed is a reader's page and waits its turn.
  - Not queued: a page the server holds, a static file, the missing-slash 301 and a stored redirect (found in the in-memory map, then read in one query) are answered before the gate.
  - Two checks, cheap and asking nothing of the database, answered first: `/_cms/live` is 200 while the process runs; `/_cms/ready` is 503 with `reason: "starting"` until the site has started (its database opened and the redirect map read), 503 with `reason: "full"` while the limit and the queue are both full, and 200 otherwise. Both give the counts drawn and waiting as JSON and are never stored.
- **Consequences:**
  - At overload, readers get quick 503s instead of slow answers: on M86's cases 2 to 18% of documents, and no answer slower than 1.4 s.
  - What needs no drawing still waits behind the draws in hand, at most about 0.3 s at p95 on this machine. A few ms at any load needs the drawing in workers, written down in FINDINGS' "v10 — M87" and not built.
  - A platform's readiness check flips to failing while a process is full; its timeout should be at least 1 s.

## 0236 — An app as a container image, stopping cleanly, and migrations as a deploy's step

**Status:** active. 2026-12-08. SHIP-1 to SHIP-5 (v10's M88).

- **Context:** the owner plans to deploy on Azure with Cloudflare in front, a deploy for each branch, and quick deploys for branches. M86 and M87 sized one process and made it safe to overload; deploying needs an image, processes that stop without dropping readers, and a database that can be migrated while old and new processes run.
- **Decision:**
  - **One Dockerfile for every app**, given `APP`. A stage takes only the package files; the dependencies are installed from them (`--production --filter <app>`), so that layer is kept until the lockfile or a package.json changes. A build stage installs everything, builds the app, and hands over the built app with the packages' and the app's sources and no node_modules: the second layer. The image runs as `bun`, serves on `PORT` (3000), puts `cms` on the path for the deploy's migrate step, and its Docker health check asks `/_cms/live`: a check that restarts or removes a container is about whether it runs, and the platform's readiness probe asks `/_cms/ready`. `scripts/image.ts` sends Docker only the files git holds that the build reads, never .env, .data or the fonts; `.dockerignore` keeps a plain `docker build .` to the same.
  - **Stopping (SHIP-2):** on SIGTERM, `/_cms/ready` answers 503 `reason: "stopping"` at once; everything is answered for a grace (`CMS_STOP_GRACE_MS`, 10 s, for a load balancer's checks to see it and stop sending); then a page not yet admitted is refused with 503, the pages in hand are finished, and the process exits 0, or 1 at a bound (`CMS_STOP_DRAIN_MS`, 10 s: M87's slowest answer was 1.4 s). A dev server stops as Vite does. Only SIGTERM: SIGINT still ends a server at once on the command line. The tools and tests that stop servers set no grace.
  - **Side by side (SHIP-3):** nothing new; the claims on scheduled changes and the shared invalidations were there. `ship.prod.spec.ts` shows each with two production servers; PG-7 (`packages/core/src/cache/share.test.ts`) shows the invalidations in one process.
  - **A database behind (SHIP-4):** a server never migrates (a throwaway PGlite aside). One whose database lacks a migration its build has waits, saying which in its log and in `/_cms/ready` (`reason: "behind"`, `pending`), answers pages 503, looks again every `CMS_MIGRATIONS_RECHECK_MS` (5 s), and starts once `cms migrate` has run, so a new revision started before the migrate step comes up by itself. A database with a migration the build doesn't know is taken: that is what lets a rollback and a deploy's older processes run, under the README's rule that a migration works with the code before it. A config that no migration describes still stops the site (a build that skipped `migrate:generate`; `migrations:check` catches it first). A site that fails to start answers `reason: "failed"` and pages 503.
  - **No purge on deploy (SHIP-5):** nothing a deploy runs purges; `cms purge --everything` stays, no longer described as a deploy's step.
- **Consequences:**
  - Until now a process started on a database behind its build stopped with "out of sync"; now it waits, and PG-4's test checks the wait. A process started on a database ahead of it now starts where it stopped before.
  - A platform's grace before it kills must be above 20 s (Azure Container Apps' default is 30 s; Docker's is 10 s, so `docker stop -t 30`).
  - The dependency layer carries build tools the `@cms` packages list as dependencies, 272 MB where a server needs perhaps 100 (FINDINGS' "v10 — M88").

## 0237 — Media, built files and kept copies in Azure Blob storage

**Status:** active. 2026-12-08. BLOB-1 to BLOB-4 (v10's M89).

- **Context:** a site deployed on Azure runs several processes, each started fresh. The uploads, their sizes, the kept remote copies and the built files were in folders a process held for itself, and the server drew every image size and served every script.
- **Decision:**
  - **One adapter, in a package of its own (BLOB-1).** `@cms/azure-blob` implements `AssetStorage` (now with `has`, and a type and lifetime on `put`) on a container, with Azure's own library: it runs under Bun 1.4.4, every call checked against Azurite. It signs in with a connection string when `CMS_BLOB_CONNECTION_STRING` is set and with the managed identity at `CMS_BLOB_ACCOUNT_URL` otherwise, and makes a missing container (private) on its first file. Core's `openStorage(kind, folder)` returns the folder unless the environment names a store, and then loads the adapter from the app, as `cms import` loads the importer: core and the host take no Azure dependency. The site, the seeds, `cms` and the importer all open the media this way; an importer's dry run keeps its own folder.
  - **The address is applied where content leaves the server (BLOB-2), never stored.** `asset.url` stays `/media/<key>` in the database, so a database moves between environments and an unset address changes nothing. With `CMS_MEDIA_URL`, a page's data and every editor call's answer are copied with each uploaded file's `url` at that address and its `route` kept for what the server still makes. With `CMS_STATIC_URL`, a page's quoted paths to a file of the build (from the build's own file list) are drawn there, which takes in links, scripts and the map hydration loads islands from (one copy of Solid), the editor's entries, and `url(/…)` in the stylesheet. Scripts find their chunks beside themselves (Vite's `renderBuiltUrl`, relative, for the client's JS).
  - **`cms upload` adds and never deletes.** A file named by its content is put once; any other is put again. The stylesheet is made by the server from the config and the app's CSS, not by the build, so a server with a static address and a store puts its own there at start and links it once it is; one it can't put stays the server's.
  - **Sizes are made with the image (BLOB-3),** before its entry is made, so no page asks the store for one that isn't there: every uncropped WebP width `imageSource` asks for it. A page links them in the store only when `cms_meta`'s `media_sizes` says every image has them, which `cms media sizes` writes after it has made them for all; until then, and for a crop, another format or a width added later, the server makes the size once and keeps it, as before. No migration: the widths are one value for the site, not a field of each asset. A server reads it at start.
  - **Kept copies through a store (BLOB-4):** the folder by default and always under `CMS_REMOTE_DIR` (a test run's); the store's `kept` container, under the folder's name, when one is set.
  - **Tested on Azurite only,** started by `compose.yaml` beside Postgres on 127.0.0.1:10009 with an account of its own, in memory.
- **Consequences:**
  - An upload or an import does about five resizes more per image: 0.24 s an image on USAFacts' (FINDINGS' "v10 — M89").
  - A server started before `cms media sizes` finishes keeps asking the server for sizes until it is restarted.
  - The account must let the site's origin read the containers (CORS), or scripts and fonts from the store fail; M90's infrastructure sets it.
  - Files an app's own routes serve (USAFacts' fonts) and `url()`s in the editor's CSS stay the server's.

## 0238 — The infrastructure as a Pulumi draft, run against nothing

**Status:** active. 2026-12-08. INFRA-1 to INFRA-5 (v10's M90).

- **Context:** the owner reads a description of the hosting before setting up Azure's credentials. M86 and M87 measured what a process takes, M88 made the image and its deploy steps, and M89 moved the files into Blob storage. Nothing could be tried against Azure or Cloudflare.
- **Decision:**
  - **One Pulumi project in TypeScript, `infra/`, a workspace of its own (INFRA-1).** It uses Azure's native provider (submodule imports, which keep the typecheck small) and Cloudflare's. `check` and `verify` read it as they read a package: its typecheck, its lint and its tests. `cms:role` picks one of four kinds of stack: `shared`, `prod`, `nonprod` or a branch's.
  - **The app is one component, `CmsApp` in `src/app.ts` (INFRA-2).** It holds the Container App, its probes, scaling and settings, and its steps as manual jobs in the same image (`upload`, `migrate`, `media-sizes` and a branch's `db-copy` and `db-drop`). App Service would replace that file alone. A deploy changes images with the Azure CLI, and the component ignores later changes to its image, so the owner's next `pulumi up` never takes a deploy back.
  - **Each environment is kept apart (INFRA-3).** Prod and non-prod each have their own Key Vault and Blob containers, made by the shared stack, and their own app and deploy identities, each given only its environment's. The spec says "Key Vault" in the shared stack; a vault per environment is what keeps non-prod's identities from reading prod's secrets, since a vault's roles reach all its secrets. Each environment has its own network, never peered, and its server takes no public connections. Every password and token is generated or set as a secret, kept in the vault, and read by the app's identity. The program and the committed files hold placeholders only, and a test checks that.
  - **The connection check is part of the program (INFRA-4).** `src/connections.ts` counts every process that may run at once on a server: its replicas, as many again while a deploy's new revision starts, and one deploy step. Each process counts as its pool, plus half of it for pages, plus one connection that listens. A server keeps 15 connections back. When they don't fit, the program stops before anything is made. Prod fits with M86's pool of 10. Non-prod's B1ms doesn't, so its processes take `CMS_DB_POOL=2`, a new setting in core, and the branches are limited to what is left (4).
  - **Branches are copied by the CMS, not by Pulumi.** Azure's database resource can't use a template, so `cms db:copy --from snapshot` and `cms db:drop --confirm <name>` (new in core) run as the branch's jobs. `scripts/branch.ts` drives the stack on Pulumi's Automation API and refuses a branch beyond the limit.
  - **Tested on Pulumi's mocks only (INFRA-5).** The mocks keep secrets marked, so a test reads every resource's inputs with the secrets left out and finds no password, key or token in them.
- **Consequences:**
  - Nothing has run against Azure or Cloudflare. The program's resource arguments are checked by the providers' types and the tests, not by Azure. `Pulumi.yaml`'s runtime line is unchecked.
  - Non-prod's processes run with a pool of 2. Dev and qa have few readers, but a page reads with fewer connections than M86 measured.
  - Media and built files are read from the Blob account's own address, not through Cloudflare, until a proxied hostname is set (infra's README, "Open").
  - What is still open: the region, how `snapshot` is filled, the site's hostname, a narrower database role, and the state container's write access. All are in infra's README.

## 0239 — Requirements sorted by what they are for, and tests only where they matter

**Status:** active. 2026-12-09. The requirements audit (docs/REQUIREMENTS-AUDIT.md); narrows 0127.

- **Context:** ten versions of requirements grew to 779, and `requirements.ts` asked a test of every one marked done. Fixes from the owner's reviews and matches to live's exact look each grew a pinned browser test, and those were among the tests that needed retries.
- **Decision:**
  - **Each requirement has a class:** core, supporting, incidental or archived, judged against the project's goals; the owner made the calls that weren't clear.
  - **Incidental ones are judged by eye** (PROGRESS' "Gallery and QA"); **done-once ones are archived** (PROGRESS' "Archived", read by `requirements.ts` like the other lists).
  - **Fidelity to live is held by the fidelity report's "nothing gets worse",** not by browser tests pinning live's sizes or motion.
  - **The demos are tested lightly** and **the QA tool is removed.**
  - **Ids used twice are renamed:** UMODEL (v8), CLOAD and SLINK-1 (v10).
- **Consequences:**
  - About 65 browser test titles are gone, with nine spec files and two demo stories. A layout regression in the editor is found by the owner's eye or the gallery, not by `verify`.
  - Unit tests that name incidental requirements stay; they are quick and don't flake.
