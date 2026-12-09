# Code-First Visual CMS — v9 Requirements: Finding Things in the Editor

Status: v9.3 (2026-12-01), in DOCS-1's list from v9.1. 9.3: for v10's M59, FILTER-5 is reworded to COND-1 to COND-3's way of building a condition, and INPUT-5 is withdrawn for CHOOSE-1 and CHOOSE-3. 9.2: REF-4, the two-step reference filter, is withdrawn by v10's WORDS-2 on the owner's word ("i don't see a use-case for the two step filter right now"). 0.11: milestones M49 to M54, and how the work is checked, written for the owner's go-ahead: "if v8 gets finished sometime tonight, then go ahead and start on v9 editor changes (since they're mostly disjoint from site styling)". Scheduled after v8 (M48, then the side-by-side): the owner, "v9 sounds good; I'll probably think of more editor improvements that can be included so it works to have it as its own requirements doc". This draft collects those ideas as they come. Nothing here is built yet. 0.2: the four open questions are answered (section 4). 0.3: seeing what a draft changes (section 3.6, DIFF-1 to DIFF-7). 0.4: the Insert panel's groups, icons, folding and fragments (section 3.7, INSERT-1 to INSERT-5), moved here from v8.31. 0.5: field editors from the Builder plugin, made general, and bulk delete (sections 3.8 and 3.9, INPUT-1 to INPUT-7, BULK-1 to BULK-3). 0.6: bulk delete's warning (BULK-2). 0.7: finding assets by folder (section 3.10, ASSET-1 to ASSET-10). 0.8: the asset library filters (ASSET-8), and a folder can be made on its own (ASSET-10). 0.9: the outline without a row for a lone slot (section 3.11, OUTLINE-1 to OUTLINE-4). 9.1: section 3.8's FIELD-1 to FIELD-7 are renamed INPUT-1 to INPUT-7, because v3 has a FIELD-1 to FIELD-4 of its own and the test index (DOCS-1) couldn't tell which a test was for.

---

## 1. Where this comes from

The owner, on 2026-11-26, after using the admin on the real content (37,000 pages, 20 structured types):

1. "it would be worth having a way to organize data models into different folders/groups. for example agency/source/dataset all fit together as a clear group. Questions and geo locations could also conceivably be included there since they're also primarily used for answer pages."
2. "I'd also like to build a strong filtering UI for pages and data models. we should be able to filter based on conditions against selected columns, with the ability to combine multiple filters via and/or logic".
3. "it would be cool to be able to filter by objects that reference or are referenced by other objects. For example viewing all of the pages relating to a given Question, Source, GeoLocation, etc."
4. "I'd like filters (along with the existing page type dropdown for the pages section) to be represented via URL query parameters in the editor so that browser back/forward navigation and returning to previous editor URLs that included filters works smoothly."
5. "I could see refactoring the current 'where used' functionality - instead of linking directly to instances that reference the current object, we could one link for each data model that contains linked instances, and those links would go to the filtered view for that data model showing all the normal columns etc in the editor".
6. "when working on a draft, it would be great to have some kind of diff view of unpublished changes. The way Builder.io does this is with a basic json code diff. I'm not sure if that is the best representation of a diff for the average user/editor though. I wonder how hard it would be to have a side-by-side diff view, or maybe even a slider view (like you'd see in a photo editor for before/after) to be able to see the page before/after the current edits".
7. On the Insert panel: "right now this insert menu with all of the components in one giant blob isn't great … can we include those groupings in the migration? if possible it would also be cool if the icons used for each component could be included"; that the scale components are offered on every page; that groups should fold, the less used ones folded to start; and that fragments "have a similar issue". Quoted in full in section 3.7.
8. After an overview of the Builder plugin (`cms-application-plugin`): "I wonder if we could do any of these customized field editors in nice generalized ways. the banner icon picker seems conceivably reusable if you look at it as an image selector constrained to a folder (just with the added detail of the folder being conditional on another field). it seems like the category tags / multi-select and audience multi-select would be worth implementing so that it's not just free text. the newsletter list select as well (we already have newsletter config as a data model right?) url normalization also seems like a good one to have more generally, along with bulk delete. I think a page card selector is distinct enough from the scale machinery that it could be included here as well".
9. "we should work on an improved asset navigation UI. the current single dropdown of all possible folders is unwieldy".
10. "i think the component tree doesn't need the 'children' item underneath each one - we could fit more on screen if children just showed nested directly. unless there's some reason I'm missing that the children nodes in the graph are there?"

## 2. What the editor does today (read 2026-11-26)

- **The side navigation** lists every structured type in one flat list, in the config's order.
- **A type's list** (`ContentList`) asks the server for a page of entries, with a text search over text fields, a sort by one column and a choice of columns. A search can be saved by name, per person. None of that is in the address: a reload or Back loses it.
- **The page list** (`PageList`) loads every page into the browser and filters there by text and by page type. On 37,000 pages that is the whole set on each visit. Its type and search aren't in the address either.
- **Where used** (`usages` on an entry) lists each entry that refers to this one, by name, with a link to it. An entry used by thousands of pages gets thousands of lines.
- **References are indexed** (`cms_refs`: source, target, the field's path), typed fields and references inside blocks alike. On the real content the largest sets are answer pages to datasets (124,301), to categories (46,848), to questions (36,148) and to geo locations (36,055).
- **A draft and the published page are both kept, and both can be drawn:** the public route draws the published one, the editor's preview the draft, and every published version is kept with its date. Blocks carry ids, so a block can be followed from one version to the next. Nothing shows the two together or says what differs.

---

## 3. Requirements

### 3.1 Groups of types (GROUP)

- **GROUP-1 (MUST): a type can belong to a group, declared in the config.** Code-first, as the rest of the schema is: a `group` beside the type's definition, and the groups' order in the config. A type with no group sits under the ungrouped ones, as today.
- **GROUP-2 (MUST): the side navigation shows the groups.** A heading for each, its types under it, and a group can be folded; which are folded is remembered for the person. The command palette names a type's group. A type's row is still one line (the fix of 985fe68).
- **GROUP-3 (MUST): usafacts is grouped.** A first proposal, from which types refer to which:

  | Group | Types | Why |
  |---|---|---|
  | Answer data | Questions, Datasets, Sources, Agencies, Geo locations | Answer and explainer pages are built from these: a dataset names its source and agency, a source its agency, and every answer page names a question, a geo location and its datasets. |
  | Editorial | Authors lists, Documents, Featured content | What articles and the home page draw on. |
  | Video | Interactive video configurations, Video annotations | A configuration lists its annotations; nothing else uses either. |
  | Calculator data | Gold CPI tables, Item CPI tables | The inflation calculator's tables: 12,551 rows that nothing else reads. |
  | Site | Categories, Theme colors, Newsletter configurations, Search examples | Shared by every kind of page. |

  The types v8's UUMODEL-1, UMODEL-2 and UMODEL-4 remove aren't listed.

### 3.2 Filters (FILTER)

- **FILTER-1 (MUST): a condition is a column, a comparison and a value.** The column is one of the type's fields, or one every entry has: status (draft, published, changed since published), when it was last changed, when it was published, and for pages the page type and the address. The comparisons depend on the field's kind:

  | Kind | Comparisons |
  |---|---|
  | Text, address | contains, is, starts with, is empty |
  | Number, date | is, before or below, after or above, between, is empty |
  | Yes or no | is |
  | A choice from a list | is any of |
  | A reference | is any of (chosen with the entry picker), is empty |

  Rich text, JSON and blocks aren't columns; the text search still reaches the text in them that it reaches today.
- **FILTER-2 (MUST): conditions combine with "all of" and "any of".** A filter is a list of conditions that must all hold, or any of which may. An item of the list can itself be such a list, one level down, which is enough for "A and (B or C)" and "(A and B) or C". Deeper nesting isn't offered.
- **FILTER-3 (MUST): the server does it.** The list's query carries the filter; the count is of what matches; sorting and paging apply after it. No list loads every entry to filter in the browser, the page list included.
- **FILTER-4 (MUST): the same list everywhere.** Pages and structured types use one list component: filters, text search, sort, columns, paging and the bulk actions. The page list keeps its tree order as its default sort, and its page-type choice becomes a condition like any other, still offered as the quick dropdown it is today.
- **FILTER-5 (MUST, reworded by v10's COND-1 to COND-3, 2026-12-01): building one is quick.** "Add filter" adds a condition that is set where it stands: its column, then that kind's comparisons and a fitting input, each changed in place, and the condition removed by its own control; "all of" or "any of" is asked once there are two, and "Add group" adds a group one level down. "Clear" removes all. With the keyboard alone, too.
- **FILTER-6 (MUST): a saved search keeps the whole view:** the filter, the text, the sort and the columns. Those saved before this keep working.
- **FILTER-7 (MUST): quick enough on the real content.** A filtered page of the answer pages comes back in the time an unfiltered one does today, to within a factor of two; the columns that can be filtered are indexed where that needs it. Measured and recorded.
- **FILTER-8 (SHOULD): a filter that matches nothing says so plainly,** and offers to clear the last condition.

### 3.3 Filtering by what refers to what (REF)

- **REF-1 (MUST): "refers to" as a condition.** In any list: entries that refer to a chosen entry, anywhere in them, a reference inside a block among it. "All pages that refer to this question."
- **REF-2 (MUST): "is referred to by" as a condition.** Entries a chosen entry refers to. "The datasets this answer page uses."
- **REF-3 (MUST): through a named field, too.** FILTER-1's reference comparison covers "whose Question is X"; REF-1 is for "wherever it appears".
- **REF-4 (withdrawn by v10's WORDS-2, 2026-12-01):** one step further. Entries that refer to anything that refers to the chosen entry: the pages using any dataset of a source. Left as SHOULD until the single step is in use.
- Read from the reference index that exists; no second index.

### 3.4 The view is in the address (URL)

- **URL-1 (MUST): a list's whole view is in its query string:** the filter, the text search, the page type, the sort, the page number. Changing the view changes the address.
- **URL-2 (MUST): Back and Forward move between views,** and opening an address copied earlier shows that view. Typing in the search box doesn't add a history entry for each letter.
- **URL-3 (MUST): readable and stable.** A person can read a simple filter in the address, and an address made today opens the same view after an upgrade. A part that can't be read (a field that no longer exists) is left out, and the list says so.
- **URL-4 (MUST): coming back.** Opening an entry from a list and going back returns to the same view, on the same page of results.
- The chosen columns stay a preference of the person, not part of the address, unless a saved search names them.

### 3.5 Where used, by type (USED)

- **USED-1 (MUST): one line for each type that refers to the entry,** with its count: "Answer pages (312)". The line opens that type's list with REF-1's condition set, so the entries show with their usual columns, and can be filtered further.
- **USED-2 (MUST): the same in the dialogs that refuse** a delete or an unpublish because the entry is in use.
- **USED-3 (SHOULD): a short list stays inline.** When five or fewer entries refer to it, they are named there as today, since a link to a list of two is a detour.

---

### 3.6 Seeing what a draft changes (DIFF)

The owner doesn't want the JSON diff Builder shows: it isn't how an editor thinks of a page. Two views answer the question, one in words and one in pictures, and they work together.

- **DIFF-1 (MUST): a list of what changed, in words.** For a page with unpublished changes: each block added, removed, moved or changed, by its name and where it sits, and each of the page's own fields that changed. A changed block names the fields that differ. Text shows the words taken out and put in; an image shows the two pictures; a setting shows the old and new value. No JSON, and no ids.
- **DIFF-2 (MUST): the two pages side by side.** The published page and the draft, each drawn as the site draws it, at the same width, scrolling together. The blocks that differ are outlined in both, and choosing a line of DIFF-1's list brings that block into view in both.
- **DIFF-3 (MUST): they stay in step where the page's length changed.** A block added near the top moves everything under it. The two sides are lined up block by block as they scroll, so the same block is level on both sides wherever it has a partner.
- **DIFF-4 (SHOULD): a slider.** One page with a divider to drag, the published page on one side of it and the draft on the other, as a photo editor shows before and after. It suits a change of look in place. Where a change moves what is under it, the two halves stop lining up below that point, which is why it is offered beside DIFF-2 and not in its place.
- **DIFF-5 (MUST): entries with no page to draw** (a dataset, a category) get DIFF-1's list alone, as old value and new value by field.
- **DIFF-6 (MUST): the same for what is edited apart from the page:** the header and footer regions, and fragments.
- **DIFF-7 (SHOULD): any two versions,** not only the draft against what is published: "what changed in the version published on the 12th". And the list shown again when publishing, so a person sees what is about to go out.
- Reached from the draft's status in the page editor ("Published · unpublished changes"), which is where the question arises.

### 3.7 The Insert panel's groups and icons (INSERT)

**What was found** (2026-11-26). The schema here puts 128 of its 142 components in one group, "Imported", most with a default icon. The core already takes a `group` and an `icon` for a component, and the Insert panel already lists by group.
- **Groups.** The live site registers its insert menu in `src/builder-registry.ts`: Charts (13 components), Layout (37), Navigation (25), Content (25) and Newsletter (2), each a list of names in order. A sixth, Scale Components (5), is registered only while a `scale-content-template` is being edited (`builder-client.tsx`). The export doesn't carry these lists; the live source does.
- **Icons.** The export's component registry gives 129 of 140 components an `image`. For 115 it is an icon from the css.gg set by name (59 distinct: `mail`, `copy`, `format-heading`, `ui-kit`, `play-button-o` and so on); the rest are Builder's own.
- **Scale components.** Gone by v8's UMODEL-6 (v8.33): the owner discarded the scale templates and with them the five components only templates held, so the Insert panel has no Scale Components group. `ScaleContentAiIndicatorButton` went with them (v8.34).

- **INSERT-1 (MUST): each component is in the live site's group,** under the live names and in the live order, groups and items both. A component the live menu doesn't list keeps a group that says what it is (Builder's own, hidden in Builder, not registered); "Imported" goes.
- **INSERT-2 (MUST): each component has the icon the live site gave it, drawn from the editor's own icon set.** A table maps each of the 59 css.gg names to the nearest icon the editor has; no icon file is fetched and no outside host is asked. A name with no near match keeps the default icon and is listed. The table belongs to the Builder importer, so another Builder site gets it.
- **INSERT-3 (withdrawn, draft 0.10):** it kept the scale components to scale templates. v8's UMODEL-6 removes both.
- **INSERT-4 (MUST): a group can be folded, and some start folded.** The owner: "it would also be good for the component groups to be collapsible; maybe the most commonly used component groups could start out expanded but the more obscure ones could be collapsed by default so it's easier to see the full scope of available components at a glance". Every group's heading folds and unfolds it, and shows how many components it holds. The config says which groups start folded; a person's own folding is remembered over that. Searching shows matches from every group, folded or not. For usafacts: Content, Layout, Charts and Navigation start open; Newsletter and the groups the live menu doesn't have (Builder's own, advanced, hidden, not registered) start folded.
- **INSERT-5 (MUST): fragments are a folded section of their own, one to a line.** The owner: "lower down in this menu, fragments have a similar issue. because they're less frequently used I wonder if a different UI would make sense for selecting from the available fragments". There are 68, listed as two columns of buttons whose names are cut short. They become a section under the components' groups, folded to start, with its count. Open, each fragment is one row: its whole name, and the components at its top in smaller text, so two with similar names can be told apart. A row still adds the fragment on a click and can still be dragged onto the page; one that can't go where the insertion point is stays listed, dimmed, and says why on hover. The panel's search finds fragments by name whether the section is folded or not.
- Nothing stored changes: a group and an icon are the schema's, so no migration and no import is needed for them.

### 3.8 Field editors, made general (FIELD)

**What the Builder plugin has, and what is here** (read 2026-11-26). The plugin registers a custom editor for each of these fields, each written for its one case. The core here already has the plain forms: `f.multiSelect` (a fixed list of choices), `f.ref` and `f.refs` (one or several entries of a type), `f.image` (any image in the library), `f.link`. What it lacks is a choice that depends on another field, an image limited to a folder, and a reference picker that shows what is being picked. On the real content today: tags and audiences are free text; a page banner's icon is any image; a newsletter block's list is an object holding a key and a reference; categories are already references.

- **INPUT-1 (MUST): choices that come from another field's entries.** A select or multi-select can take its choices from the entries that other fields of the same entry refer to: "the tags of the chosen categories". Changing those fields changes the choices; a value no longer offered is shown as such and kept until the person removes it. usafacts: `categoryTags` on every page type offers the tags of the page's primary, secondary and tertiary categories, each tag once.
- **INPUT-2 (MUST): fixed choices where the content has free text.** usafacts: `audience` becomes a multi-select with the plugin's list of audiences, and the import maps what is stored, a single old value among it, onto the list. A stored value that isn't on the list is reported by the import, not dropped.
- **INPUT-3 (MUST): an image field can be limited to a folder of the library.** The picker then shows that folder's images and uploads go into it. Declared on the field.
- **INPUT-4 (MUST): and the folder, or a narrowing within it, can depend on another field.** The owner's reading of the banner icon picker: "an image selector constrained to a folder (just with the added detail of the folder being conditional on another field)". usafacts: a page banner's icon is chosen from "Illustrated Icons/Page Banner" (58 images), narrowed to the banner theme's color as the plugin does by the color in the file's name, green taking "green" and "olive".
- **INPUT-5 (withdrawn by v10's CHOOSE-1 and CHOOSE-3, 2026-12-01):** a reference picker can show what is being picked. The picker is now v10's entry picker dialog, and its cards wait for v10's preview work. As first written: A reference field can name how its candidates are drawn in the picker: as a row of text (today's way), or as the component that will draw them, at a small size. usafacts: choosing the page for an answer card, an explainer card or a callout shows each candidate as its card. This is the plugin's page card selector without the scale machinery. Its "suggested pages" came from a service the live site runs; here REL-1's query can offer them, as a SHOULD.
- **INPUT-6 (MUST): a newsletter block's list is one choice.** The newsletter configurations are a type here already (three entries). The block's `emailList`, an object of a key and a reference today, is edited as one choice among them.
- **INPUT-7 (MUST): an address is tidied when it is entered,** in every link field and every text field declared to hold an address. On paste and on leaving the field, never while typing: spaces trimmed, `https://` added to a bare host, the site's own host removed so the link is relative (v8's LINK-1, at the keyboard as well as at import), and the closing slash made to follow the site's rule. The field shows the tidied value, so nothing is changed unseen. An address that can't be read says so and isn't saved.
- Each of these is the core's, declared in the schema; usafacts uses them and holds no editor code of its own for them.
- Not taken from the plugin: the automations that set one field from another (banner images from the theme, an article's address from its format), which wait until one is asked for; and everything that needs a live service (the search index, failed signups, the news report, clearing a cache, article sources).

### 3.9 Deleting several at once (BULK)

- **BULK-1 (MUST): Delete joins Publish and Unpublish** in the actions for the entries selected in a list, for pages and structured types.
- **BULK-2 (MUST): a warning comes first, and it is hard to pass by accident.** The owner: "it should be behind an appropriately cautionary warning dialog". The dialog says how many entries will be deleted and of which type, names the first few, says how many of them are published and so will leave the site, and says plainly whether it can be undone. Its confirming button is the destructive kind, names the action and the count ("Delete 12 pages"), and isn't the default: Enter and Escape both cancel. Above a threshold the config sets (25 unless it says otherwise), the person types the count to confirm. An entry that something refers to isn't deleted: the result lists each one left, with what uses it (USED-2), and deletes the rest.
- **BULK-3 (MUST): the same rules as deleting one.** Redirects that led to a deleted page are removed or reported as REDIR-4 says; nothing a single delete would refuse gets through in a batch.

### 3.10 Finding assets by folder (ASSET)

**What is there today** (read 2026-11-26). The asset library is a grid with a text search and one dropdown listing every folder by its full path. The real content has 159 folders, 27 at the top and nested up to four deep ("Article Share Images" alone has 51 under it), so the dropdown is a list of 159 long lines. Of 3,075 assets, 1,840 are in no folder. A folder is a path stored on the asset; there is no way to see a folder's own folders, to move several assets at once, or to rename a folder.

- **ASSET-1 (MUST): folders are a tree beside the grid.** Top-level folders listed, each opening to show its own; the chosen one highlighted; each with its count, its own and its folders' together. "All assets" and "Not in a folder" sit at the top. The tree can be folded away, and is a drawer at narrow widths.
- **ASSET-2 (MUST): inside a folder, its folders come first in the grid,** as tiles to open, then its assets. A trail above the grid says where this is, each step a link.
- **ASSET-3 (MUST): the search says where it looks.** In the chosen folder and below by default, with one step to search everywhere; a result names its folder, which is a link to it.
- **ASSET-4 (MUST): the place is in the address** (URL-1): the folder, the search, the sort and the page. Back returns to the folder just left.
- **ASSET-5 (MUST): moving is direct.** Selected assets can be moved to a folder chosen from the same tree, or dragged onto a folder in it. Nothing a page refers to breaks: a folder is where an asset is filed, not its address.
- **ASSET-6 (MUST): a folder can be renamed and moved,** its assets and its own folders with it. An empty folder can be removed; one that isn't says what it holds.
- **ASSET-7 (MUST): the same navigation wherever an asset is picked.** The dialog that chooses an image for a field uses the tree, the trail and the search, opens in the folder of the image already chosen, and is held to a folder where the field says so (INPUT-3).
- **ASSET-8 (MUST): the library filters as the other lists do.** The owner: "filtering of some kind should exist here too". FILTER-1's conditions on this list: the kind of file (image, document, video), its type, its size and dimensions, whether anything uses it, whether it has alt text, and when it was added; combined as FILTER-2 says, kept in the address (ASSET-4), and applying within the chosen folder or everywhere as the search does.
- **ASSET-9 (SHOULD): a list of rows as well as the grid,** with size, dimensions, folder and where each is used, for when the names matter more than the pictures.
- **ASSET-10 (MUST): a folder can be made on its own.** Today a folder exists only as the path on an asset: the one way to make one is to open an asset and type a new name in its Folder field, and uploading goes into the folder being viewed. So an empty folder can't exist, and nothing in the library says "New folder". "New folder" in the tree makes one, empty, inside the folder chosen; it stays until it is removed (ASSET-6), which means folders are kept as things of their own and not only as paths on assets.

### 3.11 The outline without a row for a lone slot (OUTLINE)

**Why the rows are there** (read 2026-11-26). A component can have several named places for blocks (an A/B test's control and its variants, a form's success message). The outline gives each place a row, which does three things: it names the place, it is where a dragged block is dropped into an empty one, and selecting it makes it where the next inserted block goes. Of the 37 components in usafacts that hold blocks, 34 have one place and it is called "children", so for them the row names nothing and costs a line and a level of indent each time.

- **OUTLINE-1 (MUST): a component whose only place is `children` shows its blocks directly under it,** one level in. A component with more than one place, or with one that has a name of its own, keeps its rows, since there the name says something.
- **OUTLINE-2 (MUST): nothing that the row did is lost.** Dropping a block onto the component's own row puts it inside, at the end. With the component selected, inserting can go inside it as well as after it, and the Insert panel says which it will do.
- **OUTLINE-3 (MUST): an empty one still shows where blocks go:** one muted row under it, "Empty", that takes a drop or an insert, and goes when the first block arrives.
- **OUTLINE-4 (SHOULD): the indent is narrower,** so six levels of nesting fit the panel without cutting names short.

## 4. Owner decisions (2026-11-26)

| # | Decision | The owner |
|---|---|---|
| 1 | **v9 is its own requirements document, after v8,** and takes further editor improvements as the owner thinks of them. | "v9 sounds good; I'll probably think of more editor improvements that can be included so it works to have it as its own requirements doc" |
| 2 | **Groups are declared in code** (GROUP-1). | "I think groups in code are fine for this" |
| 3 | **GROUP-3's grouping stands as a starting point.** | "your proposed groups sound good as a starting point" |
| 4 | **One level of nesting for "all of" and "any of"** (FILTER-2). | "one level of and/or nesting seems like plenty as well" |
| 5 | **Editor improvements go in v9, not into v8's last milestone.** | "since these are editor improvements I was thinking they could be included with the v9 work, they don't need to be slotted in right away" |

## 5. Milestones (set 2026-11-27, for the owner to reorder)

The owner (2026-11-27): "if v8 gets finished sometime tonight, then go ahead and start on v9 editor changes (since they're mostly disjoint from site styling). I'll review any final wrap-up notes for v8 when I get up in the morning". The order below is the spec owner's, smallest and most seen first; the owner hasn't seen it and may change it.

- **M49: the page editor's two panels.** OUTLINE-1 to OUTLINE-4, INSERT-1, INSERT-2, INSERT-4, INSERT-5. Done when the outline has no row for a lone slot, and the Insert panel has live's groups, icons and folding.
- **M50: finding things in lists.** GROUP-1 to GROUP-3, FILTER-1 to FILTER-8, URL-1 to URL-4. Done when the navigation is grouped, a list of pages or entries can be filtered on the server by any column, and the view is in the address.
- **M51: what refers to what.** REF-1 to REF-4, USED-1 to USED-3.
- **M52: fields and bulk delete.** INPUT-1 to INPUT-7, BULK-1 to BULK-3.
- **M53: assets.** ASSET-1 to ASSET-10.
- **M54: seeing what a draft changes.** DIFF-1 to DIFF-7.

**How each is checked.**
- Every MUST has a test whose title names it (DOCS-1): in the reference app or a demo where the feature is the CMS's, in usafacts where it is that site's configuration. A feature of the CMS is shown in at least one demo's configuration as well as usafacts'.
- `bun run check` before each commit; `bun run verify` at a milestone's end, run by the spec owner with the build session stopped.
- The site doesn't move: a quick full fidelity run before a milestone's first commit and after its last shows no score changed (v8's FID-17 cadence; no full run with shots unless one moved).
- The editor doesn't slow: v7's AUTHOR-2 reading (the editor ready on the largest answer page) is taken before M49 and at each milestone's end, and isn't worse by more than a tenth.
- Interface copy is plain, short and slightly formal; a milestone that adds or changes more than a dozen strings lists them before and after for the owner.
- A decision that is the owner's and isn't answered here is written under "For the owner" in PROGRESS with the default taken, and the work goes on with that default where it can be undone.

**Still to settle.**
- INSERT-2's icons: mapped to the editor's own set (as written), or the exact css.gg icons. The default is as written.
- The Builder plugin's automations (the banner's auto-fill, the format-to-address sync) aren't in v9.
