# Plan for v10: from the owner's editor review

Written 2026-12-01 against `74a8354`. It covers the 33 issues in `docs/EDITOR-ISSUES.md`. It is a plan, not yet a requirements document: nothing here is built, and the questions in section 5 change parts of it.

How each finding was reached is marked: **seen** (reproduced in the running admin), **data** (read from the dev database), **code** (read from the source, not run).

## 1. What the issues have in common

Most of the 33 issues are seven problems seen from different screens.

| | The general problem | Issues |
|---|---|---|
| A | Every list is its own table. Four hand-written tables, two pagers, four page sizes, no shared page layout. | 1, 5, 6, 11, 25, 26, 27a, 27b, 28, 30, 31 |
| B | Filters grew by addition: one flat menu, system words for references, and Pages can only filter and show fields every page type shares. | 3, 4, 9b, 9c, 10 |
| C | Choosing a reference is an inline panel sized for the inspector, wherever it is used. | 4g, 23 |
| D | "Has changes" means "a draft row exists", and a version is only recorded on a publish made here. Status, diff and history disagree as a result. | 8, 12, 13 |
| E | A page has two homes (the page editor and a details form) showing the same fields, with one-way links between them. | 9a, 9d, 18, 20, 21 |
| F | The import keeps what it cannot place, and nothing compares the result with Builder: Legacy groups, choices lost from inputs, components Builder never offered. | 2, 7, 14, 15, 19, 22, 24 |
| G | A fragment is drawn through the page view, and its parameters are chosen field by field. | 32, 33 |

