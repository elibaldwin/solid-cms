# Editor issues from the owner's review

Recorded as reported, in the owner's words, on 2026-11-27 against `74a8354`. The causes and the planned work are in `docs/PLAN-v10.md` (2026-12-01); the notes below are as first written.

Screenshots are kept outside git in `apps/usafacts/.data/review/`.

## 1. Pages list: updated date by default, and a sort control on columns

Where: `/admin`, the Pages list's column header row (Title/Name, Address, Type, Status). Screenshot: `01-pages-columns.webp`.

> i want to update the pages columns to include updated date by default. I also want columns to have a sort direction control, so that we can sort by more than just A-Z alphabetical by title

## 2. The "Page" page type should not be imported

Where: `/admin`, Pages list filtered to type "Page": one row, "Builder + Next.js Demo Page" at `/page/c2f037f47ac04a0895565137a2c93ddd`, Published. Screenshot: `02-page-type.webp`.

> this "page" page type should not be included in the data import

## 3. A filter with one value should not say "any of"

Where: `/admin`, Pages list filtered to type "Basic page"; the filter chip reads "Page type is any of Basic page". Screenshot: `03-filter-any-of.webp`.

> for filters that only have a single entry, we don't need it to say "any of" - it could just say in this example "page type is Basic Page". then if you added another page type to the filter it could be "page type is any of: Basic page, Article page" for example

## 4. The Add filter menu, and the filter flow as a whole, need a rework

Where: `/admin`, Pages list, the "Add filter" popover (`div.cms-popover` holding `.cms-filter-columns`). It lists Title/Name, Address, SEO title, SEO description, Canonical address, Hide from search engines, Status, Last changed, Published on, Page type, then, only after scrolling, Uses, Used by, Uses something that uses, and the button "A group of conditions where any may match". Screenshot: `04-add-filter-menu.png`.

> this add filter menu needs work.
>
> * it's not obvious that it's possible to scroll to view more options. this should either be indicated or the menu should just be allowed to grow longer to fit all the options without scrolling
> * the "a group of conditions where any may match" button at the bottom is confusing. why is it a button here? how am I supposed to guess what it will do?
>
> taking a step back, I think the whole filter flow needs a rework.
>
> one idea I have: the only button to start is "add filter". this adds a new filter item and lets it be configured in place. Once multiple filters have been added, then an option could appear to use "any of" vs "all of". Maybe at the top level it also makes sense to have "add filter group" which has its own "any of" / "all of" selector.
>
> Another issue: I think page types should be handled separately from other filters. The reason for this is that some page types have fields that one might want to use specifically as a filter. On an answer page, I want to be able to filter by its Geo Location or Question field. I might be able to do that right now via the "uses" filter, but that's not as intuitive. When I've selected a certain page type, I'd also be able to select from its unique fields in "columns" so that they can be displayed in the list view.
>
> And that gets me to "uses" - this should instead just be "References". Also, "uses something that uses" is really weird wording. why is that option even here? it's hard to conceive of what it means. Also, the picker for the current "uses" filter is too small to be usable and definitely needs to be fleshed out more. To select possible references I need to have more options to narrow down choices by selecting a specific page type / data model and having more space to see possible options

The separate points in it, for going through later:

- 4a. The menu scrolls with nothing showing that it does; show it, or let the menu grow to fit.
- 4b. "A group of conditions where any may match" is unclear as a button.
- 4c. Rework the flow: one "Add filter" that adds a filter configured in place; "any of" / "all of" appears once there are several; perhaps "Add filter group" at the top level with its own selector.
- 4d. Page type handled apart from other filters; choosing a type offers that type's own fields as filters (an answer page's Geo location or Question) and as columns.
- 4e. "Uses" renamed "References".
- 4f. "Uses something that uses": odd wording, and why is it offered at all.
- 4g. The picker for the "Uses" filter is too small; it needs narrowing by page type or data model, and more room for the options.

## 5. Two different multi-select widgets

Where: `/admin`, Pages list. The "Page type" filter's popover is a list of checkboxes with an Apply button; the "Columns" menu is a menu with tick marks and no Apply. Screenshots: `05a-page-type-checkboxes.png`, `05b-columns-menu.png`.

> UI inconsistency with different multi-select widgets. these should ideally be shared/reused and be consistent with the rest of the editor design system

Not from the owner, seen in the first screenshot: the page type list reads "Explanser page", which looks like a misspelling of "Explainer page".

## 6. Choose how many items a list shows per page

Where: a data list (the screenshot is the Agencies list, "1–10 of 70", "Page 1 of 7"), the pager under the table (`div.cms-pager`). Screenshot: `06-pager.png`.

> it should be possible to change the number of items displayed per page

## 7. Breadcrumb's "Separator type" is free text; check field types against Builder's

Where: the page editor's inspector, a Breadcrumb block's fields (Hide current page, Separator type, Breadcrumb pages). "Separator type" is a plain text input holding "dot" (`div.cms-field.cms-field-text`). Screenshot: `07-separator-type.png`.

> is this supposed to be a free text entry? it seems like it should be an enum. check against the imported field type from builder and make sure that we're getting the mapping of field types / options correct across different component inputs

To do when this is gone through (not done now, at the owner's word): compare this field with Builder's input type for it, then check the mapping of input types and options across the other components' inputs.

## 8. Version history: empty, and a drawer where a table would do

Where: an entry's details form (the page behind has Discard draft and Publish), the "Version history" drawer (`dialog.cms-dialog.cms-drawer`). It shows only "Not published yet." The entry was the one in issue 9, `/admin/content/basic-page/7928e96acdd64f56bf50028cb4a17892`, whose status reads "Published · unpublished changes", so an empty history is wrong for it. Screenshot: `08-version-history.png`.

> is this version history view broken? I think the ui here is also kind of weird. Why is this a modal? couldn't version history be a table in the details view?
>
> I would always expect there to be at least one entry in the version history (the current version)

Added later by the owner:

> Issue 8 appears to apply to ever page, btw - I've navigated to a few different version history views and all of them are blank and say "Not published yet", except for one where I explicitly published a couple different changes; then the current version appeared in the version history as the only version

So two things to look at: every page that has not been published by hand shows an empty history, and the one page published several times by hand shows only its current version, not each one.

## 9. A page's details form: no way back to the page editor, and its navigation feels unplanned

Where: `/admin/content/basic-page/7928e96acdd64f56bf50028cb4a17892`, "Edit basic page" for "Official information about USAFacts" (Published · unpublished changes). The back link at the top left reads "← Basic page" and goes to `/admin/content/basic-page`. Screenshot: `09-edit-basic-page.png`.

> it's unclear how to get back to the page editor from this screen. I can do so with the browser back button, but the "basic page" button with the back arrow at the top left takes me back to http://localhost:4600/admin/content/basic-page, which is a table view of just basic pages that's different from the normal "pages" menu where all page types can be viewed.
>
> Earlier I mentioned related to filters that it might make sense to just have separate views for different page types and I guess they do already exist? there's just no way to get to them directly from the sidebar which is weird.
>
> Generally I think the "Edit basic page" page (e.g. http://localhost:4600/admin/content/basic-page/7928e96acdd64f56bf50028cb4a17892) feels odd. I guess it's just the same kind of view you get for editing a data model that doesn't need visual block editing, but all of the navigation to/from and usability doesn't feel well thought-out

The separate points in it:

- 9a. No clear way from a page's details form back to its page editor.
- 9b. The back link leads to a list of basic pages only, not the Pages list.
- 9c. Lists per page type exist (`/admin/content/<type>`) but the sidebar has no way to them. Ties to 4d.
- 9d. The details form for a page as a whole: how you get to and from it, and how it is to use.

The owner confirmed that issue 8's drawer was opened on this same page:

> yeah it was the same page. that's why I thought it was weird that there was nothing in the version history and it said "not published yet".

## 10. "Where used" should read "Referenced by"

Where: a data entry's details form (an agency's, going by the field above it), the "Where used" card listing "Datasets (10)" and "Sources (4)" (`section.cms-card[aria-labelledby="cms-where-used"]`). Ties to 4e. Screenshot: `10-where-used.png`.

> The other thing I wanted to note here was that "Where used" should also be changed to "Referenced by" similar to my feedback for filter naming

## 11. Resize columns by dragging, and reorder them

Where: `/admin`, Pages list; the owner marked the edge between the Title/Name and Address column headers. Meant for every list, of any page type or data model. Ties to 1 (the header row) and 5 (the Columns menu). Screenshot: `11-column-resize.webp`.

> I'd expect to be able to drag/resize columns in the table view for any page type / data model. I'd also expect when selecting columns for visibility to be able to edit the order in which columns appear in the table

## 12. The way to the diff view is hidden in the status badge

Where: wherever the "Published · unpublished changes" badge appears (the details form's badge is `button.cms-status-button`, seen in issue 9's screenshot). No screenshot.

> Needing to click on the "Published - unpublished changes" badge in order to view the diff is not super intuitive. I think there needs to be clearer / more explicit way to reach the diff view

## 13. The badge says "unpublished changes" when the draft equals what is published

Where: the page editor for "Official information about USAFacts" (`/ai-info-page`). The diff dialog says "No changes. The draft is the same as what is published." while the top bar's badge still reads "Published · unpublished changes" and Publish is offered. Screenshots: `13a-diff-no-changes.webp`, `13b-badge-still-unpublished.webp`.

> In this case I've returned the page to the identical state as the current published version (so that the diff shows now changes), but the badge still shows unpublished changes. I think we should be able to detect when there is no diff and show in the badge that there aren't any changes to publish

The page holds edits the owner made by hand during the review (a "foo" bullet under Basics). The owner's word on those: "For this project I always consider any changes I make to pages transient; totally fine if they get overwritten in the future".

## 14. Site header and Site footer should not be in the Insert panel

Where: the page editor's Insert tab, the "Site" group (2): "Site header", "Site footer" (`div.cms-insert-group[aria-label="Site"]`). The groups around it in the screenshot: Builder (18), Not registered (5), Fragments (66). Screenshot: `14-insert-site-group.png`.

> site header/footer should not be included in the "insert" menu

## 15. The Insert panel's "Not registered" group

Where: the page editor's Insert tab, the "Not registered" group (5): Brand refresh wrapper, Chart card, Counter, Divider block, Linked tiles section (`div.cms-insert-group[aria-label="Not registered"]`). Ties to 14. Screenshot: `15-insert-not-registered.png`.

> does "not registered" mean that they weren't registered as insertable components in builder? if so then they shouldn't be listed here either

The question is not answered yet: what puts a component in this group has to be read from the app's Insert configuration. Not from the owner, seen in the screenshot: there is also a "Hidden in Builder" group (4), which the same reasoning may cover.

Added by the owner, widening it:

> yeah maybe more broadly the issue here is that I expect only the components that currently show up as options in Builder for the live site to be displayed in this menu, and there seem to be a lot (and even whole groups) that are in that category here

So the rule wanted: the Insert panel offers only what Builder's insert menu offers for the live site today. Groups 14 and 15 name, and "Hidden in Builder", are the cases seen so far; the whole panel is to be compared with Builder's menu.

A further case from the owner, the "Builder" group (18): Raw HTML, Builder:mutation, Builder:raw text, Builder:state provider, Core:button, Core:fragment, Core:router, Form:form, Form:input, Form:label, Form:select, Form:submit button, Form:text area, Dynamic Container, Raw:img, Slot, Video, Missing symbol. Screenshot: `15b-insert-builder-group.png`.

> yeah for example a lot of these I think shouldn't be included. Raw HTML is used and should be available but most of the others should not.

## 16. The Style tab's breakpoint should start at "Base · every width"

Where: the page editor's Style tab, the Breakpoint select (`div.cms-style-scope-row`). It shows "2xl · 1560px and up" and "Changes apply from 1560px up." with the canvas at Desktop, 1560 wide. Options: Base · every width, md · 768px and up, lg · 1025px and up, xl · 1280px and up, 2xl · 1560px and up. Screenshot: `16-style-breakpoint.png`.

> This breakpoint selector should probably default to "base - every width" instead of the largest breakpoint

## 17. A "View all styles" button on the Style tab

Where: the page editor's Style tab, for a selected block. A request for something new, not a fault. No screenshot.

> For debugging purposes, I think it would be good if the style tab for a component had a "view all styles" button somewhere which opened up a modal that contained all of the registered style settings/overrides for all breakpoints. The easiest way to display this might just be as CSS

## 18. "Use title for SEO" should not be its own top bar button

Where: the page editor's top bar, the "Use title for SEO" button between redo and "View draft" (`header.cms-topbar > div.cms-topbar-end`). Screenshot: `18-use-title-for-seo.png`.

> I don't think "use title for SEO" deserves its own button in the UI. it's also unclear to me what happens when I click it

## 19. A page's "State" field: what is it, and can the import drop it

Where: the page editor's inspector, a page's own fields, inside a field group: a JSON text area labelled "State" above "Tags" (`div.cms-field.cms-field-json`). It holds `{ "location": { "path": "", "query": {} …`. Screenshot: `19-state-field.png`.

> what is this "state" field? is this some carryover from the builder export? I don't think it needs to be here, and possibly can be thrown out during the export on all page types

The question is not answered yet. To do when this is gone through: find where the field comes from in the export, whether any page reads it, and whether the import can discard it for every page type.

## 20. A page's Path field should sit next to its Title

Where: the page editor's inspector, a page's own fields: "Path" (required, `/ai-info-page`) comes far down, after an image's alt text and just before the "Legacy" group. Screenshot: `20-path-field.png`.

> this path field should probably be up next to the title field

Not from the owner, seen in the screenshot: a "Legacy" group follows, starting with "Inputs"; issue 19's "State" field may belong to it.

## 21. "Other addresses": what is it for, and remove it if unused

Where: the page editor's Page tab, the "Other addresses" section under Structured data (`section.cms-section`). It reads "No other address leads to this page." with an "Add an address" button. Screenshot: `21-other-addresses.png`.

> what's "other addresses" for? is it used anywhere? if not, I'd remove it; this functionality can always be added with redirects

The question is not answered yet. To do when this is gone through: say what the section does, how it differs from Redirects, and whether any imported page has an entry in it.

## 22. A page's whole "Legacy" group may not be needed

Where: the page editor's Page tab, the "Legacy" field group (`fieldset.cms-field-group`) between Path and "Search engines": Inputs (JSON), State (JSON, ending `"deviceSize": "large"`), Tags (JSON), Theme id (a checkbox), Url (`/ai-info-page`, the same value as Path). Widens 19 (State); noted under 20. Screenshot: `22-legacy-group.png`.

> maybe more broadly, I'm not sure if we need this whole "legacy" section (similar to issue 20 from above)

To do when this is gone through: for each of the five fields, where it comes from in the export, whether any page reads it, and whether the import can discard it.

## 23. The answer page picker on the Answer Card feels unfinished

Where: the page editor's inspector, an Answer Card block's answer page reference, after "Change…" (`div.cms-ref-search`): a search box "Search answer page", a switch "As cards" / "As a list", and a frame (`iframe.cms-ref-cards`, `/admin/preview`) drawing "Results for Answer page" with one tall card cut off, all inside the 321 px wide inspector. Ties to 4g (the filter's reference picker is too small as well). Screenshot: `23-answer-page-picker.png`.

> this "search answer page" menu for the answer card reference feels very unfinished. presumably this was based on what exists in cms-application-plugin, but it needs more work. probably a full modal dialog with more screen space would be more appropriate, and the card rendering inside it is broken

Not from the owner, seen in the element's markup: in the list view each result's second line carries raw markup as text, `<span id='page-selector'>Elkhart County, IN</span>`.

## 24. Audit every "Legacy" section, on pages and on components

Where: the page editor's inspector, a block's Content fields (probably the Answer Card of issue 23; the field above is Variant, "large"): a "Legacy" group holding one JSON field also named "Legacy", with `{ "isInCarousel": false }` (`fieldset.cms-field-group`, field path `legacy`), then the "HTML" group. Takes in 19 and 22. Screenshot: `24-block-legacy.png`.

> i'm realizing we clearly need to do a full audit of "legacy" sections both in page and component configuration because again we have odd stuff going on here

To do when this is gone through: list every model and component with a Legacy group or field, what each holds across the imported content, whether anything reads it, and which can be discarded by the import.

## 25. Choose how many assets show per page

Where: the Assets library, the pager under the grid ("1–24 of 3061", `div.cms-asset-main > div.cms-pager`). The same wish as 6, for assets. Screenshot: `25-asset-pager.png`.

> similar to with data models, I think there should be an option to change how many assets are displayed per page

## 26. The asset grid leaves a part-filled last row

Where: the Assets library's grid (`ul.cms-asset-grid`): 24 assets a page drawn 7 to a row at this width, so three full rows and a last row of 3. Ties to 25. Screenshot: `26-asset-grid-hanging-row.png`.

> it also feels a bit odd that the assets don't fill up the available rows. It makes sense that this needs to respond to page size and there could be different numbers of columns, but by default it would be nice if there wasn't a hanging row with less items

## 27. The asset folder tree needs polishing

Where: the Assets library's folder tree on the left (`aside.cms-asset-folders`, `ul.cms-folder-tree`), with "Article Share Images" (140) open and its child folders listed. Screenshot: `27-folder-tree.png`. Screen recording: `27-folder-tree-navigation.mov` (the owner's file is `~/Desktop/screenshots/Screen Recording 2026-11-27 at 3.14.18 PM.mov`); it has not been watched yet.

> the folder tree needs some work and polishing.
>
> * when enough items are visible to overflow, the cutoff doesn't make use of all available screen height.
> * also, the header with "Folders" and the new folder / hide folder buttons is part of the scrollable area and so disappears when scrolling down
> * there's some weird behavior with how expanded folders in the sidebar act when navigating. as you can see in the attached screen recording, when you expand a folder and then click on a child folder, that folder gets opened but then the expanded folder in the sidebar closes. Then, when clicking "all assets", the folder you previously expanded is open again. It feels like the state management for the sidebar when navigating between folders has some bugs

The separate points in it:

- 27a. When the tree overflows, it is cut off short of the screen's full height.
- 27b. The "Folders" header and its new folder / hide folders buttons scroll away with the tree.
- 27c. Opening a child folder closes its expanded parent in the tree; clicking "All assets" opens that parent again.

Not from the owner, seen in the screenshot: with that folder chosen the main area shows folder tiles and "0 of 0", and the tree's counts are clipped at the right edge (the scrollbar covers them).

## 28. Selecting an asset shifts the layout; the selection bar only offers Move

Where: the Assets library, "All assets". Ticking one asset inserts a bar ("1 selected", "Move to folder…", "Clear selection") between the tools row and the folder tiles, pushing the tiles and the grid down. Screenshots: `28a-assets-before-select.webp`, `28b-assets-after-select.webp`.

> selecting an asset causes layout shift. ideally the UI could handle this without shifting all the items downwards.
>
> Also, for multi-select I think we should handle more than just moving items - other actions like delete could be included as well

The separate points in it:

- 28a. The selection bar should appear without moving the items down.
- 28b. More actions on a selection than moving, delete among them.

## 29. "New folder in it…" is awkward wording

Where: the Assets library, a folder's menu beside its name in the trail (here "Viz Lab"): New folder in it…, Rename…, Move…, Remove… (`div.cms-menu`, labelled "What to do with “Viz Lab”"). Screenshot: `29-folder-menu.png`.

> "new folder in it" is very awkward. maybe just "new folder" or "create child folder"

Added by the owner:

> also the new folder button might not need to be hidden in this menu, it could just be a button next to the breadcrumbs

## 30. Asset list view: broken thumbnails, and the headings scroll away

Where: `/admin/assets?folder=Viz+Lab&layout=list`, the Assets library in list layout (`div.cms-asset-main`). Every row's thumbnail is the browser's broken-image mark. Scrolled down, the trail, search and tools, the selection bar and the table's column headings have all gone out of view. Ties to 27b (the folder tree's header scrolls away too). Screenshots: `30a-asset-list.png`, `30b-asset-list-scrolled.png`, `30c-asset-list-top.png`.

