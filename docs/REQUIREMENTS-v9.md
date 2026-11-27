# Code-First Visual CMS — v9 Requirements: Finding Things in the Editor

Status: draft 0.2 (2026-11-26). Scheduled after v8 (M48, then the side-by-side): the owner, "v9 sounds good; I'll probably think of more editor improvements that can be included so it works to have it as its own requirements doc". This draft collects those ideas as they come. It isn't yet in DOCS-1's list of requirement documents, and nothing here is built. 0.2: the four open questions are answered (section 4).

---

## 1. Where this comes from

The owner, on 2026-11-26, after using the admin on the real content (37,000 pages, 20 structured types):

1. "it would be worth having a way to organize data models into different folders/groups. for example agency/source/dataset all fit together as a clear group. Questions and geo locations could also conceivably be included there since they're also primarily used for answer pages."
2. "I'd also like to build a strong filtering UI for pages and data models. we should be able to filter based on conditions against selected columns, with the ability to combine multiple filters via and/or logic".
3. "it would be cool to be able to filter by objects that reference or are referenced by other objects. For example viewing all of the pages relating to a given Question, Source, GeoLocation, etc."
4. "I'd like filters (along with the existing page type dropdown for the pages section) to be represented via URL query parameters in the editor so that browser back/forward navigation and returning to previous editor URLs that included filters works smoothly."
5. "I could see refactoring the current 'where used' functionality - instead of linking directly to instances that reference the current object, we could one link for each data model that contains linked instances, and those links would go to the filtered view for that data model showing all the normal columns etc in the editor".

## 2. What the editor does today (read 2026-11-26)

- **The side navigation** lists every structured type in one flat list, in the config's order.
- **A type's list** (`ContentList`) asks the server for a page of entries, with a text search over text fields, a sort by one column and a choice of columns. A search can be saved by name, per person. None of that is in the address: a reload or Back loses it.
- **The page list** (`PageList`) loads every page into the browser and filters there by text and by page type. On 37,000 pages that is the whole set on each visit. Its type and search aren't in the address either.
- **Where used** (`usages` on an entry) lists each entry that refers to this one, by name, with a link to it. An entry used by thousands of pages gets thousands of lines.
- **References are indexed** (`cms_refs`: source, target, the field's path), typed fields and references inside blocks alike. On the real content the largest sets are answer pages to datasets (124,301), to categories (46,848), to questions (36,148) and to geo locations (36,055).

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

  The types v8's MODEL-1, MODEL-2 and MODEL-4 remove aren't listed.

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
- **FILTER-5 (MUST): building one is quick.** "Add filter" picks a column, then shows that kind's comparisons and a fitting input. Each condition is a chip that can be changed or removed; "Clear" removes all. With the keyboard alone, too.
- **FILTER-6 (MUST): a saved search keeps the whole view:** the filter, the text, the sort and the columns. Those saved before this keep working.
- **FILTER-7 (MUST): quick enough on the real content.** A filtered page of the answer pages comes back in the time an unfiltered one does today, to within a factor of two; the columns that can be filtered are indexed where that needs it. Measured and recorded.
- **FILTER-8 (SHOULD): a filter that matches nothing says so plainly,** and offers to clear the last condition.

### 3.3 Filtering by what refers to what (REF)

- **REF-1 (MUST): "refers to" as a condition.** In any list: entries that refer to a chosen entry, anywhere in them, a reference inside a block among it. "All pages that refer to this question."
- **REF-2 (MUST): "is referred to by" as a condition.** Entries a chosen entry refers to. "The datasets this answer page uses."
- **REF-3 (MUST): through a named field, too.** FILTER-1's reference comparison covers "whose Question is X"; REF-1 is for "wherever it appears".
- **REF-4 (SHOULD): one step further.** Entries that refer to anything that refers to the chosen entry: the pages using any dataset of a source. Left as SHOULD until the single step is in use.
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

## 4. Owner decisions (2026-11-26)

| # | Decision | The owner |
|---|---|---|
| 1 | **v9 is its own requirements document, after v8,** and takes further editor improvements as the owner thinks of them. | "v9 sounds good; I'll probably think of more editor improvements that can be included so it works to have it as its own requirements doc" |
| 2 | **Groups are declared in code** (GROUP-1). | "I think groups in code are fine for this" |
| 3 | **GROUP-3's grouping stands as a starting point.** | "your proposed groups sound good as a starting point" |
| 4 | **One level of nesting for "all of" and "any of"** (FILTER-2). | "one level of and/or nesting seems like plenty as well" |

## 5. Still to settle before it starts

- Milestones and their order, once v8 is done and the list of ideas has stopped growing.
- Adding this document to DOCS-1's list, with each MUST under PROGRESS's "Open".
