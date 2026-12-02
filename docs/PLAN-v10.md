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

### 8.1 Added to M63 as it runs (sent to the build session with the owner's words)

- **ASIDE-1 (MUST): an answer page drawn as an aside asks Flourish for the chart's small form,** as live does (`state.simplified`), so the picture is the whole small chart and not a corner of the large one. In the editor's preview too. [43]
- **ASIDE-2 (SHOULD): every place live hands a chart to Flourish is gone through once** for a setting live adds or changes that ours leaves out, and each one found is brought over or listed for the owner. [43]
- **NOTES-2 (MUST): with the caret at the end of a noted phrase in a rich text edited in place, the caret is drawn between the phrase's last letter and the note's icon,** so Backspace is seen to take the letter the caret is next to. [44]
- **FRAME-1 (MUST): on the page editor's canvas a frame a block draws doesn't take the pointer until its block is selected.** A click, a double click, a right click or a drag that starts over it acts on the block, and the first click selects it. Once the block is selected its frame answers as on the page (hover tooltips, clicks, its own controls) until the selection moves away. For every frame, from one place in the preview. The owner chose this over a frame that never answers: "let's go with interactive once selected and i'll see how that feels"; it is kept easy to switch. [45]

- **BAR-3 (MUST): a table's scrollbar starts below its header row,** and nothing white shows beside the header. For every table the editor draws (the one `DataTable`), in each browser `verify` runs, and with an overlay scrollbar as well as one that takes room. The owner: "maybe the scrollbar should only extend to the bottom of the table tab/header?" [49]

- **TILE-1 (MUST): a gallery tile that has drawn its preview shows it at once when it scrolls back into view.** Today a tile lets its frame go when it leaves the screen and builds it again from nothing on return. Drawn previews are kept while near the screen and for the most recently seen tiles up to a limit the analysis sets from a measurement (the memory held at 12, 24 and 48 kept frames on the real fragments, and the time for a tile to show again, before and after). The first draw may take as long as it does now. The owner: "it makes sense to me that they might take a bit to render for the first time but it's odd that it happens every time the scroll out and then back into view". [50]

- **FILL-2 (MUST): on every form and details page the whole head stays and the fields scroll under it.** The back link, the heading, the status and the actions are one head that does not scroll, on an entry's form, a new entry, an asset's details and About this page, from the same place a list page gets FILL-1. The owner: "the heading \"edit question\" and the back button scroll up and out of view while the buttons/controls stay visible. i think the whole thing should be sticky". When the actions do not fit one row they wrap as BAR-1 has the page editor's do, and the main action is never left alone on a second row. Checked at 1024, 1280 and 1440. [52]

### 8.2 M64: the site against live: charts and what a route draws (LOAD, TOP)

From issue 47. The owner: "I think we should better match what the live site does, which i believe includes a skeleton element (possibly with a set aspect ratio) while the chart loads instead of this fallback image situation". Analysis first, written in PROGRESS before the build.

- **LOAD-1 (MUST): while a chart loads, its box shows a skeleton at the height the content gives,** or live's default heights where it gives none (400, 400 and 575 px), and the download image is not drawn in its place. Nothing moves when the chart arrives. For every kind of chart the site draws in a frame (Flourish, Datawrapper), from one place. This replaces the image's part in v7's CHART-3.
- **LOAD-2 (MUST): why charts are left undrawn is found and fixed.** The analysis counts, over the fidelity quick run's pages, on the site and in the editor's preview, how many charts do not draw within the wait, and names each cause (the wait too short for a page with many charts, a chart started while hidden, an error from Flourish, the preview). A chart that would draw on the live site draws here.
- **LOAD-3 (MUST): a chart that cannot be drawn says so, once.** Agreed by the owner ("both defaults sound good", 2026-12-02): the box keeps its height and shows one plain line ("This chart couldn't be loaded.") with a way to try again; the download image is not shown, so no title is there twice. The analysis says what live leaves on screen in the same case.
- **LOAD-4 (MUST): a reader without scripts still gets the chart's content.** Agreed by the owner with LOAD-3: the download image, and with no image the data table, inside `noscript`, so a reader with scripts never sees them. A search engine reads the same.
- **LOAD-5 (MUST): it is the same in the editor's preview** (SAME): the skeleton, then the chart; and the fidelity quick run's chart rows do not fall.

Also in M64, from issue 48 (the owner: "this page is completely missing a large banner that exists on the live site `/debate`"):