Two stand alone: 16 (the style breakpoint follows the canvas) and 17 (see all of a block's styles).

## 2. Findings, issue by issue

### A. Lists

- **1, sorting.** Already built (**seen**): clicking Title/Name, Address or Type sorts ascending, then descending, then not at all, and the address carries `?sort=title.desc`. Nothing shows a header can be clicked until it is sorted, and Status has no button though the server can order by it. So the work is the affordance, not the sorting.
- **1, updated date.** Rows carry the time but it is not offered as a column; the Columns menu lists schema fields only (`EntryList.tsx:96`). Defaults are Title and Address for Pages, the first five fields elsewhere (`:133`).
- **6, 25, 31b, page size.** Four literals: 100 for Pages, 10 for every other type, 24 for assets, 12 in the asset picker. None can be changed or is in the address. Redirects has no paging: the server returns every row and the search runs in the browser.
- **11, columns.** Widths come from CSS plus a measuring pass; the person's column choice is stored on the server, but its order is thrown away (re-sorted into schema order on read and write).
- **31a.** Redirects and Scheduled are narrow because their wrapper lacks the `data-list` mark that gives lists 1600 px (`editor.css:158`, `:168`).
- **27a, 27b, 30b, scrolling.** The only scrolling element is the whole main area. Nothing in any list is fixed, Pages included. The folder tree is capped at 80% of the window height (the cut-off), and its "Folders" head sits inside that scrolling box (`editor.css:1513`).
- **28a.** The selection bar is an ordinary block between the tools and the results, so it pushes them down. Pages does the same.
- **28b.** Assets can only be moved in bulk. Deleting one asset does check where it is used; there is no bulk call, and the entry bulk delete would skip removing the stored file.
- **30a, a fault (seen).** The list layout asks for thumbnails 80 px wide; the server allows only 320 and up and answers 400 ("w must be one of 320, 480, …"). The grid asks for 320, which works.
- **30 notes.** "1 selected" with nothing ticked: the selection is kept across folders, pages, searches and layouts, and only cleared by a move or "Clear selection". Names cut mid-letter and the stray dot: the name is a button inside a cell that expects plain text for its ellipsis.
- **27c, a fault (seen).** Expand a folder by hand, open a child: the parent collapses and the child is not in the tree at all. Go to "All assets": the parent is open again. Cause (**code**): the tree stores "rows toggled by hand" and flips them against a default that moves with the selection (`ui/Tree.tsx:42`). The folder picker dialog has the same fault.
- **27 notes (seen).** A folder holding only subfolders shows "0 of 0" beside a tree count of 10: the pager counts direct assets, the tree counts everything beneath. The counts are clipped because the tree leaves no room for its scrollbar.
- **26.** 24 a page and a grid that fits as many 160 px columns as the width allows are unrelated numbers.
- **5.** The type filter is a checkbox list with Apply; Columns is a menu that closes on every tick. The design system has no multi-select.
- **Also found (seen):** `/admin?sort=$uses` returns an empty list with no message. A relation column passes the client's check and the server orders by a column that does not exist.

### B. Filters and page types

- **3.** "is any of" is the fixed wording for choice and reference columns (`FilterBar.tsx:14`).
- **4a.** The menu is capped at 320 px high; Pages has 13 columns plus the group button.
- **4b.** The button starts a group of conditions where any may match, by asking for the group's first condition.
- **4d.** Pages offers only fields that every page type has, as filters and as columns. An answer page's geo location and question can be filtered today, but only on the per-type list at `/admin/content/answer-page`. A reference field cannot be a column anywhere.
- **9c.** The sidebar lists non-page types only. Per-type page lists exist and behave as data lists: 10 rows, no tree order, rows open the details form and not the page editor, and "New" skips the new page dialog.
- **4e, 4f, 10.** "Uses": entries that refer to the chosen one. "Used by": entries the chosen one refers to. "Uses something that uses": two steps (a SHOULD in v9, REF-4). The words appear in about eight source places, the tests, `docs/STRINGS-v9.md` and the approved copy in `qa/copy`.
- **Explanser.** Not a typo in this code: it is Builder's model name and the live site's own word (66 of its source files). The label is derived from the type name because the type sets none.

### C. Reference picker

- **23, cards.** The frame draws every candidate as a full-size Answer Card at the inspector's width, 560 px tall, unscaled, up to 50 at once with live charts, under the fragment's page-size heading.
- **23, raw markup.** A result's second line is "the second text field", which for answer pages is the HTML title. Types declare no label or detail field.
- **4g.** The filter uses the same picker in a 320 px popover; for "Uses" it searches every type on each keystroke, with no narrowing.
- The search returns the first 50 per type ordered by id, with no paging.
- The original plugin had a dialog at 80% of the window: search, a table (title, address, updated, status), paging at 10/25/50/100, one page type per selector, no cards.
- The asset picker is already the right shape: the full browser in a dialog.

### D. Changes, diff and history

- **8 (data).** 55,964 of 59,038 entries have no version row, and all of them are published. The import writes none, on purpose; only a publish, discard or restore made here does. The drawer prints "Not published yet." for zero rows. So this is the import recording no first version plus copy that assumes none means unpublished.
- **8, "published several times" (data).** No entry in the database has more than one version row. The page from the review has one, from 2026-11-27 20:55 UTC. Each publish does write a row, so that page was published once; earlier edits were saved drafts. See question 15.
- **13 (code).** "Unpublished changes" is "a draft row exists", in six places on the server and one in the browser. Saving always writes a draft row and never compares. Publishing identical content still records a version.
- **12 (seen).** The diff is reachable from the badge, More actions > "See what changed", "Review and publish…", the command palette, and the history drawer. None is visible without opening something.

### E. A page's two homes

- **9 (code).** Page editor to details: only More actions > "Details and history". Details to page editor: nothing, for pages (fragments have "Edit on the canvas"). The back link always goes to the per-type list.
- The details form and the editor's Page tab render the same fields through the same panel. The form adds Where used, History, Delete; the tab adds Other addresses and plugin panels.
- **20.** Core appends `path` after every declared field, so it lands last, just above Legacy.
- **18.** A plugin action from `packages/seo`: it copies the title into the SEO title, overwriting what is there, with no confirmation. Every plugin action is drawn as a top bar button.
- **21 (data).** "Other addresses" is the Redirects table filtered to this page, not separate data. 175 redirects exist, all from `redirects.csv`; 121 pages have at least one; none was made by hand.

### F. Import

- **2.** Builder's default `page` model, one entry, nothing refers to it. The existing `discard` setting drops it; the type also has to leave the schema. It holds the only Counter block and is named in two fidelity sample lists.
- **7 (code, data).** The generator keeps choices only when Builder's input type is `enum` or `select`. A `string` input with an `enum` list becomes free text. Of 936 inputs on 140 components, 64 are affected (56 site, 8 Builder built-ins), plus one model field. The widest: `IconTitle.iconName` (26 choices), `Spacer.size` (10 choices, 542,000 blocks). Stored values fit the choices everywhere but one field (`BasicCard.numberColor`, 7 blocks). The other types map correctly.
- **19, 22, 24 (data).** A Legacy field is made for any key the schema does not declare that appears on over 5% of entries. Three kinds came out:
  - *Nothing reads them, discard:* `state` (one identical value on about 37,000 entries), `url` (equals Path but for a trailing slash), `themeId` (always false, hence the checkbox), basic-page `inputs` and `tags`, and five smaller ones.
  - *Read today, so they should be real fields:* explainer `pickerJson`, guide `thumbnail` and `highlightColor`, tag-index `title`, the chart wrapper's `shareImage` (90,155 blocks) and `chartDefinition`, three small ones.
  - *Not read here, the owner decides:* about twenty, listed under question 7.
- **14, 15 (code, data).** No way exists to hide a component from Insert. Against the live site's menu list, the first five groups match and the CMS offers 43 more: 2 Site, 5 "Not registered" (in content, absent from Builder's registry: the owner's guess was right), 4 "Hidden in Builder", 17 Builder built-ins (only Raw HTML is in real use, 181 blocks), and 15 registered components the live menu does not list (two heavily used: PCMEntry 22,285 blocks, AnalyticsVideo 12,038).

### G. Fragments

- **33a.** Six of 66 fragments use parameters, 21 in all, every one card-like. The Fragment tab already lists parameters with rename and remove. The overlap I noted under issue 33 is not real (**seen**: every toggle sits 8 px below its field); the red rectangle's edges crossed the text.
- **33b.** The heading is the app's page view falling back to `<h1>` for a type it does not know. The picker's cards get it too.
- **33c, 33d.** The app's CSS is all viewport queries (236 media queries, no container queries), so the frame's width picks the breakpoint. A parent narrower than the page needs a second width. Half of "scenes" exists: editing a fragment in place already loads a host page and scopes the editor to the fragment.
- **32.** The Fragments list is the generic list at 10 a page. Nothing makes screenshots; the picker's card frame and the diff's scaled frames are the nearest things, and the frame handshake is written three times.

### 16 and 17

- **16 (seen).** The breakpoint follows the canvas on purpose (VIEW-5, decision 0044): Mobile gives Base, Tablet md, Desktop 2xl. The Desktop preset is 1560, so an edit at Desktop applies only from 1560 px up and does nothing at 1280–1559. Imported styles are nearly all Base (in fragments: 211 base, 7 md, 5 lg).
- **17.** One existing function already produces a block's CSS across breakpoints and states; it needs formatting. USAFacts rewrites styles on output, so stored and emitted differ.

## 3. The work, generalized

Sizes: S under a day, M a few days, L a week or more, for the build session.

**W1. One list page.** (L)
- A list-page layout in the shell: fixed heading, tools, column headings and pager; one scrolling body; an optional side column with its own fixed head. Used by Pages, every type, Assets, Redirects, Scheduled, Fragments.
- One table in the design system: column definitions, a sort mark on every sortable header, selection, row actions, drag to resize with a keyboard equivalent, a pager with a size chooser.
- One list state: page size and ordered columns with widths, kept per person and in the address.
- System columns (Last changed, Published on) offered everywhere, Last changed shown by default on Pages. Reference fields as columns, shown by label.
- One selection bar that takes the tools row's place and shifts nothing, with actions supplied by the list; one rule for when a selection clears. Bulk delete for assets through the existing dialog and a new server call.
- One multi-select popover (stays open, shows ticks) for Columns and for choice filters; the Columns one also reorders.
- Asset grid page size as whole rows of the measured columns.
- Resolves 1, 5, 6, 11, 25, 26, 27a, 27b, 28, 30b, 30c, 31, and the same faults on Pages nobody reported yet.

**W2. Filters, and Pages by type.** (M–L)
- Add filter adds a row edited in place; "all of / any of" appears with the second row; "Add group" at the top level. One value reads "is", several "is any of:".
- Choosing one page type scopes Pages to it: that type's fields become filters and columns. `/admin/content/<page type>` leads there, and rows open the page editor.
- "References" and "Referenced by" everywhere, in the filter, the details card and the dialogs.
- Resolves 3, 4a–4f, 9b, 9c, 10.

**W3. One entry picker.** (L)
- A dialog like the asset picker's: search, a type control when more than one type is allowed, results in the W1 table with paging, several at once where the field takes several. Used by reference fields, filter values, link fields and rich-text links.
- Types declare their label and detail fields, which ends the raw markup.
- Resolves 4g, 23. Depends on W1's table.

**W4. One meaning of "changed".** (M)
- On save, a draft equal to what is published is dropped, not written; publishing with nothing changed does nothing. Status, lists, the status filter and the diff then agree with no comparison at read time.
- History always shows the current published version, including for imported content.
- A visible "Review changes" control beside Publish, in the page editor and the details form.
- History as a table in the details view, not a drawer.
- Resolves 8, 12, 13.

**W5. A page's one home.** (S–M, more if the form is folded in)
- "Edit page" on the details form; its back link goes to Pages.
- Path placed after Title, in core.
- Plugin actions attach to a field or a panel, not the top bar.
- "Other addresses" removed, or kept as a count that links to Redirects.
- Resolves 9a, 9d, 18, 20, 21.

**W6. The import, checked against Builder.** (M, plus a re-import)
- One `import audit` command, run with generate and load: choices and types that differ from Builder's registry, stored values outside their choices, every Legacy field with how many entries fill it and what reads it, and which components Builder does not offer.
- Choices kept for any input with an `enum` list; the 65 fields corrected.
- `page` discarded. Legacy becomes opt-in per key: the unread ones dropped, the read ones made real fields.
- A component can be marked "not offered in Insert" and still render where content has it. Site, hidden, unregistered and unused built-in components get the mark; the four extra groups go.
- A label for the explainer type.
- Resolves 2, 7, 14, 15, 19, 22, 24.

**W7. Fragments.** (S for the first two, then prototypes)
- Parameters chosen from the Fragment tab; the checkbox under every field goes.
- A fragment drawn bare (no heading, no page padding), which also fixes the picker's cards.
- Prototypes to look at before specifying: a "parent width" control, preview scenes set by the site, and a Fragments gallery of live scaled previews. One preview-frame primitive under all three, the diff and the picker.
- Resolves 33a, 33b; explores 32, 33c, 33d.

**W8. Style tab.** (M + S)
- The breakpoint being edited is chosen, starts at Base, and a hint shows when a wider override hides a Base edit at the current width. VIEW-5 and decision 0044 change.
- "View all styles" in the Style actions menu: a read-only dialog of the block's CSS for every breakpoint and state.
- Resolves 16, 17.

**Small fixes that need no design**, to do first: the thumbnail width (30a); the tree's open state, in the tree and the folder dialog (27c); "0 of 0" and the clipped counts; `?sort=$uses`; Redirects and Scheduled at list width (31a); the sort mark on headers and Last changed as a default column (1); the chip's "is" (3); the filter menu's height (4a); "New folder" wording and a button by the trail (29); the reference words (10); Path after Title (20).

## 4. Suggested order

1. **M55, small fixes.** The list just above. Each is visible at once and none waits on a decision except the reference words (question 5).
2. **M56, import audit and clean-up (W6)**, ending in a re-import. It removes the most clutter from every inspector for the least design work, and the audit keeps it from coming back.
3. **M57, one meaning of "changed" and a page's one home (W4, W5).** These are the two places the editor currently says something untrue.
4. **M58, one list page (W1).** The largest piece; everything in W2 and W3 sits on it.
5. **M59, filters, Pages by type and the entry picker (W2, W3).**
6. **M60, style tab and fragment basics (W8, W7's first two).**
7. **M61, fragment prototypes (the rest of W7)**, shown to the owner before anything is specified.

## 5. Questions for the owner

1. **Updated date (1):** *(answered, see section 6)* the system's last-changed time, or the pages' own "Updated date" field? The plan assumes the system's.
2. **Page types (4d, 9c):** *(answered, see section 6)* scoped inside Pages as planned, or their own sidebar entries?
3. **The details form for pages (9d).** *(answered, see section 6)* Today a page has two screens: the page editor (canvas, with the page's fields in its Page tab) and a details form (the same fields again, plus Where used, History and Delete). Three ways to settle it:
   - *a. Keep both as they are, linked both ways.* "Edit page" on the form, a visible "Details" link in the editor, the back link to Pages. Smallest; the same fields stay editable in two places.
   - *b. One screen.* The details form goes away for pages. The Page tab gains Referenced by; History opens over the canvas as a wide panel, since the 320 px inspector cannot hold a table. Lists always open the page editor.
   - *c. Two screens with different jobs (recommended).* The page editor is the only place a page's fields are edited. The second screen becomes "About this page" with no editable fields: title, address and status at the top, then History as a table, Referenced by, and the redirects that lead to the page (which is where "Other addresses" would move). Linked both ways.
4. **History for imported content (8):** *(answered, see section 6)* show a "current version, imported" row without storing one until the first publish here (planned), or write a first version for all 55,964 entries at import?
5. **Reference words (4e, 4f, 10):** *(answered, see section 6)* "References" and "Referenced by"? And drop the two-step filter or keep it under a clearer name? `qa/copy` holds wording approved earlier that this replaces.
6. **Insert panel (15):** *(answered, see section 6)* 15 components are registered in the live code but not in its menu list (PCMEntry and AnalyticsVideo are heavily used). Builder may still offer them under "Custom components"; that needs a look at Builder's own screen, which I cannot see. Offer them or not? And keep Core:Button (2 blocks)?
7. **Legacy values nothing here reads (24):** *(answered, see section 6)* drop or keep each of: FlourishLive `shouldHideAiDisclaimer` (99,870 blocks), RelatedPages `numberOfItems` and `showFiltersOnMobile` (33,246), DataUpdateStatus `dataUpdateStatusDisplayOverride` (22,017; the live site reads it), InlineNewsletter subscribe texts (4,012), `topSpacing` (2,513), guide `sections` / `showNewLayout` / `secondaryThumbnail`, and a dozen under 50 blocks.
8. **"Explanser" (5):** *(answered, see section 6)* label it "Explainer page", or is Explanser the organisation's word to keep?
9. **Selection (28, 30):** *(answered, see section 6)* kept while moving between folders and pages (useful for gathering before a move, with "3 selected, 1 not shown"), or cleared on navigation?
10. **Other addresses (21):** *(answered, see section 6)* remove, or keep as a count linking to Redirects?
11. **Breakpoint (16):** *(answered, see section 6)* agree to change VIEW-5 so editing starts at Base?
12. **Parameters (33a):** *(answered, see section 6)* is choosing them only in the Fragment tab enough, or must it be reachable from each field?
13. **Picker (23):** *(answered, see section 6)* keep a card view at all, or is a table with a thumbnail enough, as the original plugin had?
14. **Page size (6, 25):** *(answered, see section 6)* which choices (10/25/50/100?), and should Pages keep tree order and 100 by default?
15. **Issue 8's second part:** *(answered, see section 6)* the database shows one publish for the page that was "published several times". Which page was it, or were the changes saved and published once?
16. **Dropping `page` (2)** *(answered, see section 6)* removes the only Counter block and a fidelity sample page: fine?

## 6. Decided by the owner on 2026-12-01

- **Updated date (question 1).** In the owner's words: "I'd want builder's automatic updated date to be preserved on import, and then the one displayed in the editor across all data models/page types to use that one (which should then be updated as a last-changed time)". The authors' own "Updated date" field on answer and article pages is a different thing and stays a field. Checked: the import already keeps Builder's time as each entry's last-changed time (the values spread over 2025 and 2026, not the import day), and saving or publishing here moves it to now. So the work is only to offer it as the "Last changed" column on every list and show it by default.
- **Insert panel (question 6).** Builder's "Custom Components" section, from the owner's screenshot (`builder-custom-components.png`, outside git), offers twelve: Jump to Section Button, Answer card, Modal Trigger Button, Date picker, Interactive Inflation Calculator, Manual Related Cards, Pcm entry, Geo Based Related Pages, Swooshy header, Video Player CTA, Video Player Modal, Analytics video. These stay offered. The rule is then: Insert offers a component when Builder offers it, in the live menu list or under Custom Components. Found while checking: Builder limits some components to certain models (`models: [...]` on 20 registrations, such as the article variants of the contact form, trust module, video series and "how we can help"), so "offered" depends on the page type and the mark in W6 has to carry that. Registered components that are in neither place (Custom Code, Chart Paginator, Item Selector, VideoList and a few more by name) need the audit to say why before they are hidden; the screenshot may have been cut off, or the names may differ.
- **Legacy values nothing here reads (question 7).** "at a glance all of those look like they should be kept; i'm pretty sure they're mostly still in use in live site code, that can be used as reference to decide how they should be handled. if any are truly unused by live site code then they can be discarded". So for each: if the live site's code reads it, it becomes a real field and the component here does what the live one does with it; if nothing in the live code reads it, the import drops it. The audit in W6 reports which is which.
- **"Explanser" (question 8).** Labelled "Explainer page". Only the label changes; the type's name stays, since Builder's model and the addresses use it.
- **Reference words (question 5).** "References" and "Referenced by". The two-step filter goes: "i don't see a use-case for the two step filter right now".
- **Issue 8's second part (question 15).** Closed. The owner does not recall publishing a page several times; one publish and one version is what the database holds, and the history showed it.
- **The details form for pages (question 3).** Option c: "yeah c sounds good to me as well". The page editor is the only place a page's fields are edited; the second screen becomes "About this page" with nothing editable: title, address and status, then History as a table, Referenced by, and the redirects that lead to the page. Linked both ways. Data types with no canvas keep their form. This also settles most of question 10: "Other addresses" leaves the Page tab and its content moves to that screen.
- **Page types (question 2).** Not as first planned: "I think I actually prefer having them as separate entries in the sidebar. \"Pages\" can be a collapsible section in the sidebar similar to how the other data models are organized." So the sidebar gets a collapsible Pages section with one entry per page type, and each type's list behaves as a page list (rows open the page editor, New opens the new page dialog, tree order by address). W2's "choosing one type scopes Pages" is dropped; a type's own fields are filters and columns on its own list. Assumed, not yet confirmed by the owner: the section keeps an "All pages" entry first, showing every type together as Pages does today.
- **History for imported content (question 4).** "sounds good": a row "Current version · imported" for a published entry with no stored version; real versions from the first publish made here.
- **Selection (question 9).** "yeah this sounds reasonable": kept within one list while paging, searching and changing folders; the bar says how many are not shown; cleared on leaving the list or finishing an action.
- **Breakpoint (question 11).** "yep": editing starts at Base whatever the canvas width; a wider one is chosen, and resizes the canvas; a hint when a wider override hides a Base edit. VIEW-5 and decision 0044 change.
- **Parameters (question 12).** "sounds good": chosen only in the Fragment tab; the checkbox under every field goes.
- **Picker (question 13).** "sure": no card view in the first version; a table with title, address, last changed and status, search, a type control and paging.
- **Page size (question 14).** "sounds good": 25, 50, 100 and 200 on every list, remembered per person per list; data lists default to 50; Pages keeps 100 and tree order until sorted; assets fill whole rows by default.
- **Dropping `page` (question 16).** The owner wrote "15. yep" as the last answer of the list, taken as this one: the model goes, and the Counter block and the fidelity sample entry with it.

## 7. Queued for after M61: the second round (M62)

Drafted 2026-12-02 from issues 34 to 39 in `docs/EDITOR-ISSUES.md`, which the owner noticed while v10 was being built. The owner: "can you queue all of these issues up to be analyzed more and implemented as new requirements after the current work finishes?". They are kept here, and not yet in `REQUIREMENTS-v10.md`, only because the build session is mid-milestone and the requirements check would fail under it; they move into the spec as written below, as section 3.11 and milestone M62, when M61 is verified and the build session is stopped.

M62 starts with the analysis the owner asks for: for each requirement, the cause and the way chosen, written in PROGRESS before it is built. Where the analysis shows a requirement cannot be met as written, the work on it stops there and it is put to the owner.

Moved into `docs/REQUIREMENTS-v10.md` section 3.11 on 2026-12-02 (v10.5), when M61 was built and the build session stopped.

## 8. Queued while M63 is being built

Drafted 2026-12-02. Kept here, and not yet in `REQUIREMENTS-v10.md`, because the build session is mid-milestone and the requirements check would fail under it. To move into the spec when M63 is built and the session has stopped.

### 8.1 Added to M63 as it ran

Moved into `REQUIREMENTS-v10.md` section 3.12 (v10.7) when M63 was built: ASIDE-1, ASIDE-2, NOTES-2, FRAME-1, BAR-3, TILE-1, FILL-2.

### 8.2 M64: the site against live

Moved into `REQUIREMENTS-v10.md` section 3.13 (v10.8) when M63 closed: LOAD-1 to LOAD-7, TOP-1 to TOP-4.

### 8.3 M65: pages that are only code (ROUTE), and fields set once (LOCK)

Moved into `REQUIREMENTS-v10.md` section 3.14 (v10.9) when M64 passed `verify`: ROUTE-1 to ROUTE-6, LOCK-1 to LOCK-3.

### 8.4 After M65: the owner's answers of 2026-12-02, and what waits

- **A copy review round, later.** On the five approved refusal sentences that still say "in use": "let's defer this for now. I might like to do another round of copy review once all of the currently queued editor changes are wrapped up." Nothing is reworded until then; the round is offered when M65 closes, on a tap-to-approve page as before.
- **Accepted as built:** the preview's differences from the page that are on purpose (messages for editors, a table's rows past "See all", accordion panels open): "these all sound fine to me"; AUTHOR-2 at about 870 ms: "this is OK for now"; the gallery pager's "Per page"; M64's defaults ("all sounds reasonable! i might have more thoughts later"); Datawrapper's skeleton.
- **With the owner, no date:** the M61 fragment prototypes ("I'll take a look at this later"); which of the preview's other messages for editors stay (issue 54).
- **Housekeeping:** `cms_usafacts_m53copy` was dropped (2026-12-02). Pushes are the owner's: "i'll handle all pushes myself".

### 8.5 M66

In the spec since v10.10: section 3.15 (RAW, SHEET, MORE, LD) and M66's line. Still with the owner before it is specified: drafts in the migration (issue 60), which needs the export that holds drafts (re-run by the owner on 2026-12-02, not yet on this machine), then DRAFT-1: a draft is imported as a draft and can be published, and a published entry's newer changes become its draft. The draft symbol on the Medicare article (issue 57) comes with it.

### 8.6 QA pass of 2026-12-02 (the spec's owner, headless, at 8af6e07)

Asked for by the owner ("some open-ended qa browsing in the editor to look for potential issues"). Read-only on :4600; everything that writes was done on a second server on the measure copy, which was remade after. Not yet specified; the owner chooses what becomes a milestone.

Faults, most serious first:

1. **A lost session freezes the page editor without saying so.** With the session gone, the next save is refused (401), the error "Sign in to use the editor." is uncaught, and the editor stops updating: the bar still reads "Published · Saved", nothing selects, and what is typed after is lost. An entry form in the same state keeps the input and says "Couldn't reach the server … (Sign in to use the editor.)", which names the wrong cause.
2. **The first publish of an imported entry keeps no copy of what was imported.** History shows "Current version · imported" until then; after one publish it lists only version 1, the new content, so the imported content can't be restored. Publish in the bar acts with no confirmation, and the bulk dialog says "Earlier versions stay in each one's history."
3. **Leaving a New form with typed input loses it without a warning** (New agency, a nav link).
4. **A set-once outside key isn't checked for being the only one:** two agencies were made with the same Pyrite ID.
5. **The command palette's "Go to" isn't ranked:** "viz lab" lists eight articles and not the page titled "The Viz Lab", which is ninth in address order and cut off. All pages' search has the same order (the exact title is last of nine).
6. **Scheduling:** a time in the past is accepted and shown ("publishes Jan 1, 2020"); each press of Schedule adds another publish for the same page (three stood at once); the Scheduled list names a never-published page "Untitled".
7. **An admin address that doesn't exist shows All pages** with no message (/admin/settings, /admin/users, /admin/account).
8. **About this page:** "Last changed" (Nov 18, 10:05 AM) and the history's current version (Nov 17, 5:04 PM) disagree on an imported article.
9. **Home and Not Found can be deleted like any page,** singly or in bulk, with the ordinary warning.

Smaller:

- Removing a redirect acts at once, with no confirmation or undo seen.
- "Preview in dark" is offered though this site has no dark scheme; nothing changes.
- At 768 px wide the page editor keeps both panels open and the preview fits at 10%; the shell's navigation doesn't fold.
- Assets' search matches inside words and isn't ranked ("ship" lists fifteen "citizenship" and "membership" charts before the ship files).
- A long text field such as an article's Summary is a one-line input.
- Words, for the copy round: "Name: is required", "That didn't go through", and the discard dialog's "You'll lose every change … This action can be reverted."
- Two page titles begin with a space (so they sort first); Interactive video configurations' column headings are Builder's long labels.
- Development warnings only: on answers with a place picker, six computations each track 19,000 to 32,000 sources. No slowness was measured (a block selects in 30 to 120 ms).
- Not ours: one chart on "Are wages keeping up with inflation?" logs a path with NaN inside Flourish's frame, on the site as in the editor.

Held up well: two sessions on one page (the second is told and blocked), undo and redo, insert, duplicate, copy and paste, delete, review changes, discard, restore between versions, redirects' refusals (built-in pages, published pages, loops), new-page address checks, delete dialogs, no overflow at 1024 or 768.

### 8.7 Second QA pass of 2026-12-02: Style tab, drag and drop, assets (at f023132)

The areas the first pass didn't reach, on the measure copy (remade after; the four test uploads were removed from the media folder).

Faults:

1. **The preview applies a custom CSS value before it is checked.** In Style › Custom CSS, a value with a closing brace in it (on a `--name` property, or typed as the property's name) leaves the block's rule in the preview's stylesheet: `red } body { display:none` blanks the whole preview. Nothing is stored: the server refuses the save, the editor says "This can't be saved yet" with a link to the field, and leaving is blocked until it is fixed or undone. The preview should refuse what the server refuses.
2. **An asset's unsaved details are lost on leaving.** Alt text, credit and folder typed on an asset's page are dropped by "← Assets" with no warning (the same fault as SAFE-13 on New forms).
3. **Escape doesn't cancel a drag.** A drag started in the outline or the Insert panel drops wherever the pointer is released; only releasing off a target cancels.

Smaller:

- A Grid Item can be dropped at the top level of a page, outside any Layout Grid; nothing says which parents a block belongs in.
- Uploading the same file twice makes two assets with the same name, which the picker can't tell apart.
- There is no way to replace an asset's file; a new upload has a new address.
- In the spacing popover, choosing "All sides" changes nothing until the next value is entered.
- Words, for the copy round: a file named .png that isn't an image is refused with ".png files can't be uploaded. Images … can."; the save refusal reads "Styles/base/ q: is not a valid raw value" (the property's dashes are gone).

Held up well: spacing tokens and custom values (a negative becomes 0) reach the preview; a value set at a breakpoint or for Hover applies only there; the colour picker takes only colours; every style is checked again on the server. Outline drags reorder, move between parents, refuse a block into itself, and undo; Insert items drop into the preview where pointed; the device handle resizes. Uploads refuse other file types, a file that isn't what its name says, and anything over 25 MB, each with the reason; an SVG with a script in it is served sandboxed and the script doesn't run; addresses that climb out of the media folder are 404. An asset in use can't be deleted, and the dialog lists where it is used; deleting an unused one removes its file.

After the owner's answers (issue 62): replacing an asset's file in place is a future asset feature, not specified yet ("can we note down replace-in-place as a future asset feature?"); metro areas held twice are merged by the import (IMP-7, in M67); the other defaults stand.

### 8.8 Drafts from the export of 2026-12-02 (now M68, spec 3.17, after the owner's "those four sound good, go ahead and queue it up")

Issue 60 has what the export holds. The import already loads an entry that isn't `published` as a draft; it reads `content/` only. Proposed, each a default for the owner:

1. **A never-published draft is imported as a draft** (DRAFT-1): the 145 entries of `drafts/`, shown as drafts in the lists, with their addresses held as a draft's, and publishable. References between drafts resolve.
2. **A rewrite becomes the draft of the page it rewrites** (DRAFT-2): the five drafts that name a published entry are loaded as that entry's unpublished changes, so the page reads "Published · unpublished changes" and Review changes shows the rewrite. Where two name the same entry, the one saved last is the draft and the report names the other.
3. **A draft symbol that a published page places is imported published** (DRAFT-3, issue 57): Builder serves it to the page, so live draws it. Today that is the one symbol, "DOGE inline collapsible", on the Medicare article.
4. **The import reads the new export** from then on: the archives move to the repository's root after M67's re-import, and the next re-import brings the published changes too (42 explainers, the 349 CPI rows gone, the edits).
5. Not possible from this export: unpublished edits on top of a published page, and entries unpublished since (the export leaves them out).

