# Code-First Visual CMS — v10 Requirements: The Editor After the Owner's Review

Status: v10.10 (2026-12-02), in DOCS-1's list from v10.0. 10.10: section 3.15 and M66, from issues 53, 55 and 59: a Raw HTML block and a sheet are drawn in the preview as the page draws them (RAW, SHEET), and the site adds what live's route adds, "Keep exploring" and structured data (MORE, LD). 10.9: section 3.14 and M65, from issues 46 and 51: a site declares a page in code (ROUTE), and a field can be marked as set once or never a person's (LOCK). Also LOAD-5's clause on the fidelity run, settled by the owner: Datawrapper keeps the skeleton. 10.8: section 3.13 and M64, from issues 47 and 48 and the look at M63's end: charts load behind a skeleton and draw in the preview (LOAD), and a route's own parts are drawn (TOP). 10.7: seven requirements added to section 3.12 and M63 as it was built, from issues 43 to 45, 49, 50 and 52 (ASIDE-1, ASIDE-2, NOTES-2, FRAME-1, BAR-3, TILE-1, FILL-2). 10.6: the third round's first part, section 3.12 and M63, from issues 40 to 42; the preview is held to the page (SAME). 10.5: the second round, section 3.11 and M62, from six more things the owner noticed. 10.4: CHOOSE-5, from the look at M59's end. 10.3: CHANGED-6, from the look at M57's end. 10.2: SMALL-13, from the look at M55's end. 10.1: no browser check per requirement; the spec's owner does one quick look at each milestone's end (section 5). Written from the owner's review of the admin on 2026-11-27 (33 issues, `docs/EDITOR-ISSUES.md`), the causes found on 2026-12-01 (`docs/PLAN-v10.md`, sections 1 and 2), and the owner's answers the same day (section 4 here). M55 was started on the owner's word on 2026-12-01, and each later milestone follows once the one before is verified (section 5).

---

## 1. Where this comes from

The owner went through the admin on the real content and recorded 33 issues, each kept in their words in `docs/EDITOR-ISSUES.md`. Asked to plan the work, the brief was: "Try to find ways to generalize problems whenever possible to improve the quality of the codebase and make things consistent and resilient."