> two issues with list view for assets: thumbnails are broken, and when scrolling down in the list heading and other elements scroll out of view along with the list

The separate points in it:

- 30a. Thumbnails in the list layout do not load.
- 30b. The headings and tools scroll out of view with the list.

Not from the owner, seen in the screenshots: the bar reads "1 selected" while no row in view is ticked; long names are cut mid-letter with no ellipsis; a stray dot shows under some names.

Added by the owner:

> also I'd think this list view should reuse the same table component as is used for other data models, pages, etc, with the option to sort by clicking column headers and resize columns horizontally as I noted in a previous issue

- 30c. The asset list should be the same table the other lists use, with the sorting of 1 and the column resizing of 11.

## 31. The Redirects table should be as wide as the Pages table

Where: `/admin/redirects`: the table (From, To, Added by, Edit, Remove) sits in a narrow centred column, so the From and To addresses are cut short. Screenshot: `31-redirects-width.png`.

> the redirects page could benefit from the same wider table layout as page tables

Added by the owner:

> also redirects currently don't have any pagination, which feels inconsistent

- 31a. The table as wide as the Pages table.
- 31b. Pages of results like the other lists (ties to 6).

## 32. Think about a better Fragments section, perhaps with previews

Where: the Fragments list (`/admin/content/fragment`): a table of Name and Status, 66 fragments, 10 a page. A wish to explore and prototype, not a fault. Screenshot: `32-fragments-list.png`.

> i'm not sure exactly what the answer is here but I'd like to think about a better version of the fragments section of the editor. possibly something with preview images/thumbnails to browse through. just seeing them listed by name doesn't feel like quite enough. some versions of this could get overcomplicated, but it would be interesting to at least prototype what a better ux here would look like

## 33. The fragment editor: the "Parameter" checkbox, and previewing a fragment with no page around it

Where: the fragment editor, here the fragment "CC voter fraud" (Group > Rich text, Video; used on 3 pages), the Video block's Content fields. Under every field sits a checkbox "Parameter, so each use can set its own value" (`label.cms-checkbox.cms-param-toggle`); the owner marked the run where it alternates with the block's own checkboxes (Play on the page, Autoplay Video, Start Muted). The canvas draws the fragment's name as a large heading above it. Screenshots: `33a-parameter-checkbox.png`, `33b-fragment-editor.webp`.

> previously when I reviewed copy for various editor labels, i don't think I really understood what this was for. It needs a rework. Maybe the checkbox could be "Fragment passthrough parameter" or something similar. in areas where it shows up next to other checkboxes the ui gets confusing. Could be worth brainstorming a bit here on what a better UX could look like
>
> Broader feedback on the fragment editor: the preview having a built in header for the fragment title is a bit awkward. I think inevitably it's going to be awkward to edit a fragment absent a page surrounding it.
>
> One option I can imagine is having a few sample made-up page templates (including header/footer chrome and some skeleton elements) to show the fragment rendering in different scenarios. This is the kind of thing that might vary on different site types or use cases so the cms would need to allow flexibility for implementation. But for the usafacts example, I could imagine different fragment preview scenarios for card-shaped elements, full-width elements, banner elements, etc. Then also having a fragment preview where it's only the fragment (no header/title, no surrounding spacing/preview) in a resizable box to represent its parent element (possibly with separate toggles for breakpoint styling since the parent element might not match the breakpoint sizes of the overall page)

The separate points in it:

- 33a. The "Parameter" checkbox: reword it (perhaps "Fragment passthrough parameter") and rethink it, since beside a block's own checkboxes it confuses. To brainstorm.
- 33b. The fragment's name drawn as a heading in the canvas is awkward.
- 33c. An idea: sample page templates, set by the site, to preview a fragment in (for USAFacts: card-shaped, full-width, banner), with header and footer and skeleton content.
- 33d. An idea: a preview of the fragment alone, no heading or spacing, in a resizable box standing for its parent, perhaps with its own breakpoint toggles.

A note made here earlier said the checkbox overlaps the line above it. Checked in the running editor on 2026-12-01: it does not (every toggle sits 8 px below its field); the red rectangle's edges crossed the text in the screenshot.

---

# Second round, noticed while v10 was being built

From 2026-12-02, against the build as it stood during M61. The owner: "these don't need to be tackled immediately but maybe can be tacked on after m61". Recorded as reported; nothing looked into.

## 34. The page editor's top bar overlaps itself in narrower windows

Where: the page editor's top bar (`header.cms-topbar`, 1219 px wide here), on a page with a long title and unpublished changes. The centre group (device buttons, "Desktop", undo and redo, the colour-scheme buttons) and the end group ("About this page", View draft, More, Review changes, Publish) run into each other: the scheme buttons, undo and redo and "About this page" are drawn on top of one another. Screenshot: `34-topbar-overlap.png`.

> on narrower screen widths (especially on pages with long titles and when there are unpublished changes) the controls in the editor header start to overlap

Added by the owner:

> For the top bar item, I think there should be some consideration into whether the various controls and labels can be re-organized. For example it might be worth splitting onto two rows and narrower screen sizes to fit everything in without hiding too many details. The important thing is that things don't end up looking super broken when the screen gets narrower

## 35. A rich text's word notes disappear while it is being edited

Where: the page editor's canvas, an article's Rich text block. At rest a noted phrase is underlined with a small superscript mark (`label.cms-annotation` holding `span.cms-annotation-text` and `button.cms-annotation-open`). Clicking into the text to edit it in place swaps in the editor (`div.tiptap.cms-rich-text.ProseMirror`), whose paragraphs are plain text: the underline and the mark go, and the lines after them reflow. Screenshots: `35a-annotation-shown.png`, `35b-annotation-gone-while-editing.png`.

> when clicking into a rich text field to edit, the little text annotation superscript and underline disappear. I'm curious how hard it would be to keep those notes/annotations rendering while the rich text editor is open? If it's too difficult to work that in with the rich text inline editor i'd understand, but it causes some layout shift that I'd like to avoid if possible

The question is not answered yet. From the markup alone, not checked in the code: the notes are a field of their own beside the text ("Notes on words" in the inspector), matched to the words when the page is drawn, so the editor's document does not hold them. To find out when this is gone through: whether the editor can draw the same underline and mark over the matching words as a decoration, without putting anything into the stored text.

## 36. A chosen reference's "Open" icon: off centre, and it suggests a new tab

Where: the page editor's inspector, a chosen reference (here an article's Primary category, "Environment"): `li.cms-ref-item`, whose "Open Environment" link (`a.cms-icon-button`, the box-with-arrow icon) sits higher than the Remove × beside it. It leads to `/admin/content/category/<id>` in the same tab. This row is M59's (CHOOSE-1). Screenshot: `36-ref-item-open-icon.png`.

> the link icon in this ref-item component is not centered. also imo uses of this link icon imply opening in a new tab to me, which this one does not

The separate points in it:

- 36a. The icon is not centred in its row.
- 36b. A box-with-arrow icon reads as "opens in a new tab", and this opens in the same one. Decided by the owner: it opens in a new tab, and the icon stays.
- 36c. The icon's stroke looks thinner than the editor's other icons.

Added by the owner:

> I think opening in a new tab would be appropriate here, the icon can stay. I will say that this particular icon feels like it has kind of a thin stroke width compared to other icons used in the editor, as a design nit

Not from the owner, seen in the markup: this icon carries `data-size="sm"` where the Remove × beside it does not, which may be why it looks thinner and sits differently.

## 37. In the entry picker only the name is clickable

