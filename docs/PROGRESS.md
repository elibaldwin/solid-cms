# Progress

The resume point (DOCS-1). The full history, milestone by milestone, is in [history/PROGRESS-v1-to-v4.md](history/PROGRESS-v1-to-v4.md). Which test checks each requirement is in [REQUIREMENT-TESTS.md](REQUIREMENT-TESTS.md), generated from the test titles.

## State

- v1, v2, v3 and v4 are done. v4 (`docs/REQUIREMENTS-v4.md`) was M30, the quality pass from `docs/REVIEW-v3.md`, and M31, a QA feedback tool.
- M30:
  - Parts A (safety and access), B (owner decisions), C (consolidation) and D (tests and `verify`) are done. DECISIONS 0097 to 0112 record them.
  - Part E is done: SAFE-11, SAFE-12, ONE-4, TEST-5, the full re-import and OWN-6 (0113 to 0116, 0118, 0119). Part F is done: DOCS-1 to DOCS-5 (0117, FINDINGS).
  - FINDINGS' "v4 — Quality pass (M30)" has the before and after numbers. No screen changed in M30's last parts, so the gallery stands.
- M31: QA-1 to QA-6 are done (DECISIONS 0120): `packages/qa`, `qa/flows.json`, and the tool's checks in `verify`. How to run it is in `packages/qa/README.md`.
- v8 (`docs/REQUIREMENTS-v8.md`), M43 to M46, is the current goal: raising the USAFacts rendering to the live site's layout, colors and type, component by component, measured (FID); redirects stored in the CMS (REDIR); the live site's icons (ICON).
  - M43 is done (DECISIONS 0153 to 0155; FINDINGS' "M43"): the fidelity tool and its baseline on 119 pages (FID-1 to FID-8, FID-13), redirects stored in the CMS with appendix A's loaded (REDIR-1 to REDIR-5), the live site's icons (ICON-1 to ICON-4). The table is below.
  - M44 is done (DECISIONS 0156, 0157; FINDINGS' "M44"): the shared causes fixed at their source (MATCH-1: a type style is taken whole; type 42.5 → 93.8 at 1280 over every component), and the shells restyled from the live source's notes (MATCH-2, MATCH-3): every shell part meets FID-10 at 1280 and 390 but the guides list on the guide pages, a content exception (FID-11). The table is below; the parent guides are behind a setting, off as production has them.
- v7 (`docs/REQUIREMENTS-v7.md`), M39 to M42, is done: drawing the USAFacts import with real components.
  - M39 (the base) is done: the schema ejected (BASE-1), the exclusions in `src/scope.ts` (BASE-2), the key and fonts kept out of git (BASE-3, BASE-4), the live site's tokens (TOK-1 to TOK-5; DECISIONS 0140), the header, footer and answer page's shell (SHELL-1, SHELL-2), coverage and the component table (COVER-1 to COVER-3), the sample and the side-by-side (SIDE-1, SIDE-2; 0141, 0142).
  - M40 (answer pages) is done: 35,730 of 36,148 answer pages are fully drawn (98.8%; COVER-5 asked 97%). Live charts and their fallbacks (CHART-1 to CHART-4, CHART-8), the host allowlist and stored HTML (QUIET-1 to QUIET-3), the location picker (PICK-1), related pages and the cards that read their pages (REL-1, REL-3), rich text in the site's styles (COMP-1 to COMP-3), and the render sweep (COVER-4). DECISIONS 0139, 0143; FINDINGS' "v7".
  - M41 (explainers and articles) is done: every explainer (313) and 680 of 682 articles (99.7%) fully drawn. The explainer pickers (SHELL-3, PICK-2), the article page (SHELL-4), Datawrapper as its image until its frame's hosts are allowed and Flourish by id (CHART-5, CHART-6). DECISIONS 0145, 0146.
  - After M42: the long tail (26 components, DECISIONS 0150) and the owner's answers (0149): every published page is fully drawn (37,255, 100%).
  - M42 (the home page, topic pages and guides) is done: every page on HOME-1's list, the five guides and the report fully drawn; 37,203 of 37,255 pages in all (99.9%). Basic pages on the layout grid and the carousels (SHELL-5, HOME-1, HOME-3), the related lists, tag index and inflation calculator as queries (SHELL-7, REL-2, QUIET-4), the editor and reads measured again (AUTHOR-2, PERF-1) and page weight beside the live site's (PERF-2). DECISIONS 0147; FINDINGS' "M41 and M42".
- v6 (`docs/REQUIREMENTS-v6.md`), M35 to M38, is done. QA round 2 closed with no recorded comments; the two issues the owner raised in chat are fixed (cc92eaf, 2a4ddfe).
  - M35 (gates) is done (DECISIONS 0126, 0127; FINDINGS' "v6 — Gates"). `verify` passed five times in a row in 184 to 229 s, with 236 browser tests where it had 661.
  - M36 (regions as components) is done (DECISIONS 0128; FINDINGS' "v6 — Regions as components"). Each demo's header and footer is one component, selected from any page's preview; migration 0010 moves a v5 database to it, and drops the menus.
  - M37 is done: SCHED-1 to SCHED-5 and UNDO-1 to UNDO-4 (DECISIONS 0129 to 0136; FINDINGS' "v6 — Scheduling and discard"), and INLINE-1 to INLINE-5 (0137; FINDINGS' "v6 — Editing where you look"). INLINE-5 stopped at selecting an embed, as it allows.
  - M38 is done (DECISIONS 0138; FINDINGS' "v6 — No flash between pages"). NAV-1's films are in `docs/gallery/M38/before/` (NAV-1.md has the whole table) and `after/`. The editor's blank frames, sign-in in the wrong theme, skeleton flicker, white canvas and blank tab are gone, and so are the sites' cross-fade pulse and sliding header. Round 2 is set up: its flows (FLOW-1), and the news demo's database reset (FLOW-2).
  - v6 is done. The gallery's screens are in `docs/gallery/v6/`.
- v5 (`docs/REQUIREMENTS-v5.md`), from QA round 1, is done.
  - M32 is done: the header and footer are layout regions read with the page (DECISIONS 0121), and the page editor's preview draws the whole page, with each region edited in place (0122).
  - M33 is done: the demos' fixes and checks (0123) and the editor's (0124). FINDINGS' "v5 — After QA round 1" has each comment's outcome and sweep. `docs/gallery/M33/comments/` has each comment's screen before and after; `bun run screenshots M33` would delete it, so copy it out first.
  - M34 is done: the QA tool works inside modal dialogs, its panel never scrolls sideways, it records the scheme on screen, and `qa/flows.json` has round 2's flows (0125).
- `bun run verify` passes: typecheck, type-aware lint, migrations, every package's and app's tests, core's on PGlite too, and every app's browser tests, a few jobs at a time (GATE-2).

## Next step

**v10's M55 (2026-12-01): small faults and words, done** (SMALL-1 to SMALL-12, WORDS-1, WORDS-2; under Open). Waiting on the spec's owner: `verify`, then the quick look at M55's faults on the real content, with anything not right sent back as one batch. M56 starts when the owner says.

**v9 at its end (2026-11-27), for the owner's morning.** `verify` passed at daf61eb (24 of 24 jobs, 289 s). Every v9 milestone, M49 to M54, is done. Everything below is in the admin on :4600 (usafacts).

- **What each milestone built, and where to see it:**
  - **M49, the outline and the Insert panel.** The outline shows a component's blocks one level in, with no row for its only slot, and an empty one says "Empty". Insert's groups follow the live site's menu, each component has the icon live gave it, and fragments are a folded section. *See it:* Pages, open any answer page; the Outline tab, then the Insert tab.
  - **M50, finding things in lists.** The side navigation groups the types (Answer data, Editorial, Video, Calculator data, Site). Every list filters by chips (a column, a comparison, a value, with all of or any of, and one group down), and the view is the address, so it can be bookmarked, saved or shared. *See it:* Pages, then "Add filter", choose "Title", "contains", type a word, Apply.
  - **M51, what refers to what.** Lists filter by "Uses", "Used by" and "Uses something that uses". "Where used" counts by type with a link to the list, and the delete and unpublish dialogs say what holds an entry. *See it:* open a category from the side navigation, then "Where used", then click a count line.
  - **M52, field editors and bulk delete.** An entry's tags are chosen from its categories' tags, audiences from a fixed list, and the banner icon from its folder. The answer card's and callout's page picker shows the candidates as cards, a newsletter block's list is one choice, and addresses are tidied on paste. "Delete…" acts on what is selected in any list, behind a warning. *See it:* an article page's Page tab, Tags; or Pages, tick two test pages, "Delete…", then Cancel.
  - **M53, asset folders.** The library has a folder tree with counts, a trail, compact folder tiles, search in a folder or everywhere, the lists' filters, a list view, and moving by selection or drag. The picker has the same tree. *See it:* Assets in the side navigation, then a folder in the tree, then "Show as: List".
  - **M54, what a draft changes.** A list in words (blocks added, removed, moved or changed, by name and place, with the words taken out and put in). The published page and the draft are drawn side by side, level block by block, or under a slider; any two versions can be compared; "Review and publish…" shows the list beside Publish. *See it:* open any published page, change a block's text on the canvas, wait for "Saved", then click the status "Published · unpublished changes". "Show as: Slider" is in its toolbar. Discard the draft from the menu after.
- **Defaults taken for you, most consequential first.** Each can be undone:
  1. Tags the page's categories no longer offer are kept and flagged "No longer offered", not removed: "government-revenue-and-spending" 104, "government-agency" 72, "state-and-local-government" 51, "disasters-and-emergency-relief" 1, which is 228 values on 177 pages. *Undo:* untick them on the page, or ask for a one-off script that removes them.
  2. Asset folders have no access rules: anyone signed in to the editor makes, renames and removes them. Moving assets follows each asset's own rules. *Undo:* folder rules would be a small core change.
  3. Publish stays one click. Seeing the list first is "Review and publish…" in the page's menu and palette. *Undo:* make the Publish button open the review (one line in the page editor).
  4. The diff view saves the draft before it opens, as Schedule does, and compares what is stored. *Undo:* compare the unsaved draft in the browser instead.
  5. The banner icon's narrowing by theme color can't match: the 58 icons' file names carry no color, so the picker shows the whole folder and says so. The colored names are the card images, which the plugin's auto-fill chose from. *Undo:* give the article card image the same narrowing (one line in apps/usafacts/src/schema/pages.ts), or rename the icons.
  6. Insert groups: three names in live's menu have no component here and are left out, as on live (FlourishLiveStory, MostAskedQuestions, ModalPaginator). Five icons are loose matches: code-climate → Mountain, attribution → Award, shape-zigzag → Activity, scroll-v → MoveVertical, ui-kit → LayoutDashboard (the carousels). *Undo:* swap any icon in packages/import-builder/src/icons.ts.
  7. A saved search is named for you: its words, or its first condition with " and N more". There is no renaming, and saving the same name replaces the earlier one. *Undo:* add a name field to the save.
  8. The reference columns are named "Uses", "Used by" and "Uses something that uses", in "Where used"'s words. They count a reference in the draft or the published version, and the last one (REF-4, a SHOULD) is offered now. *Undo:* rename or remove them in packages/core/src/schema/filter.ts.
  9. Renaming or moving a folder saves each asset in it, one at a time with a new version (the largest top folder holds 397). *Undo:* a bulk path update, without versions.
  10. The type groups are GROUP-3's proposal as written, with "Gold CPI table" and "Item CPI table" relabelled. *Undo:* apps/usafacts/src/schema/types.ts, and the order in cms.config.ts.
  11. Bulk delete asks for the count to be typed above 25 (the reference app: above 3). *Undo:* `editor.bulkDeleteConfirmAbove`.
  12. An address is tidied only as someone enters it, and nothing stored is rewritten. 51 newsletter blocks hold only the key "flagship" and show its configuration, "Get weekly insights", as they are. *Undo:* a one-off rewrite of either.
  13. The asset library sorts by name (file name, else alt text, else address). The picker opens in the chosen image's folder.
  14. In the diff view, an older version is drawn with its references as they are today. The two sides line up at the middle of the view, and a moved block isn't used to line them up.
- **Not built, or partial:**
  - The reference picker's suggested pages (INPUT-5's SHOULD, from REL-1's query): not built.
  - The explainer card's card preview: not built. It is still a placeholder whose page is a JSON prop, and no stored content uses it.
  - The diff view lists a page's own fields but outlines only blocks on the drawn pages. A page's list doesn't include its regions' drafts, which have their own view from the region's status.
  - Dragging assets to a folder works in the library, not in a picker.
  - The plugin's automations (fields set from other fields) and anything needing a live service, which v9 left out.
- **The readings.** Quick run is the fidelity quick full run, before and after. AUTHOR-2 is the largest answer page's editor ready time, as the median and range of five runs (three runs at M49 and M50).

  | Milestone | Quick run | AUTHOR-2 before | AUTHOR-2 after |
  | --- | --- | --- | --- |
  | M49 | unchanged (one row re-measured equal) | 858 ms (657–864), 3 runs | 850 ms (680–872), 3 runs |
  | M50 | unchanged (one row re-measured equal) | 847 ms (616–856), 3 runs | 663 ms (652–663), 3 runs |
  | M51 | unchanged | 887 ms (658–1161) | 648 ms (640–655) |
  | M52 | unchanged | 864 ms (658–878) | 873 ms (662–882) |
  | M53 | unchanged | 650 ms (649–878) | 646 ms (640–883) |
  | M54 | unchanged on a second pass (the first moved two rows by timing) | 680 ms (658–876) | 673 ms (628–869) |

  AUTHOR-2 was 499 ms at v7's end. It rose during v8, not v9: M49's first reading was already 858. Each run lands near 650 or near 870, which is why the ranges are wide. Not measured further. The likely causes are that v8's preview draws the real components where it drew placeholders, and that the inline stylesheet every preview loads doubled to about 351 KB.
- **The gates:**
  - `check` now runs on every commit: tracked files, the requirement and decision indexes, ONE-5, the inline-icon check, typecheck and lint, and the 13 quick unit suites (ui, qa, blocks, richtext, solid, seo, editor, host, import-builder, hello, reference, demo-store, demo-restaurant).
  - On top of that it runs the changed workspaces' dependents' unit tests and the browser tests on the dev build. An editor change runs 16 of verify's 17 unit jobs and the reference app's browser tests, in about 100 s.
  - `verify` alone has core's unit tests and PGlite pass when core is untouched, the production builds, the page sweep, and the other apps' browser tests.
- **Housekeeping:**
  - The database cms_usafacts_m53copy (M53's migration check) still exists and can be dropped.
  - Migrations 0021 to 0023 are applied to cms_usafacts (and to cms_usafacts_measure).
  - Nothing is pushed: main is 77 commits ahead of origin/main, this one included.
- **The editor's new copy:** every string v9 added or changed, before and after where one changed, is in `docs/STRINGS-v9.md`.

**v8 at its end (2026-11-27), for the owner's morning.** `verify` passed at 7b7210f (24 of 24 jobs, 218 s).

- **What v8 did.** Measured the USAFacts rendering against the live site, component by component, at 1280 and 390, on 124 recorded pages (FID), and raised it from 42.5 to 99.9 for type at 1280 (All at M48: 99.9 / 97 / 99.2 / 95.2 / 99.1 at 1280, 99.9 / 97.2 / 99.2 / 95 at 390). 98 of 137 components and parts meet FID-10 at 1280 and 103 at 390. The shells were restyled from live's source (MATCH), and live's layout grid, dialogs and type styles each became one shared thing (GRID, SHARE). The states and motion were matched (ANIM), and stored rich text draws as stored (PROSE). Also in v8: redirects stored and editable (REDIR), live's icons (ICON), site search (SEARCH), the place picker's lists (PLACES), SEO metadata (SEO), video lengths (DUR), the Builder files (FILES), and the models trimmed to what the site uses (MODEL). Finally, the space between blocks and around the shell was read and worked to its end (FID-20, FID-21).
- **The side-by-side (MATCH-7):** open `apps/usafacts/.data/side-by-side/index.html` in a browser. Left and right arrows change the page, Space flips between this build and usafacts.org, W changes the width. The pages asked for come first: an answer page's foot (Seychelles), the federal spending answer from your screenshot (this build only, as live was never recorded for it), /economy/taxes, /debate, /the-viz-lab, /mcp, the clock article, /articles/congressional-time-in-session (this build only, the same reason), and the home page's fast facts. The usual 28 follow. usafacts.org's side is replayed from the recordings; nothing was asked of it.
- **Left, with its cause:** the between-blocks list ends at 191 entries on 49 pages, every one caused or marked (report's "Blocks placed differently in their parent"). The causes are live's own scripts sizing Flourish and Datawrapper frames, REL-1's lists, PostHog's PCMEntry flag, outside widgets this build doesn't load, live content newer than the export, carousels caught mid-step, and this build's own choices (PROSE-3, PROSE-5, text sizes kept consistent). Inside blocks, 0 differences without a cause.
- **Not looked into (30), with sizes:**
  - /the-viz-lab: −1,687 and −860 px, a related list only live draws; 80 and 60 px before the footer.
  - /claude-connector: −190 to −194 px; /mcp: −165 and −171 px. Each is a symbol on live against a box here.
  - Four answer pages, 24 to 56 px before the sources, where their endings differ: Nevada's state funding, the inflation calculator, Carlton County and Stark County's subsidized housing.
  - /articles/how-many-americans-have-been-impeached: 35 px, a chart wrapper only here.
  - /education/school-stats: −20 and −21 px, a quiz only here.
  - /economy's linked guide tiles: 16 and 20 px across.
  - The four do-you-qualify pages: 11 px at 390, under a Columns block.
- **For the owner:** the list under Open, "For the owner (M48's end)". In short:
  - Bare text keeps the consistent large size.
  - Keeping Builder's image aspect ratio would be an import change; it wasn't made.
  - The guide grid's stored "false" is read as meant.
  - The 30 above.
  - The M48 save's few falls against M47, all from carousel timing or about a point.
- **Waiting on you from before:**
  - The topic page's "More topics" sheet, not built.
  - Done overnight, from the peer session: the shared database was imported again (`import:full --reset`, 55,971 of 55,971, every type's count unchanged), which brings the bold kept by 6a46748 and c9d2dc6's large paragraphs, and the dev server on :4600 was restarted on it.

0. M48's end (2026-11-27): GRID-1 to GRID-6, SHARE-1 to SHARE-6, MODEL-1 to MODEL-6, ANIM-5, REDIR-8, PROSE-1 to PROSE-5, FID-19, FID-20 and FID-21 are done (FINDINGS' "v8 — M48"). The M48 save (`.data/fidelity/saved/M48.json`, a full run with shots, 908 s): All at 1280 99.9 / 97 / 99.2 / 95.2 / 99.1 (type / color / layout / presence / interaction), at 390 99.9 / 97.2 / 99.2 / 95. Meeting FID-10: 98 of 130 at 1280 and 103 at 390. Blocks placed differently in their parent: 191 on 49 pages, 0 with no cause written, 30 not looked into (v8.38's rules: a step under 8 px isn't listed). Next: `verify`, from the peer session; then the side-by-side (MATCH-7) and v8's wrap-up notes.
1. M45 (2026-11-25): FID-9, FID-14, FID-15 and FID-16 are done. MATCH-8 is done for what M45 asks: the header's states (its search comes with SEARCH-3 in M46) and every state of a component on 1,000 pages or more, each with a browser test for its closing. "Controls with no state" is empty. The M45 save (`.data/fidelity/saved/M45.json`, 964 s with 4 workers) has All at 1280 96.1 / 97.2 / 95.7 / 91.5 / 93.4 (type / color / layout / presence / interaction) and at 390 95.6 / 97.3 / 96.1 / 90.4. Meeting FID-10: 52 of 125 at 1280 and 60 at 390 (40 and 48 at M45's start). `verify` passes alone in 201 s.
  - Of the components on 1,000 pages or more, these miss FID-10, each for a stated reason: RichText (color: OWN-4's retired grey, with the owner; presence: rich-text annotations, which the import doesn't bring in yet, about 315 pages, M46), FlourishLive at 1280 (its two sample pages put it in a Columns block whose gutter, Builder's `space`, the import drops: Columns are on 36 pages, M46), Accordion List (presence: /mcp's live list is newer than the stored page). ABTestWrapper, DataUpdateStatus and PCMEntry draw nothing to compare.
  - **M45's end (2026-11-26):** the full run with shots is saved as `M45-end` (1,008 s with 4 workers). Meeting FID-10: 69 of 132 at 1280 and 73 at 390, against 23 and 39 for `M45-start` scored by today's rules; no row lost. Against M45-start, the falls are colour, from the kept grey (OWN-4): RichText 90.2 → 87.9 (98.5 without it), state:collapsible at 390, ScrollyTelling, state:accordion and state:header-subscribe (100 without it). Two more are the Inflation Calculator's colour at 390 (37.5 → 33.3) and shell:banner's layout at 390 (100 → 99.2). The sweep: 4 of 386 pages fail, three of them for an image that loads to nothing; the fourth, the housing page's link reader, is fixed (84e1bbb). 17 links to this site answer 404, among them /government-spending/index (LIST-1). `verify` passes at 1df57aa in 190 s. The side-by-side waits for v8's end (v8.10).
  - **FILES-1 to FILES-5 (M46, v8.12, v8.13):** the peer's session ran the fetch at the owner's word: 290 files asked once (record.log), 250 images answered 404, 11 images and a GIF came, 27 Word documents came, and one Word document answered 403. The library takes Word documents as files to save (FILES-5, 61e2d02). The import now swaps a Builder file's address for the file's library address wherever the address is the whole value: an image or file field, a text field, a link, a JSON value, an option kept in a Legacy prop (01ef990, 116ceb3). After `import:full --reset` (round trip 0 differences): all 27 Word documents are library files, and every link to them is the library's (23 on /class-materials, 3 on each of the nine Crash Course pages). The hurricane answer's chart wrapper names its image from the library. The one `cdn.builder.io/o/` address left is /class-materials' "Download Word doc" whose file answered 403 (Builder's JSON refusal, the address carrying an access token). Images: what live draws, from the recordings, is in FINDINGS (FILES). Next: FILES-4's report.
  - **MATCH-9 (M46, v8.14, 2026-11-26): done.** At 390 the fidelity run reads each page's width on both sides and lists any wider than the screen ("Pages that scroll sideways"), and the sweep fails such a page. The sample had 6 of 125 (/economy's topic filters, 371 px; the geo topics' hidden radios on two pages, 186 px; the inflation calculator's numbers, 15 px; /claude-connector, 16 px; the home page's newsletter ask, 4 px); the sweep found 4 more of 388 (a stored chart's hidden tooltip on two articles, 356 px; /privacy-policy's stored image, 37 px; an icon title's badge, 45 px). Live's reading is 0 on every recorded page. All fixed where they start (a743df6, 3202a4e); now none in the sample or the sweep. The sweep takes 323 s with the read.
  - **Not built (2026-11-26), on the list for the owner:** state:more-topics. Live's topic page shows as many topics as fit in its row and folds the rest into a "More topics" sheet; ours shows every topic in a row that scrolls sideways, so there is nothing to open. It can be built: the sheet's choice would need to close the sheet, which takes a script, as live's does.
  - **ICON-5 (M46, 2026-11-26): done.** A field may name an input an editor extension offers (`input` in core's field options). The app's `icon-input` plugin gives every icon field (`input: "icon"`: the button's, the link card's, the icon title's and the rest, six fields) a list of the set to search, each icon by its name and its picture, drawn in the editor's text color. A name the set lacks can still be typed and stays as stored. @cms/ui's Combobox takes a picture for an option (in the gallery as "Shape"). icons.spec: the field shows the stored name, searching lists the matching icons with their pictures, and choosing one redraws the button in the preview.
  - **REDIR-7 (M46, 2026-11-26): done.** A link to a redirected path is drawn to where the redirect ends, with the link's query and anchor; the stored link, the editor and the import's round trip keep the stored path, and the 301 still answers it. Each server keeps the ends in memory, rereads them after a redirect change or a publish here and every 60 s for other processes, and drops every cached page once when they changed (an import is one change). In the browser and the editor, where there is no lookup, links are drawn as stored. What one change costs is in FINDINGS (REDIR-7): at most the 8 or so answer pages the 64 MB cache holds, each redrawn on its next request at about 110 ms. The same measurement found an answer page's title picker draws about 3,200 inline arrow icons, 3.2 MB of the page's 4 MB (FINDINGS, REDIR-7), raised with the peer.
  - **Stored styles and Builder rows (2026-11-26, the owner's /crash-course):** 18 components dropped their blocks' stored styles (Spacer's 71,591 among them); each now takes its class, and the sweep fails a page where a drawn block's class is missing. Builder rows of equal columns stack where the content says, and stacked they touch (FINDINGS).
  - **MATCH-6 (M46, 2026-11-26): done.** A box stacks its children with no gap, as a Builder box does, and the guide's sections have none between them: every gap inside a box had been 16 px more than live's (DECISIONS 0165; FINDINGS, MATCH-6). 262 gap pairs match where 237 did; no score moved.
  - **ANIM-1 to ANIM-4 (M46, v8.20, 2026-11-26): done.** Modal surfaces open and close with live's motion by CSS (`motion.css`), and a script in the header holds a dialog's close where `overlay` is missing (DECISIONS 0164). The fidelity report's "Motion (ANIM-4)" compares what each side declares: 34 readings the same, 10 different, each with its cause in FINDINGS (ANIM). motion.spec (each kind, by CSS and with the script forced on, held closes, reduced motion).
  - **PLACES-1, PLACES-2, PLACES-4, PLACES-6 (M46, v8.18, 2026-11-26): done.** The place picker draws live's first list as links and carries its question's places as one block of data, which a small inline script searches as the reader types, drawing only the matches (up to 50, with the count beyond). The largest question's page goes from 1.62 MB to 0.59 MB; the block is 122 KB, 27 KB gzipped; a keystroke takes at most 10 ms there (FINDINGS, PLACES; DECISIONS 0163). Without script, the first list and no field. The agency and any-pickers filter their own rows. places.test (the matcher on a list of queries, the block's round trip, the first list's rules), places.spec (without script, typing, the arrow keys, the card), explainer.spec (a short picker). state:title-picker 100 at both widths.
  - **One definition for an icon drawn more than once (ICON-2, 2026-11-26):** the page's finished HTML gives each such icon a symbol at the top of the body and each drawing a use of it (the host's `finishHtml`). A county answer goes from 4.0 MB to 1.4 MB, and the cache holds about 22 answer pages instead of 8 (FINDINGS, ICON-2). Tested: the rewrite (icons.test), and on a page, each use's symbol before it and its pixels the same as the icon drawn in full, in two colors (icons.spec). The fidelity run reads a use as its symbol's shapes; the quick run is unchanged, 91 and 97.
  - **The dev server's stylesheet (c51dd92):** a CSS edit shows on the next request with no restart; core, config, schema and component code changes still need one.
  - **The fidelity run's drawings past their block (MATCH-9):** a picture or drawing that shows past its block's or part's box, what its clipping parents let show, beyond as many as live's same block shows past its own. Listed beside "Pages that scroll sideways". Its first run found 5 on 3 pages: a full-width chart's footer at the screen's edge on a phone (fixed: it keeps live's margins), the site's mark wider than a listing's phone thumbnail (fixed: it fits), and a card row that runs to the screen's edge on both sides (the read then compared it per block); now 0.
  - **Fixed from the owner's reports (2026-11-26):** a page type's own query results are now resolved (fa90ac1), so the topic listings, tag indexes and search rows draw their pages' images; Keep exploring reads its cards' images through the one shared reader (8d7ee67); the header's search has a pointer (b016abb); a title picker's words are one phrase with one ground and underline (5741057). The fidelity tool counts a card's image drawn as the site's mark as missing, in lists chosen by decision too (a9bd37e), and reads a control inside its label as that label (9c3254f). Since it counts, RelatedPages and shell:related read 88.1 and 91.5 presence: the pages whose own images Builder no longer has.
  - `check`'s editor tests (AUTHOR-1) failed once together under the full e2e load (8 tests, the block tree not showing in 5 s) and passed on the next run; seen once.
  - **SEARCH-1 to SEARCH-6 (M46, 2026-11-26; DECISIONS 0162):** /search is a page with one ranked query. With no words: the form, focused, and four trending cards. With words: the matching pages as rows, or "No results found" and recommended searches.
    - The ways in: the header's Search, the home headline's brand Explore and the search cards open the search dialog, with no script.
    - Three live searches are recorded once each (record.log) and in the sample. shell:search-results, shell:trending and state:header-search meet FID-10 at 1280 and 390, as does shell:search-form at 390.
    - shell:search-form at 1280 is at interaction 83.3: live's submit is disabled until there are words, which needs a script. Ours stays enabled, so the form works without one.
    - The trending cards and recommended searches are the search examples' terms; live's come from its services.
    - Left out (SEARCH-4): the AI overview and what goes with it; /gov/search and /press/search stay their basic pages, as live's aren't a filter.
    - FINDINGS has what a search read costs and its known limits.
    - AnimatedHeadlineRotation at 390 reads type 33.3 and color 66.7 since the live side was measured again with SEARCH-5's collector. The live capture caught the brand line mid-fade (its text transparent, its line height 50 px), which the kept live measurement now holds. The headline is unchanged here.
  - **BasicCard's step card (M46, MATCH-5):** a NumberLarge card draws its title and text in the secondary grey, with the text in body-lg, and pads by L from lg up, as live's "Step 1 / Two-thirds vote" does. BasicCard meets FID-10 at 1280 and 390.
  - **The sweep's three images that load to nothing:** /articles/export-tariff-definition, /newsletter-quiz and /newsletter-signup each name a cdn.builder.io file. The export's own download of it failed (951 failed downloads), so the assets archive lacks it, and the import kept it as its address (asset.kept-as-address, 323 files in all). Pages may not ask cdn.builder.io (QUIET-1), so it draws nothing. Fixing it needs the files, from a fuller archive or by the owner's choice.
  - **LIST-1 (M46, 2026-11-26):** nine topic listings, `/<category>/index`, made from the categories by `bun run site-pages` (in `import:full`; DECISIONS 0161). Each lists the category's published pages, newest first, twenty to a page, with "Load More" and a topic filter in the address (`?filter=`). Government programs and the internal category have none, as on live. Three live listings were recorded once each, in record.log: /crime/index, /economy/index and /government-spending/index?filter=elections. They're in the fidelity sample, and the listing's two parts meet FID-10 at 1280 and 390: shell:listing-header at 100 on all five scores; shell:listing at type, color and interaction 100. The list's layout isn't scored, as the related-lists rule leaves the rows' places out. Its presence had read 125: a list scored under the related-lists rule counted only its own pairs, and a row paired elsewhere on the page then added to what was found but not to what was looked for. Fixed in the score, with a test (FID-3). The three `/articles/category/…` redirects are registered (175 lines). Not done: live's search box in the list, its "More topics" menu, and the answers' summaries and cadence, which come from live's search service.
  - **Progress of long runs (the owner's ask, 2026-11-26):** the fidelity run, the sweep, `import:full`, `redirects:find` and `verify`'s jobs print a line every 5 s at most: what, done of total, time so far, time left at the present rate, and what the last run of the same kind took. Each run ends with a line giving its total. While a run goes, `apps/usafacts/.data/progress.json` holds its name, done, total, startedAt, updatedAt, usualSeconds, phase and state. A run that throws, exits or is stopped with Ctrl-C is marked failed. `bun run progress` in apps/usafacts prints the bar, or "nothing running". It also says "nothing running" when the process recorded in the file is gone. One helper serves every script: `@cms/e2e/progress`, with its tests. The usual times are kept in `.data/progress-history.json`, seeded from the last measured runs.
  - HOME-1 at M45's end (2026-11-25): 29 of the 48 measured components on its sampled pages meet FID-10 at 1280. The misses are of two kinds.
  - Can't match, with their written causes (live's content or services, or a value off the design system):
    - RichText (presence 94.9): an annotation's words are a run of their own on one side and part of their paragraph on the other; live has newer headings than the export.
    - GridItem: live's geo cards on /data-we-depend-on are placed for Washington state, ours for the US (QUIET-3).
    - LinkedGuideTile and shell:parent-guides (presence 90 and 75): live counts a guide's articles from its content API as the page loads.
    - InlineNewsletterHighlight (presence 81): live's newsletter text is newer than the export.
    - RelatedPagesByCategory (presence 37.8): live lists pages by its search service at render, other pages in another order.
    - VideoBanner (presence 73.9) and FeaturedVideo (presence 68.8): a video's duration, which live reads from the video's host (QUIET-1); FeaturedVideo's also has live's newer descriptions, and its grey text is the nearest token to a stored #54555B, off the design system (TOK-4).
    - SpotlightArticle (presence 73.6): live's spotlighted pages carry newer descriptions than the export.
    - AssetList (layout 50): live measures with a script whether its row fits, and stacks it (thumbnail first, no divider) where it doesn't; ours keeps the row and lets the buttons wrap (states.ts).
    - RawHtml (presence 80): every embedded frame is in place on both sides; one live item of five isn't traced.
    - MATCH-5, by look (the report's "Variants" rows, since c5086c4): 17 components drawn in more than one look in the sample, 61 looks. Short of FID-10: Chart wrapper's full-page and normal looks (live's footer has the "explain this chart" AI action, left out under QUIET-3, so the row sits further right; and live's newer figures), and LinkedGuideTile's two filled looks (presence: live counts a guide's articles from its content API). The answer card's aside look, built in 0313f6d, reads 100 / 100 / 100 / 80 (live's newer card figures).
    - MATCH-8, the rest of appendix B: every state opens as live's kind, on its trigger, and closes as live's. Short of FID-10, each with its cause: related by place (live's list of places comes from an uploaded file, which would ask another host), How we can help (live's suggestions are newer), the annotation (one line's color is stored in live's content), the asset list's menu (it opens under its button, where live has stacked the row by script), the chart's "This chart described" (live's AI action beside it, left out), the header's subscribe panel (live's #54555B, off the design system). "More topics" waits on the owner, above.
    - RelatedPages (presence 88.9): the same, for "Keep exploring": live ranks the pages by meaning with its search service; ours are the category's newest. Each card's line under its title (an article's date, an answer's cadence) is as live's since M46.
    - AnimatedHeadlineRotation (interaction 50): the pause control's hover ground, #d5d5cf, is off the design system (TOK-4).
    - ABTestWrapper: the live site shows one branch of a test, with nothing of the wrapper's own to compare.
    - UpdatedDate (presence 0): the date is content. Both sides take the custom timestamp, else the newest dataset's lastRetrieved; the import's datasets for the sampled pages were retrieved on 2026-04-27 (Williamsburg's income answer: "Data updated April 27, 2026"), where live's say February 19, 2025.
  - Real gaps, open for M46, and where they stand (2026-11-26):
    - GridItem: answer pages' update cadence in their lists. Done: `updateStatus` is filled on import from the update status block (31,740 answers, 312 explainers), and a card's line is as live's. "Sign the petition", ContentModal's sticky trigger: done; it is cta-text (150%), and ContentModal meets FID-10. GridItem's presence stays under for the Washington-placed geo cards (QUIET-3, a written cause).
    - ArrowCarousel: done. Outline-black buttons' focus is as live's, and a carousel in a Box's grid is no wider than its column. 100 on every score.
    - Flourish Embed: done. The 424 px chart was a Columns row drawn as halves: the import now keeps Builder's column widths. Meets at 1280 and 390.
    - JumpToButton: its layout is 100. Its colour (66.7) is the collector following our block's single child down to the trigger's border, where live's root has another child, so its ground reads as none. The two look the same. state:jump-to: the menu is 273 px as live's; one item's colour and line height on a guide page aren't traced (80 type, 83.3 colour and layout).
    - FancyCard: done. Its wave is a drawing, larger at rest from md up and settling on hover, as live's image. 100 on every score.
    - MediaMentionCard: the logo's box and the headline's last word are as live's. Layout 95.3, presence 93.9: 12 of its 196 items, images, still pair differently (time-boxed).
    - FeaturetteV2: done. Its box takes the hover's ground. 100 on every score.
    - Datawrapper: CHART-9 done; charts are framed. Its layout (68.5) is two AutoplayCarousels: one captured on live a slide on, and one whose chart wrappers keep their card padding inside the slide (583 px charts against 640).
    - Answer Card: done (M45's end).
  - The import keeps a bold that sets a color since 6a46748; the stored pages keep the lost bold until the next import, which resets the shared database and waits for the owner.
  - To M46: the rest of appendix B's states (collapsible, brand articles, asset list, How we can help, related by place, More topics, jump-to, annotations), MediaMentionCard (paired since the fragment pairing, its type 37.8), and the Columns gutter. Rich text since (saved run M45-richtext-1): a bold line in one of Quill's sizes stays bold, a link's color is the link's own, and the trust card's text is body-md. Waiting on the next import, with tests in place: the site's own Quill display sizes, annotations (notes on words, opened in a side panel with no script), symbol parameters bound in Builder's compiled form (the Just the Facts carousel's cards), and linked boxes. 59 components meet at 1280 and 64 at 390 (57 and 62 after the import).

## How to run

- `bun install`, then `bun run db:up` (Docker Compose Postgres on port 54329).
- `bun run check` is the gate for a commit: typecheck, lint, and the tests for what changed (`--since <ref>`, `--dry`). `bun run verify` is the full gate, at the end of a milestone. While working, run one app's specs (`bunx playwright test e2e/<spec>.ts` in it) or one package's tests.
- `bun run demo` lists and starts the three demos. In an app, `bun run dev` starts it on its own database (`cms db:prepare` first).
- The importer: `bunx cms import builder analyze|generate|load <export> --app apps/usafacts`. The export archives stay out of git. `verify` uses the invented fixture export.
- `bun scripts/requirements.ts --write` rewrites the requirement table after a test's title changes.

## Known gaps (re-checked 2026-11-20)

- A fragment made in the page editor shows its blocks there until a reload. After one, the page shows a placeholder until the fragment is published (OWN-1, DECISIONS 0103).
- A reference inside a JSON value is indexed through a list beside its field, which collects every reference in the value, typed ones too (DECISIONS 0114).
- Run slots are claimed through pid files in the temp directory. Two runs reclaiming one dead slot in the same instant could both take it (DECISIONS 0110).
- Answer pages read in 47 ms: an optional filter in four sibling-page queries scans every answer page under a generic plan. Gated branches would fix it (FINDINGS, DOCS-5); per-type statements wouldn't.
- usafacts isn't ejected. `cms import builder eject` is ready for when the owner settles the mapping (DECISIONS 0118).

## Open

- SMALL-13: (v10.2) found at M55's end by the spec's owner: the Title column on All pages is 32 px wide at 1024. Not started.
v10 (docs/REQUIREMENTS-v10.md), written 2026-12-01 from the owner's review of the editor (docs/EDITOR-ISSUES.md, docs/PLAN-v10.md). M55 started 2026-12-01 on the owner's word; no later milestone starts before the owner says so:
- M55 (v10), small faults and words. Before its first commit, from a7797a8: the quick full run (124 of 124, 341 s), and AUTHOR-2 at the median of five, 879 ms (639 to 900). The five ran one after another; a first try ran four at once by Playwright's default and read about 1,640 ms, and isn't counted.
- M55's end (2026-12-01): SMALL-1 to SMALL-12, WORDS-1 and WORDS-2 done (1e465eb; DECISIONS 0182). After, from 1e465eb: the quick full run (124 of 124, 341 s) has All as before at both widths (1280: 99.9 / 97 / 99.2 / 95.2 / 99.3; 390: 99.9 / 97.2 / 99.3 / 95); its one moved row is state:picker-card at 1280, which rose (layout 99.2 → 99.6, presence 98.4 → 99.2) back to M54's values, the picker caught at another step. No score fell. AUTHOR-2 at the median of five, one after another, 648 ms (586 to 874), against 879 (639 to 900) before. The editor's entry grew 0.9 KB (209,089 → 210,020 bytes); the preview's didn't.
- SMALL-1 to SMALL-12, WORDS-1 and WORDS-2 (v10), done:
  - SMALL-1: a thumbnail is asked for through `thumbnail()`, which asks only for a width the server makes (`servedWidth` in core: the smallest served width at least as wide). The list layout's 80 asks for 320.
  - SMALL-2: the design system's tree keeps what a person opened or closed, each with the selection it was done under: a row opened by hand stays open; the selected row and those it is in open and aren't flipped shut; a row closed by hand opens again when the selection moves inside it. The folder tree, the folder dialog and the outline share it.
  - SMALL-3: the asset pager shows only when the folder has assets of its own, so a folder of folders shows its folders and their counts, and no "0 of 0". The folder tree and the folder dialog keep room at the row ends (a stable gutter and an end inset), so a count is never under a scrollbar, overlay ones included.
  - SMALL-4: core says which columns a list can be sorted by (`canSort`: not References, Referenced by, a reference or a list of values). The list offers and reads only those; the server leaves out any other and names it ("sorted by $uses") in the same message as a part of the view it can't read.
  - SMALL-5: Redirects and Scheduled have the lists' width.
  - SMALL-6: every header that sorts has a quiet up-and-down mark at rest and its direction, in the accent, once sorted. Status sorts.
  - SMALL-7: "Last changed" (the entry's own updated time, which the import keeps and a save or publish moves) is a column on every entry list, pages, page types, structured types and fragments, shown at first; "Published on" is offered beside it. Both are fixed-width, as Status is. Columns a person chose before it was offered show it too; taking it away is kept.
  - SMALL-8: a condition with one value reads "is" ("Page type is Basic page"), with several "is any of:" ("Page type is any of: Basic page, Article page"); References reads "References Mug" or "References any of: Mug, Tote".
  - SMALL-9: the Add filter menu no longer has its own 320 px cap: the popover takes the height the window gives it, and a popover, menu or list box that scrolls fades at the edge where there is more (`data-more`, kept by the design system's `follow()`).
  - SMALL-10: core puts a page's Path right after its Title, in the Title's group; the editor lists fields in that order.
  - SMALL-11: "New folder" is a button beside the trail; the folder menu's "New folder in it…" and the tree head's icon button are gone.
  - SMALL-12: usafacts' `explanser-page` is labelled "Explainer page"; the type's name stays.
  - WORDS-1: "References" and "Referenced by" in the filter, on an entry's card, in the dialogs that refuse a delete or an unpublish, in the asset library and in the server's refusal. The strings are in docs/STRINGS-v10.md.
  - WORDS-2: the two-step filter ($usesThrough) is gone from core, the server and the editor, and its test with it (v9's REF-4, withdrawn in v9.2). An address or saved search that has it lists without it and says "Couldn't use part of this view, so it was left out: $usesThrough anyOf …".
- **For the owner (M55, 2026-12-01).** Each is a default that can be undone:
  - Only the labels changed in the dialogs that refuse a delete or an unpublish ("Referenced by" for the list). Their sentences approved in round 1 still say "in use" ("This product is in use", "This can't be deleted while it's in use. …"), as qa/copy asks; d05, the server's refusal, named "Where used" and now names "Referenced by" (its approved "after" is updated). *Undo or go further:* reword the five "in use" sentences to "referenced".
  - The asset library's filter "In use" is now "Referenced", and the list layout's column reads "1 entry", "3 entries" or "None" under "Referenced by".
  - The folder tree's head lost its "New folder" icon button, so there is one way to make a folder, beside the trail, which shows also when the tree is folded or the window narrow. *Undo:* put the icon button back in AssetBrowser.tsx.
  - Last changed is shown on lists whose columns were chosen before (two on cms_usafacts: geo locations and basic pages); unticking it in Columns keeps it hidden. A saved search keeps the columns it was saved with.
  - The asset library's list layout, Redirects and Scheduled have no Last changed: assets come to the one table in M58 (TABLE-7), and redirects and scheduled items aren't entries. The fragment list's layout-region rows leave it empty.
  - A sort the list can't do is named by its column's id ("sorted by $uses"), as a filter's unreadable parts already are.
  - A row closed by hand that holds the selected row stays closed until the selection moves, so the selected row can be hidden by the person's own click.
- AUDIT-1, AUDIT-2, AUDIT-3, AUDIT-4, AUDIT-5, LEGACY-1, LEGACY-2, LEGACY-3, LEGACY-4, OFFER-1, OFFER-2, OFFER-3: M56 (v10), the import checked against Builder, ending in a re-import. Not started.
- CHANGED-1, CHANGED-2, CHANGED-3, CHANGED-4, CHANGED-5, HIST-1, HIST-2, ABOUT-1, ABOUT-2, ABOUT-3, ABOUT-4, ABOUT-5: M57 (v10), one meaning of "changed", history, and a page's two screens. Not started.
- TABLE-1, TABLE-2, TABLE-3, TABLE-4, TABLE-5, TABLE-6, TABLE-7, TABLE-8, TABLE-9, SEL-1, SEL-2, SEL-3, SEL-4, TYPES-1, TYPES-2, TYPES-3: M58 (v10), one list page. Not started.
- COND-1, COND-2, COND-3, COND-4, COND-5, CHOOSE-1, CHOOSE-2, CHOOSE-3, CHOOSE-4: M59 (v10), filters and the entry picker. Not started.
- BP-1, BP-2, BP-3, BP-4, CSS-1, PARAM-1, PARAM-2, PARAM-3, BARE-1, BARE-2: M60 (v10), the style tab and fragment basics. Not started.
- PROTO-1, PROTO-2, PROTO-3: M61 (v10), fragment prototypes for the owner's look. Not started.

v9 (docs/REQUIREMENTS-v9.md), started 2026-11-27 on the owner's word, once v8's verify passed. Nothing is built yet:
- M49 (v9), the page editor's outline and Insert panel. Before its first commit, from 0116b84 on the new import: the quick full run (124 of 124, 342 s), and AUTHOR-2's reading, the largest answer page ready in 858 ms at the median of three (657 to 864; the article 241, the basic page 253), with 45 outline rows. v7's 499 ms was on the import before M48.
- M49's end (2026-11-27): OUTLINE-1 to OUTLINE-4 and INSERT-1, INSERT-2, INSERT-4, INSERT-5 done (27110a0, 6475173). After, from 6475173: the quick full run has every score as before (All 99.9 / 97 / 99.2 / 95.2 / 99.3 at 1280, 99.9 / 97.2 / 99.3 / 95 at 390); its one moved row, state:picker-card at 1280 (3 of 250 boxes), measured 100 on every score when its two pages were measured again, a picker caught mid-motion. AUTHOR-2: the largest answer page ready in 850 ms at the median of three (680 to 872), against 858 before, with 39 outline rows where there were 45; the article 279, the basic page 258. The editor measurement ran on the measure copy made after the overnight import, without copying again, as the copy needs nothing connected to cms_usafacts and the owner's :4600 is. New editor strings, fewer than a dozen: "Empty", "Where to add", "After", "Inside", "Adds inside …", "A fragment can't be placed inside itself." and the group "Not in the live menu".
- OUTLINE-1 to OUTLINE-4 (v9), done: a component whose only slot is `children` shows its blocks one level in, with no row for the slot; named slots keep their rows. A drop on the middle half of such a component's row goes inside it, at the end, and with it selected the Insert panel offers After or Inside and says which it will do. An empty one shows a muted "Empty" row that takes a drop or an insert. The outline's indent is 12 px, from 16.
- INSERT-1, INSERT-2, INSERT-4, INSERT-5 (v9), done (DECISIONS 0176): the config's `editor.insert` lists the Insert panel's groups in order, each with its components in order and whether it starts folded. usafacts' are the live menu's five (Charts, Layout, Navigation, Content, Newsletter, from its builder-registry.ts), then "Not in the live menu" (16), "Hidden in Builder" (4), "Builder" (18) and "Not registered" (5); "Imported" is gone. 110 components take the icon live gave them: the Builder importer's table maps each of the 59 css.gg names to the nearest Lucide icon, and the generator uses it, so another Builder site gets it. Every name had a near match, so none is left on the default. A group's heading folds it and shows its count; a person's folding is kept with their preferences. Fragments are a folded section, one to a row, with the components at their top; one that can't go here is listed dimmed and says why.
- **For the owner (M49, 2026-11-27).** Each is a default that can be undone:
  - Live's menu lists three names no component here has: FlourishLiveStory, MostAskedQuestions and ModalPaginator, none of them in the export's registry, so they're left out, as on live. Its "AnswerCard" is matched to Answer Card ignoring case and spaces, and is first under Navigation, where live's menu puts it.
  - Five icon matches are loose, where css.gg has no close twin in Lucide (css.gg's name → the icon used, and what has it). Any can be swapped in packages/import-builder/src/icons.ts:
    - `code-climate` → Mountain (SectionIntro)
    - `attribution` → Award (SwooshyHeader)
    - `shape-zigzag` → Activity (FancyCard)
    - `scroll-v` → MoveVertical (ScrollyTelling)
    - `ui-kit` → LayoutDashboard (Carousel, DotCarousel, ArrowCarousel, AutoplayCarousel, CTACarousel)
  - The Insert panel's names wrap onto a second line, the tile growing to fit and both tiles of a row matching, so none is cut short.
  - AUTHOR-2 on the largest answer page is 858 ms now against 499 ms at v7's end; M49 didn't move it (858 to 850), so it rose during v8. Not looked into. From what is known: during v8 the preview draws the real components where it drew placeholders (charts, the answer carousel, the layout grid's wrappers), and the inline stylesheet every preview loads doubled (PERF-2: about 351 KB). Both are likely, and the measure copy now also holds the bulk publish its earlier runs made.
  - The groups the live menu doesn't have, and Newsletter, start folded, as v9 asks. The reference app folds Commerce and demo-store its product page's parts.
- M50 (v9), finding things in lists. Before its first commit, from 155aa60: the quick full run (124 of 124), and AUTHOR-2's reading, the largest answer page ready in 847 ms at the median of three (616 to 856), with 39 outline rows; the answer pages' list ready in 73 ms (69 to 130), the page list in 446 ms (444 to 887).
- M50's end (2026-11-27): GROUP-1 to GROUP-3, FILTER-1 to FILTER-8 and URL-1 to URL-4 done (34b587a, 02a9ff5, d8cc1c9, fc7c4f4; DECISIONS 0177). After, from fc7c4f4: the quick full run has every score as before (All 99.9 / 97 / 99.2 / 95.2 / 99.3 at 1280, 99.9 / 97.2 / 99.3 / 95 at 390). Its one moved row was state:picker-card at 1280 again (2 of 248 boxes, as at M49's end), and measuring its page again gave exactly the before values. Of the three after runs, from 02a9ff5, d8cc1c9 and fc7c4f4, the middle one had it unmoved, and none of them changed the site's rendering. AUTHOR-2: the largest answer page ready in 663 ms at the median of three (652 to 663), against 847 before, with 39 outline rows; nothing in M50 touches the page editor, so this is the measure's spread, as the before's 616 shows.
- FILTER-7, measured on the 36,148 answer pages (the measure copy, after fc7c4f4's migration). The filter is published and title contains "income", 3,241 rows. Medians of three runs, each the median of five after a warm-up:
  - The server, through the editor's call: unfiltered before M50 (listEntries) 8 ms, unfiltered now (listView) 7 ms, filtered 14 ms (1.75 times), path starts with "/answers/what-is-the-income" sorted by title 11 ms.
  - In the browser, the list ready: unfiltered 54 ms against 73 before M50; the filtered address opened 103 ms (1.4 times).
  - Without the trigram indexes the filtered call took 34 to 40 ms, four or five times as long, so system 11 adds them on every page type's title and path (migration `*_list_search` in each app).
  - The page list (37,265 pages in tree order) reads a page of 100 in 33 ms on the server, and every page type together with only the answer pages in 31 ms.
- After M50 (2026-11-27), the lists' width, from the peer's look at :4600 at 1440:
  - A list of pages or entries is up to 1600 px wide (`--cms-list-max`), where every screen was 960. The forms, Redirects, Scheduled and Assets keep 960.
  - Type and Status fit what they hold. The fields after the first fit theirs too, up to two parts of what is left, where the first has three. What the first column's longest value doesn't need goes to them, so on the answer pages a whole title sits beside more of its address.
  - While the same list is searched, filtered or paged, a column only grows, so the columns hold still (ED-1). Another list, other columns or another width measure afresh. A cut value is whole in its tooltip, as before.
  - Test: list-fit.spec.ts at 1440, in the page list and in a type's list with a column taken away and added back.
  - filters.spec's URL test now names a price under 25, as content.spec's Umbrella (30, Travel) could push a seeded product onto its page 2 when the two ran together.
- GROUP-1 to GROUP-3, FILTER-1 to FILTER-8, URL-1 to URL-4 (v9), done (DECISIONS 0177):
  - A type declares its `group`, and `editor.typeGroups` orders the groups. The side navigation shows a heading for each group, which folds; a person's folding is a preference, and the frame drawn before the editor loads is folded the same way. The palette names a type's group.
  - usafacts is grouped as GROUP-3 proposes: Answer data, Editorial, Video, Calculator data and Site. The reference app has Writing and Shop.
  - Pages and every type use one list (`EntryList`): filters, search, sort, columns, paging and the bulk actions. Core's `browse` filters, counts, sorts and pages on the server across one type or every page type, the tree order included, under the read rules `find` has.
  - A condition is a column, a comparison and a value, chosen from chips. Conditions combine with all of or any of, and a group goes one level down. The page-type dropdown is a condition.
  - The view is the address: `?q=…&f=title.contains:income&f=$status.anyOf:published&match=any&sort=title.desc&page=2&cols=…`. Typing replaces the history entry. A part that can't be read is left out, and the list says so. Coming back from an entry opens the same view.
  - A saved search keeps the filter, the text, the sort and the columns; the ones saved before still open. A filter that matches nothing offers to remove its last condition.
- **For the owner (M50, 2026-11-27).** Each is a default that can be undone:
  - The groups are GROUP-3's proposal as written. Two types are relabelled so they read apart in the Calculator data group: "Gold CPI table" and "Item CPI table". The groups are in apps/usafacts/src/schema/types.ts, their order in cms.config.ts.
  - A saved search is named for you: its words, or else its first condition with " and N more" ("Filtered" when that is a group). There's no renaming; saving a view that gets the same name replaces the earlier one.
  - The address spells a condition as `column.comparison:value`. A between is `a..b` and an any of is `a,b`. A group is `any(…;…)` or `all(…;…)`. Only `% , ; ( )` are escaped, so the address stays readable.
  - In a list of pages, the columns are the fields every page type has (title, address, the SEO fields), plus status, the dates and the page type. A field only some page types have isn't offered there; it is in that type's own list.
  - The trigram indexes are on pages' title and address only, as those are the lists with tens of thousands of rows. A structured type's "contains" reads its table, which is quick at usafacts' sizes: 4 ms on item-cpi-table's 11,193 rows and 3 ms on geo-location's 5,308.
  - The production database needs the `pg_trgm` extension, which comes with standard Postgres and most hosted ones. The migration creates it.
  - Editor strings, more than a dozen, before → after where one changed:
    - "Not copied" → "Couldn't copy the page".
    - "The current draft of each entry goes live right away. Earlier versions stay in each entry's history." → in a type's list "The current draft of each entry goes live right away. Earlier versions stay in each one's history.", and in the page list, which has bulk publish now, "The current draft of each page goes live right away. Earlier versions stay in each one's history." The toolbar reads "Selected pages" or "Selected entries".
    - "Select every entry on this page" → "Select every entry shown" in a type's list, "Select every page shown" in the page list (after M50's end; the "(or entry)" above was this note's shorthand, never on screen).
    - New: "Add filter", "Add a group", "Add to the group", "Remove the group", "A group of conditions where any may match", "The group's first condition. Add more to it once it's made.", "Filter", "Filter by", "Match", "All of these", "Any of these", "Group match", "All of", "Any of", "Comparison", "Apply", "Clear", "Change “…”", "Remove “…”", the comparisons ("contains", "is", "starts with", "is empty", "is below", "is above", "is between", "is on", "is before", "is after", "is any of"), "Status", "Draft", "Published", "Changed since published", "Last changed", "Published on", "Page type", "Address", "No entries match", "No pages match", "Nothing matches every condition of the filter (and the search).", "Couldn't use part of this view, so it was left out: …", and the nav's group headings.
- AUTHOR-2's readings at M49 and M50 were the median of three runs. From M51 they are five, reported as the median and the range, as the spread is wider than the tenth they are held to (M50's 847 → 663 came with the editor untouched).
- M51 (v9), what refers to what. Before its first commit, from 0809755: the quick full run (124 of 124), and AUTHOR-2 at the median of five, 887 ms (658 to 1161).
- M51's end (2026-11-27): REF-1 to REF-4 and USED-1 to USED-3 done (075dd38; DECISIONS 0178). After, from 075dd38: the quick full run has every row and All as before, none moved. AUTHOR-2 at the median of five 648 ms (640 to 655), against 887 (658 to 1161) before.
- REF-1 to REF-4, USED-1 to USED-3 (v9), done (DECISIONS 0178):
  - Every list, the page list's too, has three more columns to filter by, each picking entries of any type: "Uses" (REF-1), "Used by" (REF-2) and "Uses something that uses" (REF-4). They are read from the reference index (cms_refs), with no second index. A reference anywhere in an entry counts, a block's or a fragment's included. REF-3 is FILTER-1's reference comparison on a named field. In the address: `f=$uses.anyOf:<id>`.
  - "Where used" names the entries when five or fewer use one, as before (USED-3). More are a line for each type with its count, "Products (8)", which opens that type's list with "Uses" set; a page type's line opens the page list with its page type chosen too (USED-1).
  - The delete dialogs (pages, fragments, entries, assets) and the unpublish dialogs say the same, and don't offer to go ahead (USED-2). An unpublish now checks before it asks; the asset dialog used to let the delete be tried and fail.
  - On the real content: the most-used entry (a category used by 24,055 entries) is counted in 34 ms, where opening it read every use one by one. "Uses" on the answer pages takes 14 ms and "Used by" 2 ms, against 4 ms unfiltered. "Uses something that uses" takes 95 to 102 ms at worst, after its middle set was made a hashed set of its own (426 ms before that).
- **For the owner (M51, 2026-11-27).** Each is a default that can be undone:
  - A reference counts in an entry's draft or its published version, as "Where used" and the delete check always have. So an entry whose published version uses something still shows under "Uses" after its draft drops it.
  - REF-4 is offered now, as "Uses something that uses". The requirement left it as SHOULD until the single step is in use; it can be taken out of the list of columns in packages/core/src/schema/filter.ts.
  - The counts follow "Where used": they need only that you may read the entry itself. The list a line opens applies each type's read rules, so for a type with a read rule the list can show fewer than its count.
  - The column names are "Uses", "Used by" and "Uses something that uses", in the words of "Where used". Their entry picker searches every type, and its search box reads "Search all entries".
  - New or changed editor strings, fewer than a dozen: the three column names; a relation chip reads "Uses Mug" or "Uses any of Mug, Tote"; "Search all entries"; a count line reads "Products (8)"; the unpublish refusal "This product is in use" with "Published content uses it, so it can't be unpublished yet. Remove it from these places first."; the asset delete text "This asset is in use, so it can't be deleted yet. See “Where used” for the places to remove it from." → "This asset is in use, so it can't be deleted yet. Remove it from these places first.", with the places listed in the dialog.
- M52 (v9), field editors and bulk delete. Before its first commit, from a370b38: the quick full run (124 of 124), and AUTHOR-2 at the median of five, 864 ms (658 to 878).
- M52's end (2026-11-27): BULK-1 to BULK-3 done (da411df), INPUT-1 to INPUT-7 done (a6029ca), and the SHOULD on long addresses (9a6b4ec); DECISIONS 0179. After, from 9a6b4ec: the quick full run has every row and All as before, none moved. AUTHOR-2 at the median of five 873 ms (662 to 882), against 864 (658 to 878) before. v9.1 renamed v9's FIELD-1 to FIELD-7 INPUT-1 to INPUT-7, as v3 has a FIELD-1 to FIELD-4 of its own; the tests' titles, comments and these notes follow.
- BULK-1 to BULK-3 (v9), done (DECISIONS 0179):
  - Delete… joins Publish… and Unpublish… for the entries selected in any list, the page list's too (BULK-1).
  - Its warning says how many and of which type ("This deletes 12 pages: 10 answer pages and 2 article pages."), names the first five and how many more, says how many are published and will leave the site, and says in a danger callout that it can't be undone. The button is the danger kind and reads "Delete 12 pages"; focus starts on Cancel, and Enter anywhere in the warning cancels, as Escape does. Above `editor.bulkDeleteConfirmAbove` (25 unless set) the count is typed first (BULK-2). Each part has its own assertion in apps/reference/e2e/bulk.spec.ts, on the reference app's test database only.
  - Each entry is deleted as deleting it alone would be: a page takes the redirects that led to it (REDIR-4), and one something else uses is kept. The result lists each one kept with what uses it ("Where used"), and they stay selected. One used only by others in the same batch is tried again once they have gone, so choosing a category before the product that uses it still deletes both (BULK-3, in host's tests).
- INPUT-1 to INPUT-7 (v9), done (DECISIONS 0179). Each is a field option in core, used by the reference app (the Spotlight and Post teaser components, the product card's picker, the button's link) and by usafacts:
  - INPUT-1: `f.multiSelectFrom({ refs, field, slug })` and `f.selectFrom` take their choices from what sibling reference fields point at. usafacts: the tags of every page type with tags, from the page's categories (primary, secondary and, on article pages, tertiary), stored as slugs as the plugin stored them and shown as the tags are written. A value its categories no longer hold stays, marked "No longer offered", until it is unticked.
  - INPUT-2: choices can have labels. usafacts: an article's audience is a multi-select of the plugin's four audiences, shown as "Press and media", "AI and tech", "Gov partners" and "Educators". The import takes a list, one value, or several in one string, and keeps a value not on the list and reports it (`value.not-a-choice-kept`) rather than dropping it.
  - INPUT-3, INPUT-4: `f.image({ folder, narrow })`. The picker shows that folder and its subfolders, without the folder dropdown, and an upload from it goes into the folder. The narrowing matches file names to another field's value, or to words listed for a value. When nothing in the folder matches, the whole folder is shown, and the picker says so. usafacts: a page banner's icon, from "Illustrated Icons/Page Banner", narrowed by the banner theme, green taking green and olive.
  - INPUT-5: a reference's `preview: { component, prop }` draws its candidates as that component, in the site's own preview at the picker's width. A click on a card chooses it, and "As a list" is the other view. usafacts: the answer card's page and the callout's article.
  - INPUT-6: an object's `pick: { ref, copy }` is edited as one choice among its reference's entries, storing the entry and copying the named fields. usafacts: the five newsletter blocks' email list, among the newsletter configurations, copying the list key. A value with only a key, as imported, shows the configuration with that key.
  - INPUT-7: `config.site` names the site's hosts and its closing-slash rule ("never" unless set). Link fields, and text fields with `address: true`, are tidied on paste and on leaving the field, never while typing. That means spaces trimmed, https:// before a bare host, the site's own hosts made a path with a doubled slash made one, and the closing slash its rule. What can't be read says so under the field and isn't kept: the field holds what it held. usafacts: its hosts and Builder's two preview hosts; 53 component props and 2 page fields named for a link, by the import's own rule (LINK-1).
- The SHOULD on long addresses, done: in a list, a value that is an address is cut before its last two parts, "/answers/how-are-…/state/alabama", with the whole of it in the tooltip. The column fitting measures it as its two runs of text (list-fit.spec.ts, and ED-1 now looks for the cut in either part).
- **For the owner (M52, 2026-11-27).** Each is a default that can be undone:
  - Tags that their page's categories don't offer, kept and marked "No longer offered" (by slug, on the published content): "government-revenue-and-spending" 104, "government-agency" 72, "state-and-local-government" 51, "disasters-and-emergency-relief" 1. That is 228 values on 177 pages: 105 answer pages, 70 explainers and 2 articles. Every stored tag is already a slug. Compared as written, rather than as slugs, nearly every article tag would have differed (1,272 of 1,361), because categories hold names and pages hold slugs.
  - The audiences stored, 32 on articles, are all on the list; none is reported. A value not on a fixed list would be kept by the import and marked "Not on the list" in the editor, but saving the entry asks for it to be removed, as before.
  - Article pages' `tags` became choices from their categories too. The requirement names `categoryTags`; articles keep theirs in `tags`, and they are the type with a tertiary category.
  - The banner icons' 58 file names carry no color ("airplane_banner.svg", "american-flag.svg"), so the narrowing never matches there, and the picker shows the whole folder and says so. The names with a color are the card images in "Article/AP/Explanser Card Icons/…" ("hospital_1_blue.webp"), which the plugin's auto-fill chose from. Giving `articleCardImage` the same narrowing is one line in apps/usafacts/src/schema/pages.ts, if it is wanted; the auto-fill itself isn't in v9.
  - The explainer card has no card preview: it is still a placeholder whose page is a JSON prop, and no stored content uses it. REL-1's suggested pages in the picker (a SHOULD) aren't done.
  - Of 353 newsletter blocks with a list, 302 hold a key and a configuration and 51 only the key "flagship". Those show as "Get weekly insights", the configuration with that key, and are stored as they are until someone chooses again.
  - The top-level `url` fields (a page's or an entry's own address) aren't marked as addresses, as the import's rule leaves them. Nothing stored is checked or rewritten: tidying happens only as someone enters an address.
  - The reference app asks for the count above three, so its tests show the typed count with few entries; usafacts sets 25. The product card's picker starts with cards.
  - A folder's subfolders are matched by "folder/" anywhere in the path, so a folder of the same name deeper in another one would be included too.
  - New or changed editor strings, more than a dozen. Bulk delete: "Delete…"; "Delete 12 pages?"; "Checking what is selected…"; "This deletes 12 pages: 10 answer pages and 2 article pages." / "This deletes 3 products."; "Pages to delete" / "Entries to delete"; "and 7 more"; "None of them is published." / "1 of them is published, so it will leave the site." / "9 of them are published, so they will leave the site."; "This can't be undone" with "Deleting them removes their drafts, what is published and their history. Addresses that lead to them are removed too."; "Type 30 to confirm"; "Cancel", "Delete 12 pages", "Done"; "Deleted"; "Nothing was deleted." / "Deleted 3 products."; "1 is still in use, so it was kept" / "2 are still in use, so they were kept" with "Remove them from these places first."; "Where “Kitchen” is used"; "Couldn't delete 2 pages". Fields: "Loading the choices…"; "No longer offered"; "Not on the list"; "Kitchen (no longer offered)"; "Nothing to choose from yet: the choices are the tags of category and secondary category."; "None"; "In Illustrated Icons/Page Banner"; "Showing the ones named for green."; "None of these is named for green, so all of them are shown."; "Show the results", "As cards", "As a list"; the cards' frame "Results for Answer page, as they will be drawn"; "Couldn't read this address: it has a space in it."; "Couldn't use a "ftp:" address. Use a web, email (mailto:) or phone (tel:) address."; "Couldn't read this address. Start a web address with https:// and a page of this site with /."; usafacts' field label "Newsletter list".
- M53 (v9), asset folders. Before its first commit, from 746113b: the quick full run (124 of 124), and AUTHOR-2 at the median of five, 650 ms (649 to 878).
- M53's end (2026-11-27): ASSET-1 to ASSET-10 done (fe7d0aa; DECISIONS 0180). After, from fe7d0aa: the quick full run has every row and All as before, none moved. AUTHOR-2 at the median of five 646 ms (640 to 883), against 650 (649 to 878) before.
- ASSET-1 to ASSET-10 (v9), done (DECISIONS 0180). The asset library, and every picker of an asset, are one browser (packages/editor/src/content/assets):
  - ASSET-1: the folders are a tree beside the grid, "All assets" and "Not in a folder" first, each with how many assets it holds, its own folders' included. Folders start closed, but for those the chosen one is in. "Hide folders" folds the tree away; below 720 pixels of room it is a drawer opened from "Folders".
  - ASSET-2: in a folder, its folders come first in the grid, as tiles that open them, then its assets. A trail above ("All assets / Article / Answers") links each folder above.
  - ASSET-3: a search looks in the chosen folder and those in it ("Search in Coast"), with "Everywhere" beside it once there are words; from "All assets" or "Not in a folder" it looks everywhere. Each result names its folder, as a link to it.
  - ASSET-4: the folder, the search and where, the filter, the order, the page and the layout are the address's (`?folder=Coast&q=pier&everywhere=1&f=…&sort=size.desc&page=2&layout=list`). Back returns to the folder left, and an asset's "← Assets" goes back to where the library was.
  - ASSET-5: assets are ticked and moved with "Move to folder…", to a folder chosen from the same tree, or dragged onto a folder (or "Not in a folder") in the tree. An asset's address is its id and file name, never its folder, so a page that draws it draws it as before (tested on a published page before and after a move).
  - ASSET-6, ASSET-10: "New folder" makes an empty folder in the chosen one, and it stays until removed: folders are kept in a table of their own (cms_folders), and an asset keeps its folder's path as before. A folder's menu renames it, moves it with what is in it, and removes it when it holds nothing; otherwise the dialog says what it holds and can't be confirmed.
  - ASSET-7: the picker has the tree, the trail and the search, opens in the folder of the image already chosen, and is held to the field's folder where it has one (INPUT-3): the tree is then that folder and those in it.
  - ASSET-8: the library filters as the other lists do (FILTER-1, FILTER-2), in the chosen folder or, searching everywhere, everywhere: by kind of file (image, video, audio, document, other), type, size, width and height, file name, folder, alt text, credit and license, whether anything uses it, whether it has alt text, and when it was added or last changed.
  - ASSET-9 (SHOULD): "Show as" a list of rows, with each one's type, size, dimensions, folder and how many entries use it.
  - On the real library (3,061 assets in 169 folders), each list, count and the folder counts take 0.5 to 2.3 ms.
- **For the owner (M53, 2026-11-27).** Each is a default that can be undone:
  - The usafacts library came through the migration with every asset in the folder it was in. On a copy of cms_usafacts (cms_usafacts_m53copy), before and after: 159 folders and 1,826 assets in none, 3,061 assets in all, the same count in each folder. The new table holds 169 folders: those 159, and 10 that existed only as the folder above another ("Article", say).
  - The migration (0023_asset_folders) went into cms_usafacts and cms_usafacts_measure here: CHART-1's dev server, on cms_usafacts, served no page without it (no chart in 60 seconds; with it, the test passes in 2). It makes the table and fills it; no asset is changed.
  - Renaming or moving a folder saves each asset in it, one at a time, with its access rules and a new version, as moving one asset does. The largest top folder ("Article") holds 397. One that stops partway leaves both folders there, and doing it again moves the rest.
  - A folder is made or removed by anyone signed in to the editor; folders have no access rules of their own. Moving assets follows each asset's rules.
  - A folder isn't removed while it holds assets or folders, empty ones too; those are removed first. A name can't have a slash in it.
  - The size filter is in bytes, as the field is labelled ("Size in bytes"). "Document" is any text or application type (PDF, CSV, Word); fonts are "Other".
  - The order is by name unless another is chosen. An asset's name is its file name, or else its alt text, or else its address, as the grid shows it, so the demo's URL-only mug now sorts under A. Also: "Newest first", "Oldest first", "Largest first", "Smallest first".
  - Folding the tree away lasts until the library is left; it isn't kept as a preference. Folder tiles are on a folder's first page only. Dragging to move is in the library, not in a picker.
  - The picker opens in the chosen image's folder, and in "Not in a folder" for one in none (the demo's product picker now opens there, on the mug).
  - INPUT-4's narrowing changed: a search is narrowed only when some file in the folder is named for the value. Before, a search in a folder with none named for it found nothing; M52's test passed only on the list still drawn while the search ran.
  - Fixed on the way: a resized copy of an upload was a 404 for the moment between its entry being made and published, because the copy was looked up among published assets only.
  - New or changed editor strings, more than a dozen. Gone: the "Folder" dropdown and "All folders". The tree: "Folders", "All assets", "Not in a folder", each row named with its count ("Coast, 3 assets"), "New folder", "New folder in Coast", "Hide folders", "Show folders". Where: the trail "Where this is"; the folder's menu "Folder “Coast”" ("What to do with “Coast”"): "New folder in it…", "Rename…", "Move…", "Remove…". Tools: "Search in Coast" and "Search all assets"; "Where to search" with "In Coast" and "Everywhere"; "Sort" with "Name", "Newest first", "Oldest first", "Largest first", "Smallest first"; "Show as" with "Grid" and "List". The grid: "Open folder Coast" with "3 assets"; "This folder is empty. Upload files here, or move assets into it."; a result's "In Coast", a link. Selecting: "Select harbor.jpg", the toolbar "Selected assets" with "3 selected", "Move to folder…", "Clear selection"; "Moved 3 assets to Coast", "Moved 3 assets out of their folders", "Couldn't move 3 assets". Dialogs: "New folder" and "New folder in “Coast”" with "Name" and "Create folder", then "Folder “Lighthouses” created"; "Rename “Coast”" with "Rename"; "Move “Coast” to…" with "Top level" and "Move here"; "Move 3 assets to…" with "Not in a folder"; "Remove “Coast”?" with "Remove folder", "It's empty, so nothing else changes." or "It holds 3 assets and 1 folder, so it can't be removed. Move them out first.", then "Folder “Coast” removed" or "Couldn't remove the folder". Refusals: "Give the folder a name.", "A folder's name can't have a slash in it.", "There is already a folder “Coast”.", "Couldn't move a folder into itself.", "There is no folder “Coast”.". The list of rows: "Name", "Type", "Size", "Dimensions", "Folder", "Where used", with "Used by 1 entry", "Used by 3 entries", "Not used", and "Folder" for a folder's row. Filters: "Kind of file" ("Image", "Video", "Audio", "Document", "Other"), "In use", "Has alt text", "Added".
- M54 (v9), what a draft changes. Before its first commit, from 8557f5f: the quick full run (124 of 124), and AUTHOR-2 at the median of five, 680 ms (658 to 876).
- M54's end (2026-11-27): DIFF-1 to DIFF-7 done (4bb4a6a; DECISIONS 0181). After, from 4bb4a6a: the quick full run's first pass moved two rows, AutoplayCarousel's color at 390 (84 → 92, its slides caught at another step) and state:picker-card at 1280 (layout 99.6 → 99.2, presence 99.2 → 98.4); a second pass has every row and All as before, none moved. M54 changes nothing the site draws. AUTHOR-2 at the median of five 673 ms (628 to 869), against 680 (658 to 876) before. The preview's entry grew 3.3 KB (the comparison's outlines); the editor's entry didn't grow, as the view is a chunk of its own.
- DIFF-1 to DIFF-7 (v9), done (DECISIONS 0181). "Published · unpublished changes" is a button that opens what the draft changes (packages/editor/src/diff):
  - DIFF-1: a list in words. Each of the entry's own fields that changed, then each block added, removed, moved or changed, in the order the page reads, by its component's name and its first words ("Rich text “Prices rose in March.”") and where it sits ("2nd on the page", "1st in Columns, Left"); a moved one by its neighbours ("from after Hero “…” to after Text “…”"). A changed block lists its fields: text as the words taken out and put in, an image as the two pictures, a choice, number, date, color or link as its old and new value, a reference as the entries' names. Nothing is said as JSON, and no id is shown. The list is worked out on the server (core's `diffEntry`).
  - DIFF-2: for a page or a fragment, the published version and the draft, each drawn by the site's own preview in a frame, at one width (the editor's preview width, Desktop by default, scaled to fit, with a width to choose), with the changed blocks outlined in both: added in green, removed in red, changed in the accent, moved in amber. Choosing a line brings its block into view on both sides. The preview is only looked at there: nothing is selected, edited or dragged, and links go nowhere.
  - DIFF-3: side by side, the two scroll together, lined up through the blocks both have in the same order, each one's top and bottom: a block added near the top holds the other side still while it passes, and every block both have is level on both.
  - DIFF-4 (SHOULD), done: "Show as: Slider" draws the two as one page with a divider to drag (or set from "Divider"), the published page left of it and the draft right of it, scrolled to the same place.
  - DIFF-5: an entry with no page (a dataset, a notice) gets the list alone, each field's old value and new value.
  - DIFF-6: the same view from a region's status (a component region in its inspector, a composed one and any fragment in the fragment editor).
  - DIFF-7 (SHOULD), done: "Before" and "After" choose any two of the published version, the draft and every version in the history; the history's "Changes" beside a version compares it with the one before it. "Review and publish…" in the page's menu and the command palette shows the list with Publish beside it.
  - The published side is the published version's stored content, resolved as published pages are; the draft is drawn as the editor draws it. Neither side asks the public site or any other host (host test with fetch watched; browser tests: the page's own address is never asked for).
  - AUTHOR-2: the view and its list are loaded the first time it is opened (a lazy chunk and one call, `entryChanges`); before that, the editor asks for neither (browser test).
  - Tested on the reference app (diff.spec: eight tests), the restaurant demo (the site footer's draft, in its story, as it changes an entry other specs read), and usafacts (import.spec: the fixture's imported answer page, with a draft made in the test's own database).
- **For the owner (M54, 2026-11-27).** Each is a default that can be undone:
  - Publish stays one click. The list before publishing is "Review and publish…" in the page's menu and palette, a step one chooses, not one every publish takes.
  - The status opens the view when there are unpublished changes to a published entry. A never-published draft (everything is new) and a scheduled one (whose status opens the schedule) reach it from the menu.
  - The view saves the draft first, as Schedule does, and compares what is stored.
  - A page's view lists the page's own changes. A region's draft is in the region's own view; on the page's draft side the regions are drawn as the editor draws them (their drafts), on the published side as published.
  - An older version is drawn with what its references are today, not what they were when it was published.
  - Words are compared a word at a time, punctuation on its own; unchanged stretches over 120 characters are shortened around the change.
  - Side by side lines up at the middle of the view. A moved block isn't used to line up, so the two sides may part around it.
  - The history's "Changes" compares a version with the one before it; the first version has none.
  - Not done: a page's own field outlined on the canvas (the page's fields are listed, but only blocks are outlined).
  - New editor strings, more than a dozen. The status's tooltip "See what changed"; the menu's and palette's "See what changed" and "Review and publish…"; the history's "Changes" ("See what changed in version 2"). The view: "What changed" and "What changed in “Spring sale”", "Changes from what is published to the draft." (or "the draft", "version 2"); "Before" and "After", with "Published", "Draft" and "Version 3 · published 27 Nov 2026, 14:02" (or "discarded draft", "replaced draft"); "Show as" with "Side by side" and "Slider"; "Width" with "Desktop · 1440 px"; "Divider"; "Publish". The list: "What changed, in words", "Changes"; "Added", "Removed", "Moved", "Changed"; "1st on the page", "in Columns, Left", "first on the page", "from after … to after …"; nested field names joined by " · " ("Booking button · Label"), "Alt text", "Style variant", "Anchor", "Style · padding-top (md)"; "Before" and "After" under pictures, "None", "Empty", "1 item", "3 items", "An entry that no longer exists"; read aloud, "Taken out:", "Put in:" and "changed to". Empty: "No changes" with "The draft is the same as what is published." or "These two versions are the same." The frames: "Published, as the site draws it", "Draft, as the site draws it"; "Not published yet" with "There is nothing published to compare with."; the outlines' "Added", "Removed", "Changed", "Moved", "Moved and changed". Failure: "Couldn't load the changes." with "Close this and try again."

M46's end (2026-11-26): MATCH-4, MATCH-5 and MATCH-8 are done but for their written causes (the "Can't match" list above), and "More topics", which waits on the owner. The M46 save (`.data/fidelity/saved/M46.json`, a full run with shots, 894 s) has All at 1280 99.9 / 96.9 / 98.5 / 94.9 / 99.1 (type / color / layout / presence / interaction) and at 390 99.8 / 97 / 98.8 / 94.7. Meeting FID-10: 94 of 130 at 1280 and 99 at 390 (52 and 60 at M45's end). No page scrolls sideways at 390 on either side. The report also lists blocks placed differently in their parent (381 on 41 pages, reported) and each component by look (MATCH-5: 17 components, 61 looks, 5 short, each with its cause). The sweep: 385 of 388 pages clean; the 3 left are the images the export's assets archive lacks, above. `verify` passes alone in 211 s. Done in M46, each with its test in the requirement table: MATCH-6, ANIM-1, ANIM-2, ANIM-3, ANIM-4, PLACES-1, PLACES-2, PLACES-4, PLACES-6, REDIR-6, REDIR-7, ICON-5, LIST-1, SEARCH-1 to SEARCH-6, CHART-9, FILES-1 to FILES-5, LINK-1 to LINK-4, MATCH-9, FID-17. Done but for a named remainder: the topic page's "More topics" sheet (a gap not built, above), the listings' search box (SEARCH).

M47's end (2026-11-26): SEO-1 to SEO-7 done (DECISIONS 0167, FINDINGS "v8 — M47"). The import ran with FID-17's quick run before and after it: no score moved by it. The M47 save (`.data/fidelity/saved/M47.json`, a full run with shots, 895 s) has All at 1280 99.9 / 96.9 / 98.6 / 94.9 / 99.1 and at 390 99.8 / 97 / 98.8 / 94.7. Meeting FID-10: 98 of 130 at 1280 and 102 at 390. The one score below M46's: Chart wrapper's layout at 390, 99.7 → 98.7, content (the recorded charts' month is a month behind the data here), and it still meets FID-10. The sweep: 385 of 388 pages clean, the same 3 as M46.

After M47 (2026-11-26), the in-parent read: each list of blocks placed differently was walked to the first block whose height differs from live's. Fixed: a listing's stored display: block (16 px on each /research-and-initiatives row), a linked tile's title gap, a paragraph in one of Quill's sizes taking body-lg's 30 px line, a video's sources link drawn under its picture instead of in its lightbox, the card lockup's column gap at xl, the guide list's hairline (owner) and Keep exploring's resting ground (owner). Left, with their causes: /me and /ca draw PCMEntry where live's flag hides it (states.ts, a running test); a paragraph that holds only an empty sized mark is a blank line here and nothing on live (the import keeps no empty mark: 30 px on the do-you-qualify pages); a collapsible section's toggle margin sits inside its box here and outside live's (nothing visible moves). Not yet read: /economy/taxes' two grid items drawn full width at 1280, the report's section intros and Flourish heights, /crash-course/* and /debate starting 500 to 900 px lower, /class-materials' asset list 48 px taller at 390, /ai-and-tech's cards 32 to 56 px shorter.

M48 (FID-19), the inner looks (2026-11-26): 838 looks in the list after the read's corrections (65 distinct), 59 at the last full run (14 distinct), every one with its cause. Fixed: the header (no hairline, About's rule M tall, grey beside a grey viz banner), a chosen filter's border, a video card's still, a callout's Read more, a disabled outline arrow, an autoplay carousel's bars, brand content's See all, the answer sentence plain off answer pages. Left, by pages reached:
- shell:sources (8 pages): live lists a page's agencies in the order Builder's API returns their datasets (footer-sources.fetch.ts), not the page's; the hairline is under the first agency on both sides.
- RelatedPagesByCategory's "US" (5 pages): live draws an answer card's place as a chip in its title (article-card.module.css, #page-selector); this build does too, where it lists the card. The rest are answer cards live lists and this build doesn't: its lists are chosen by meaning (REL-1).
- VideoSeries on /debate: live's series holds its videos in another order (13:32 last, at the carousel's far end; 17:21 first), its content newer than the export; the reads of the two cards' stills and badges cross. shell:parent-guides on /guides/housing-affordability: this build lists a guide live's list doesn't ("The drug abuse and addiction crisis", 5 articles), whose pill has no partner.
- RichText on /mcp: a pasted code block's inline styles, which the import doesn't keep.
- RelatedPagesByCategory on /elections: live's picture isn't in its recording, so live draws the grey placeholder.
- AutoplayCarousel on one article: live's carousel had moved on a slide when it was read.
- HighlightQuote at 1280 (/articles/ask-an-analyst/the-clock-on-congressional-sessions-analyst-notes): live's logo keeps its natural 340 px height on that 304 px panel and is cropped; this build fits it to the panel, which on every other page is what live shows.
- AnimatedHeadlineRotation at 1280 and 390: the line its timer has reached when the page is read (a setTimeout chain from hydration), which the grid work moved without touching the component. To be fixed in the read, in the gap work.

M48 (GRID-1 to GRID-6, v8.25 and v8.26, 2026-11-26): one LayoutGrid and GridItem, as live's, used by every part live builds on its grid (DECISIONS 0168, 0169). Quick full runs before the first step and after the last: All unchanged at both widths (1280: 99.9 / 97.3 / 98.6 / 95.1 / 99.4); FID-18's list unchanged at 149 gaps and 12 looks; no score fell but AnimatedHeadlineRotation's (above). Between the steps, the falls that came up were fixed before going on: Archive's head set its own display on the wrapper, two guide stylesheets zeroed the wrapper's inline padding with a shorthand, the viz banner's hero kept a margin that only the old container had let escape, and the answer banner's icon needed the page field's asset read. GRID-6's counts hold: 36,148 answer banners (BLUE 4,497, GREEN 10,903, INDIGO 6,890, LAVENDER 6,790, PURPLE 7,068; 36,146 icons) and 313 explainer banners (BLUE 121, GREEN 106, LAVENDER 1, PURPLE 85; 32 icons; 201 agency and 112 any pickers, 111 with what the list is of), before (title blocks) and after (fields, import and migration alike). The 57 title blocks with stored styles all held `position: relative`, which the banner has. The 4,408 answer pages with no update status keep the body in columns 3 to 10 and nothing in 1 and 2.
- What live builds without its grid, and so is left off it here: the header (its search dialog is on it), the page banner (page-banner.tsx), the basic page's shell, the home headline. Live builds CTA Carousel and Geo Based Related Pages on it; here both are placeholders that draw nothing. The fallback page for a type with no shell isn't a live page. Live's modals are on it (modal.tsx, floating-modal.tsx); the dialogs move with SHARE-3.

- MATCH-4, MATCH-5, MATCH-7, MATCH-8: done at M46's end (see its line above); M46's table is saved. The side-by-side is redone at v8's end, or when the owner asks.
- PROSE-1 to PROSE-5 (v8.36), done (9725ac7, DECISIONS 0173): stored white space between blocks draws as live's pre-wrap text does (live parses the text with DOMParser first, which drops the white space before the first element, so that draws nothing), an empty styled paragraph draws nothing, a pasted code block has this site's own look (PROSE-3), the other dropped inline styles are counted in the import report (PROSE-4), and live's scrollytelling fault isn't copied (PROSE-5).
- FID-21 (v8.39), done (118ee39, 7fc18d1; DECISIONS 0175): the answer and explainer grid is padded as live's (pb-mXXL pt-M md:py-dXL, banner or not), and an answer page ends its blocks with live's XL Spacer. The read measures the space from the shell part above to the first thing drawn and from the last to the part below, edge to edge of what is drawn, block or shell, at 1280 and 390; its entries join the between-blocks list. Each shell's padding around its blocks was checked against live's source at md and lg: article, guide (header, body, related guides, closing space), the tag index, the topic page, search, answer and explainer. Only the answer and explainer grid differed.
- FID-20 (v8.37, v8.38), done (a4be886, 336b181, 25f0eb8, c9d2dc6, d7b24b9, 7fc18d1; DECISIONS 0174): an article's blocks are spaced as live's (a bottom margin on each, the body a flex column), and the between-blocks list is worked to its end: 191 entries on 49 pages, each fixed, given its cause in causes.ts, or marked "Not looked into" (30, with their sizes in the report). Fixed on the way: blocks hidden at a size (the import's HIDDEN_PROPERTY, Builder's large covering xl), an interactive video's inline frame, linked tiles, the asset list's pills, rich text headings, a Text block's paragraphs where it stores a size (Quill's Huge, which is body-lg), a sized paragraph's 24 px line, a video series' heading on a phone, the basic newsletter's heading width, embeds in raw HTML, the sideways guide tiles.
- FID-19 (v8.24), done: what FID-18 lists is scored (FINDINGS' "v8 — M48").
- GRID-1 to GRID-5 (v8.25), done (DECISIONS 0168, 0169): see M48's line above.
- GRID-6 (v8.26), done: the answer and explainer shells draw the banner from page fields (see M48's line above).
- SHARE-1, SHARE-2, SHARE-5, SHARE-6 (v8.26): done, with the grid (DECISIONS 0169); the 17 partial type rules set against live's markup, eight now taking live's class (7172ad1). SHARE-3, SHARE-4: done. Every dialog is drawn in one frame, `Dialog` (components/modal/Dialog.tsx), which owns the element, its closing by Escape or a press outside, and the one class (`uf-dialog`) that the motion, the page's scroll lock and the closing polyfill key on. Three kinds take props: `Panel` (the side panel and sheet: the subscribe and newsletter panels, the sources, the page notes, the content modal, the phone menu, the title picker, explain this chart), `FloatModal` (the search, the floating video player) and `Lightbox` (the video lightbox); `CloseButton` and `CloseHead` are the closes they share. No compound parts or context. The dialogs' markup is unchanged but for the frame's class, the picker's `uf-panel` and the lightbox's stated `closedby="closerequest"`; a quick full run: opened states and their motion as before (46 the same, 17 different). scripts/dialogs.test.ts holds it (DECISIONS 0172).
- ANIM-5 (v8.35, 2026-11-26), done: from md the island measures the band's box and row and places each fact by top and left, as live's getItemPosition does, so a step moves them (top, left and opacity, 300 ms on live's curve) and the link leaves at once and comes in 0.5 s later; on a phone the facts slide in and out 20% as live's keyframes do, after the first step. The stylesheet's placement stays for no script. The fidelity tool reads a step forward and one back (report's "Steps (ANIM-5)"): the answer carousel's four reads, 1280 and 390, are the same on both sides. AnswerCarousel stays 100 on every score at both widths, the band 626 px at 1280 through the steps; with less motion nothing moves.
- **For the owner (M48's end, 2026-11-27).** Each has a default that can be undone:
  - Text sizes stay consistent where live's are not (v8.38, row 30). Bare text in a Text block with no stored size draws large here, where live's inherits the page's 16/24; in the export that is Builder's placeholder text and one block on /data-sources. A Text block that stores a size has its paragraphs given Quill's Huge (body-lg) by the import, as live draws them, which an author sees and can change (c9d2dc6).
  - The import leaves Builder's image aspect ratio out (option.dropped.Image), so a picture's box is its own shape: +6 to +10 px on the clock article. Keeping it is an import change, not made.
  - Live reads the stored string "false" for the guide grid's sideways phone layout as on; this build reads it as meant, off (/newsletter-signup, +31 px).
  - 30 entries of the between-blocks list are "Not looked into", the largest /the-viz-lab's (−1,687 px at 390, a related list only live draws), then /claude-connector and /mcp (about −190 px, a symbol on live against a box here), the answer pages' last 24 to 56 px before the sources where their endings differ, and the do-you-qualify pages' Columns (+9 px at 390).
  - The M48 save against M47 rescored by today's rules: carousel timing (AutoplayCarousel's color 100 → 81.3 at 1280, DotCarousel's interaction 100 → 86.8, Answer Card's layout at 390 99.4 → 97.5, all in carousels caught on another slide); RichText's interaction 97 → 96.4 and state:collapsible's color and presence (about 1 point) not looked into.
- MODEL-6 (v8.33, v8.34, 2026-11-26), done: the importer's `discard` setting. After `import:full --reset`: 192 `scale-content-template` entries discarded, 36,447 template references dropped (36,137 answer pages, 310 explainers; the copies inside reference snapshots were never kept), and the 3 `ScaleContentAiIndicatorButton` blocks left out (each in its page's top box between two Spacers, so no empty wrapper; live draws nothing there). Every other type's count is unchanged. Migrations 0019 and 0020; the type, its route, the six components, `privatePageTypes` and `isExcludedComponent` are gone (DECISIONS 0171). The three answer pages sampled for the button left the fidelity sample, and /just-the-facts/do-you-qualify/education joined it, for the chart wrapper's paginated kind (recorded once).
- MODEL-5: done with MODEL-1 to MODEL-4 (DECISIONS 0170).
- MODEL-4 (v8.29), done with MODEL-1 to MODEL-3 (DECISIONS 0170).
- MODEL-1, MODEL-2, MODEL-3 (v8.27), done (DECISIONS 0170).
- REDIR-8 (v8.28), done (b7c8473): a redirect can be edited, on the Redirects screen and in a page's panel.
- PLACES-3, PLACES-5: held by the owner (v8.16). A performance target comes first.
- AUTHOR-2: the editor is ready on the largest answer page in 499 ms (3,185 places in its picker), against 364 ms with placeholders and the 500-place cap; the article and basic page are as fast. The drawn components and the full picker cost it.
- PERF-1: answer pages read in 80.6 ms at the median since the picker lists every place (FINDINGS' "The long tail"). An index for list fields, the publish date on each type's table, a total counted only when shown, and the sibling query's per-place lookup are for after v7.
- PERF-2: this server doesn't compress, and inlines the site's CSS into every page (173 KB of the home page's 200).
  - Measured again on 2026-11-25, on the dev server, so unminified: the inline CSS is about 351 KB of each page (home 540 KB, /economy 430, an answer page 391, an article 522), the same block on every page, and about 56 KB once gzipped. It has doubled during v8.
  - The owner's plan, for after v8, in order of value for effort. No CSS Modules for now.
    1. One stylesheet file, minified (lightningcss is already installed with Vite), served compressed with a content hash and a long cache, in place of the inline block. A visitor fetches it once; each page's HTML shrinks by about two thirds. When performance work starts, and before any launch.
    2. A bundle per page type, assembled at build time from what each type allows and the per-component CSS files `design/css.ts` already imports. When a measurement asks for it: phone load times on real pages, or the stylesheet still growing.
    3. Only what a page uses, from the blocks the server renders. Probably never: it splits the cache for a small gain.
  - Before any of it, the cheap guard: a check that fails when a class is defined in two CSS files (12 today) or a component's file styles another component's prefix. Cascade layers and `@scope` for components with slots are the next steps if scoping is still a problem.
- Nothing in v6.

## v8 fidelity (FID-5), at M48's end (2026-11-27)

`bun run fidelity --save M48`: 124 pages of the sample at 1280 and 390, none left out at the time limit, a full run with shots in 908 s. Scores are type / color / layout / presence / interaction, 0 to 100; FID-10 asks 98 / 98 / 90 / 95 at 1280 and 98 / 98 / 85 / 95 at 390. A score with nothing to compare is a dash. All at 1280 99.9 / 97 / 99.2 / 95.2 / 99.1, at 390 99.9 / 97.2 / 99.2 / 95. Meeting FID-10: 98 of 130 at 1280 and 103 at 390 (M47: 98 and 102). Rows are in the report's rank order; the exceptions are in docs/usafacts-components.md.

| Component | Pages | 1280 | 390 | Meets |
|---|--:|---|---|---|
| GridItem | 106 | 100 / 100 / 99.6 / 1.5 / – | 100 / 100 / 100 / 1.5 / – |  |
| Datawrapper | 506 | – / 100 / 68.5 / – / – | – / 100 / 72.2 / – / – |  |
| UpdatedDate | 45 | – / 100 / 100 / 0 / – | – / 100 / 100 / 0 / – |  |
| RawHtml | 154 | – / 100 / 100 / 80 / – | – / 100 / 100 / 80 / – |  |
| RelatedPagesByCategory | 18 | 97.9 / 94.8 / 88.4 / 40 / 100 | 97.9 / 93.4 / 90.5 / 40 / – |  |
| state:related-by-place | ? | – / 0 / 0 / 0 / – | – / 0 / 0 / 0 / – |  |
| SpotlightArticle | 12 | 100 / 100 / 96.3 / 73.6 / 100 | 100 / 100 / 100 / 74.4 / – |  |
| Interactive Inflation Calculator | 1 | 75 / 41.2 / 27.3 / 23.3 / – | 75 / 41.2 / 27.3 / 23.3 / – |  |
| HighlightQuote | 24 | 100 / 100 / 73.3 / 100 / – | 100 / 100 / 100 / 100 / – | ✓390 |
| unknown | ? | – / – / – / 0 / 0 | – / – / – / 0 / – |  |
| state:more-topics | ? | – / 0 / 0 / 0 / – | – / – / – / – / – |  |
| FeaturedVideo | 5 | 100 / 95.8 (97.9) / 100 / 71.9 / 100 | 100 / 95.8 (97.9) / 100 / 71.9 / – |  |
| JumpToButton | 4 | 100 / 73.3 / 100 / 100 / 100 | 100 / 73.3 / 100 / 100 / – |  |
| AutoplayCarousel | 6 | – / 81.3 / 100 / 100 / – | – / 92 / 100 / 100 / – |  |
| ContactForm | 6 | 100 / 100 / 100 / 100 / 80 | 100 / 100 / 100 / 100 / – | ✓390 |
| LinkedGuideTile | 8 | 100 / 100 / 100 / 90 / 100 | 100 / 100 / 98 / 89.2 / – |  |
| AssetList | 1 | 100 / 99.1 / 69.8 / 84.6 / 100 | 100 / 100 / 69.6 / 84.6 / – |  |
| state:how-we-can-help | ? | 100 / 100 / 95.7 / 77.8 / – | 100 / 100 / 100 / 60 / – |  |
| VideoBanner | 3 | 100 / 100 / 100 / 87 / 100 | 100 / 100 / 100 / 87 / – |  |
| state:annotation | ? | 100 / 75 / 100 / 100 / – | 100 / 75 / 100 / 100 / – |  |
| AnimatedHeadlineRotation | 1 | 100 / 100 / 100 / 100 / 50 | 100 / 100 / 100 / 100 / – | ✓390 |
| RelatedPagesBrandArticles | 2 | 95 / 100 / 92.7 / 86.7 / 100 | 95 / 100 / 93.8 / 86.7 / – |  |
| DotCarousel | 5 | – / 100 / 100 / 100 / 86.8 | – / 100 / 100 / – / – | ✓390 |
| ButtonCard | 10 | 100 / 100 / 100 / 100 / 92.3 | 100 / 100 / 100 / 100 / – | ✓390 |
| InlineNewsletterHighlight | 21 | 100 / 100 / 96.9 / 95.2 / 100 | 100 / 100 / 100 / 94.4 / – | ✓ |
| shell:parent-guides | 5 | 100 / 98 / 100 / 93.8 / 100 | 100 / 98 / 100 / 93.8 / – |  |
| GeoRelevantRelatedContent | 2 | 100 / 100 / 85.7 / 100 / – | 100 / 100 / 100 / 100 / – | ✓390 |
| MediaMentionCard | 2 | 100 / 100 / 100 / 93.9 / – | 100 / 100 / 100 / 93.9 / – |  |
| CustomGuideTile | 2 | 100 / 100 / 100 / 100 / 100 | 100 / 100 / 83.3 / 100 / – | ✓ |
| state:chart-described | ? | 100 / 100 / 93.8 / 93.3 / – | 100 / 100 / 94.3 / 93.3 / – |  |
| state:asset-list | ? | 100 / 100 / 88.9 / 100 / – | 100 / 100 / 88.9 / 100 / – | ✓390 |
| Accordion List | 3,283 | 100 / 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| AnalyticsVideo | 12,045 | – / 100 / 100 / 96.7 / – | – / 100 / 100 / 96.6 / – | ✓ ✓390 |
| AnchorScrollButton | 1 | 100 / 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| Answer Card | 264 | 100 / 100 / 99.4 / 97.7 / 100 | 100 / 100 / 97.5 / 97.7 / – | ✓ ✓390 |
| AnswerCarousel | 1 | 100 / 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| Archive | 3 | 100 / 99 / 100 / 97.4 / 100 | 100 / 99 / 100 / 100 / – | ✓ ✓390 |
| ArrowCarousel | 12 | 100 / 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| ArticleListing | 1 | 100 / 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| ArticleNewsletterAsk | 367 | 100 / 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| BasicCard | 73 | 100 / 94.2 (99.6) / 99.7 / 98.3 / 100 | 100 / 94.2 (99.6) / 99.7 / 98.3 / – | ✓ ✓390 |
| BasicHeader | 32 | 100 / 100 / 100 / 100 / – | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| BasicInlineNewsletter | 2 | 100 / 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| BasicPageNewsletterAsk | 3 | 100 / 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| BigNumber | 35,241 | 100 / 100 / 99.9 / 98.7 / – | 100 / 100 / 99.9 / 98.7 / – | ✓ ✓390 |
| BigNumberGroup | 35,189 | 100 / 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| Box | 36,481 | – / 100 / 100 / – / 100 | – / 100 / 100 / – / – | ✓ ✓390 |
| Breadcrumb | 22 | 100 / 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| Button | 55 | 100 / 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| Callout | 257 | 100 / 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| CardLockup | 60 | – / 100 / 100 / – / – | – / 100 / 100 / – / – | ✓ ✓390 |
| Chart wrapper | 35,479 | 100 / 99.9 / 98.6 / 98.6 / 100 | 100 / 100 / 99.9 / 98.6 / – | ✓ ✓390 |
| CollapsibleSection | 307 | 100 / 100 / 100 / 100 / 100 | 100 / 100 / 96.7 / 100 / – | ✓ ✓390 |
| Columns | 37 | – / 100 / 100 / – / – | – / 100 / 100 / – / – | ✓ ✓390 |
| ContentModal | 3 | 100 / 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| CustomStyledText | 9 | 100 / 91.7 (100) / 100 / 100 / – | 100 / 91.7 (100) / 100 / 100 / – | ✓ ✓390 |
| FancyCard | 3 | 100 / 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| FeaturedVisualization | 9 | 100 / 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| Featurette | 1 | 100 / 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| FeaturetteV2 | 4 | 100 / 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| Flourish | 93 | – / 100 / 100 / 100 / – | – / 100 / 100 / 100 / – | ✓ ✓390 |
| Flourish Embed | 31 | – / 100 / 100 / 100 / – | – / 100 / 100 / 100 / – | ✓ ✓390 |
| FlourishLive | 34,909 | – / 100 / 100 / 100 / – | – / 100 / 100 / 100 / – | ✓ ✓390 |
| GeoPickerCard | 49 | 100 / 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| Group | 8,343 | – / 100 / 100 / – / – | – / 100 / 100 / – / – | ✓ ✓390 |
| GuideSectionWrapper | 5 | 100 / 100 / 100 / 100 / – | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| GuideTileGrid | 7 | – / 100 / 100 / – / – | – / 100 / 100 / – / – | ✓ ✓390 |
| HowWeCanHelp | 1 | 100 / 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| IconTitle | 17 | 100 / 100 / 100 / 100 / – | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| Image | 85 | – / 100 / 100 / 97.9 / – | – / 100 / 100 / 97.8 / – | ✓ ✓390 |
| InlineNewsletter | 21,237 | 100 / 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| InlineNewsletterCollapsed | 13,846 | 100 / 100 / 100 / 99.1 / 100 | 100 / 100 / 99.6 / 99.1 / – | ✓ ✓390 |
| LandingHeader | 5 | 100 / 100 / 100 / 100 / – | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| LayoutGrid | 97 | – / 100 / 100 / – / – | – / 100 / 100 / – / – | ✓ ✓390 |
| LinkedTile | 4 | 100 / 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| LinkedTilesSection | 3 | – / 100 / 100 / – / – | – / 100 / 100 / – / – | ✓ ✓390 |
| LogoContainer | 3 | – / 100 / 100 / – / – | – / 100 / 100 / – / – | ✓ ✓390 |
| ManualRelatedCards | 2 | 100 / 100 / 100 / 100 / – | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| PeakabooCollapse | 1 | 100 / 100 / 93.8 / 100 / – | 100 / 100 / 94.1 / 100 / – | ✓ ✓390 |
| PhotoBanner | 8 | 100 / 100 / 98.4 / 100 / 100 | 100 / 100 / 98.4 / 100 / – | ✓ ✓390 |
| Quiz | 156 | 100 / 100 / 100 / 100 / – | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| RelatedPages | 33,275 | 100 / 100 / 100 / 98.6 (100) / 100 | 100 / 100 / 100 / 98.6 (100) / – | ✓ ✓390 |
| RichText | 37,234 | 99.9 / 87.8 (98.4) / 99.3 / 95.1 / 96.4 | 99.8 / 87.9 (98.4) / 99.3 / 95.1 / – | ✓ ✓390 |
| ScrollyTelling | 2 | 100 / 76.5 (100) / 93.8 / 100 / – | 100 / 76.5 (100) / 96.9 / 100 / – | ✓ ✓390 |
| SectionIntro | 1 | 100 / 100 / 100 / 100 / – | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| shell:banner | 37,149 | 100 / 100 / 99.9 / 98.9 / 97.5 | 100 / 100 / 100 / 97.7 / – | ✓ ✓390 |
| shell:byline | 682 | 100 / 100 / 100 / 100 / – | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| shell:date-rail | 37,143 | 100 / 100 / 100 / 99.4 / – | 100 / 100 / 100 / 99.4 / – | ✓ ✓390 |
| shell:footer | 37,249 | 100 / 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| shell:header | 37,249 | 100 / 100 / 100 / 100 / 100 | – / 100 / 100 / 100 / – | ✓ ✓390 |
| shell:listing | 0 | 100 / 100 / – / 98 (99) / 100 | 100 / 100 / – / 98.1 (99) / – | ✓ ✓390 |
| shell:listing-header | 0 | 100 / 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| shell:related | 682 | 100 / 100 / – / 91.6 (100) / – | 100 / 100 / – / 91.6 (100) / – | ✓ ✓390 |
| shell:search-form | 0 | 100 / 100 / 100 / 100 / 83.3 | 100 / 100 / 100 / 100 / – | ✓390 |
| shell:search-results | 0 | 58.3 / 100 / – / 100 / – | 58.3 / 100 / – / 100 / – |  |
| shell:sources | 37,143 | 100 / 100 / 99.5 / 96.6 / 100 | 100 / 100 / 98.4 / 96.6 / – | ✓ ✓390 |
| shell:trending | 0 | 100 / 100 / – / 100 / – | 100 / 100 / – / 100 / – | ✓ ✓390 |
| SourcesOnFooter | 16 | 100 / 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| Spacer | 36,599 | – / 100 / 100 / – / – | – / 100 / 100 / – / – | ✓ ✓390 |
| state:accordion | ? | 100 / 81.3 (100) / 100 / 100 / – | 100 / 81.3 (100) / 100 / 100 / – | ✓ ✓390 |
| state:agencies-see-all | ? | 100 / 100 / 100 / 100 / – | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| state:brand-articles | ? | 100 / 100 / 100 / 100 / – | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| state:chart-downloads | ? | 100 / 100 / 100 / 100 / – | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| state:chart-sources | ? | 100 / 100 / 100 / 100 / – | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| state:collapsible | ? | 100 / 19 (99.5) / 98.8 / 97.3 / – | 100 / 24 (99.3) / 98 / 96.4 / – | ✓ ✓390 |
| state:header-menu | ? | – / – / – / – / – | 100 / 100 / 100 / 100 / – | ✓390 |
| state:header-more | ? | 100 / 100 / 100 / 100 / – | – / – / – / – / – | ✓ |
| state:header-search | ? | 100 / 100 / 100 / 100 / – | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| state:header-subscribe | ? | 100 / 77.8 (100) / 100 / 100 / – | – / – / – / – / – | ✓ |
| state:jump-to | ? | 100 / 100 / 100 / 100 / – | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| state:newsletter-collapsed | ? | 100 / 100 / 100 / 100 / – | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| state:picker-card | ? | 100 / 100 / 100 / 100 / – | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| state:sources-ai | ? | 100 / 100 / 100 / 100 / – | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| state:sources-methodology | ? | 100 / 100 / 100 / 100 / – | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| state:table-row | ? | 100 / 100 / 100 / 100 / – | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| state:table-see-all | ? | 100 / 100 / 100 / 100 / – | 100 / 100 / 98.1 / 100 / – | ✓ ✓390 |
| state:title-picker | ? | 100 / 100 / 100 / 100 / – | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| state:title-picker/group | ? | 100 / 100 / 100 / 100 / – | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| state:trust-module | ? | 100 / 100 / 100 / 100 / – | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| state:video-cta | ? | – / 100 / 100 / 100 / – | – / 100 / 100 / 100 / – | ✓ ✓390 |
| state:video-lightbox | ? | – / 100 / 100 / 100 / – | – / 100 / 100 / 100 / – | ✓ ✓390 |
| SwooshyHeader | 4 | 100 / 100 / 100 / 100 / – | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| Table | 11,774 | 100 / 100 / 99.5 / 98.4 / 100 | 100 / 100 / 99.5 / 98.4 / – | ✓ ✓390 |
| TrustModule | 1 | 100 / 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| VideoPlayerCTA | 2 | 100 / 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| VideoPlayerModal | 3 | – / 100 / 100 / – / – | – / 100 / 100 / – / – | ✓ ✓390 |
| VideoSeries | 17 | 99.7 / 99.5 / 94.7 / 99.8 / 100 | 99.7 / 99.8 / 94.9 / 99.8 / – | ✓ ✓390 |
| VideoSeriesArticle | 1 | 100 / 100 / 100 / 100 / – | 100 / 100 / 100 / 100 / – | ✓ ✓390 |
| WaveyContainer | 5 | – / 100 / 100 / – / – | – / 100 / 100 / – / – | ✓ ✓390 |
| Wide Callout Card | 1 | 100 / 100 / 100 / 100 / 100 | 100 / 100 / 100 / 100 / – | ✓ ✓390 |

## v7 measurements (2026-11-23, after the long tail and the owner's answers)

Coverage (`bun run coverage`): 37,255 of 37,255 published pages fully drawn (100.0%); every page type at 100%.

Reads (`bun run reads`, 50 pages each, one statement each), at the median: answer pages 80.6 ms (p95 101.3; every place in the picker), articles 21.1, basic pages 21.6, explainers 27.4, guides 20.5, the tag index 22.1.

The render sweep (`bun run sweep`): 386 pages, 0 failures, every host on the allowlist (this app, flo.uri.sh, public.flourish.studio, datawrapper.dwcdn.net, flourish-api.com, i.ytimg.com, cdn.usafacts.org, cdn.builder.io, Google's font hosts, staticweb.usafacts.org, usafactsdata.blob.core.windows.net, cdn.jsdelivr.net, tiles.flourish.studio). The side-by-side (`bun run side-by-side`) is in `apps/usafacts/.data/side-by-side/index.html`, with each page's weight in `weights.md`; usafacts.org's shots are from M42's retake (2026-11-22).

## Gallery and QA

Visual polish, judged in the gallery's before and after and in the owner's QA round, with no pinned test (GATE-5). Each had one until v6; FINDINGS' "v6" lists what was retired.

- FIX-1: the tip button's width and place in the column. Its label's contrast is in the page sweep (A11Y-1).
- SITE-3: the numbered list's three type styles.
- ED-3: the top bar's center line.
- ED-4: a checkbox on its label's first line.
- ED-5: the flat drag handle.
- SCHED-3: the wording that tells saved apart from published (DECISIONS 0134). Each label is in the tests that read it.
- COMP-1: rich text in the site's styles, judged in the side-by-side.
- AUTHOR-3: the labels and help tidied where a component is drawn, judged in the editor by the owner.

## Checked another way

- GRID-1, GRID-2, GRID-3: `LayoutGrid.tsx` and `GridItem.tsx` with the grid's own stylesheet, held by GRID-5's tests in scripts/grid.test.ts (only LayoutGrid writes the grid's wrapper and grid classes; no stylesheet but the grid's sets its variables). The parts live builds without its grid are listed in M48's line under Open.
- GRID-4: the quick full runs before the first grid step and after the last (All unchanged at both widths, FID-18's list unchanged), and the falls found between steps, each fixed and named, in M48's line under Open.
- PROSE-3, PROSE-5: how a code block and a scrollytelling step draw is judged in the gallery and the owner's QA round (DECISIONS 0127); the fidelity report lists /mcp's code block and the scrollytelling pages with their causes.
- FID-20: an article's spacing and the between-blocks list's end are read by the fidelity run (report's "Blocks placed differently in their parent": 0 with no cause written, 30 not looked into at M48's save); the read's own rules are tested in scripts/fidelity/offsets.test.ts.
- FID-21: the answer and explainer grid's padding is read by the fidelity run's shell read (no entry left on an explainer, and on answer pages only where their endings differ); the read is tested in scripts/fidelity/offsets.test.ts.
- SHARE-2: the quick full runs before and after each SHARE change, no score falling and FID-18's list no longer (7172ad1, the SHARE-3 commit), as the commits record; nothing to pin in a test (DECISIONS 0127).
- MODEL-1: every type, page type, component and token is declared in `cms.config.ts`; `migrations:check` in `verify` fails when stored structure drifts from it.
- MODEL-2, RENDER-2, FETCH-1: the types, checked by `bun run typecheck` (`component.types.tsx`, `projection.types.ts`).
- PG-2, PG-3: `compose.yaml` and `scripts/db.ts`, which `verify` itself runs (`db up --clean-tests`, then every suite on Postgres and on PGlite).
- PG-6, QUAL-1, SCALE-1, SCALE-2, SCALE-5, SCALE-6: measured outside `verify` (`bun run measure`, `bun run import:full`), recorded in FINDINGS.
- DEMO-1, DEMO-2, DEMO-3: each demo is an app of its own, with its config, tokens, fonts, seed, database and ASSETS.md, and its own e2e run.
- NEEDS-5: `docs/usafacts-data-needs.md`, section 5.
- DOCS-3: `docs/ARCHITECTURE.md`, `docs/REFERENCE.md`, the root README, and GETTING-STARTED's sections 8 and 9.
- DOCS-4: FINDINGS' "Current answers" first, and its *Superseded:* markers.
- DOCS-5: FINDINGS' "DOCS-5: where an answer page's 47 ms goes".
- QA-2: `packages/qa/e2e/overlay.spec.ts`, a Playwright test the package's `test` script runs in `verify`.
- QAT-1, QAT-2, QAT-3: `packages/qa/e2e/overlay.spec.ts`, the tool's Playwright test, which its `test` script runs in `verify`.
- ED-6: a review against v2 section 4, recorded in FINDINGS' "v5 — After QA round 1" (the audits); its fixes are covered by ED-1 to ED-5's checks.
- REVIEW-1: `docs/gallery/`, written by `bun run screenshots`.
- GATE-2: five runs of `verify` in a row, with their times, in FINDINGS' "v6 — Gates".
- GATE-6: CLAUDE.md and START.md's work loop (DECISIONS 0127).
- INLINE-3: FINDINGS' "v6 — Editing where you look", the sweep of text fields; its browser test types a headline in.
- NAV-1: `docs/gallery/M38/before/NAV-1.md`, every navigation filmed, and `after/`; FINDINGS' "v6 — No flash between pages".
- NAV-5: not needed, as NAV-1 found no flash only on the dev server (DECISIONS 0138).
- FLOW-2: the news demo's database was reset before the handover (its scheduled story has its draft and schedule again).
- PREVIEW-3, PREVIEW-4: replaced by REGION-4 (v6 section 2, row 1), whose test in the restaurant's story checks the ways in.
- UNDO-4: FINDINGS' "v6 — Scheduling and discard", the table of destructive actions; its fixes have the tests their titles name.
- REGION-6: FINDINGS' "v6 — Regions as components", the sweep of reference fields.
- GATE-5: START.md's work loop, the "Gallery and QA" list below, and FINDINGS' "v6 — Gates" (what was retired).
- GATE-4: the projects in `packages/e2e/src/config.ts` (the page sweep on the production build, a smoke set and what only differs there); FINDINGS' "v6" has the counts per app and project, before and after.
- TEST-6: the `@prod` and `@smoke` tags, read by `packages/e2e/src/config.ts` (GATE-4); `verify`'s output counts the tests in each app.
- BASE-1: the migration check in `verify` (the ejected schema matches the last migration), and the importer's eject tests (OWN-6).
- TOK-1, TOK-2: `bun scripts/tokens-audit.ts` in apps/usafacts, run by hand against the live site's code: clean (FINDINGS' "M39").
- TOK-4: FINDINGS' "M39" and "M40" list each place the live site is off its tokens, and the token used here.
- FID-17: the run prints and keeps its time per phase (`timings.json`, the foot of report.md), and keeps the live side's shots by the hash of its measures (`scripts/fidelity.ts`); the pacing is START.md's work loop.
- SEARCH-4: DECISIONS' "Left out (SEARCH-4)": the AI overview, its sources and follow-up aren't built or called, and the fidelity run leaves them unmeasured; /gov/search and /press/search stay their basic pages.
- SEARCH-6: FINDINGS' "v8 — M46: what a search costs, and its known limits (SEARCH-6)".
- MATCH-6: the gap tables on each component's sheet (FID-4), reported, not scored; FINDINGS' "v8 — M46: spacing (MATCH-6)".
- ANIM-4: the fidelity report's "Motion (ANIM-4)", from `scripts/fidelity/motion.ts`; its last reading in FINDINGS' "v8 — M46: modal surfaces' motion (ANIM)".
- FILES-4: FINDINGS' "v8 — M46: the Builder files (FILES)", what it mended: the images and data files now assets, the sweep's three pages, and a chart wrapper's CSV traced.
- FILES-1, FILES-2: FINDINGS' "v8 — M46: the Builder files (FILES)": the sample of twenty, then each file asked once and its answer kept in record.log.
- TOK-5: the tokens page at /admin/tokens, for signed-in users.
- SHELL-6: `bun run reads` in apps/usafacts: one statement per page for every type (this file's "v7 measurements").
- COVER-2, COMP-3: docs/usafacts-components.md, written by `bun run components` from the schema, src/scope.ts and src/states.ts.
- COVER-4: `bun run sweep` in apps/usafacts, run by hand at each milestone (this file's "v7 measurements").
- CHART-1: answered in DECISIONS 0139 and FINDINGS' "CHART-1".
- COMP-4: every look option the sample's pages have, read from the export: none changes how they look (FINDINGS' "M41 and M42").
- COVER-5: `bun run coverage` after each milestone, the table in this file's "v7 measurements" and FINDINGS.
- AUTHOR-2, PERF-1, PERF-2: measured outside `verify` (the editor measurement, `bun run reads`, the side-by-side's `weights.md`), recorded in FINDINGS' "M41 and M42".
- FID-2, FID-5, FID-6, FID-7: `bun run fidelity` in apps/usafacts, run by hand: the sample in `src/fidelity-sample.ts` (by `scripts/fidelity/pick.ts`), the report and sheets under `.data/fidelity`, the baseline kept in `.data/fidelity/saved/baseline.json`; the table below.
- FID-14 (DECISIONS 0159): Interaction, the fifth score, at 1280. Baseline (saved as `M45-start`): 16 over the 54 components and parts it pairs controls in, so meeting FID-10 at 1280 goes from 33 to 23 of the measured.
- FID-9 (its M45 part), FID-15 (DECISIONS 0158): 27 states from appendix B are opened on two sample pages each, at their widths, on both sides, and scored as parts `state:<name>`. The baseline: 67 openings open on both sides, and 23 open live and not here (header "More" and search, sources "See all", annotations, chart downloads, table rows, "How we can help", related by place, "More topics"). No state meets FID-10 yet; that is MATCH-8. "Controls with no state" is empty. Nested states and the states appendix B marks "—" need pages added to the sample: M46.
- FID-16: a full run's time in FINDINGS' "The tool's speed", and `bun run fidelity:workers <n> <m>`, which measures the same pages at two counts of workers and fails if what they collect differs or a side reaches the limit (4 kept: 8 was 15% faster and collected one page differently).
- FID-10, FID-12: the fidelity report (`bun run fidelity`), which marks each component against the standard and any that fell below one it met at the last saved milestone; the table below.
- FID-11: the exceptions in `src/states.ts`, printed in docs/usafacts-components.md.
- MATCH-2, MATCH-3: the shells' rows in the table below, and the style notes read from the live source in each M44 commit's message.
- SIDE-1, SIDE-2, SIDE-3: the fixed sample (src/sample.ts) and `bun run side-by-side`, redone at each milestone; never in git.
- SEO-7: FINDINGS' "v8 — M47: SEO metadata (2026-11-26)": the counts on the shared database before and after migration 0016 and after the import, the lists' counts, and the import report's fold notes.
- DUR-2, DUR-4: record.log's video-lengths lines and .data/video-lengths/answers.json (3 videos asked once, 3 lengths, 2026-11-26), and the import report's filled.* notes (4 blocks: 3 VideoBanners, 1 FeaturedVideo). FINDINGS' "v8 — after M47: video lengths and what the scores don't see".