Most of the issues are seven general problems seen from different screens (the plan's section 1). This document is organized by those, not by issue; each requirement names the issues it answers in square brackets.

## 2. Rules carried over

These hold for every milestone, as before:

- The Builder export archives stay out of git. Nothing made from the real content goes into git: an audit's report with names and counts may be summarized in PROGRESS as numbers, and the report itself is written outside git.
- `~/work/cms-application` and `~/work/cms-application-plugin` are read, never changed, and no component code is taken from them. Where this document says a component "does what the live one does", the behaviour is read there and written here.
- No service the live site uses is called. usafacts.org is not asked for anything new.
- Interface copy is plain, short and slightly formal. Every string v10 adds or changes is listed in `docs/STRINGS-v10.md`.

## 3. Requirements

### 3.1 Small faults (SMALL, WORDS)

Each is visible at once and needs no design.

- **SMALL-1 (MUST): an asset's thumbnail loads in every layout.** The list layout asks for a width the server does not serve (80) and gets a refusal. A thumbnail is asked for through one helper that only asks for a served width. [30a]
- **SMALL-2 (MUST): a tree keeps what a person opened.** A row opened by hand stays open when the selection moves; the selected row's ancestors are opened as well, never flipped shut; the selected row is always shown and marked. In the asset folder tree and in the folder dialog, which share the fault. [27c]
- **SMALL-3 (MUST): a folder's count and its list agree, and the counts can be read.** A folder that holds only folders does not say "0 of 0"; the tree's counts are not covered by its scrollbar. [27]
- **SMALL-4 (MUST): a sort the server cannot do is neither offered nor obeyed.** An address that asks for one shows the list unsorted and says the sort was left out, as URL-3 says of any part that cannot be read. Today `?sort=$uses` gives an empty list and no message. [found in review]
- **SMALL-5 (MUST): Redirects and Scheduled are as wide as the other lists.** [31]
- **SMALL-6 (MUST): a column that sorts shows that it does.** Sorting by a header click is built, and nothing shows it until a column is sorted. Every sortable header carries a mark at rest and a stronger one, with its direction, when sorted. Status sorts too. [1]
- **SMALL-7 (MUST): "Last changed" is a column on every list, shown by default.** It is the entry's own last-changed time: the one Builder kept, which the import already preserves, moved to now by a save or a publish here. "Published on" is offered beside it. The authors' "Updated date" field on answer and article pages is a different thing and stays a field. [1]
- **SMALL-8 (MUST): a condition with one value reads "is".** "Page type is Basic page"; with several, "Page type is any of: Basic page, Article page". [3]
- **SMALL-9 (MUST): a menu that scrolls shows that it does, and one that has room does not scroll.** The Add filter menu is cut at 320 px with nothing to say more is below. [4]
- **SMALL-10 (MUST): a page's Path comes directly after its Title,** wherever the page's fields are listed. The order is core's to give. [20]
- **SMALL-11 (MUST): making a folder is "New folder", from a button beside the trail,** not "New folder in it…" inside a menu. [29]
- **SMALL-12 (MUST): the explainer page type is labelled "Explainer page".** Only the label: the type's name is Builder's model name and stays. [5]
- **SMALL-13 (MUST): a list's name column is never squeezed away.** Found at M55's end: with "Last changed" added, the Title column on All pages is 32 px wide in a 1024 px window, and the titles cannot be read. The column that names the row keeps a width a title can be read in; when the columns do not fit, the others give way first (a shorter date, a status that takes less room), and after that the table scrolls sideways. Checked at 1024, 1280 and 1440. [found at M55's end]
- **WORDS-1 (MUST): "References" and "Referenced by", everywhere.** The filter's columns, the card on an entry, the dialogs that refuse a delete or an unpublish, and the asset library. "References": what this entry refers to. "Referenced by": what refers to it. [4, 10]
- **WORDS-2 (MUST): the two-step reference filter is no longer offered.** An address or a saved search that carries it is read as URL-3 says. This withdraws v9's REF-4. [4]

### 3.2 The import, checked against Builder (AUDIT, LEGACY, OFFER)

The import keeps what it cannot place, and nothing compares its result with Builder. Three symptoms came of that: "Legacy" groups on pages and components, inputs that lost their choices, and components offered that Builder never offered.

- **AUDIT-1 (MUST): one command compares what the import made with what Builder has.** From the export's registry and models, the loaded config and the database, it reports:
  - each input whose kind or choices differ from Builder's;
  - stored values that are not among their field's choices, with counts;
  - each undeclared key the content carries, with how many entries or blocks fill it and whether anything in the site reads it;
  - each component the Insert panel offers that Builder does not, and each Builder offers that the panel does not, by page type;
  - components no block in the content uses.
- **AUDIT-2 (MUST): it runs with generate and with load, and what it finds is either fixed or accepted by name.** A difference the config accepts carries its reason there, as `discard` does. The import's closing report gives the count of differences not accepted; M56 ends with that count at zero.
- **AUDIT-3 (MUST): an input with a list of choices is a choice field, whatever Builder calls its type.** Builder's Breadcrumb declares `type: 'string'` with two choices; the generator keeps choices only for `enum` and `select`, so 64 inputs and one model field became free text. The rule is fixed in the generator and the fields corrected in the hand-kept schema. A stored value outside its choices is reported, never dropped. [7]
- **AUDIT-4 (MUST): Builder's default `page` model is not imported,** and its type leaves the schema. [2]
- **AUDIT-5 (SHOULD): an address target given as a list is read,** which is why that one page had an address made from its id.
- **LEGACY-1 (MUST): the import keeps an undeclared key only when the config names it.** The rule "kept when over 5% of entries have it" goes. A key not named is dropped and counted in the report. [19, 22, 24]
- **LEGACY-2 (MUST): a value this site reads is a real field,** with a kind, a label and a group that says what it is for. Found so far: the explainer's `pickerJson`, the guide's `thumbnail` and `highlightColor`, the tag index's `title`, the chart wrapper's `shareImage` and `chartDefinition`, the photo banner's jump link, the wavey container's `color`, and the related-pages brand block's `background`. [24]
- **LEGACY-3 (MUST): for a value this site does not read, the live site's code decides.** The owner: "i'm pretty sure they're mostly still in use in live site code, that can be used as reference to decide how they should be handled. if any are truly unused by live site code then they can be discarded". Where the live code reads it, it becomes a real field and the component here does what the live one does with it. Where nothing in the live code reads it, the import drops it. Each key's outcome is recorded with the file that settled it. [24]
- **LEGACY-4 (MUST): after the re-import, no model or component of usafacts has a "Legacy" group or a `legacy` field.** [19, 22, 24]
- **OFFER-1 (MUST): a component can be kept out of Insert and still be drawn.** The component's definition says whether it is offered, and on which page types. A component not offered is absent from the Insert panel, its search and the command palette. A block of it that is already on a page is drawn, selected, edited, moved, copied and deleted as any other; nothing in existing content is refused. [14, 15]
- **OFFER-2 (MUST): usafacts offers what Builder offers.** The owner: "I expect only the components that currently show up as options in Builder for the live site to be displayed in this menu". That is the live menu's groups, and a "Custom components" group holding the twelve Builder lists under that name (Jump to Section Button, Answer card, Modal Trigger Button, Date picker, Interactive Inflation Calculator, Manual Related Cards, Pcm entry, Geo Based Related Pages, Swooshy header, Video Player CTA, Video Player Modal, Analytics video). Names are matched ignoring case and spaces. Where Builder limits a component to certain models, it is offered on those page types only. The groups "Not in the live menu", "Hidden in Builder", "Builder" and "Not registered" go; of Builder's own components only Raw HTML stays offered. A registered component that is in neither place is not offered and is listed for the owner with its block count. [15]
- **OFFER-3 (MUST): the site header and footer are never offered inside a page or a fragment.** [14]

### 3.3 One meaning of "changed" (CHANGED, HIST)

Today "unpublished changes" means a draft row exists, and a version is recorded only by a publish made here. So the badge, the diff and the history can each say something different.

- **CHANGED-1 (MUST): an entry has unpublished changes when its draft differs from what is published, and only then.** It is settled when a draft is saved, by the comparison the diff already uses: a draft equal to the published version is removed, not kept, and the save's answer tells the editor which it was. No list compares anything when it is read. [13]
- **CHANGED-2 (MUST): everything that shows or uses that state agrees:** the badge in lists, in the editor's top bar, on forms and in the region inspector; the Status filter; whether Publish and Discard are offered; and the diff. [13]
- **CHANGED-3 (MUST): publishing with nothing changed does nothing,** records no version, and is not offered. [13]
- **CHANGED-4 (MUST): drafts that already equal their published version are cleared once,** by a migration, so the state is true on existing content from the first day.
- **CHANGED-5 (MUST): "Review changes" is a control in plain sight beside Publish,** wherever there are changes to review. The badge may still open it. [12]
- **CHANGED-6 (SHOULD): an edit undone leaves "Last changed" as it was.** Found at M57's end: typing two characters into a title and removing them leaves the entry unchanged, as CHANGED-1 says, but its last-changed time is now the time of the undoing. When a draft is removed because it equals what is published, the time goes back to what it was before that draft. [found at M57's end]
- **HIST-1 (MUST): history always shows the current published version.** For an entry the import published, which has no stored version, it shows a row "Current version · imported" with its time. Versions are stored from the first publish made here. "Not published yet" is said only of an entry that never was. [8]
- **HIST-2 (MUST): history is a table in the page, not a drawer:** when, what kind (published, discarded, replaced), and for each the steps to see its changes and to restore it. [8]

### 3.4 A page's two screens (ABOUT)

A page has a page editor and a details form that shows the same fields again. The owner chose (section 4): the page editor is where a page is edited, and the second screen says what there is to know about it.

- **ABOUT-1 (MUST): a page's fields are edited in one place, the page editor.** The same for a fragment, which also has a canvas. A type with no canvas keeps its form. [9]
- **ABOUT-2 (MUST): the second screen is "About this page", and edits none of the page's fields.** It shows the title, address, type, status and last-changed time; History (HIST-2); Referenced by (USED-1); the redirects that lead to the page, managed with the Redirects list's own dialog; and the actions that concern the whole page (unpublish, duplicate, delete). [9, 21]
- **ABOUT-3 (MUST): the two are linked in plain sight, both ways.** "Edit page" is the screen's main button. The editor's top bar has "About this page", not only inside More actions. Leaving the screen goes back to the list the person came from (URL-4), or to the type's list. [9]
- **ABOUT-4 (MUST): "Other addresses" leaves the Page tab;** ABOUT-2 has it. [21]
- **ABOUT-5 (MUST): a plugin's action sits with the field or panel it acts on.** The top bar draws no plugin actions. The SEO plugin's "Use title for SEO" goes beside the SEO title field, says what it will do, and does not replace a value that is there without asking. [18]

### 3.5 One list page (TABLE, SEL, TYPES)

There are four hand-written tables, two pagers and four page sizes, and no list keeps its headings in view.

- **TABLE-1 (MUST): one table in the design system, used by every list:** all pages and each page type, the structured types, Fragments, the asset library's list layout, Redirects, Scheduled, and the entry picker (CHOOSE-1). It has a gallery entry. [30, 31]
- **TABLE-2 (MUST): what a person needs stays in view while the rows scroll:** the page's heading, the tools, the column headings and the pager. A side column, such as the folder tree, keeps its own head in view, scrolls on its own, and uses the height there is. [27, 30]
- **TABLE-3 (MUST): the number of rows per page is chosen:** 25, 50, 100 or 200, remembered for the person for each list, and in the address when it is not the default. Structured types default to 50 and pages to 100. The server refuses more than 200. Redirects are paged and searched by the server like the rest. [6, 25, 31]
- **TABLE-4 (MUST): a column's width can be changed** by dragging its heading's edge, and from the keyboard. The widths are remembered for the person for each list. [11]
- **TABLE-5 (MUST): the columns' order can be changed where they are chosen.** The order is remembered, and a saved search keeps it with its columns. [11]
- **TABLE-6 (MUST): a reference field can be a column,** showing the name of what it refers to (CHOOSE-4). An answer page's question and geo location are the case in hand. [4]
- **TABLE-7 (MUST): the asset library's list layout is this table:** sorted from its headings, with a name that ends in an ellipsis when cut. The grid keeps its sort select. [30]
- **TABLE-8 (MUST): the asset grid shows whole rows.** Its page is the number of rows that comes nearest the chosen size at the grid's measured columns, so the last row is short only on the last page. [26]
- **TABLE-9 (MUST): quick on the real content.** All pages, sorted by any column at 200 rows, comes back within FILTER-7's bound; indexed where that needs it; measured and recorded.
- **SEL-1 (MUST): selecting moves nothing.** The selection's bar takes the tools' place; no row or tile shifts. In every list. [28]
- **SEL-2 (MUST): one rule for what stays selected.** A selection is kept while paging, searching, filtering and changing folder or layout within a list, and the bar says how many of it are not shown ("3 selected, 1 not shown here"). It is cleared on leaving the list and when an action on it finishes. An action's dialog counts the ones not shown too. [30]
- **SEL-3 (MUST): assets can be deleted several at once,** behind BULK-2's dialog. An asset something refers to is kept and listed with what refers to it; each one deleted has its stored file removed. [28]
- **SEL-4 (MUST): one control for choosing several from a list,** in the design system: it stays open while ticking, searches when the list is long, and works from the keyboard. The Columns chooser (which also reorders) and a filter's choice values use it. [5]
- **TYPES-1 (MUST): Pages is a section of the side navigation,** folding like the groups: "All pages" first, then an entry for each page type. The owner: "I think I actually prefer having them as separate entries in the sidebar. \"Pages\" can be a collapsible section in the sidebar similar to how the other data models are organized." [4, 9]
- **TYPES-2 (MUST): a page type's list is a page list.** Its rows open the page editor, New opens the new-page dialog with the type set, and its default order is the tree order by address. The type's own fields are its filters and columns, which is what makes an answer page's question and geo location filterable where a person looks. [4, 9]
- **TYPES-3 (MUST): earlier addresses and saved searches keep working,** `/admin/content/<page type>` and a page-type condition on All pages among them.

### 3.6 Filters (COND)

The owner: "the only button to start is 'add filter'. this adds a new filter item and lets it be configured in place. Once multiple filters have been added, then an option could appear to use 'any of' vs 'all of'. Maybe at the top level it also makes sense to have 'add filter group' which has its own 'any of' / 'all of' selector."

- **COND-1 (MUST): "Add filter" adds a condition that is set where it stands:** its column, its comparison and its value, each changed in place, and the condition removed by its own control. With the keyboard alone. [4]
- **COND-2 (MUST): "all of" or "any of" is asked once there are two conditions,** not before. [4]
- **COND-3 (MUST): "Add group" adds a group with its own "all of" or "any of",** one level down as FILTER-2 allows. The button "A group of conditions where any may match" goes. [4]
- **COND-4 (MUST): what a filter means and how it is written in the address do not change,** so every address and saved search made before reads as it did.
- **COND-5 (MUST): a reference value is chosen with the entry picker (CHOOSE-1).** [4]

### 3.7 One entry picker (CHOOSE)

- **CHOOSE-1 (MUST): choosing an entry opens a dialog with room,** wherever an entry is chosen: a reference field in the inspector or a form, a filter's value, a link field, a link in rich text. It has a search, a choice of type when more than one is allowed, results in TABLE-1's table (title, address for pages, last changed, status), TABLE-3's paging, and ticks when several can be chosen. The field itself shows what is chosen and a button to choose. [4, 23]
- **CHOOSE-2 (MUST): its search is the server's, paged and narrowed by type.** Typing does not search every type at once unless the person chose all types. Quick on the answer pages; measured and recorded.
- **CHOOSE-3 (MUST): no card view in this version.** The owner agreed a table is enough to start. v9's INPUT-5 cards are withdrawn until the preview work (3.9); a field that asks for them gets the table and no error. [23]
- **CHOOSE-4 (MUST): a type says which field names its entries, and which gives the second line.** Every summary uses them: the picker, Referenced by, a reference column, the bulk dialogs. A field that holds markup is never shown as text. usafacts' answer pages are named by their title, with the address second. [23]

- **CHOOSE-5 (MUST): a search of several words finds what has all of them, in any order.** Found at M59's end: in the picker on the answer pages, "public schools in Alabama" finds two and "alabama schools" finds none, because the words are matched as one run of text. Among 36,000 pages a person types the words they remember. The picker's search and every list's search match each word on its own, in the name or the address, and all must be there. As quick as CHOOSE-2 and FILTER-7 ask. [found at M59's end]