Where: the entry picker dialog (M59's CHOOSE-1), here choosing a category: each row's name is a button (`button.cms-table-primary` inside `span.cms-pick`), with its address under it as plain text; the rest of the row does nothing. Screenshot: `37-picker-row-click.png`.

> it's a bit odd to me that in the reference selection dialog only the name text for the reference is clickable. I'd kind of expect the whole row to be clickable, or for there to be an explicit button in each row used to choose an item

Two ways the owner names: the whole row chooses, or each row has its own button to choose. Not decided between them.

## 38. "Keep exploring" cards have no icon or thumbnail

Where: the site, not the editor: the "Keep exploring" section at the foot of a page (`section.uf-related > ul.uf-cards`). Each card's thumbnail (`span.uf-card-thumb`) holds the fallback, the word "USAFacts" (`span.uf-card-mark`), in place of an icon or image. Seen on cards for answer pages ("How much oil does … produce?", "What countries produce the most oil?"). Screenshot: `38-keep-exploring-thumbs.png`.

> most (all?) keep exploring cards still have no icon / thumbnail. I thought that pretty much every article / answer page had at least some icon associated with it that could render here, these usafacts fallback don't look great. I know we don't try to match entries in this section identically against the live site since the related pages / search functionality works differently, but I think the data should be available to render better thumbnails / icons here

To find out when this is gone through: which field on each page type holds the image or icon the live cards draw (an article's card image, an answer page's icon, a category's), how many pages have one, why the card here does not read it, and how many cards would still fall back once it does.

## 39. Going back to the page editor rebuilds it from nothing

Where: the page editor, after "About this page" and the browser's Back. A question and a wish, not a fault. No screenshot.

> I'd be curious to know what the lift would look like to have browser back/forward navigation work a bit more cleanly. For example, if I hit "about this page" to go to details for a page and then hit the back button, the editor page needs to reload everything on the page afresh, with loading skeletons and a bit of delay. It would be cool if the previous page state was preserved in a way that navigating back went right back to the same state that I came from, with the same scroll position, selected component, etc. I realize this might be difficult and involve some kind of client navigation feature that hasn't been broached yet, so just curious to know whether there's some established way to do this that would be viable

What a first look at the code shows (2026-12-02; `packages/editor/src/shell/router.ts`, `Editor.tsx`):

- The admin already navigates in the client: its own small router uses the browser's history (pushState and popstate). So this is not a missing navigation feature.
- Every screen is drawn under one keyed switch (`<Show when={key()} keyed>` in `Editor.tsx`, the key being the whole route). Any change of route therefore throws the current screen away and builds the next from scratch: the page editor's data is fetched again, its canvas frame loads again, and its selection, scroll and undo history are gone.
- The browser's own back-forward cache does not apply, since no page is being loaded.
- One place already does what the owner asks: editing a fragment in place opens over the page editor, "which stays mounted with its selection, scroll and history" (the comment in `PageEditor.tsx`).

Three established ways, smallest first:

- **a. About opens over the editor.** The address still changes and Back still closes it, but the editor underneath is never taken down, so it is exactly as it was left. The codebase's own pattern for fragments. Small to medium. Covers About and nothing else.
- **b. The last page editor is kept alive, hidden, when leaving it for any screen,** and shown again if Back returns to it. Covers going to a list or another entry and back. Medium; it holds the canvas in memory and needs a rule for when what it shows has gone stale.
- **c. The view is saved and restored.** The selected block, scroll position, open tab and canvas width are kept with the history entry, and the page's data is cached, so a return paints at once and then puts the view back. The canvas frame still loads again, so it is quick, not instant. Medium. Lists already return to their view this way (URL-4).

Decided by the owner (2026-12-02): "ok, let's try out B". The last page editor is kept alive when leaving it, and shown again as it was on Back.

All of the second round, 34 to 39, is queued as v10's M62: "can you queue all of these issues up to be analyzed more and implemented as new requirements after the current work finishes?". The drafted requirements are in `docs/PLAN-v10.md` section 7, to move into the spec once M61 is verified.

# Third round (from 2026-12-02, after v10's end)

Noted by the owner while looking around after M62. Recorded, not yet specified or built.

## 40. The Fragments gallery scrolls its heading and tools away, and its pager isn't kept in view

Where: Fragments, shown as a gallery (M61's prototype, issue 32): `main.cms-main > div.cms-page[data-list]`. Screenshot: `40-fragments-gallery-scroll.png`.

> the fragments gallery scrolls the heading/search/filters controls out of view when scrolling down. also seems like the paging bar at the bottom should stay visible while scrolling the gallery similar to how it works on list pages

The two points in it:

- 40a. The heading, search, filters and the table/gallery switch scroll out of view with the tiles.
- 40b. The pager should stay at the bottom while the tiles scroll, as it does on a list.

The cause, read from the styles and not yet tried: a list page is a column as tall as the window in which only the table (`.cms-table-wrap`) and the asset browser are allowed to shrink and scroll inside themselves (`editor.css`, TABLE-2). The gallery (`.cms-gallery-wrap`) has no such rule, so it takes its whole height and the page scrolls instead, taking the heading, the tools and the pager with it. The same rule the asset browser has, with the pager kept outside the scrolling tiles, would give both points. The pager is drawn inside the gallery's wrapper today (`FragmentGallery.tsx`, its `footer`), after the tiles. Each tile's preview loads only while on screen; that watch is against the window, which still holds when the tiles scroll in an area of their own.

## 41. In the asset grid the "Rows per page" control shows nothing chosen

Where: Assets, shown as a grid: `div.cms-asset-main > div.cms-pager > label.cms-pager-size`. The control is empty until opened; its choices are 25, 50, 100 and 200. Screenshot: `41-assets-rows-per-page-blank.png`.

> the rows per page dropdown seems kind of broken in the assets gallery view? possibly related to the fact that now the number shown is partially based on screen width and how many fit in a row?

The owner's guess is right, read from the code and not tried. The grid shows whole rows (TABLE-8): the size a person chose is rounded to the nearest full rows at the columns the window gives (`pageSize()` in `AssetBrowser.tsx`), so 25 becomes 24 or 28 and so on. That rounded number is what the pager is handed as its size (`<Pager size={pageSize()} …>`), and since it is none of the four choices the control has nothing to show as chosen. The list layout hands it the chosen size and is fine.

To settle when this is specified: the control should show the size the person chose (25) while the count beside it keeps the real numbers ("1–24 of 1,912"); and whether "Rows per page" is the right label over a grid, where a row is several assets ("Per page", or "About 25 per page").

Decided by the owner (2026-12-02):

> yeah i think "per page" would be better for the grid, and i think it should show how many are actually displaying instead of needing it to be a round number. maybe even depending on the number showing per row the dropdown could hold other options that are multiples of that number that are closest to 25, 50, 100?

So, over the grid:

- The label is "Per page".
- The control shows the number really shown on a page, not a round one.
- Its choices are the whole-row counts nearest each list size at the columns the window gives: with 7 across, 28, 49 and 98 in place of 25, 50 and 100.

Agreed by the owner ("sounds good", 2026-12-02), as put to them: 200 is offered the same way (the owner named three sizes; the list has four); what is remembered is the list size a choice stands for (25, 50, 100 or 200), so the choice carries over to the list layout and to another window width, where it shows as that width's nearest whole rows; and two list sizes that come to the same count at very many columns are offered once.

## 42. Cards still show the fallback mark in many places

Where: a list of pages with pictures (here a tag index list's `span.uf-page-item-media` in the page editor's preview). Screenshot: `42-index-list-fallback-thumbnails.png`.

> in a lot of places i'm still just seeing the fallback thumbnails. how many pages aren't able to render thumbnail images from a banner or share image, and why?

Looked into on 2026-12-02 (the database, the running admin and the code; nothing changed). Three separate causes, the first by far the largest:

- **42a. In the editor's preview no card draws its picture at all.** Measured: the amendments tag index draws 20 of 20 pictures on the site and 20 of 20 marks in the editor's preview; an article's Keep exploring draws 4 of 4 on the site and 4 marks in the preview. The pages have their images (the Sixth Amendment explainer has both a card image and a banner icon). The cause is in core: an image, link or rich text field of a row a query returns comes from the database wrapped with its references (`{ $rich, type, field, refs }`). The published page's reading opens every wrapper after its queries are put in (`unwrapRich` in `fetch/page.ts`, on the page's data, its fragments and its own queries). The editor's reading (`resolveContent`, same file) opens the references first and adds the query rows after, so its rows stay wrapped, and a component that reads `image.url` or `image.asset.url` finds neither. So this is every wrapped field of every query row in the preview, not only thumbnails. It predates M62: issue 38 was most likely seen here, and M62's THUMB-1 fixed a different, real cause (below) while the look at M62's end checked the site and not the preview.
- **42b. Only some lists ask for the stand-ins.** THUMB-1's order (card image, banner icon, share image) is read by every card, but only the two related lists and one page query ask the database for the banner and the share image (`components.ts` 2600 and 2913, `pages.ts` 321). The tag index list (`pages.ts` 656) and the article lists, featured lists and guide lists (`components.ts` 2831, 2854, 2977, 2986, 3080) ask for the card image alone, so there a page without one draws the mark on the site too. 9,631 published pages depend on the banner icon (below).
- **42c. 150 published pages have nothing to show.** Counted over the published answer, article, explainer and basic pages (37,243):

  | Type | Pages | Card image | Banner icon only | Share image only | None |
  | --- | --- | --- | --- | --- | --- |
  | Answer | 36,148 | 26,518 | 9,630 | 0 | 0 |
  | Article | 682 | 676 | 0 | 0 | 6 |
  | Explainer | 313 | 198 | 1 | 0 | 114 |
  | Basic | 100 | 62 | 0 | 8 | 30 |

  The 114 explainers are two generated families with no card image, banner icon or share image stored: 58 agency pages (`/explainers/what-does-the-us-government-do/agency/…`) and 56 visa pages (`/explainers/what-is-a-visa/visa-category/…`). The 30 basic pages are the home page, topic hubs, search, sign-up and legal pages; the 6 articles are older ones. Not checked: whether Builder holds an image for any of the 150 that the import didn't bring, and what the live site draws for the two explainer families.

Decided by the owner (2026-12-02), on hearing 42a:

> ok, i'd definitely like to fix that. as a core standard I always want pages displayed in the editor to look as close as possible to what they'll look like when rendered independently

Issues 40 to 42 are v10's M63 (`docs/REQUIREMENTS-v10.md` section 3.12, v10.6): SAME-1 to SAME-3 hold the preview to the page, THUMB-2 and THUMB-3 answer 42b and 42c, FILL-1 answers 40, PER-1 and PER-2 answer 41.

Seen again by the owner (2026-12-02, after the fix was committed): "maybe this is already going to be covered with current work but here's another example of cards failing to load thumbnails when in the editor", on the California page's Education FAQ cards (`/ca`). It is 42a, not a new cause. The server on `:4600` had been running since before the fix (`e8b9b0a`) and a change in `packages/core` doesn't reach a running dev server. Measured in the editor's preview: 12 of 12 marks before a restart, 12 of 12 pictures after it; the amendments tag index, 20 marks before and 20 pictures after. The page on its own drew 12 of 12 both times.

The owner (2026-12-02), on the six articles whose Builder `image` the import doesn't bring: "go ahead and re-import. in general i'm totally fine with you re-importing without confirming with me, unless it would cause some really dramatic change". The importer's change is c197cb9; re-imported the same day (55,970 of 55,970): 682 of 682 articles have a share image, and the six draw their picture in the topic listings. The reset emptied the editor's preferences table, which was put back from the measure copy; the script is to keep it from now on.

## 43. An article's answer card in the side rail shows a cut-off chart

Where: an article with an answer page as an aside (`aside.uf-callout-aside.uf-answer-aside`, here the one that links to `/answers/what-is-the-value-of-us-trade/country/united-states`). The small picture above the title shows the top-left corner of a chart: "Imports (2025)" and the start of a second label, cut off, with empty space over it. Screenshot: `43-callout-aside-answer-card.png`.

> this component on this article looks a bit broken

Looked into on 2026-12-02 (the code and the live site's component, read only). The card's picture is a box 74 by 59, as live's is (`cards.css`, `.uf-answer-aside-media`), and the page's Flourish chart is drawn in it. Live asks Flourish for the chart's small form there: its aside card passes the chart with `state.simplified: true` added (`aside-page-card.tsx` in the reference). Ours passes the chart as stored (`AnswerCard.tsx`, the `aside` size), so the full chart is drawn at its normal size and the box shows a corner of it. That is the only place live adds `simplified`. Not checked: whether live's other uses of a Flourish chart add or change any other setting that ours leaves out.

At the look at M63's end (2026-12-02): on the site the aside's chart is the small form. In the page editor's preview it isn't, because no live chart is drawn in the preview at all (the key the server puts in the page's markup never reaches the preview, so each chart box keeps its download image). Measured on this article: 4 of 4 live charts drawn on the site, 0 of 4 in the preview. Queued in M64 as LOAD-6 and LOAD-7 (`docs/PLAN-v10.md` section 8.2).

## 44. While editing, the caret at the end of a noted phrase sits after the note's icon

Where: a Rich text edited in place on the canvas, with a note on some of its words (M62's NOTES-1). Screenshot: `44-note-icon-caret.png`.

> small nit with the rendering of the annotation with the inline rich text editor: the typing cursor shows up after the superscript icon when it's at the end of the annotation, which then looks a bit odd when you backspace and the icons disappears along with the last letter. ideally the cursor could show up between the superscript icon and the text when in that position

The cause, read from the code: while editing, the icon is a widget the editor draws at the phrase's end, placed on the caret's near side (`Decoration.widget(…, { side: -1 })` in `packages/richtext/src/index.ts`), so a caret at that same position is drawn after it. Placing it on the far side puts the caret between the words and the icon. One thing to look at when it is changed: a letter typed with the caret there goes after the phrase, so it would appear past the icon while the caret had been before it; whether that reads right is to be tried.

## 45. In the editor a click inside a chart does nothing

Where: the page editor's canvas, a Flourish or Datawrapper chart.

> when in the editor, if I click within a flourish chart or datawrapper chart, the click seems to do nothing and the chart component is not selected (even though the hover and outline for the chart work as in a normal component).

The cause, read from the code: the preview finds what was clicked by listening on its own document (`mountPreview.tsx`: pointerdown, pointerup, click, the context menu). A chart is another site's page in a frame, and a click inside a frame goes to that page and never reaches the preview's. The outline shows because the pointer crosses the block's own edge on its way in. So this is every frame a page draws, not only charts: a video's player once it has loaded, an embedded page, a Raw HTML frame. The usual answer is that a frame on the canvas doesn't take the pointer, so the click lands on its block; the cost is that a chart's own tooltips and controls don't answer on the canvas (they still do in View draft). A middle way is that the frame takes the pointer only once its block is selected. To be chosen when it is built.

Decided by the owner (2026-12-02), after asking whether the simpler way would also lose hover tooltips (it would: a frame takes the pointer whole or not at all):

> let's go with interactive once selected and i'll see how that feels

So a frame on the canvas doesn't take the pointer until its block is selected; a click on it selects the block. Once selected, the frame answers as on the page (hover, click, its own controls). The cost the owner was told: while it is selected, a right click or a drag that starts inside the frame goes to the frame, so those act on the block only from its outline, its label or its toolbar.

The owner (2026-12-02), after trying it: "i tried this out a bit earlier and it looked pretty good to me!" FRAME-1 stays as built.

## 46. The search page and the topic listings shouldn't be page types in the editor

Where: the side navigation's Pages section, "Searches" and "Topic listings"; and All pages, where their entries are listed.

> Am I right in thinking that the search page and topic listing pages are not cms-editable at all on the live site? Because on the live site they're implemented only in code and don't have editable blocks, they don't show up as page types. I think we should do the same here; they should just be in code and not show up as page types in t editor, since there's nothing for a non-engineer user to edit

Checked on 2026-12-02 (the reference app read only, our schema, the database). The owner is right:

- On the live site `/search` and `/<category>/index` are routes in the app's code (`src/app/search/page.tsx`, `src/app/[category]/index/page.tsx`), with no Builder model behind them. A tag's listing (`/tags/<tag>/index`) is different: it is a Builder model, and its five pages came in by the import.
- Here both are page types (`search-page`, `category-index-page` in `apps/usafacts/src/schema/pages.ts`) that allow no blocks, and their entries are made by a script, not the import: one search page (`site-search`) and nine topic listings (`listing-<category id>`), written by `bun run site-pages`. They exist as entries because every page here is an entry of a page type, which gives it its address, its queries and its place in the cache.
- What a person can change on them today: the title, the SEO fields and, on a listing, which category it is for. Nothing in the content refers to any of the ten entries.

Two ways to do what the owner asks:

- **a. Keep them as entries, and keep the two types out of the editor.** A page type can be marked as the site's own: no entry in the navigation, not in All pages, its filter or "New page", not offered in a picker. Small. The ten entries stay in the database and the script still makes them.
- **b. Pages that are only code.** The site declares an address, its queries and the component that draws it, with no entry and no page type; the two types and the script go. This is what the owner's words describe, and what a developer on a code-first CMS would expect to have. Larger: the address lookup, the cache's dependencies, the sitemap and a link field's "a page on this site" all assume an entry today, and each needs an answer.

Decided by the owner (2026-12-02): "yeah let's do B". Pages that are only code, as their own milestone after M63, analysis first. Drafted in `docs/PLAN-v10.md` section 8 as ROUTE-1 to ROUTE-6 (M65, after the charts of issue 47), to move into the spec when M63 is verified.

## 47. A chart's download image stands in for the chart, and sometimes stays

Where: a chart on a page (here an article's Chart Wrapper with a Flourish chart). The chart's box shows the chart's download image, which carries its own title, subtitle and source, under the wrapper's title and subtitle and over its source, so each is there twice. Screenshot: `47-chart-fallback-image.webp`.

> I think early on we made chart download images into fallbacks for the charts themselves rendering. this made sense when we weren't yet rendering flourish charts, but it doesn't match the live site and seems to produce some cases where charts just don't load in and are left with the fallback where the title and subtitle are repeated. I think we should better match what the live site does, which i believe includes a skeleton element (possibly with a set aspect ratio) while the chart loads instead of this fallback image situation

What is there now, read from the code (2026-12-02):

- Ours (`FlourishLive.tsx`, v7's CHART-2 and CHART-3): the server draws the wrapper's download image in the chart's box; with no image, a table of the chart's data; and last a line saying the chart isn't available. The chart starts when it nears the screen, and the image is hidden once Flourish says it has drawn. If that hasn't happened within 15 seconds, or starting it throws, the chart's frame is emptied and the image stays for good. That is the state in the screenshot.
- Live (the reference's `flourish-live.tsx`, read for what it does): no image. While the chart loads, a skeleton block covers its box, which has a least height per breakpoint: the heights the content gives, or 400, 400 and 575 px for phone, tablet and desktop. The skeleton goes when the chart's template has loaded, or after a longest wait. The owner's memory of a skeleton is right; it is a set height, not an aspect ratio.

Not looked into yet: why a chart here fails to draw within the 15 seconds (which charts, how often, and whether it is the editor's preview, the site or both); and what live leaves on screen when a chart never loads.

A decision this needs, since it undoes v7's CHART-3 ("a chart always shows something": the image, the table, the line): what a reader gets when the chart cannot be drawn, and what a reader without scripts gets. Queued as M64, drafted in `docs/PLAN-v10.md` section 8.2 with a default for each.

Agreed by the owner (2026-12-02), to the two defaults put to them: "both defaults sound good". A chart that cannot be drawn keeps its box and shows one plain line with a way to try again, and no image; a reader without scripts, and a search engine, get the download image or the data table.

Built in M64 (2026-12-02; LOAD-1 to LOAD-7), `verify` passing at cb3c6c5. The cause of "sometimes stays": a live chart's 15-second wait counted from the page's load, not from the chart's start, so a chart reached later was given up on without being asked for. Seen on :4600 after a restart: a chart loads behind a skeleton and draws, also when reached late; one that can't be drawn says so once, with "Try again"; without script its picture stands; and the editor's preview draws live charts (6 of 6 on the trade-with-Asia article, none before). Datawrapper's charts get the skeleton too, where live shows nothing while they load, and the fidelity tool reads that as a fall in color. Settled by the owner (2026-12-02): "keep the datawrapper skeleton for consistency"; the tool records it as an owner decision (LOAD-5, v10.9).

## 48. `/debate` has no banner, where the live page has a large one

Where: the basic page at `/debate` ("The American Dream at 250 years"). It starts with empty space and then its first grid. Screenshot: `48-debate-missing-banner.webp`.

> another issue:  this page is completely missing a large banner that exists on the live site `/debate`

Looked into on 2026-12-02 (the database, Builder's export and the reference app, read only). The import is not at fault: Builder's content for the page has the same seven blocks ours has, and no banner among them. The banner is not content. The live site's route for basic pages draws a video banner above the blocks from the page's own fields (title, description, video address and thumbnail, byline, episode number, the trail of pages, the jump link) whenever the page's content format is "video detail page" or it has a video address (`hasPageVideoBanner` in the reference's `src/app/[[...slug]]`). Our basic page shell (`BasicShell.tsx`) draws only the blocks, with the title as a hidden heading. The fields are all imported, and the banner component exists here already (`VideoBanner`, used as a block on other pages).

How many: 12 of the 100 basic pages meet live's rule, all of them video detail pages with a video address, and none has a banner block of its own, so all 12 are missing it: `/debate`, nine under `/crash-course/`, and two under `/just-the-facts/`.

Why it wasn't caught: the fidelity sample has no video detail page, and it compares by component, so a part the live route draws from the page's fields, with no block behind it, was never looked for. Not checked yet: whether live's other routes (articles, answers, explainers, guides, reports, notes, press) draw anything else from a page's fields that ours leaves out; and whether any page in the export uses the nested `videoBanner` field the live rule also reads.

Queued with the charts as M64, drafted in `docs/PLAN-v10.md` section 8.2 (TOP-1 to TOP-3).

Agreed by the owner (2026-12-02), on the sample gaining a page for each content format: "yep fine to ask the live site for a few more pages, sounds good".

Built in M64 (2026-12-02; TOP-1 to TOP-4). Seen on :4600 after a restart: the banner is on `/debate` and the other video pages, on the site and in the editor's preview, with one `h1`. One fault sent back: the trail above the title reads "JUST THE FACTSDEBATE", with no dot between its items, where live's breadcrumb puts one. TOP-2's sweep left three larger things listed for the owner: "Keep exploring" on 3,209 answers and explainers, the structured data, and live's page injection.

## 49. A white gap beside a table's header, above its scrollbar

Where: any list's table when its rows scroll (here All pages): to the right of the header row there is a white square the width of the scrollbar, and the scrollbar's track starts beside the header and not under it. Screenshot: `49-table-scrollbar-header-gap.png`.

> design nit: this little white section at the top of the scrollbar next to the table tabs is awkward. maybe the scrollbar should only extend to the bottom of the table tab/header?

The cause, read from the styles (`packages/ui/src/styles/table.css`): the header cells stick to the top inside the area that scrolls (`.cms-table-scroll`), so that area's scrollbar runs its whole height, the header's included; the header's grey stops where the scrollbar's lane begins, and the lane shows the table's white surface. Two ways: the scrollbar's track starts below the header, as the owner suggests; or the header's grey is carried across the lane. The first is the owner's.

## 50. A gallery tile's preview loads again every time it scrolls back into view

Where: Fragments, shown as a gallery (M61's prototype). Recording: `50-fragments-gallery-reload.mov`.

> there's a fair bit of delay when loading images for the fragments gallery. it makes sense to me that they might take a bit to render for the first time but it's odd that it happens every time the scroll out and then back into view; i would think the image would be browser-cached after the first time it appears or something so that it shows up faster?

The cause, read from the code (`FragmentGallery.tsx`): a tile's picture is not an image. It is the fragment drawn live in a small preview frame, as the page editor's canvas is. The prototype was built so that only tiles on screen hold a frame (PROTO-3: "never more frames than tiles on screen"): a tile that leaves the screen lets its frame go, and when it comes back it builds a new one, loading the fragment and drawing it from nothing. There is no picture for the browser to keep. Ways to answer it: keep a frame once drawn, while it is within a screen or two and for the most recent tiles up to a limit, so coming back is instant, at a cost in memory to be measured; keep what was loaded so a rebuilt frame skips the request (part of the wait only); or make real thumbnail images when a fragment is saved, which is the fastest to show and the largest to build.

## 51. Fields a person isn't meant to change should be marked so in code

Where: Answer data, Agencies: the column and field "[DO NOT EDIT] Pyrite ID" (`th[data-column="pyriteId"]`). Screenshot: `51-do-not-edit-pyrite-id.png`.

> the various answer data citation models (agency, source, dataset) have columns that are not supposed to be user editable. in the case of agency this was apparently important enough to put a big warning in the display name of the column. Could we make it possible for data model columns to be marked as non-user-editable in code? then we could use that for the pyrite id fields on these models and remove that warning on the display name for the agency pyrite id

Checked on 2026-12-02: a field has no such setting today (`packages/core/src/schema/fields.ts`); the warning lives in the label, carried over from Builder (`apps/usafacts/src/schema/types.ts`: the agency's `pyriteId` is labelled "[DO NOT EDIT] Pyrite ID", the other two types' are "Pyrite ID"). One more field says the same in its help: a category's `indexPageFilterSlugs`, "Auto generated do not edit".

What the setting has to mean, to be settled when it is specified: the field is shown and can be read, searched, sorted and filtered, but a person cannot change it in a form, the inspector or a bulk action; the server refuses a change to it from the editor, not only the form; the import and the site's own code still write it; and a new entry made by hand either leaves it empty or is not offered for that type.

Queued with the pages that are only code, as M65: `docs/PLAN-v10.md` section 8.3 (LOCK-1 to LOCK-3).

Decided by the owner (2026-12-02), on what making an entry by hand should do:

> I think it should be possible to set the initial id when creating a new entry, then it just can't be edited later. in the case of agency, source, dataset, the reason for this on the live site is that they were all created programmatically and needed to maintain the ids effectively as external foreign keys to a different database

So the Pyrite ids are "set once": given when the entry is made, fixed after. A value the system generates (a category's filter slugs) keeps the stronger marking, never a person's. The requirements in the plan are rewritten to this (LOCK-1 to LOCK-3).

## 52. On an entry's form the heading scrolls away while the actions stay

Where: a structured type's entry (here a Question, "Edit question"). Scrolled a little, the back link and the heading are gone while the status and the actions (Delete, Discard draft, Unpublish, Save draft, Schedule, Publish) stay at the top over the fields. Screenshot: `52-entry-form-header-scrolls.webp`, the owner's box around the bar.

> the scrolling on the details page for a data model is awkward - the heading "edit question" and the back button scroll up and out of view while the buttons/controls stay visible. i think the whole thing should be sticky

The cause, read from the styles: only the row of actions sticks (`.cms-form-actions`, `position: sticky` in `editor.css`, drawn by `EntryForm.tsx` and the asset's details); the back link and heading above it are ordinary content and scroll with the fields. Also in the screenshot: at this width the actions wrap and "Publish", the main one, sits alone on a second row.

This is the list page's rule again (FILL-1, issue 40) for a form: the page's head stays, and what is under it scrolls.

## 53. A Raw HTML block shows as its source in the editor

The owner (2026-12-02), told that the preview shows a Raw HTML block as its source where the page shows the result: "i would expect \"raw html\" components to render in the editor as they would on the live site, not to show as source code".

What is there: `packages/blocks/src/components/RawHtml.tsx` draws the markup on the server only; in the browser, so in the preview, it draws "Raw HTML, shown as its source. It runs only on the published page, if the site allows it." and the source. 152 published usafacts pages hold one (9 of the fidelity sample's). The reason it was built so: the preview's document is on the admin's origin, so markup with a script would run with the editor's session. Queued for M66 (RAW), drafted in `docs/PLAN-v10.md` section 8.5.

**Fixed in M66 (046a7c5), seen 2026-12-02.** The preview draws a Raw HTML block as the page does: the same markup, width and height on the pages looked at, and the build went through all 154 pages that hold one with no difference found. The page runs none of these blocks' scripts today, so the preview loses nothing; a block that did would be drawn in a sandboxed frame.

## 54. The other messages the preview shows editors

From the comparison of the preview with the page (SAME-3, LOAD-7): 19 of the sampled pages differ only by a message for editors. The owner asked to see each, with the live page it is on. Screenshots in `apps/usafacts/.data/review/notes/` (outside git):

- "The variant of … isn't shown: A/B tests are off in this demo." with the variant's blocks under it (ABTestWrapper; 3,487 published pages, the home page among them). `/`, `/answers/how-many-people-have-a-disability/county/houston-county-al`.
- "Opens in a sheet from the right. Its blocks are here to edit." with the sheet's blocks under it (ContentModal; 3 pages). `/mcp`, `/claude-connector`, `/data-we-depend-on`.
- "This wrapper's blocks were for the old design, so they don't show on the page." (BrandRefreshWrapper; 1 page). `/answers/what-is-the-unemployment-rate/territory/puerto-rico`.
- "A symbol the import didn't have (…). Nothing shows here on the page." (1 sampled page). `/articles/how-much-does-the-government-spend-on-medicare`. To check: what live draws there.
- "No pages in this category match yet." (RelatedPagesByCategory with nothing to list; 1 sampled page). `/the-viz-lab`. To check: whether live lists pages there.

With the owner, to say which stay.

## 55. "Keep exploring" and structured data, as live's; page injection looked into

The owner (2026-12-02), on TOP-2's three larger gaps: "keep exploring: yes, I'd like this behavior to match the live site"; "structured data: yes, if this could match behavior of the live site as well that would be great"; "page injection: this sounds like it's worth a bit more investigation to determine what's actually going on for the live site."

- Keep exploring: live's route adds it to an answer or explainer whose blocks hold no RelatedPages block (3,209 pages here). Live chooses the pages with a semantic query to Azure Search, and falls back to recent pages when that finds nothing or fails (the reference's related-pages service). That service is not called here, so the choice of pages cannot be the same; where it is drawn, its heading, its cards and their number can.
- Structured data: FAQPage, QAPage, NewsArticle, VideoObject, built by live from dates and blocks. The kept copies of live pages hold live's own output to compare with.
- Page injection, looked into the same day: the reference has had it since 2026-10-02 (last changed 2026-11-16), for articles only, on by default. The Builder export of 2026-11-19 has no `page-injection` model among its 34, and none of the 20 kept live article copies (2026-11-25) holds an injection, where the same search finds the related pages on all 20. So nothing on live used it then, and there is nothing to match. Looked at again if a later export holds the model.

Queued for M66 (MORE, LD), drafted in `docs/PLAN-v10.md` section 8.5.

**Built in M66 (48fe8bd, 6ebd106), seen 2026-12-02.** "Keep exploring" ends the 3,209 answers and explainers with no related list: live's heading, cards, count and place, with pages chosen by category (live's come from its search service; its own fallback, the four newest of the page's type, is written in PROGRESS for comparison). Structured data is in the head: FAQPage, QAPage, NewsArticle and VideoObject, the same kinds as live on all 127 kept copies. Differences left: 9 answers get a VideoObject and 33 pages a datePublished that live leaves out (Builder has no first-published time for them); articles' dates are day-only. BreadcrumbList and Dataset, which live also writes, weren't asked for and aren't built.

## 56. A list by category leaves out its other categories, so "More from The Viz Lab" is empty

The owner (2026-12-02), with a screenshot of live's `/the-viz-lab`, where "More from The Viz Lab" lists twelve articles and ours lists none (the preview says "No pages in this category match yet."): "can you take a look to see why each of those is missing?"

Cause: the block names a main category and, in `otherCategories`, more of them; live lists pages in any of them. On this page the main category is the placeholder `_internal_use_only_`, which no article has, and the real ones are all in `otherCategories`. The export holds each as `{ categoryData: a reference }`; the schema declares the field as a list of text, so the import leaves them out ("value.not-text", 53 values), and the query reads the main category only. `states.ts` says of other categories "which no page uses": seven published basic pages do (`/`, `/the-viz-lab`, `/analyst-notes`, `/elections`, `/notes`, `/data-undistorted`, `/newsletter-quiz`). A fault; sent to the build session with M65, as it needs a re-import.

**Fixed, 2026-12-02 (ea00cf3, then a re-import).** The seven pages' lists now draw, the same on the site and in the editor's preview: `/` 9 cards, `/the-viz-lab` 12, `/analyst-notes` 18, `/elections` 6, `/notes` 20, `/data-undistorted` 9, `/newsletter-quiz` 6. No list shows the empty-category message any more. The order is ours (newest first), not live's service order (REL-1).

## 57. A symbol the export doesn't have: the newsletter line on the Medicare article

The owner (2026-12-02), with a screenshot of live's `/articles/how-much-does-the-government-spend-on-medicare`, which shows "Subscribe to stay informed about DOGE and federal spending" where ours shows nothing.

Cause: the article places the symbol "DOGE inline collapsible", which is a draft in Builder. Builder still serves a draft symbol to a page that names it, so live draws it; the export holds published entries only (66 symbols), so the import has nothing to place and keeps a "Missing symbol" block. It is the only such use on the site ("symbol.missing: 1"). The kept copy of the live page holds the symbol's content as Builder served it (one InlineNewsletterCollapsed block). With the owner: bring it in from the kept copy as a supplement to the export, outside git, or wait for an export that includes drafts.

## 58. The wrapper "for the old design"

The owner (2026-12-02): "I don't see anything rendering on the live site here, so maybe it's an old component that could be discarded?"

What is there: BrandRefreshWrapper, which live's code no longer registers. On `/answers/what-is-the-unemployment-rate/territory/puerto-rico` there are three, each marked not to show with the new design: two are empty and one holds a spacer and the heading "What municipios in Puerto Rico have the highest and lowest unemployment?". The export names the wrapper in 5 answers, 4 explainers, 1 basic page and 1 template; after the import this page is the only one that still holds one as a block. To do: the import drops a wrapper marked for the old design alone, with what is inside it, noted in its report; the analysis checks what live draws for the wrappers marked to show (their blocks are drawn here), on the kept copies; the component leaves the schema if nothing holds one.

Looked at closer the same day, on the kept copy of the live page: live does draw the heading, as an h2 above the paragraph on municipios. Live no longer knows the component, so it draws what a wrapper holds whatever its flags say. Ours hides it on the page (the flags say old design only), so the page is missing a heading live shows. Decided: the import lifts every wrapper's blocks into its place and drops the empty ones, noted in its report, and the component and its messages leave the schema. That discards the component, as the owner suggested, and keeps the heading.

**Fixed, 2026-12-02 (9b641b9, fe7bf71, then a re-import).** The import lifts the blocks a wrapper held into its place (1 wrapper replaced, 2 empty ones left out) and the component is gone from the schema. The Puerto Rico answer shows "What municipios…" on the page and in the preview, and no page shows the old-design message.

## 59. A sheet's blocks are edited under a note, not in the sheet

The owner (2026-12-02), on "Opens in a sheet from the right. Its blocks are here to edit.": "I'm wondering if there's anything blocking us being able to open the sheet in the editor preview and edit the block within the sheet? if that was possible I'd prefer it to have better fidelity in the editing experience."

Nothing blocks it; three things are missing. A component can ask only whether it is being edited, not whether it or a block inside it is selected. The sheet is a modal dialog, which makes the rest of the canvas inert and sits above the editor's outlines. And a click on its button in the canvas selects the block, as any click does. Queued for M66 (SHEET), drafted in `docs/PLAN-v10.md` section 8.5. The A/B message stays as it is: "The A/B message makes sense to me, we can leave that as-is for now."

**Built in M66 (14820c8), seen 2026-12-02.** The sheet opens in the preview when it or a block inside it is selected and closes when the selection leaves; its blocks are edited inside it; the note is gone. The preview doesn't dim the page behind it, so the rest stays selectable.

## 60. Drafts in the migration

The owner (2026-12-02), after issue 57: "i'd be curious to know how many unpublished draft items there are in the export. It may be that there's a bunch of old stuff worth discarding but in general for the fidelity of the migration I'd potentially be interested in including drafts (and importing them as drafts in the new cms so they show up that way and could still be published)".

Counted the same day: the export of 2026-11-19 holds no draft at all. Every one of its 55,970 entries, in all 34 models, is `published`; its README says so ("Published content only: the Content API returns published entries, so drafts, unpublished changes, archived entries and entry history are not included"). So how many drafts Builder holds can't be told from it. What it does show: entries that are published and flagged as changed since (`stageModifiedSincePublish` or `meta.hasAutosaves`): 328 answers, 96 articles, 60 templates, 36 explainers, 17 basic pages, 9 questions, 3 symbols.

Needs an export that includes drafts and unpublished changes; then the import brings a draft as a draft, and a published entry's newer changes as its draft. With the owner: how the export is made again. It would also bring issue 57's symbol.

**2026-12-02, the owner:** "I just re-ran the export and included some drafts (not all of them, because some were obviously old and not useful)." The zips are over the remote session's 30 MB limit, so they aren't on this machine yet; the import of drafts waits for them.

**2026-12-02, later:** the owner put the export of 2026-12-02 in iCloud Drive ("synced the new builder export files there for you to take a look"). It is kept outside git in `apps/usafacts/.data/export-2026-12-02/`, not in the repository's root, because `import:full` takes the newest archive there and M67's re-import should read the same export as before. What it holds:

- `content/`: 55,908 published entries (56,165 before). Since 2026-11-19: 42 explainers added (a "languages spoken at home" series), 2 articles, 2 basic pages, 42 places, 3 datasets, 1 template and 1 gold CPI row added; 349 item CPI rows gone (re-saved as drafts in Builder, the README says); about 150 entries edited, the home page and five symbols among them. Of the 36,148 answers one is gone (the Spanish one of the languages series, now an explainer) and 213 were edited.
- `drafts/`: 145 entries that were never published, in 10 models: 116 answers (70 last saved in May 2026, 41 in November 2026, the languages series), 11 articles, 7 templates, 2 basic pages, 2 agencies, 2 datasets, 2 questions, 1 place, 1 tag index page and 1 symbol, which is issue 57's "DOGE inline collapsible". Each is in the published entries' format with `published: "draft"`.
- Five drafts are rewrites of a live page: they have the address of a published entry and name it (`_draftReplacesPublishedId`): 2 articles and 3 templates, two of the templates naming the same published one.
- A draft can refer to another draft (a question to a draft answer and a draft question; an answer to a draft question).
- Left out by the export, with counts in `drafts/drafts-summary.json`: entries once published and since unpublished (80 answers, 59 articles, 13 basic pages, the 349 CPI rows and a few others), and drafts named as tests or copies (12). Not in Builder's API at all: unpublished edits on top of a published entry, archived entries, history.
- The assets archive has 101 more files and none fewer.

**2026-12-02, the owner,** on the four proposals of the plan's 8.8 (a draft imported as a draft; a rewrite as the unpublished changes of the page it rewrites; a draft symbol that a published page places imported published; the import switching to the new export): "those four sound good, go ahead and queue it up". Specified as M68 (spec 3.17: DRAFT-1 to DRAFT-3, IMP-9), after M67. Issue 57's symbol comes with DRAFT-3.

## 61. The QA pass of 2026-12-02, and the owner's answers

The owner asked for "some open-ended qa browsing in the editor to look for potential issues"; the findings are in `docs/PLAN-v10.md` section 8.6. Put as a list of decisions, the owner answered each (2026-12-02):

- A lost session freezing the page editor: "i'd defer this until we have a more \"real\" auth setup".
- Keeping the as-imported content as a version that can be restored: "yes".
- The bar's Publish acting in one press: "i'd like to add publish confirmation".
- Two entries with one Pyrite ID: "can we add a general feature for unique columns on pages or data model fields? then we can set that on the agencies/datasets/sources and anywhere else it might make sense".
- A warning before leaving a New form with typed input: "sounds good".
- Title matches first in the command palette and in a list's search: "yes".
- Scheduling, a past time refused and one publish and one unpublish at most: "sounds good".
- Home and Not Found deleted like any page: "not needed right now. maybe could have a \"protected pages\" feature in the future".
- Removing a redirect: "confirmation dialog please".
- "Preview in dark" on a site with no dark design: "yeah this sounds good, hide it if not declared".
- The page editor's panels starting closed in a narrow window: "sounds good".
- Assets' search, whole words first: "sure".
- "Keep exploring" chosen by category, not live's fallback: "yeah lets keep categories".
- BreadcrumbList and Dataset structured data: "yep".
- Articles' dates keeping their time: "yeah a migration for this is fine".
- One milestone, the first items as requirements and the rest as small faults: "sounds good".
- The words found ("Name: is required" and others): "copy review can happen later".
- A second QA pass for what the first didn't reach (asset upload, dragging to reorder, the Style tab's values): "sounds good!"

Specified as M67 (spec 3.16). Waiting: the lost session (with a real sign-in), protected pages, the copy round.

## 62. The second QA pass, and the owner's answers (2026-12-02)

The plan's section 8.7 has the findings. Three faults went into M67 without a choice to make (SAFE-14, SMALL-19, SMALL-20). The owner's answers to the rest:

- No way to replace an asset's file in place: "can we note down replace-in-place as a future asset feature?" Noted here and in the plan's 8.7; not specified yet.
- Place slugs held twice (74, 73 of them by metro areas): "then for geo slugs can you check where the duplicate metro area entries are being used? ideally it would be nice if we could dedupe them in the import". Checked in cms_usafacts: only an answer's Place refers to a place; 390 answers point at 100 of the 149 entries, each question at one entry of a pair. Specified as IMP-7 in M67.
- A Grid Item droppable outside a Layout Grid, two uploads of one file making two assets of one name, the dataset's and the source's Pyrite IDs left unmarked, and cms-e8's defaults for M67 (the imported version numbered 0, "Publish…" opening the one dialog, a long one-line field growing by its value): "all your other defaults sound fine to me". Nothing changes for these.

Found on the way: 392 metro areas with no slug, all made on 2024-08-28, 389 of them named by another metro area's display name, used by no answer. They are a third copy of the same places and show in the Place field's choices. The owner: "yeah if those extra metros are unreferenced by any page they can be dropped". Specified as IMP-8 in M67.

## 63. Banner icons draw black on cards (2026-12-02)

The owner, pointing at two "Keep exploring" cards whose thumbnails are a magnifying glass and a globe: "what's going on with these two card thumbnails? is something causing the svgs to render all black like a mask?"

Cause: the banner icons fill their shapes with `currentColor` and draw their lines in black (118 of the 128 stored SVG files use `currentColor`). The page banner asks for its icon with the theme's icon colour; the card draws the stored file as a plain image, where `currentColor` is black. It has been so since the banner icon became a card's stand-in (THUMB-1, M62); the live card never draws the banner icon, so there is nothing of live's to match.

Default taken: the card draws the icon in the colour its page's banner gives it. Now THUMB-4, in M67.

## 64. Local time in the picker, Pacific time on the site (2026-12-02)

I had asked whether the date-and-time field should say "UTC" or take local time, and said that the site draws dates by the UTC day. The owner first: "how much lift would it be for the date/time field to take local time, but still store as UTC?", then:

"use local time for the picker (the picker should also legibly display the user's time zone so they know it's local time), store it as UTC, and then render the display date using pacific time (since USAFacts hq is based in pacific time)"

Now TZ-1 to TZ-4 (section 3.18), in M68. What I added on my own reading, for the owner to undo: a value the export gives at exactly midnight UTC is a day someone picked, so the import keeps that day in Pacific time (TZ-3; otherwise 237 article dates would show the day before); a day with no time is never moved; the field says so when the site will show another day than the one entered (TZ-4). What changes against the live site: 50 articles' published dates, whose time falls in the Pacific evening, show the day before live's.

Later the same day, told that 629 answers' "updated" dates and 50 articles' published dates would show the day before the live site's, the owner: "the dates that fall in pacific evening are probably actually just rendering incorrectly on the live site; it's pretty common for things to be published at the end (or after the end) of the workday. if the live site's just rendering everything in UTC it's probably just a bug that wasn't caught i'd think". So ours is taken as right where the two differ for this reason.

## 65. A bun process at 16 GB (2026-12-02)

The owner: "there was a bun process that hit 16GB of memory and started making my laptop stutter. was that the dev server? curious if there's a memory leak of some kind, or what made it get so high". Then, of the build session's new name: "i just restarted the session for an update so that's why the name changed" and "anything it run would have been before that restart".

What I found: the process was gone and nothing recorded its memory, so it isn't proved. Most likely one of M68's analysis scripts (`apps/usafacts/.data/m68-analysis.ts`, `m68-sample.ts`), which hold two whole exports in memory; the numbers are in the spec's section 3.19. Not a leak. Separately, the dev server watches `.data` and reloaded the open page about 130 times in three seconds when the fidelity run wrote there.

I proposed two fixes; the owner: "ok go ahead and resume with those two fixes first". Now MEM-1 and MEM-2, first in M68.

Also settled here on my own reading, from the build session's findings for M68, for the owner to undo: a rewrite older than its published page isn't loaded as that page's changes (one article); a draft a save would refuse is reported, not loaded (about six); a day picked at midnight Eastern or Central keeps its day, as one picked at midnight UTC does (TZ-3); FeaturedVisualization's title and description are built.

## 66. A card's picture is less sharp than live's (2026-12-02)

The owner, pointing at the Debate card's picture under "Featured" on the home page (`img.uf-fancy-card-desktop`, asked for at `?w=320`): "why is the resolution of this image lower than what appears in the same card on the live site? is it not using the same asset? or is it being resized somehow?"

Same asset, resized by us. The stored file is 448 by 297 and is the file live serves; the page offers it at 320 only, because the list of sizes stops at the last allowed width under the image's own. Now PIX-1, in M68.

Noted, not acted on: for 1,181 of the export's images the downloaded file is smaller in bytes than the size Builder's library records for the upload (226 MB against 80 MB). The export took what Builder's image address returns, which is also what the live site asks for and shows (183 of 183 images on the kept copies match our files' widths), so nothing differs from live. Having the uploads as they were made would need them fetched from Builder another way, which needs the owner's word.

After PIX-1 was built I told the owner that the full-size copy is a re-encode of the stored file (8,654 bytes against 10,892), where live serves the stored file as it is. The owner: "yeah serve the stored file untouched at its own size". Now PIX-2, in M68. My reading, for the owner to undo: it applies to files already compressed with loss (JPEG, WebP, AVIF); a PNG is still converted, since that is its first compression, not its second.

## 67. The home page's newsletter block at tablet widths (2026-12-02)

The owner, pointing at the newsletter block on the home page (`div.uf-layout` holding `InlineNewsletterHighlight`), at about 920 px: "just noticed this homepage newsletter component is missing bottom spacing at tablet screen sizes". The email field ends flush against the blue section under it.

What I found:
- The live site is the same. The block stores `bottomSpacing: false` and a bottom margin of 3.75rem for phones only; live's component leaves room under the field only from lg (its 141 px for the swoosh). Replaying the kept copy of the live home page at 920 px shows the field's bottom on the block's bottom edge, as ours: nothing under it from 768 to 1279 px. So ours matches live, and the gap is in the content and the component as live has them. Whether to fix it here, and how, is with the owner.
- A difference that is ours: the block's title. Live draws "Our government is complex. Our data doesn't have to be."; ours draws "Sign up for our public policy newsletter". Now DEF-1, in M68.

The owner, told that live has the same gap: "oh my bad, didn't realize the live site has the same issue". Left as it is.

## 68. The link in the Subscribe sheet (2026-12-03)

The owner, pointing at the "newsletter archive" link in the Subscribe sheet's text (`dialog#uf-subscribe-sheet .uf-rich-text a`): "just noticed the link styling on this doesn't match what's on the live site in the same place".

Confirmed against the kept copy of the live home page with its sheet open: live's underline is magenta, 1.5 px, and stays under the pointer; ours is grey, thin, and goes under the pointer. The header's rules for its navigation links reach the rich text inside the sheet. Now LINK-1, in M68.

## 69. The sign-up page: banner background, archive buttons, missing links (2026-12-03)

The owner, of `/signup`: "also generally the newsletter signup page is lacking fidelity in a few different ways. the banner is missing a background, and the newsletter archive carousel components are missing button controls and the links to archived newsletter (including hover styling on the links)". Then: "or maybe just some of the links are missing, i'm realizing now. some appear to work".

All three confirmed against the kept copy of the live page:
- The banner has no swoosh behind it and is 20 px shorter from tablet up.
- The archives have no Previous and Next buttons. They were left out on purpose when the archive was built.
- 55 of 352 issues aren't links: the ones stored with Klaviyo's click-tracking addresses, which an earlier ruling of mine (DECISIONS 0151) drew as plain text. The other 297 match live, hover included, except that the icon under the pointer is an arrow where live's is a caret.

Now SIGNUP-1 to SIGNUP-3, in M68. My reading, for the owner to undo: the 55 link to the tracking address as live's do. Sending them to the newsletter itself would mean asking Klaviyo's tracking host where each one leads, once, which needs the owner's word.

The owner, told of that reading: "yeah it's fine to include those links. we're not actually triggering the tracker ourselves en masse by including them on the page". Settled.

Noted, not acted on: one issue's stored address (October 5, 2026) carries a person's email address in its query, on the live site too.

## 70. The live site's favicon, and USAFacts' marks in the editor (2026-12-03)

The owner: "oh I've been meaning to mention, at some point it would be nice to get the favicon from the live site applied to ours, and maybe integrate usafacts icons / logos in the CMS ui similar to how the demo sites do."

The usafacts app sets no icon and no editor theme; the three demos set a product name, a mark and an accent. Live's favicon files aren't in the reference checkout or the kept copies, so they are asked from usafacts.org once each. Now BRAND-1 and BRAND-2, as M69, after M68.

## 71. The fragment preview: the outline never goes away (2026-12-03)

The owner, with the guide tile fragment open in a made-up page (the tile selected, its label and toolbar over its top edge): "my one comment on the fragment preview is that I'd like to be able to click outside the fragment and have the outline disappear so I can actually see what its outline looks like. right now the outline always shows and makes it a bit harder to see what the edges of the fragment look like".

By design until now: with a fragment in scope, a click on the page around it does nothing, so the selection stays. Now PROTO-4, in M69.

## 72. Charts that "couldn't be loaded" on the dev server (2026-12-03)

The owner, of `/articles/us-trade-with-asia-a-snapshot`, with the chart "Share of total trade value (imports + exports) by country, 1999–2025" selected: "what's going wrong with this chart (and a few others on this page)?"

Not the charts and not the content: the dev server on :4600 was answering 504 (Outdated Optimize Dep) for the Flourish library, so every chart drawn by script failed, on any page; the two charts in plain frames on the same page drew. A single spec run in the app (the build session's BRAND-1 test, at 09:00) had rewritten `node_modules/.vite`, which the dev server serves from. After a restart of :4600 all four charts on the page draw. A built site has no such cache, so this can't happen there.

Now DEV-1, in M69: a spec run or a second server keeps its own cache folder.

## 73. Reading a page at the site's size (2026-12-03)

The owner, reviewing the database's architecture ("partly because i'm interested to understand better how it's been built, but also as a bit of a retro on how some of the initial requirements led us to where we are"), after the page statement was shown to be 575 kB and a read about 30 ms: "are there any ways you see this could be done more efficiently to handle the scale of the site?"

Measured: about 17 ms of every read is setting up a plan most of which never runs, and about 10 ms is tag lists scanning every answer page. Offered: an index for list filters, and statements that hold only what a page uses, in two round trips.

The owner: "so to be clear i'm totally fine with migrating all the apps if it makes a meaningful perf difference. also i don't remember deciding on needing to stick with a single statement myself, per-type statements (if i'm understanding what you mean by that correctly) sounds like a very reasonable way to go forward. I want to talk about caching as well shortly but whatever temporary caching layer exists right now seems kind of irrelevant to me. building a system that supports some kind of cdn cache is important for sure but what exists right now is really just a placeholder".

Now READ-1 to READ-4, as M70. One round trip came from the first spec (FETCH-2, "Q2"), not from a decision of the owner's in conversation. Caching is not in M70: it waits for the owner's talk about it.

The owner, later the same day, of what to ask for in place of one round trip: "yeah i think maybe a better requirement than \"single round trip\" is just to make sure there's not a waterfall that scales up based on number of references or complexity of the page. i.e. pages that have lots of references or add more references over time shouldn't end up sending more requests or waterfalling. if 2 db requests (or 3, or 4) ends up being faster than 1 and is consistent and scales nicely then it's obviously better than 1 big slow request". READ-1 now says that (v10.28): a fixed number of round trips, the same for every page, whichever number measures fastest.

And: "but i guess also worth noting that we're testing in an environment where the server is right next to the db, which may not always be realistic. so obviously the total number of round trips does have some impact". READ-4 now gives each way of reading at the local time and with 1 ms and 5 ms added per step, and READ-1 takes the fewer steps on a tie (v10.29).

## 74. Caching for a CDN: what a page depends on, and how it is purged (2026-12-03)

The owner, after M70, of the caching built so far: "ok let's now discuss the caching features that have been built so far. we can ignore the size of the current placeholder cache. give me an overview of how caching dependencies and headers work in the current system". Earlier the same day: "building a system that supports some kind of cdn cache is important for sure but what exists right now is really just a placeholder".

What was found on the full import: a page is tagged with the id of every entry it read and with a tag per list by type (`type:answer-page`, or `type:<type>:<field>=<id>`). Every sampled answer page is over the 16,000 bytes of tags and falls back to `all`; the home page, articles, explainers and tag index pages carry `type:answer-page`, `type:article-page`, `type:basic-page` and `type:explanser-page`. So nearly any publish purges nearly every page. A redirect change emits no event, a deploy emits no purge, a draft preview carries no header that keeps it out of a cache, no page says how long it may be kept, and no app wires the webhook.

The owner, of references: "so using dependencies to invalidate entries makes sense, but i'm curious if there's a way to be smarter about it or allow a bit more configuration. As an example: say I have a card on a basic page that is referencing a guide page, and it pulls the guide page's title and  banner image to render in the card. If content on the guide page changes, the basic page shouldn't need to revalidate; it would only actually need to be updated if the guide page's url, title, or banner image changed. i don't want you to turn what i'm saying here into new requirements right away btw, just interested to discuss and get your thoughts."

Of lists: "for answer pages, i would be curious to explore a bit more what should really require a cache update. There are many answer pages, for example, that are singleton national-level pages that don't have a picker and so shouldn't need to be purged as often." And: "answer pages pickers are based on which other pages share the same question. so a page only really needs to be invalidated if one of the other pages sharing that question gets updated in a way that would actually update the list in the picker. not sure if this is as easily generalizable as what we've covered so far, though."

Of staleness: "i do think it would make sense to allow a bit of configuration, both for per-page-type cache control values and to allow some lists (like \"related articles\") be a bit stale in return for not invalidating as often".

Asked which CDN to build the purge side against, whether a list is exact unless a site says otherwise, and whether a deploy purges everything:

1. "the current usafacts site uses cloudflare, so that should be included. what other CDNs are most commonly used for sites like this, and how different would their purge configs need to be?"
2. "yeah this sounds reasonable"
3. "this is fine for now. full purges are something that we've had some trouble with on the real usafacts site because they can cause serious load spikes for the source server. I'd be curious to explore this issue more at a later time but it seems a bit out of scope right now because I think solutions might involve discussions around how deploys/hosting work in more real-world production scenarios"

Told that Cloudflare, Fastly, CloudFront, Akamai, Vercel and Netlify all take a header of tags and a purge call naming tags, and differ in the header's name, how many tags a page may carry (16 KB on Cloudflare and Fastly, 50 tags on CloudFront) and the purge call's batch size and rate: "ok yeah having an interface for different cdn provider adapters sounds like a good way to go. go ahead and write it up and start the session working".

Now DEPS-1 to DEPS-4 as M71 and FRESH-1 to FRESH-3 and PURGE-1 to PURGE-3 as M72. Left for a later talk, on the owner's word: what a full purge does to the origin's load, and with it a deploy that purges less than everything.

Later the same day. DEPS-4 first asked for every page of the full import to be read, three times. The first run read all 37,299 pages in 45 minutes and failed on a query before writing anything; the second, changed to read four at a time, kept every page's dependency list and held 15 GB on the owner's 16 GB machine before it was stopped. The owner: "can you try to modify the approach so that it doesn't require such large scans?" Now a fixed sample of about 2,000 pages, with the pages nearest each change read exactly, in minutes and under 1 GB (v10.33).

At M71's end the sample showed an answer's address in the largest category still purging 49.1% of the site, through Keep exploring, which shows four pages and is taken as all it matches. Offered an hour's tolerance for Keep exploring and Related pages on usafacts, the owner: "1 hour sounds good as a starting point for the keep exploring sections". In FRESH-2 (v10.37), for M72.

While M72 was being built, the owner: "note on lifetimes: in addition to server maxage, we should also be able to optionally set stale-while-revalidate lifetimes for each page type". FRESH-1 already had the four values per type; v10.38 says each is optional by itself and tests a type that sets only that one.

After M72's close, asked whether the hour should also cap `stale-while-revalidate`, the owner: "the stale while revalidate thing sounds fine as is." And of the built server sending HTML uncompressed: "we can hold off on our own html compression; like you said, cdns should handle that." Neither changes the spec.

## 75. Solid looked back on, what a page sends, and the place picker as an island (2026-12-03)

The owner: "I want to look back at the choice of Solid as a framework for the project; I initially picked it partially out of curiousity (because I hadn't used it in a project before) and partially because I thought that its fine-grained reactivity and support for islands could be a good fit. How do you think this has turned out? what has worked well or been challenging? Then I'm curious to look a bit at the code that gets bundled and sent for real pages on the site, how tree-shaking etc has worked out for components being used on pages, that kind of thing".

Measured on a production build (this morning's, read against the measurement copy), each page loaded once in a headless browser and scrolled through:

| Page | HTML, raw / brotli | Own JS, files / gzip | Island data |
| --- | --- | --- | --- |
| Home | 429 / 63 kB | 24 / 49 kB | 24 kB, 5 islands |
| The trade article | 395 / 60 kB | 26 / 72 kB | 20 kB, 7 islands |
| An answer (Rhode Island, unemployment) | 568 / 86 kB | 20 / 68 kB | 22 kB, 3 islands; and the picker's 123 kB of places and 7 kB script |
| An explainer | 488 / 67 kB | 20 / 68 kB | 5 kB |
| A guide | 343 / 51 kB | 19 / 69 kB | 11 kB |
| Sign-up | 651 / 69 kB | 18 / 44 kB | 75 kB, 8 islands, 1,589 elements hydrated |
| A tag index | 325 / 48 kB | none | none |
| Not found | 305 / 45 kB | none | none |

What it shows: only the 33 interactive components are built for the browser and a page loads only its own; any island costs about 30 kB gzip first (Solid's runtime is 26); the site's whole stylesheet is inline in every page (259 kB, about 40 compressed, the same bytes each time); an island's props are sent as data beside the markup drawn from them; and the built server sends HTML uncompressed.

The owner, of the challenges listed: "in a way I like how things turned out without any existing UI libraries; having full control over all components is useful, and it's a cool reflection on how much is possible these days just with web standards." And: "while islands do seem limiting, not having client routing isn't a huge loss for this type of site, I think. for example on the real usafacts site we've ended up disabling NextJS's client routing because of issues we had with caching when self-hosting it. and browser view transitions (even if firefox is lagging on support) help a lot here". So client routing between published pages is not wanted.

Then: "one other thing - could the answer page's picker have been written using solid code and/or an island? i don't remember why that ended up being built as a plain script". It could. DECISIONS 0163 gives no reason against one; the requirement's own words were "a small inline script" (PLACES-6, v8.18). When it was built (M46) an island had to be a block and the title's picker is drawn by the route; `PageIsland` (M64, TOP-1) has since lifted that. What is still missing: a page island can't keep static children, and an island's props are always a copy, so pickers sharing one list of places would each be sent it.

The owner: "hmm what's the complexity on those platform changes? both sound reasonable at a glance to me and I like the idea of refactoring away from a one-off plain js script". Told they are two small additions to `@cms/solid`, that the same change would stop sign-up's archives sending 75 kB of cards the page already holds, and that an answer page with no island today would start loading Solid unless the picker loads on first use: "yeah go for it. this all sounds worthwhile to me".

Now ISLAND-1 to ISLAND-6, as M73, after M72. The inline stylesheet is not in it: measured here, and not yet asked about.


ISLAND-4's count (2026-12-03, from the database, 15 s): 1,496 of 36,445 pages with a picker have no island, 4.1%. The owner: "what are some examples of pages that didn't previously have an island? i'm surprised there are any answer pages without at least one chart". They are the pages that say the data isn't available: 1,221 county pages of "How many people live in subsidized housing", 274 of "How many subsidized housing units are available", and Tennessee's student-teacher ratio; a text box and no chart. Shown that, the owner: "i don't think it's worth the extra complexity to maintain two versions of the picker script just for those pages. we can loosen the requirement and go to just a single picker implementation that adds some js to those pages". v10.39: no load on first use.

## 76. Long runs and hangs the owner had to catch (2026-12-03)

The owner, after asking "progress?" and being told the build session's measurement held 15 GB and had not moved for seven minutes: "I've had to intervene quite a few times over the course of this project to prevent overly long verification runs and things hanging without being noticed either by you or the cli session. I don't know exactly what changes need to be made but I'd appreciate if I had to intervene on this type of thing less often."

What led to this one: DEPS-4 as first written asked for every page of the full import to be read three times, and nobody had worked out that one read takes 45 minutes; the rerun then kept every page's dependency list. Earlier ones: the fidelity run growing from 5 to 16 minutes and being asked for eight times in a day (2026-11-25, FID-17), and a bun process at 16 GB (2026-12-02, MEM-1).

Now GUARD-1 (a long run stops itself on time, memory or silence) and GUARD-2 (a new kind of run is costed on a small part first), first in M71. The spec's owner also estimates what a check costs before asking for it, and keeps a watch of its own on the build session's runs.

## 77. Sign-up's older archives are open in the preview and closed on the page (2026-12-03)

Found at the look at M71's end, not by the owner. On `/signup` the archives for 2024 back to 2020 are folds that start closed; in the page editor's preview all seven are open (352 links drawn against the page's 91). By design since M68: `Archive` opens every fold while editing so its text can be reached. It is against the owner's standard that a page in the editor looks as it will when rendered by itself, and the A/B test's variant was settled the other way at M70 (f21051c): drawn as the page draws it, shown while a block in it is selected.

Now SAME-4, in M73, which changes the archives anyway (ISLAND-5).

Settled in M73 (SAME-4, closed 2026-12-03): the seven archives are in the same state on the page and in the preview.

## 78. The stylesheet sent with every page (2026-12-03)

From the page-weight look of issue 75: every page carries the site's whole stylesheet inline (259 kB, about 40 kB compressed, 46 source files, none over 26 kB), and with no client routing each page a reader opens sends it again. Asked what was next, then: "what are your thoughts on the different possible approaches for reducing css size? let's discuss".

Put to the owner: (A) one file with a cached address, sent once; (B) inline only what a page's components use; (C) a few cached files by family; (D) trimming the stylesheet itself (the type classes at three widths, rules that match nothing), measured on M71's sample; (E) critical CSS inline and the rest late. Recommended A, then D, and C only if the numbers still asked for it; within A, a hashed name (always in step with the page, but a change to the CSS changes every page) or a fixed name (one purge for a change to the CSS, at the risk of a page and a stylesheet out of step for a moment).

The owner: "ok yeah the single cached file (A) sounds pretty good to me. hashed file names sound fine".

Section 3.31 (v10.40), CSSFILE-1 to CSSFILE-5, as M74. D is not in it: the owner hasn't asked for it. A fixed name is worth another look when deploys stop purging everything (issue 74).

## 79. Fan-in warnings in the answer page's preview (2026-12-03)

Seen at every look since before M70 and listed as unassigned. The owner, after M74: "can you tell me more about the fan in warnings?"

Measured on :4600: only the answer page's preview raises them (eight, 22,325 to 27,393 values each; the article's, the explainer's and sign-up's raise none), all from the title's picker (`TitlePicker.tsx:114` and below it). The list is derived in the prop that passes it down, so each small computation that reads it derives it again from the question's 5,600 places and subscribes to all four fields of each. The preview's headline is drawn after 1,203 ms and the frame holds 72 MB, against 347 to 496 ms and 42 to 54 MB for the other three; how much of that is the fan-in isn't known. The worst before M73 (38,979, from the inline picker script) went with that script. Typing shouldn't be slowed, since other entries' places don't change while a page is edited; not measured.

Offered as a short fix. The owner: "go ahead and do it now". Section 3.32 (v10.41), WIDE-1, as M75.

Settled in M75 (WIDE-1, closed 2026-12-03): the answer page's preview raises none. Three of the build session's ten were not the picker's (the table's links, the chart's drawing and its download menu) and went with it.

## 80. A picked phrase of two words: the underline breaks and the words sit on two baselines (2026-12-03)

The owner, with a capture of "Rhode Island" in an answer's title and the element selected (`label.uf-picker`): "unrelated issue to note: picker dropdown for multiple word values is not matching live site rendering (underline doesn't continue across both words and words are not baseline aligned)".

Measured on :4600, the Rhode Island unemployment answer, the same on the page and in the preview: the first run's underline ends at 478 px and the last word's starts at 486 (each run carries a 4 px margin on both sides, and the underline is each run's own background); the first run's box ends at 431.8 px and the last word's at 430.2, since the last word is in an inline-flex box centred on the chevron. Not from M73's change to the picker: so since 5741057 (2026-11-25), which made the words one phrase.

Section 3.33 (v10.42), PICK-3, as M76.

Also asked this day and left with the owner: whether to fix the editor's JSON input, which warns (HUGE_FAN_IN) when a block whose JSON holds over 2,000 values is selected. On a sample of 400 answers and 300 articles, 7 of 1,018 chart JSON fields and 3 of 137 tables are over it, the largest 3,806. Recommended leaving it for the next editor work. The owner: "i'd rather you just queue the json field issue to be fixed now". WIDE-2 (v10.43), in M76.

Settled in M76 (PICK-3, closed 2026-12-03): one underline from 4 px before the first word to 4 px after the chevron, the words on one line, on the page at 1280 and 390 and in the preview; the build session measured it within 0.1 px of the kept copy of live. The JSON field (WIDE-2) went with it: selecting a chart with 84,347 characters of JSON raises no warning.

## 81. The editor's mark is the logo's outline filled in (2026-12-03)

The owner, with the editor's corner selected (`img.cms-brand-logo`, `/brand/mark.svg`): "where did this logo come from? it doesn't look quite like a usafacts logo that i'm familiar with the way it's filled in".

It came from M69 (203852f, BRAND-2, which asked for "a square mark taken from the logo files already in the app"). The build session took the one path of `src/icons/svg/usafacts-logo.svg` (the icon file from cms-application) and put it on a magenta square. In the logo file that path is a line: `fill="none" stroke="#E1197A" stroke-width="2.07668"`. In the mark it is `fill="#FFFFFF"` with no stroke, so the line drawing of the country became a solid shape. The site's own app icon (asked from usafacts.org for BRAND-1) is a white line on the magenta square. Shown to the owner side by side.

BRAND-2 now says the mark is the line (v10.44); in M76.

Settled in M76 (closed 2026-12-03): the mark is the logo's line in white on the magenta square, thickened to about 1 px at 24 px so it reads.

## 82. Block outlines in the usafacts preview are magenta, like much of the site (2026-12-03)

The owner: "I don't think using the usafacts magenta as the color for block outlines in the editor works very well. because there's a lot of that color on the site already, it doesn't contrast very well. I think the previous blue was probably better. The pink highlights in the rest of the editor look pretty good though."

Cause: the preview's overlay takes the editor's accent (`packages/editor/src/page-editor/preview.tsx` sends `--cms-accent` as `--cms-overlay-accent`), so since M69 gave usafacts a magenta accent (BRAND-2) its outlines, labels and drop targets are magenta over a site that uses the same colour. Before M69 they were the editor's default accent, `#2f5fe0`, the same in both themes.

BRAND-2 now says so (v10.45): a theme may give an `outline` colour for what the preview draws over the site; usafacts sets the blue; left out it follows the accent, so the demos, whose outlines have always followed their accents, don't change. The rest of the editor keeps the magenta. In M76.

Settled in M76 (closed 2026-12-03): a selected block's outline and label are `rgb(47, 95, 224)` in both themes; the accent and the rest of the editor are unchanged.

## 83. Two things M76 turned up, with the owner (2026-12-03)

Neither is built.

- A preference can be lost if the tab closes in the moment after it is set. The editor stores a preference (a saved search, a list's columns and widths, the theme) without waiting for the server's answer, with an ordinary request. Moving inside the editor is safe: the request carries on and the value is already in memory. Closing or reloading the tab before the answer can cut the request off. Found because a test did exactly that (reference's FILTER-6, hardened in 8a83e6a). The build session's suggestion: mark the request to outlive the page (`keepalive`), or send what is waiting when the page is hidden.
- At 1280 wide, live's answer title breaks its first line one word later than ours ("in" stays on the first line on live). Seen by the build session while measuring PICK-3 against the kept copy; it is the title's width or font, not the picker. Not measured further.

## 84. The elections page: empty spotlight cards, and a heading's highlight (2026-12-04)

The owner, of `/elections` on :4600, with a spotlight card (`span.uf-spotlight-chart`) and the words "midterm elections" in a heading selected: "a few of these \"spotlight chart\" cards on this page are empty. also the highlight on the heading does not match the live site"

Measured against the kept copy of live's page, replayed offline, at 1280.

- The cards. `SpotlightArticle` draws a picture only: the block's own image, or the still picture a Datawrapper chart's code names. A picked Flourish chart draws nothing. On this page three of the four cards pick a Flourish chart and are empty; across the site 21 of 36 are (16 by id, 5 embeds), and 14 Datawrapper picks show the still picture. Live draws the picked chart live in each, scaled to fit under the caption, with the pointer off it. `FeaturedVisualization` already does this (IMP-9, `ScaledChart`), and its note says "as live's spotlight chart"; the spotlight itself was never given it.
- The highlight. The stored run carries three marks in this order: highlight, theme highlight (magenta), text size. Ours nests them in that order, so the two `mark` elements are outside the size's span and sit at the heading's own 20 px: a 24 px band under 64 px words. Live has the size outside and the highlight inside, so its band is the full 75 px line.
- Found beside them: the page's title breaks after "Midterm" where live keeps "Midterm elections" on the first line. Live's title column is 822 px, ours 790 at the same page width. Likely the same as issue 83's second note.
- A trap in measuring: ours is 15 px narrower than live in a headless browser, because `scrollbar-gutter: stable` is still reserved there. A reader's browser gives both the same width.

Section 3.34 (v10.46): SPOT-1, MARK-1, WRAP-1, as M77.

Settled in M77 (closed 2026-12-04): on `/elections` the four cards draw their charts inside their panes (Flourish by id, an embed, Datawrapper), the four highlights are 75 px tall on 64 px words, and the title column is 822 px with live's break; the same in the preview. The answer title's early break (issue 83) was the headless gutter, not a fault.

## 85. A spotlight card with no title and a chart that couldn't be loaded (2026-12-04)

The owner, of the first spotlight card on `/crash-course/campaign-funding` on :4600 (after M77's change), with the card selected: "why isn't this card rendering correctly?"

Two faults, both older than M77; M77 only turned an empty pane into a line that says the chart failed. Measured against live's kept copy of the page, replayed offline.

- The chart. This card's pick names its chart by a data address (`remoteJsonUrl`), the only one of the 36 that does; one featured visualization does too. The pick stores the address as text, and the chart component reads only an address that came through the site's reader of chart data (`remoteJsonSource`, which keeps one file per address in `.data/flourish`), so there is nothing to draw. The address is also not the one the answer's own chart uses now (the card keeps the copy made when it was picked in Builder), and that older file isn't among the kept ones. Live asks `staticweb.usafacts.org` for the stored address and draws a 352.5 by 256.9 frame.
- The page. The block has no `page`, so no title, no description and no link. Live's card links to the answer the chart came from, with its title and description. 4 of the 36 cards have a chart and no page. The other card on this page, which points at an article, has its page (and is hidden by its own stored style on live and here).
- The line "This chart couldn't be loaded." is scaled down with the chart to under half size, and its "Try again" can't be reached inside a card.

Section 3.34 (v10.47): SPOT-2, SPOT-3, in M78.

Settled in M78 (closed 2026-12-04): the card links to its answer with its title and description and draws its chart, on the page and in the preview; the import's page field takes an answer, and the four cards got their pages in the re-import.

## 86. A failed render was kept as an empty page (2026-12-04)

The build session, in M77: "a render that fails is cached as an empty page with a 200. /elections was 15 bytes with x-cms-cache hit until a stylesheet change gave it a new key." Seen on the dev server; not yet known for the production build. Behind a CDN the empty answer would be kept for the page's lifetime.

Section 3.35 (v10.47): FAIL-1, in M78, first.

Settled in M78 (FAIL-1): a drawing that fails is a 500 with `no-store`, nothing kept, and logged. The cause: the stream resolved with what it had drawn, nothing, and the host kept it as the page; the production build did the same.

## 87. A card broken into pieces: a link inside a link (2026-12-04)

The owner, of the answer `/answers/how-much-are-candidates-spending-for-the-midterm/country/united-states` on :4600 (reached from the campaign-funding card once it had its link), with a capture marked around a card: "what's going on here on this page?"

Read from the page in the owner's browser pane. The card is a `BasicCard` of type Large in a fragment (`9c4cae2a56e14ec2a537dce85e9101a4`, block `builder-ebc730e365674b55bde0822c758fac4f`). It has a `url`, so `BasicCard.tsx` draws the whole card as an `a`; its description ends in a link ("compiled it for you here."). The server sends an `a` inside an `a`, and the browser's parser closes the card at the inner link: what is on the page is three `a.uf-basic-card` pieces (844 by 132 with the title, 852 by 280 empty, 852 by 159 with the description) and the card's text column outside them, 420 px tall, over the heading that follows. Seven published pages use the fragment (one answer, six articles); none has a kept copy of live. No other linked basic card with a link in its description turned up in the basic pages, articles, fragments or the first 3,000 answers; other components that are one link weren't counted.

Section 3.36 (v10.48): NEST-1, NEST-2, as M79.

Settled in M79 (closed 2026-12-04): a linked card whose text holds a link is a box with a link over it and the inner link above, one whole card on the page and in the preview; the shared page sweep now fails on a link or button inside another. Two colour differences on that card are left as notes (the title and the description sentence are greyer on live).

## 88. A button with its label on its lower edge, in columns that are stacked (2026-12-04)

The owner, of `/reports/state-of-the-union/defense` on :4600, with the Columns block at the page's foot selected (`div.cms-columns`, a button "Previous: Immigration" above a link "Return to SOTU 2026 home"): "this button looks kind of broken"

Read from the page in the owner's browser pane and from the stored blocks (entry `5152334107d64a8884f627ecc986cf53`).

- The button (`builder-9e9bc4d2…`) has stored styles `padding-bottom: 1.25rem` and, from `md`, `padding-bottom: unset`. They are on the `a.uf-btn` itself, so from `md` the button's own bottom padding is gone: it is 39 px tall with padding 16, 24, 0 and the label on its lower edge.
- The Columns block (`builder-7e72febf…`, two columns at a third and two thirds, 90 px apart, stacked on mobile) has stored `display: flex` and `flex-direction: column`, with its padding, radius and background. They are on `div.cms-columns`, which is the grid, so the columns are stacked at 844 px wide.
- The link's block has stored auto margins, which push it to the right of its stacked column.
- On live these stored styles are on a wrapper around each component. The page has no kept copy.

Section 3.37 (v10.49): STORED-1, STORED-2, as M80.

Settled in M80 (closed 2026-12-04): a stored unset from a breakpoint up ends the narrower stored value, and a stored column on Columns is the wrapper's; the row is live's at 1280 and 390, on the page and in the preview.

## 89. A highlight cut in three by a note (2026-12-04)

The owner, of `/reports/state-of-the-union/immigration` on :4600, with the sentence "There were 70,805 people in ICE detention as of December 31, 2025." marked on a screenshot: "the annotations inside of highlighted text on the state of the union pages doesn't match how it's rendered on the live site"

Read from the page's markup.

- The sentence is one highlight in the stored text. `annotate` (packages/solid/src/RichText.tsx) cuts the text node at the note's words, so three `mark`s are drawn: the words before, the note's words inside `label.cms-annotation`, and the words after. Each has its own edges, so there are gaps on both sides of "ICE detention", and the book is after the middle `mark`, on white.
- Live puts the note's wrapper around the words where they stand in the text, inside the highlight, so the highlight is one piece and the book is in it.
- Of four State of the Union pages read: immigration has eight notes, six inside a highlight; defense has one, inside a highlight ("six US cities"); home and economy have none.

Section 3.38 (v10.50): ANNOT-1, with M80.

Settled in M80: a mark is drawn once over the texts it covers and a note goes inside it; one highlight with the book on it, as live's.

## 90. A carousel too tall until its charts are drawn (2026-12-04)

The owner, of the first chart carousel on `/reports/state-of-the-union/home` on :4600: "when the page first loads, it seems like loading skeletons in the other charts in this carousel are causing the height of the whole thing to be too tall. once i scroll through all of them and they all have a chance to load then the height seems to match the live site"

Read from the page in the owner's browser pane at 1918 wide, and from live's in the tab beside it.

- The first carousel is 937 px tall (its track 897). Slide one's chart is drawn at 403 px; slides two and three are waiting, each at the placeholder's 575 px, and the track is as tall as its tallest slide.
- Live's same carousel is 695.3 px, with its three frames loaded at 402.3, 369 and 369 px: live loads every slide's chart with the page.
- All six carousels on the page are the same: 868 to 909 px with waiting slides at 575.

Section 3.39 (v10.50): SLIDE-1, with M80.

The owner, later the same day: "i understand the reasoning for only loading flourish charts when they get within 600px of the viewport, but I think the live site just loads them all at once which avoids some other layout issues like the chart skeleton height thing on the carousel"

Live does load them all with the page (every frame on its State of the Union home has its height with no scrolling). No requirement asked for the 600 px wait; it is in `FlourishLive.tsx`, `frame.ts` and `ScrollyTelling.tsx`. SLIDE-2 (v10.51): charts are started with the page, with the cost measured first.

The owner, asked whether the cost should be able to stop it: "i'd rather the flourish charts just match live for behavior. they're definitely one of the biggest perf impacts on the live site and I have thoughts about trying to address that but for now I think we leave the behavior as similar as possible"

SLIDE-2 from v10.52: as live's, with the cost written down and stopping nothing.

Settled in M80: a waiting slide adds no height and every chart starts with the page, as live's do; the six carousels come to their heights with no paging. With Flourish's real frames two of them are 8 and 15 px under live's kept copy, from the frames' own heights.

## 91. The update status is a row where live's is a column (2026-12-04)

The owner, of `/reports/state-of-the-union/budget` on :4600, with `div.uf-update-status` selected ("Updated Feb. 11, 2026", "Refreshed annually"): "the layout of this update status component doesn't match the live site"

Read from the page in the owner's browser pane at 1918 wide.

- The status is in a grid item of two columns (190 px). It is a row: the 48 px circle, a 16 px gap, and the text in the 126 px left over, so the date is on two lines (42 px) with the cadence line under it.
- Live's is a row below `lg` and a column from the left from `lg` up, so there the date has the item's whole width and is on one line.
- Ours has the column only for the first status of an answer page with a banner (answer.css). The block is on 7 basic pages and 31,739 answer pages.

Section 3.40 (v10.50): STATUS-1, with M80.

Settled in M80: a column from lg up and a row below, as live's, wherever the status is.

## 92. A table's two-word name underlined under its first word only (2026-12-04)

The owner, of `/answers/how-long-do-people-wait-for-subsidized-housing/state/kentucky` on :4600, with the link "New York" in `th.uf-table-name` selected and a capture of rows 4 to 6 ("New Jersey", "New York", "Connecticut"): "these links to sibling pages within tables seem to render incorrectly when the state name is more than one word"

Read from the page in the owner's browser pane, and from live's kept copy of the same answer for Wyoming, replayed.

- `Table.tsx` draws a name as its first words, a no-break space, and its last word in `span.uf-table-last`, which is `inline-flex` (table.css), as live's table does. The link's underline doesn't pass into an `inline-flex` box, so the last word has none: the span computes `text-decoration-line: none`.
- Live's span is `inline-flex` too and carries an underline of its own (it computes `underline`), so the whole name is underlined.
- A name of one word is right on both sides: the word is outside the span, which is empty. The link's box is the same on both sides (New York 70 by 28.2, New Hampshire 111.2 by 28.2).
- 13 of the 52 names in this table have two words or more.

Section 3.41 (v10.53): TLINK-1, with M80.

Settled in M80: the last word's box carries the link's underline.

## 93. The preview starts charts inside closed dialogs (2026-12-04)

Found at M80's close, in the look at the editor's preview; not from the owner.

- With SLIDE-2 every chart starts with the page. On the page, a chart inside a closed dialog is still left alone (its box has no state and no frame document is asked for): `/reports/state-of-the-union/immigration` has three, and asks for 8 frame documents for its 8 visible charts.
- In the editor's preview the same three are started in frames of 0 by 0, and Flourish's page logs "<rect> attribute height: A negative value is not valid" for each: 38 errors on immigration, 8 on defense, within about a second of opening.
- The page itself logs none at 1295 or 1575.

SLIDE-3 (v10.55), first in M81.

Settled in M81: a chart starts once its box is drawn, so one in a closed dialog waits and then starts at its size; the editor opens immigration and defense with no console error.

## 94. The dev server answers 504 while it re-optimizes a dependency (2026-12-04)

Found by the build session in M81; not from the owner.

- The charts spec's SLIDE-2 test failed in five of `check`'s runs on a 504 "Outdated Optimize Dep", and passed alone each time.
- The host's dependency scan crawls only the editor's client entry and finds nothing, so Vite finds `@flourish/live-api`, lucide, floating-ui and tiptap when a page first asks for them, re-optimizes, and answers the requests already in flight with a 504.
- It is the dev server only; a built app has no such step. A person can meet it as a page that fails once after a restart.

OPTDEP-1 (v10.56), as M82.

Settled in M82: the dev server's scan is given the files behind its virtual entries, so it optimizes once at the start and not again.

## 95. A test run asks staticweb.usafacts.org for a file (2026-12-04)

Found and reported by the build session in M82; not from the owner.

- The charts fixture's "kept" chart names an invented file on `staticweb.usafacts.org`. The dev server reads a remote chart's data when it draws the page unless a kept copy exists, and charts.spec writes that copy only inside CHART-8.
- So the specs before CHART-8 make the e2e dev server ask that host for the file, which it answers 404, on every `check` and `verify` run that includes charts.spec.
- The standing rule is one kept file per address and no test asking a live host. The build session closes it before M82's `verify`.

Settled in M82 (9f26c850): in a test run every remote read goes to a stand-in that lists the address and answers 404, and kept copies go to a folder of the run's own. The runs had asked that host since 998947a3 (2026-11-22), about once per run of usafacts' browser tests: at least 400 requests by the build session's estimate, each answered 404.

## 96. A chart with no description still offers "This chart described" (2026-12-04)

The owner, with the button selected on `/reports/state-of-the-union/immigration` (the first chart, "In FY 2024, 2.8 million immigrants arrived in the US."): "on the live site, this chart doesn't have a "chart described" sheet, and on ours here the sheet ends up being empty of description text when it's open".

- Builder holds `<p><br/></p>` as that chart's description, the editor's value for a text someone emptied. The import made it a document of one empty paragraph, and the Chart wrapper shows the link whenever the document has any node.
- Live's "explain this chart" draws nothing when the description's plain text is empty, and its code says the empty pattern is why.
- 12 charts on 9 published pages hold such a description: six State of the Union pages (budget 1, defense 2, economy 1, home 1, immigration 2, standard of living 2) and three articles (the budget process, law enforcement's jurisdiction, getting kids to school). Two of them have a link text of their own ("How does the government issue debt?", on economy and immigration).
- The Interactive chart wrapper tests its description the same way.

DESC-1 (v10.57), as M83.

Settled in M83: both wrappers ask one helper whether the description's plain text is empty, and the import stores no description for Builder's blank one. After the re-import the nine pages draw 4 links, each with its text.

## 97. Scripts written as strings (2026-12-04)

The owner, reading `apps/usafacts/src/site/SiteHeader.tsx` at `const DISMISS`: "i was just taking a look at the code and noticed these inline scripts. how many instances of inline js are there across all the components implemented for the usafacts site? i'd much prefer these be implemented in solid code thats typecheckable, etc if possible. i'm guessing this instance on the header was in order to prevent the header from loading solid on every page, but frankly I don't think the cost of that is too high. if this file is truly the only place such inline scripts occur then it might be acceptable as a carve-out, but I don't want it as a regular pattern".

Four, in three files:

- `site/SiteHeader.tsx`, `DISMISS`: an open dropdown (the header's "More", a chart's downloads) closes on Escape and on a press outside. On every page, 468 characters.
- `site/SiteHeader.tsx`, `SLIDE`: the header slides away going down past 80 px and comes back going up. On every page, 487 characters.
- `shared/motion.ts`, `MOTION_SCRIPT`, sent by the header: holds a dialog's close while it animates, where the browser can't (Safari and Firefox today). On every page, 1,471 characters.
- `pages/article-page/viz-header.ts`, `VIZ_HEADER_SCRIPT`, sent by the viz banner: the header is grey while a grey viz banner shows. On articles with that banner.

Everything else a page carries in a script tag is data (JSON-LD, the islands' data) or Solid's own start-up; the 35 interactive blocks are islands. The owner's guess is right: a page with no interactive block sends no client script at all (`/guides-and-reports`, a tag's index and the not-found page, of ten looked at), and these strings are how the header still works there. Outside the app, the host package writes one for the head (a reader's light or dark scheme, before first paint), which usafacts' pages don't send, and one for the editor's theme.

TYPED-1 and TYPED-2 (v10.58), as M84.

Settled in M84: the four are typed code (a header island, a dropdown island, a module for the dialogs' closing motion), every page loads the client script, and `check` fails on a script written as a string, with no exceptions.

## 98. A text moves when it is clicked to edit: an empty heading (2026-12-04)

The owner, with the empty `h3` selected in the Rich text under "1. Open the install page" on `/claude-connector`, in the editor: "this particular rich text block has layout shift when clicking to edit. it looks like maybe it's because there's an empty h3/newline above the text in the block that doesn't get rendered normally but does when inline editing?"

It is that. Measured at 1295 and in the editor:

- Builder holds `<h3></h3><p>…</p>`; the import keeps it as a heading with no content, then the paragraph.
- On the page the empty `h3` is 0 high with no margins, and the text starts 20 px under the section's heading. Live's kept copy is the same: 0 high, 20 px.
- While editing, ProseMirror puts its trailing break in the empty heading, which is then 36 px high, and the text starts 56 px under the heading: a 36 px jump.
- An empty paragraph doesn't jump: the import leaves out a paragraph that draws nothing on live (PROSE-2), and one made in the editor is a line on the page (`p:empty`, a line high).
- Published pages hold 131 headings with no content on 76 pages: 101 on 52 answers, 18 on 12 basic pages, 10 on 10 articles, 2 on 2 explainers. (First written as 262: the count's path reached each heading twice; the build session's count is the right one.)

PROSE-6 and SAME-5 (v10.59), as M85.

Settled in M85: the import leaves out a heading with nothing in it, the page ends a block as the editor does, and after the re-import the text is 20 px under its heading before the click and while editing.

## 99. The outline around an accordion item's text while it is edited (2026-12-04)

The owner, with the editing element selected in the fourth item of the Dropdown list on `/claude-connector` ("What is USAFacts?"): "there's kind of an odd focus outline on this text when editing it within the accordion component".

Measured in the editor's preview:

- The dashed outline (1 px, 1 px out) is drawn around the element being edited, `.uf-dropdown-body`, which is the item's whole body: 884 wide with a padding of 16, 20 and 48 px. The text inside is 844 wide.
- So the dashed box starts 20 px left of the text, ends 20 px right of it and takes in 48 px of empty space under it. A Rich text block's has no padding, and its dashed box sits on the text.
- Beside it, and mine, not the owner's words: the selected block's blue outline is the list's own box, 844 wide, and the items reach 20 px past it on each side. Its left line runs down the first letters of every item and its right line through the chevrons.

RING-1 and RING-2 (v10.59), as M85.

Settled in M85: the preview draws the dashed outline on its overlay around the text's own box, and a block's outline takes in what is directly inside its root.