- **TOP-1 (MUST): a basic page draws its video banner from its own fields, as live's route does.** When the page's content format is the video detail page or it has a video address (and for the nested `videoBanner` field, if the export uses it), the banner is drawn above the blocks from the page's title, description, video, thumbnail, byline, episode number, trail and jump link. 12 of the 100 basic pages are missing it today. It is the same `VideoBanner` a block draws, and the page's hidden heading is not drawn beside it.
- **TOP-2 (MUST): every live route is gone through once for what it draws from a page's fields outside its blocks.** For each page type, the analysis lists what live's route puts above, around and below the blocks (a banner, a trail, a byline, a date, sources, a related list, structured data), and whether ours draws it; each one missing is built here where small, and otherwise listed for the owner with its count of pages. Read from the reference app only.
- **TOP-3 (MUST): the fidelity sample covers what a route draws, not only components.** It gains a page for each content format and each part TOP-2 finds, so a missing one shows as a fallen score. `/debate` is one of them. Each new page is asked of usafacts.org once and kept, as the rule is; the owner (2026-12-02): "yep fine to ask the live site for a few more pages". A few pages, one for each format or part, not a crawl.
- It holds in the editor's preview (SAME), where the banner's fields are edited in the Page tab.

### 8.3 M65: pages that are only code (ROUTE)

From issue 46. The owner: "they should just be in code and not show up as page types in t editor, since there's nothing for a non-engineer user to edit", and, of the two ways put to them, "yeah let's do B". Analysis first, written in PROGRESS before the build: what assumes a page is an entry today, and the answer chosen for each. A requirement that cannot be met as written is put to the owner.

- **ROUTE-1 (MUST): a site can declare a page in code.** An address or address pattern, the queries it reads (with the address's parameters, as a page type's queries read them), its title and SEO values, and the component that draws it. It has no entry and no page type. It is drawn inside the site's layout regions like any page, cached like any page, and drawn again when what its queries read changes.
- **ROUTE-2 (MUST): everything that assumes a page is an entry has an answer, written down.** At least: which wins when a code page's address and an entry's address meet, and where that is refused (when the site starts, and when a person saves a page or a redirect onto a code page's address, with a message that says why); the sitemap; a redirect whose target or source is a code page; a link field's "a page on this site"; the "not found" page; the draft link and View draft, which a code page doesn't have.
- **ROUTE-3 (MUST): in usafacts the search page and the topic listings are code pages.** The two page types (`search-page`, `category-index-page`), their ten entries and the `site-pages` script's part in them are gone. A topic listing exists for each category with an address without anything being made per category. Their titles and SEO values are as they were. They draw as before: the fidelity quick run's rows for `/search` and the listings do not fall, and its sample names them without a type.
- **ROUTE-4 (MUST): a code page is nowhere in the editor.** Not in the navigation, All pages or its type filter, "New page", a picker, the command palette or a list's counts. The regions around it are still edited from Layout. Tag index pages stay a page type: they are a Builder model with content.
- **ROUTE-5 (MUST): the reference app has a code page,** so the feature is tested in `verify` and shown in the gallery's notes, not only used by one site.
- **ROUTE-6 (MUST): taking the two types out loses nothing and leaves nothing.** Nothing refers to their ten entries today (checked 2026-12-02). Their rows and tables go by the same path a removed type's do; a re-import of cms_usafacts, if that is the path, is run by the spec's owner as before.

To settle in the analysis, with the default: a link field offers code pages by their declared label (default: yes, as "a page on this site" would otherwise lose `/search`); whether the page editor's preview of another page can lead to a code page (default: links to it work as any link does in the preview).

Also in M65, from issue 51 (the owner: "Could we make it possible for data model columns to be marked as non-user-editable in code?"):

- **LOCK-1 (MUST): a field can be marked in code as set once.** A person gives it when making the entry, and after the entry is made it cannot be changed: a form, the inspector, a bulk action and "Duplicate" give no way to, and it reads as fixed, not as a disabled control someone might expect to unlock. The owner: "I think it should be possible to set the initial id when creating a new entry, then it just can't be edited later." It is shown wherever the field is shown, and read, searched, sorted and filtered as any field. The server refuses a change to it that comes from the editor, so the rule does not rest on the form. The import and the site's own code write it as before. Why it matters here, from the owner: these entries "were all created programmatically and needed to maintain the ids effectively as external foreign keys to a different database".
- **LOCK-2 (MUST): a field can also be marked as never a person's,** for a value the system makes: not asked for when making an entry, and fixed after. Usafacts marks the three Pyrite id fields (agency, source, dataset) as set once, and a category's generated filter slugs as never a person's; the agency's label becomes "Pyrite ID". The analysis goes through the schema and Builder's model definitions in the export for any other field Builder marks or describes as not to be edited, and lists what it finds with the marking it would take.
- **LOCK-3 (MUST): the edges of "set once" are settled and written down.** Defaults: the value is fixed from the entry's first save, draft or not, so a mistyped id is put right by deleting the entry and making it again, and the New form says so beside the field; "Duplicate" opens the copy with the field empty and asked for, since two entries must not share an outside id; a required set-once field is required on the New form as any required field is. Each default is listed for the owner.