### 3.8 The style tab (BP, CSS)

- **BP-1 (MUST): the breakpoint being edited is chosen, and starts at Base,** whatever the canvas's width. Today it follows the canvas, and the default canvas is 1560 wide, so an edit made there applies only from 1560 up. This changes v2's VIEW-5 and decision 0044. [16]
- **BP-2 (MUST): choosing a breakpoint wider than the canvas widens the canvas to show it; narrowing the canvas below the chosen one returns to Base and says so.** Choosing Base resizes nothing. [16]
- **BP-3 (MUST): an edit that a wider breakpoint hides says so.** Where a breakpoint in force at the canvas's width sets the same property, the control says "Overridden at md" with a step to edit it there. [16]
- **BP-4 (MUST): the panel says in words where an edit applies:** "Applies at every width", or "from 768px up". [16]
- **CSS-1 (MUST): "View all styles", in the Style actions menu,** opens a dialog that shows, and lets a person copy, the selected block's styles for every breakpoint and state as formatted CSS. Nothing is edited there. Where the site rewrites styles on output, it shows what is stored and can show what is emitted. [17]

### 3.9 Fragments (PARAM, BARE, PROTO)

- **PARAM-1 (MUST): a fragment's parameters are chosen in the Fragment tab.** "Add a parameter" lists the fragment's blocks and their fields. The checkbox under every field goes. [33]
- **PARAM-2 (MUST): the Fragment tab says once what a parameter is:** a field each page can set for itself where it uses the fragment. [33]
- **PARAM-3 (SHOULD): a field that is a parameter says so where it is edited,** with a small mark by its label that leads to its entry in the Fragment tab. [33]
- **BARE-1 (MUST): a fragment is drawn as itself,** with no heading and no page padding added around it, in the fragment editor and wherever one is drawn alone. [33]
- **BARE-2 (MUST): one preview frame.** The code that loads a preview in a frame, greets it and scales it is written three times (the canvas, the diff, the picker's cards). It is written once, and 3.9's prototypes build on it.
- **PROTO-1 (SHOULD): a prototype of "parent width".** The owner: "a fragment preview where it's only the fragment … in a resizable box to represent its parent element (possibly with separate toggles for breakpoint styling since the parent element might not match the breakpoint sizes of the overall page)". The site's CSS answers to the window's width, so this is a second width beside the canvas's. [33]
- **PROTO-2 (SHOULD): a prototype of preview scenes.** The owner: "a few sample made-up page templates (including header/footer chrome and some skeleton elements) to show the fragment rendering in different scenarios … the cms would need to allow flexibility for implementation." The site's config names its scenes; usafacts gets three (a card-shaped place, a full-width place, a banner). [33]
- **PROTO-3 (SHOULD): a prototype of a Fragments gallery,** each fragment drawn small and live, loaded as it comes into view. The owner: "possibly something with preview images/thumbnails to browse through … it would be interesting to at least prototype what a better ux here would look like". [32]

The three prototypes are for the owner to look at. They are checked by that look, not by a test, and nothing is specified from them until the owner has seen them.

### 3.10 What this changes in earlier versions

The spec's owner rewords each earlier line at the start of the milestone that changes it, so a test naming the old id is rewritten or goes with it:

- v9's REF-4 (the two-step filter) is withdrawn by WORDS-2.
- v9's USED-1 to USED-3 and REF-1, REF-2 keep their meaning and take WORDS-1's names.
- v9's INSERT-1 loses its last sentence (the groups for what the live menu does not list) to OFFER-2.
- v9's FILTER-5 (how a condition is built) is replaced by COND-1 to COND-3. FILTER-4's page-type dropdown on All pages stays.
- v9's INPUT-5 loses its cards to CHOOSE-3, and its picker becomes CHOOSE-1's.
- v2's VIEW-5 (the breakpoint follows the canvas) is replaced by BP-1 and BP-2.

### 3.11 The second round (BAR, NOTES, OPEN, ROW, THUMB, KEEP)

Six more things the owner noticed on 2026-12-02 while v10 was being built (issues 34 to 39 in `docs/EDITOR-ISSUES.md`), queued on their word: "can you queue all of these issues up to be analyzed more and implemented as new requirements after the current work finishes?"

The milestone starts with the analysis the owner asks for: for each requirement, the cause and the way chosen, written in PROGRESS before it is built. Where the analysis shows a requirement cannot be met as written, the work on it stops there and it is put to the owner.

- **BAR-1 (MUST): the page editor's top bar never draws one control over another, and never looks broken, at any width the editor supports.** With a long title and unpublished changes, in a window 1,219 px wide, the device and scheme controls, undo and redo, and "About this page" are drawn on top of one another. The owner: "The important thing is that things don't end up looking super broken when the screen gets narrower". Checked at 1024, 1280 and 1440 with the longest title in the content. [34]
- **BAR-2 (MUST): how the bar's controls are arranged is thought through again, not only made to shrink.** The owner: "I think there should be some consideration into whether the various controls and labels can be re-organized. For example it might be worth splitting onto two rows and narrower screen sizes to fit everything in without hiding too many details." The analysis lays out the bar's controls by what they are for (where I am and its state; how the canvas is shown; what I can do to the page) and proposes an arrangement for wide and for narrow windows, a second row among the options, that keeps as much in sight as it can. Folding a control into More, or cutting a label to its icon, is the last resort, not the first. The title is cut with an ellipsis before any control is hidden, and is whole on hover. [34]
- **NOTES-1 (MUST): a rich text's word notes stay drawn while it is edited in place,** with the same underline and mark, so entering and leaving the editor moves no line. They are drawn over the matching words as the page view draws them; nothing is added to the stored text. The owner: "If it's too difficult to work that in with the rich text inline editor i'd understand, but it causes some layout shift that I'd like to avoid if possible". [35]
- **OPEN-1 (MUST): a chosen reference's "Open" opens a new tab,** and the icon stays. The owner: "I think opening in a new tab would be appropriate here, the icon can stay." [36]
- **OPEN-2 (MUST): the box-with-arrow icon means a new tab wherever the editor uses it.** Each use either opens a new tab or takes another icon. [36]
- **OPEN-3 (MUST): icons that sit together are one size and one weight, and centred in their row.** The reference row's Open icon is drawn at the small size beside a Remove at the normal size, which is why it looks thinner and sits high. The rule holds for every row of icon buttons in the editor, not only this one. [36]
- **ROW-1 (MUST): in the entry picker the whole row chooses.** A click anywhere in a row chooses it, or ticks it where several can be chosen; from the keyboard a row takes the focus and Enter or Space chooses. The name is not a separate target. The owner would also accept a button in each row; the whole row is taken as the default. [37]
- **THUMB-1 (MUST): a "Keep exploring" card shows its page's own icon or image where the page has one.** The owner: "I thought that pretty much every article / answer page had at least some icon associated with it that could render here … I think the data should be available to render better thumbnails / icons here". The analysis names the field each page type keeps it in and what the live card draws from it; the card reads it; the "USAFacts" mark shows only where a page has none. How many pages of each type still fall back is recorded for the owner. The cards' choice of pages is not made to match the live site's. [38]
- **KEEP-1 (MUST): going back to the page editor shows it as it was left.** The owner chose the second of three ways put to them ("ok, let's try out B"): the last page editor is kept alive, hidden, when a person leaves it for any other screen, and shown again when Back or Forward returns to it, with its selection, its scroll in the outline, the canvas and the inspector, its open tabs, the canvas's width and zoom, and its undo history, and with no loading state. The same for a fragment's editor. [39]
- **KEEP-2 (MUST): what is kept is never shown stale.** On return the editor checks the entry against the server. If it was changed elsewhere meanwhile (a version restored or the page unpublished from About, another tab, another person), it loads again and says so; if it was deleted, the person lands on its list with a message. Changes not yet saved are saved before leaving, as today. [39]
- **KEEP-3 (MUST): one editor is kept, and its cost is known.** Opening another page's editor lets the kept one go, as do signing out and a period of disuse the config sets. The memory it holds on the largest answer page is measured and recorded, and so is the time from Back to the editor being usable, against today's. [39]

### 3.12 The third round, first part (SAME, THUMB, FILL, PER, ASIDE, NOTES, FRAME, BAR, TILE)

Noticed by the owner on 2026-12-02 after M62 (issues 40 to 42 in `docs/EDITOR-ISSUES.md`). Issue 42's cause was looked into the same day and is written there; on hearing it the owner set a standard: "as a core standard I always want pages displayed in the editor to look as close as possible to what they'll look like when rendered independently". SAME is that standard as requirements. As in 3.11, the milestone starts with the analysis, written in PROGRESS before anything is built, and a requirement that cannot be met as written is put to the owner.

- **SAME-1 (MUST): a row a query returns reads the same in the editor's preview as on the published page.** Today an image, link, list of links or rich text field of such a row reaches the preview still wrapped with its references (`{ $rich, type, field, refs }`), because the editor's reading (`resolveContent`) opens the wrappers before it adds the query rows, where the published page's reading opens them after. So every card in the preview draws the fallback mark: 20 of 20 on the amendments tag index, 4 of 4 in an article's Keep exploring, against none on the site. It holds for a block's query, a page type's own query, and a query inside a fragment or a region. [42a]
- **SAME-2 (MUST): the two readings cannot drift apart again.** The editor's reading and the published page's share the step that puts query rows in and opens what is wrapped, or a test holds them equal: one page that has every kind of field a row can carry (an image, an image inside an object, a link, a list of links, rich text with a reference in it, a reference), read both ways, gives the same values to its components. The analysis says which, and names any other place the two readings differ on purpose (the stage read, a region's draft). [42a]
- **SAME-3 (MUST): the preview is compared with the page, mechanically.** For each page the comparison visits, the page editor's preview and the page drawn on its own show the same text, the same images loaded, and the same number of fallback marks; what is the editor's own (outlines, overlays, the marks on regions, a placeholder for an empty slot) is named and left out. It runs in `verify` on the reference app's pages. On the real content it runs over the fidelity quick run's pages at this milestone's end, outside `verify`, and its result goes in PROGRESS as a table: pages compared, pages the same, and each kind of difference found with its count and cause. A difference that is a fault is fixed here where small, and otherwise listed for the owner. [42a]
- **THUMB-2 (MUST): every list that draws a page's picture asks for all of THUMB-1's stand-ins.** Only the two related lists and one page query ask for the banner and the share image today; the tag index list and the article, featured and guide lists ask for the card image alone, so a page without one draws the mark there though it has an icon (9,631 published pages depend on the banner icon). What a card needs of a page is declared once and every such query takes it, so a new list cannot leave it out. [42b]
- **THUMB-3 (SHOULD): the 150 published pages with nothing to show are accounted for.** 114 explainers (58 agency pages, 56 visa pages), 30 basic pages and 6 articles have no card image, banner icon or share image stored. The analysis says, for each group, whether Builder holds an image the import did not bring (then the import brings it, and the audit counts it), and what the live site draws for it, from the Builder export and the kept copies of live pages only. Where live draws something the page already has (an agency's seal, say), the card draws that. Where live draws its own fallback, ours stays, and the count left on the mark is recorded. [42c]
- **FILL-1 (MUST): on every list page, in every way it can be shown, the heading and the tools stay and the pager stays, and only the rows or tiles scroll.** The Fragments gallery takes its whole height today, so the page scrolls and carries the heading, the search, the filters and the pager away. The owner: "seems like the paging bar at the bottom should stay visible while scrolling the gallery similar to how it works on list pages". The rule is the list page's, not the gallery's: a table, a gallery and the asset grid all get it from one place, and a test holds that no list page scrolls as a whole at 1024, 1280 and 1440. A tile's preview still loads only while it is on screen. [40]
- **PER-1 (MUST): over the asset grid the page size control reads "Per page", shows the number really shown, and offers whole rows.** The grid rounds the chosen size to whole rows, and the control is handed the rounded number, which is none of its choices, so it shows nothing chosen. Decided by the owner: "i think \"per page\" would be better for the grid, and i think it should show how many are actually displaying instead of needing it to be a round number. maybe even depending on the number showing per row the dropdown could hold other options that are multiples of that number that are closest to 25, 50, 100?" So its choices are the whole-row counts nearest 25, 50, 100 and 200 at the columns the window gives (28, 49, 98 and 196 at seven across), the one in force is shown, and two that come to the same count are offered once. The list layout keeps "Rows per page" and the four round sizes. [41]
- **PER-2 (MUST): what is remembered is the list size a choice stands for.** Choosing 49 at seven across remembers 50: the list layout then shows 50, and a window with six across shows 48. Agreed by the owner ("sounds good"). [41]

Added while M63 was being built, from issues 43 to 45, 49, 50 and 52, and sent to the build session with the owner's words as each was noticed:

- **ASIDE-1 (MUST): an answer page drawn as an aside asks Flourish for the chart's small form,** as live does (`state.simplified`), so the picture is the whole small chart and not a corner of the large one. In the editor's preview too. [43]
- **ASIDE-2 (SHOULD): every place live hands a chart to Flourish is gone through once** for a setting live adds or changes that ours leaves out, and each one found is brought over or listed for the owner. [43]
- **NOTES-2 (MUST): with the caret at the end of a noted phrase in a rich text edited in place, the caret is drawn between the phrase's last letter and the note's icon,** so Backspace is seen to take the letter the caret is next to. [44]
- **FRAME-1 (MUST): on the page editor's canvas a frame a block draws doesn't take the pointer until its block is selected.** A click, a double click, a right click or a drag that starts over it acts on the block, and the first click selects it. Once the block is selected its frame answers as on the page (hover tooltips, clicks, its own controls) until the selection moves away. For every frame, from one place in the preview. The owner chose this over a frame that never answers: "let's go with interactive once selected and i'll see how that feels"; it is kept easy to switch. [45]
- **BAR-3 (MUST): a table's scrollbar starts below its header row,** and nothing white shows beside the header. For every table the editor draws (the one `DataTable`), in each browser `verify` runs, and with an overlay scrollbar as well as one that takes room. The owner: "maybe the scrollbar should only extend to the bottom of the table tab/header?" [49]
- **TILE-1 (MUST): a gallery tile that has drawn its preview shows it at once when it scrolls back into view.** Today a tile lets its frame go when it leaves the screen and builds it again from nothing on return. Drawn previews are kept while near the screen and for the most recently seen tiles up to a limit the analysis sets from a measurement (the memory held at 12, 24 and 48 kept frames on the real fragments, and the time for a tile to show again, before and after). The first draw may take as long as it does now. The owner: "it makes sense to me that they might take a bit to render for the first time but it's odd that it happens every time the scroll out and then back into view". [50]
- **FILL-2 (MUST): on every form and details page the whole head stays and the fields scroll under it.** The back link, the heading, the status and the actions are one head that does not scroll, on an entry's form, a new entry, an asset's details and About this page, from the same place a list page gets FILL-1. The owner: "the heading \"edit question\" and the back button scroll up and out of view while the buttons/controls stay visible. i think the whole thing should be sticky". When the actions do not fit one row they wrap as BAR-1 has the page editor's do, and the main action is never left alone on a second row. Checked at 1024, 1280 and 1440. [52]

### 3.13 The site against live: charts, and what a route draws (LOAD, TOP)

From issues 47 and 48 in `docs/EDITOR-ISSUES.md`, and from the look at M63's end. On charts the owner (2026-12-02): "I think we should better match what the live site does, which i believe includes a skeleton element (possibly with a set aspect ratio) while the chart loads instead of this fallback image situation". As in 3.11 and 3.12, the milestone starts with the analysis, written in PROGRESS before anything is built, and a requirement that cannot be met as written is put to the owner. Live's behaviour is read from the read-only reference; no component code is taken.

- **LOAD-1 (MUST): while a chart loads, its box shows a skeleton at the height the content gives,** or live's default heights where it gives none (400, 400 and 575 px), and the download image is not drawn in its place. Nothing moves when the chart arrives. For every kind of chart the site draws in a frame (Flourish, Datawrapper), from one place. This replaces the image's part in v7's CHART-3.
- **LOAD-2 (MUST): why charts are left undrawn is found and fixed.** The analysis counts, over the fidelity quick run's pages, on the site and in the editor's preview, how many charts do not draw within the wait, and names each cause (the wait too short for a page with many charts, a chart started while hidden, an error from Flourish, the preview). A chart that would draw on the live site draws here.
- **LOAD-3 (MUST): a chart that cannot be drawn says so, once.** Agreed by the owner ("both defaults sound good", 2026-12-02): the box keeps its height and shows one plain line ("This chart couldn't be loaded.") with a way to try again; the download image is not shown, so no title is there twice. The analysis says what live leaves on screen in the same case.
- **LOAD-4 (MUST): a reader without scripts still gets the chart's content.** Agreed by the owner with LOAD-3: the download image, and with no image the data table, inside `noscript`, so a reader with scripts never sees them. A search engine reads the same.
- **LOAD-5 (MUST): it is the same in the editor's preview** (SAME): the skeleton, then the chart; and the fidelity quick run's chart rows do not fall. Where the skeleton or the failed line stands in a place live leaves empty, the fall is an owner decision, recorded in the fidelity tool and shown with an adjusted score, as OWN-4's grey is: Datawrapper's charts keep the skeleton, where live shows nothing while they load (the owner, 2026-12-02: "keep the datawrapper skeleton for consistency"), and a chart that can't be drawn in the measurement keeps its box and its line (LOAD-3).
- **LOAD-6 (MUST): the page editor's preview draws a live chart as the page does.** Found at the look at M63's end (2026-12-02): on the trade-with-Asia article the site draws 4 of 4 live charts and the preview draws none. The preview is drawn in the browser, and the key the server puts in the page's markup for each chart never reaches it, so each box keeps its download image. With LOAD-1 that image goes, and the preview would show a skeleton that never fills. The key reaches the preview from the server at the time the page is read, as it reaches the page's markup; it is still read from the environment only, never stored with content, never written to a log, a test or a recording. This also meets what ASIDE-1 left: the aside's chart in the preview is the small form. A live chart's data in words (SAME-3's last two pages) comes with it.
- **LOAD-7 (MUST): the comparison of the preview with the page counts charts.** SAME-3 compares text, images and fallback marks, so it passed while no live chart drew in the preview. It also compares, per page, the charts drawn, the charts left on a skeleton and the charts that failed, in `verify` with the stand-in template and once on the real content at the milestone's end.

On what a route draws, the owner (2026-12-02): "this page is completely missing a large banner that exists on the live site `/debate`".

- **TOP-1 (MUST): a basic page draws its video banner from its own fields, as live's route does.** When the page's content format is the video detail page or it has a video address (and for the nested `videoBanner` field, if the export uses it), the banner is drawn above the blocks from the page's title, description, video, thumbnail, byline, episode number, trail and jump link. 12 of the 100 basic pages are missing it today. It is the same `VideoBanner` a block draws, and the page's hidden heading is not drawn beside it.
- **TOP-2 (MUST): every live route is gone through once for what it draws from a page's fields outside its blocks.** For each page type, the analysis lists what live's route puts above, around and below the blocks (a banner, a trail, a byline, a date, sources, a related list, structured data), and whether ours draws it; each one missing is built here where small, and otherwise listed for the owner with its count of pages. Read from the reference app only.
- **TOP-3 (MUST): the fidelity sample covers what a route draws, not only components.** It gains a page for each content format and each part TOP-2 finds, so a missing one shows as a fallen score. `/debate` is one of them. Each new page is asked of usafacts.org once and kept, as the rule is; the owner (2026-12-02): "yep fine to ask the live site for a few more pages". A few pages, one for each format or part, not a crawl.
- **TOP-4 (MUST): what TOP-1 and TOP-2 add is the same in the page editor's preview,** where the banner's fields are edited in the Page tab and a change to one shows in the preview as it is typed.

### 3.14 Pages that are only code, and fields set once (ROUTE, LOCK)

From issues 46 and 51 in `docs/EDITOR-ISSUES.md`. On the search page and the topic listings the owner (2026-12-02): "they should just be in code and not show up as page types in t editor, since there's nothing for a non-engineer user to edit", and, of the two ways put to them, "yeah let's do B". As in 3.11 to 3.13, the milestone starts with the analysis, written in PROGRESS before anything is built: what assumes a page is an entry today, and the answer chosen for each. A requirement that cannot be met as written is put to the owner.

- **ROUTE-1 (MUST): a site can declare a page in code.** An address or address pattern, the queries it reads (with the address's parameters, as a page type's queries read them), its title and SEO values, and the component that draws it. It has no entry and no page type. It is drawn inside the site's layout regions like any page, cached like any page, and drawn again when what its queries read changes.
- **ROUTE-2 (MUST): everything that assumes a page is an entry has an answer, written down.** At least: which wins when a code page's address and an entry's address meet, and where that is refused (when the site starts, and when a person saves a page or a redirect onto a code page's address, with a message that says why); the sitemap; a redirect whose target or source is a code page; a link field's "a page on this site"; the "not found" page; the draft link and View draft, which a code page doesn't have.
- **ROUTE-3 (MUST): in usafacts the search page and the topic listings are code pages.** The two page types (`search-page`, `category-index-page`), their ten entries and the `site-pages` script's part in them are gone. A topic listing exists for each category with an address without anything being made per category. Their titles and SEO values are as they were. They draw as before: the fidelity quick run's rows for `/search` and the listings do not fall, and its sample names them without a type.
- **ROUTE-4 (MUST): a code page is nowhere in the editor.** Not in the navigation, All pages or its type filter, "New page", a picker, the command palette or a list's counts. The regions around it are still edited from Layout. Tag index pages stay a page type: they are a Builder model with content.
- **ROUTE-5 (MUST): the reference app has a code page,** so the feature is tested in `verify` and shown in the gallery's notes, not only used by one site.
- **ROUTE-6 (MUST): taking the two types out loses nothing and leaves nothing.** Nothing refers to their ten entries today (checked 2026-12-02). Their rows and tables go by the same path a removed type's do; a re-import of cms_usafacts, if that is the path, is run by the spec's owner as before.

To settle in the analysis, with the default: a link field offers code pages by their declared label (default: yes, as "a page on this site" would otherwise lose `/search`); whether the page editor's preview of another page can lead to a code page (default: links to it work as any link does in the preview).

On fields, the owner (2026-12-02): "Could we make it possible for data model columns to be marked as non-user-editable in code?"

- **LOCK-1 (MUST): a field can be marked in code as set once.** A person gives it when making the entry, and after the entry is made it cannot be changed: a form, the inspector, a bulk action and "Duplicate" give no way to, and it reads as fixed, not as a disabled control someone might expect to unlock. The owner: "I think it should be possible to set the initial id when creating a new entry, then it just can't be edited later." It is shown wherever the field is shown, and read, searched, sorted and filtered as any field. The server refuses a change to it that comes from the editor, so the rule does not rest on the form. The import and the site's own code write it as before. Why it matters here, from the owner: these entries "were all created programmatically and needed to maintain the ids effectively as external foreign keys to a different database".
- **LOCK-2 (MUST): a field can also be marked as never a person's,** for a value the system makes: not asked for when making an entry, and fixed after. Usafacts marks the three Pyrite id fields (agency, source, dataset) as set once, and a category's generated filter slugs as never a person's; the agency's label becomes "Pyrite ID". The analysis goes through the schema and Builder's model definitions in the export for any other field Builder marks or describes as not to be edited, and lists what it finds with the marking it would take.
- **LOCK-3 (MUST): the edges of "set once" are settled and written down.** Defaults: the value is fixed from the entry's first save, draft or not, so a mistyped id is put right by deleting the entry and making it again, and the New form says so beside the field; "Duplicate" opens the copy with the field empty and asked for, since two entries must not share an outside id; a required set-once field is required on the New form as any required field is. Each default is listed for the owner.

### 3.15 The preview as the page again, and what live's route adds (RAW, SHEET, MORE, LD)

From issues 53, 55 and 59 in `docs/EDITOR-ISSUES.md`, which came from going through the messages the preview shows editors in place of something the page draws. The owner's standard for all of it (2026-12-02): "as a core standard I always want pages displayed in the editor to look as close as possible to what they'll look like when rendered independently". As in 3.11 to 3.14, the milestone starts with the analysis, written in PROGRESS before anything is built. A requirement that cannot be met as written is put to the owner. Everything a page draws here is judged in the page editor's preview as well as on the site.

- **RAW-1 (MUST): a Raw HTML block is drawn in the page editor's preview as the page draws it,** not as its source. The owner: "i would expect \"raw html\" components to render in the editor as they would on the live site, not to show as source code". The analysis settles how its scripts are kept from the editor's session, since the preview's document is on the admin's origin: the default is that the markup is drawn, and what the page would run is run only where it cannot reach the admin; the choice is written down with what it costs in likeness. The block is still selected, moved and edited as any block, and its source is edited in the inspector.
- **RAW-2 (MUST): SAME-3's comparison no longer lists a Raw HTML block as a difference** on the sample's pages, and the pages that hold one (152 at the last count) are gone through once for one that draws differently in the preview, with what is found listed.
- **SHEET-1 (MUST): a sheet opens in the page editor's preview and its blocks are edited inside it,** as the page draws it. The owner: "I'm wondering if there's anything blocking us being able to open the sheet in the editor preview and edit the block within the sheet? if that was possible I'd prefer it to have better fidelity in the editing experience." It opens when the modal block or a block inside it is selected, from the canvas or the outline, and when its button is used; it closes when the selection leaves it; closed, the canvas shows the button alone, as the page does. While it is open the rest of the canvas can still be selected, and the editor's outlines, handles and insert marks are drawn over the sheet as over any block. The note and the inline copy of its blocks go.
- **SHEET-2 (MUST): a component can ask whether it, or a block inside it, is selected** (from `@cms/solid/edit`), documented, used by the sheet, and tried on one other part that hides its blocks (an accordion panel or a tab) to show it is general. The reference app has a test. The analysis lists what else shows blocks under a note or hides them in the preview today, and which would take the same way.
- **MORE-1 (MUST): an answer or an explainer whose blocks hold no related list ends with "Keep exploring", as live's route adds it.** The owner: "yes, I'd like this behavior to match the live site". Where it is drawn, its heading, its cards and their number are live's, on the site and in the preview. The pages chosen cannot be live's, which come from a semantic query to its search service, and that service is not called. The analysis reads live's fallback rule (recent pages) and a page's "hidden from keep exploring" field, proposes the rule here, and the difference is listed for the owner. The fidelity row `shell:keep-exploring` rises from 0.
- **LD-1 (MUST): the structured data live puts in a page's head is put there too:** FAQPage, QAPage, NewsArticle and VideoObject, each on the pages live puts it on and built from the same fields. The owner: "yes, if this could match behavior of the live site as well that would be great".
- **LD-2 (MUST): it is compared with live's own,** read from the kept copies of the sample's pages, field by field, with every difference listed (addresses on this host aside). No page is asked of the live site for this beyond the kept copies; if a kind has no kept copy that carries it, that is said, and a few more pages can be asked for once and kept, as the owner allowed ("yep fine to ask the live site for a few more pages").

Not in this milestone, by the owner's word or for want of what it needs: the A/B message stays ("The A/B message makes sense to me, we can leave that as-is for now"); page injection, which nothing on live used at the export (issue 55); drafts in the migration (issue 60) and the draft symbol on the Medicare article (issue 57), which need an export that holds drafts.

## 4. Owner decisions (2026-12-01)

| # | Decision | The owner |
|---|---|---|
| 1 | **The date shown on lists is the entry's own last-changed time,** Builder's as imported, moved by changes here (SMALL-7). | "I'd want builder's automatic updated date to be preserved on import, and then the one displayed in the editor across all data models/page types to use that one (which should then be updated as a last-changed time)" |
| 2 | **Page types are sidebar entries under a folding Pages section** (TYPES-1). | "I think I actually prefer having them as separate entries in the sidebar." |
| 3 | **A page's second screen becomes "About this page"** (ABOUT-1 to ABOUT-4), the third of three options put to the owner. | "yeah c sounds good to me as well" |
| 4 | **Builder's twelve custom components stay offered** (OFFER-2). | A screenshot of Builder's "Custom Components" section. |
| 5 | **The live site's code decides each unread Legacy value** (LEGACY-3). | "at a glance all of those look like they should be kept … if any are truly unused by live site code then they can be discarded" |
| 6 | **"Explainer page"** (SMALL-12). | "yeah we can rename to explainer" |
| 7 | **"References" and "Referenced by"; no two-step filter** (WORDS-1, WORDS-2). | "let's start with just references and referenced by. i don't see a use-case for the two step filter right now" |
| 8 | **Imported content shows a current version without one being stored** (HIST-1). | "sounds good" |
| 9 | **A selection is kept within a list and says what is not shown** (SEL-2). | "yeah this sounds reasonable" |
| 10 | **Style editing starts at Base** (BP-1). | "yep" |
| 11 | **Parameters are chosen in the Fragment tab** (PARAM-1). | "sounds good" |
| 12 | **No card view in the picker's first version** (CHOOSE-3). | "sure" |
| 13 | **Page sizes of 25, 50, 100 and 200** (TABLE-3). | "sounds good" |
| 14 | **Builder's `page` model is dropped, its Counter block with it** (AUDIT-4). | "yep", the last answer of the list, numbered 15 by the owner and taken as this one. |

| 15 | **A chosen reference's "Open" opens a new tab; the icon stays** (OPEN-1). | "I think opening in a new tab would be appropriate here, the icon can stay." |
| 16 | **The last page editor is kept alive for Back** (KEEP-1), the second of three ways put to the owner. | "ok, let's try out B" |
| 17 | **The top bar is rearranged before anything is hidden** (BAR-2). | "it might be worth splitting onto two rows and narrower screen sizes to fit everything in without hiding too many details" |
| 18 | **The selection bar stays over the tools** (SEL-1 as built). | "selection bar sounds fine for now" |

The owner's own edits to pages in this project are transient ("totally fine if they get overwritten in the future"), so M56's re-import needs no asking.

## 5. Milestones

Smallest and most seen first; the owner may reorder.

The owner (2026-12-01): "as the cli session finishes milestones, have it continue on to the next time after each is finished and verified by you". So each milestone ends with the build session stopped; the spec's owner runs `verify` and takes the quick look; what is not right goes back as one batch; and once it is right the spec's owner starts the next milestone without asking the owner again.

- **M55: small faults and words.** SMALL-1 to SMALL-13, WORDS-1, WORDS-2.
- **M56: the import, checked against Builder.** AUDIT-1 to AUDIT-5, LEGACY-1 to LEGACY-4, OFFER-1 to OFFER-3. Ends with a re-import and the audit's count at zero.
- **M57: "changed", history, and a page's two screens.** CHANGED-1 to CHANGED-5, HIST-1, HIST-2, ABOUT-1 to ABOUT-5.
- **M58: one list page.** TABLE-1 to TABLE-9, SEL-1 to SEL-4, TYPES-1 to TYPES-3. The largest.
- **M59: filters and the entry picker.** COND-1 to COND-5, CHOOSE-1 to CHOOSE-4.
- **M60: the style tab and fragment basics.** BP-1 to BP-4, CSS-1, PARAM-1 to PARAM-3, BARE-1, BARE-2.
- **M61: fragment prototypes,** for the owner's look. PROTO-1 to PROTO-3.
- **M62: the second round.** BAR-1, BAR-2, NOTES-1, OPEN-1 to OPEN-3, ROW-1, THUMB-1, KEEP-1 to KEEP-3. Analysis first, written in PROGRESS; then the build. BAR-2's arrangement is described before it is built, and shown to the owner at 1024, 1280 and 1440 when done.

- **M63: the third round, first part.** SAME-1 to SAME-3, THUMB-2, THUMB-3, FILL-1, FILL-2, PER-1, PER-2, ASIDE-1, ASIDE-2, NOTES-2, FRAME-1, BAR-3, TILE-1. Analysis first, written in PROGRESS; then the build, SAME first. Started on the owner's word (2026-12-02): "ok, i'd definitely like to fix that".
- **M64: the site against live.** LOAD-1 to LOAD-7, TOP-1 to TOP-4. Analysis first, written in PROGRESS; then the build, LOAD-6 and LOAD-7 first, since the rest is judged in the preview too. Started on the owner's standing word ("as the cli session finishes milestones, have it continue on to the next time after each is finished and verified by you"), M63 having passed `verify` and the look.
- **M65: pages that are only code, and fields set once.** ROUTE-1 to ROUTE-6, LOCK-1 to LOCK-3. Analysis first, written in PROGRESS; then the build. Started on the owner's standing word, M64 having passed `verify` and the look at its end.
- **M66: the preview as the page again, and what live's route adds.** RAW-1, RAW-2, SHEET-1, SHEET-2, MORE-1, LD-1, LD-2. Analysis first, written in PROGRESS; then the build, SHEET-2 before SHEET-1. Started on the owner's standing word, M65 having passed `verify` and the look at its end.

**How each is checked.** As v9's, with two additions:

- Every MUST has a test whose title names it (DOCS-1): in the reference app or a demo where the feature is the CMS's, in usafacts where it is that site's configuration.
- `bun run check` before each commit; `bun run verify` at a milestone's end, run by the spec's owner with the build session stopped.
- The site does not move: a quick full fidelity run before a milestone's first commit and after its last shows no score fell. M56 may raise some, where LEGACY-3 gives a component something the live one does; a score that moved either way is named with its cause.
- The editor does not slow: AUTHOR-2's reading is taken before M55 and at each milestone's end, and is not worse by more than a tenth.
- New in v10: M56 records the content's counts before and after the re-import, and the audit's report.
- New in v10.1: the build session's own checks stay simple, a test and the quickest look that shows the change. At a milestone's end, once the build session has finished, the spec's owner looks over that milestone's reported faults in a browser on the real content, briefly, and anything that is not as the owner asked goes back as one batch. The owner: "I'd prefer to keep incremental checks a bit simpler but have you do a quick verification at the end of each milestone after the cli session finishes up".
- New in v10.6: whatever a page draws is looked at in the page editor's preview as well as on the site, by the build session and at the milestone's end. A difference between the two is a fault of its own (SAME). The look at M62's end checked THUMB-1 on the site alone, and missed that the preview drew none of it.
- Copy is listed in `docs/STRINGS-v10.md`, before and after where a string changes.
- A decision that is the owner's and is not answered here is written under "For the owner" in PROGRESS with the default taken, where the default can be undone.

**Still to settle.**

- TYPES-1 assumes "All pages" stays as the section's first entry; the owner has not said.
- AUDIT-3: `BasicCard.numberColor` holds one value outside its choices on 7 blocks. The default is to add it as a choice.
- OFFER-2: whether Core:Button (2 blocks, in fragments) stays offered. The default is not.
- ABOUT-2's actions, and whether Scheduled and Redirects need filters and selection or only TABLE-1's width, sorting and paging. The default is the latter.
