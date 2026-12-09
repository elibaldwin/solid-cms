# The editor's copy in v10

Every string v10 adds to the editor or changes in it, by milestone. Where a string changed, it reads "before → after". Quoted examples ("Mug", "3 entries") stand for the names and counts filled in on screen.

## M55: small faults and words

- Changed, what refers to what (WORDS-1):
  - the filter's columns: "Uses" → "References"; "Used by" → "Referenced by"; the asset library's "In use" → "Referenced"
  - a chip: "Uses Mug" → "References Mug"; "Uses any of Mug, Tote" → "References any of: Mug, Tote"; "Used by Cap" → "Referenced by Cap"
  - the card on an entry, the asset's card, and the list in the dialogs that refuse a delete or an unpublish: "Where used" → "Referenced by"
  - the delete dialog: "Nothing uses this product." → "Nothing references this product."
  - the asset library: "Nothing uses this asset." → "Nothing references this asset."; "This asset isn't used anywhere. Deleting it can't be undone." → "Nothing references this asset. Deleting it can't be undone."
  - the asset list's column "Where used" → "Referenced by", its cells "Used by 1 entry" / "Used by 3 entries" / "Not used" → "1 entry" / "3 entries" / "None"
  - the server's refusal: "This is used by 3 other entries (see “Where used”). Remove it there first." → "This is referenced by 3 other entries (see “Referenced by”). Remove it there first." (approved in round 1 as d05; its "after" in `qa/copy/round-1-approved.json` is updated to match)
  - kept as approved in round 1: "This product is in use", "This can't be deleted while it's in use. Remove it from these places first.", "A fragment can't be deleted while it's in use. Remove or detach it in these places first.", "This asset is in use, so it can't be deleted yet. Remove it from these places first.", "Published content uses it, so it can't be unpublished yet. Remove it from these places first."
- Gone (WORDS-2): the column "Uses something that uses", and its chip "Uses something that uses Mug".
- Changed, a condition's words (SMALL-8): one value reads "is", several "is any of:": "Page type is any of Basic page" → "Page type is Basic page"; "Page type is any of Basic page, Article page" → "Page type is any of: Basic page, Article page". A saved search named from its first condition follows.
- New, list columns (SMALL-7): "Last changed", shown at first on every list, and "Published on", offered in Columns. A time reads as the status line's does: "Dec 1, 4:05 PM", with the year when it isn't this one.
- New, a sort the list can't do (SMALL-4), in the existing "Couldn't use part of this view, so it was left out: …": "sorted by $uses".
- Changed, asset folders (SMALL-11): the folder menu's "New folder in it…" and the folder tree's icon button "New folder" / "New folder in Maps" → one button "New folder" beside the trail. Its dialog is "New folder" at the top and "New folder in “Maps”" in a folder, as before.
- Changed, usafacts (SMALL-12): the type label "Explanser page" → "Explainer page" (and its list "Explanser pages" → "Explainer pages").
- The design system's gallery sample: "It is used by 3 other entries, which will lose their link to it." → "It is referenced by 3 other entries, which will lose their link to it."
- QA flow `store-assets`: "read its Where used list" → "read its Referenced by list".
- New, a list short of room (SMALL-13): the status reads in a word, its whole label still read out by a screen reader: "Published · unpublished changes" → "Changed", "Scheduled · publishes Dec 1, 4:05 PM" → "Scheduled", "Scheduled publish failed" → "Failed"; "Published" and "Draft" stay. A time drops its hour: "Dec 1, 4:05 PM" → "Dec 1".

## M56: the import, checked against Builder

- Changed, usafacts' Insert panel (OFFER-2): the groups after the live menu's five are "Custom components" (Builder's twelve, and the article versions of four of them) and "Code" (Raw HTML). "Not in the live menu", "Hidden in Builder", "Builder" and "Not registered" are gone. Answer Card moved from Navigation to "Custom components", where Builder lists it.
- New, usafacts fields that held kept Builder values (LEGACY-2, LEGACY-3), each with its label, help and group:
  - Chart: "Share image" ("Shown where the page is shared, when this is the page's first chart. The chart's own image is used when this is empty.", group "Sharing"); "What the chart is" ("A heading and a short text shown in “This chart described”.", group "Description"), with "Heading" and "Text".
  - Photo banner, group "Jump button": "Show jump button", "Button text", "Anchor" ("The id of the part of the page the button moves to, without the #.").
  - Wavey container: "Color" (Grey, Yellow). Related pages brand articles: "Background" (Grey, White).
  - Basic card: "Highlighted words" ("Words of the description to highlight. The first place they appear is marked.").
  - Featured visualization: "Page" ("Where it leads when no destination is set."), "Chart" ("A chart picked from the page. A Datawrapper chart shows in place of the image.").
  - Explainer page: "Picker option" ("How this explainer is listed in the title picker of the explainers that answer its question: its name and the value it filters by.", group "Picker"); "Card" ("What an Explanser Card that picks this page shows.", group "Card").
  - Guide page: "Highlight color" ("The color of a guide tile that leads here, when the tile doesn't set one.", group "Tiles"); "Thumbnail" ("Shown where the guide is shared.", group "Sharing").
  - Tag index page: "Title" ("The page's title in search results and where it is shared.").
- Gone, usafacts: every field in the "Legacy" group, and the "References in highlightColor" and "References in sections" lists under "Imported references".
- Changed (AUDIT-3): 64 inputs and the article page's Variant are choice lists where they were text, with Builder's choices. An icon field among them keeps the icon picker, which lists only its choices and takes no typed name.
- New, the import's report (AUDIT-2), on the command line and in its closing report: "Checked against Builder: 224 differences, 0 not accepted, 224 accepted. The list: …/audit.md." and its section "## Checked against Builder". After generate, when the app's config can't be read: "Couldn't check the schema against Builder: …".

## M57: one meaning of "changed", history, and a page's two screens

- New, beside Publish wherever a published entry has changes (CHANGED-5): "Review changes", in the page editor's top bar, on a form, and in the header's and footer's inspector. Publish is there but disabled when nothing changed (CHANGED-3), and the palette doesn't offer "Publish", "See what changed" or "Review and publish…" then; the page's menu shows the last two disabled.
- Kept (CHANGED-2): the state's words. "Published · unpublished changes", "Published", "Draft", and in a list short of room "Changed".
- New, the second screen (ABOUT-2), at the address the form had: its description "About this page" / "About this fragment" under the title, the main button "Edit page" / "Edit fragment", the back link "← All pages" or "← <type>", the facts "Title", "Address", "Type", "Status", "Last changed", the actions "Unpublish…", "Duplicate page" / "Duplicate fragment", "Delete page…" / "Delete fragment…", then "History", "Referenced by" ("Nothing references this page." / "Nothing references this fragment."), and "Other addresses" as the Page tab had it. Not found: "This page doesn't exist." / "This fragment doesn't exist.", "It may have been deleted.", "Back to all pages" / "Back to <type>". Unpublishing from it: "Couldn't unpublish this page", "Unpublished", "Visitors no longer see this page."; duplicating: "Couldn't duplicate this page".
- Changed (ABOUT-3): the page's menu "Details and history" → "About this page" ("About this fragment"), which is also a top-bar button and a palette command under "Go to". "Edit on the canvas" on a fragment's form → "Edit fragment" on its About screen.
- Changed (HIST-2): the history drawer "Version history" and the form's "History" button → a "History" table on the page, its columns "When" and "Version": "Current version · version 3", "Published · version 1", "Discarded draft · version 2", "Replaced draft · version 4", and for an entry the import published "Current version · imported" (HIST-1). Its buttons "See changes" (named "See changes in version 3") and "Restore" ("Restore version 1"); no Restore on the current version. With nothing published: "Not published yet", "Each time it is published, the version is kept here." "View version 1" and its read-only view are gone.
- Changed (ABOUT-5): the plugins' top-bar buttons and palette commands are gone. Each action is beside its field with what it does: "Use title for SEO", "Copies the page's title into the SEO title."; the hello app's "Title from heading", "Copies the first heading's text into the title.". Over a value: "Replace “Old title” with “New title”?", "Replace", "Keep it".

## M58: one list page

- New, under every list (TABLE-3): "Rows per page", with 25, 50, 100 and 200. The pager keeps "1–50 of 312", "Page 2 of 7", "Previous" and "Next".
- New, the selection's bar in the tools' place (SEL-1, SEL-2): "3 selected", and when some aren't on screen "3 selected, 1 not shown here"; "Clear selection" as before. The asset library's bar is named "Selected assets" and has "Move to folder…" and "Delete…".
- New, in an action's dialog when some of what it acts on isn't shown (SEL-2): " 1 of them isn't shown in the list now." / " 2 of them aren't shown in the list now.", after the dialog's own sentence.
- New, deleting several assets (SEL-3): the dialog's note "Deleting them removes their stored files."; the list of them is named "Assets to delete". Titles and results as for entries: "Delete 2 assets?", "Delete 2 assets", "Deleted 1 asset.", "1 is still in use, so it was kept".
- New, a column's edge (TABLE-4), for a screen reader: "Width of Address", its value "Fits its values" or "180 pixels".
- New, the multi-select (SEL-4): the search "Search columns" (placeholder "Search"), "No matches", and for the Columns chooser "Space ticks or unticks. Alt and an arrow key moves a ticked one up or down."; a move is read out as "Slug, 3 of 5".
- New, the side navigation (TYPES-1): the Pages section, "All pages", then each page type's plural ("Landing pages", "Blog pages", "Answer pages"). A page type's list is titled with that plural, and its main button is "New blog page"; All pages keeps "Pages", "All pages. Open one to edit it." and "New page".
- New, from the server (TABLE-3): "Ask for between 1 and 200 rows at a time."

## M59: filters and the entry picker

- Changed, a list's filter (COND-1 to COND-3): "Add filter" adds a condition where the filter is shown, set with "Column", "Comparison" and its value. Its rows read "Where", then "and" or "or". With two or more, "Match" offers "All of these" and "Any of these", as before. Under them: "Add group" and "Clear". A group has "Group match" ("All of" or "Any of"), then "these", "Add to group" and "Remove the group". "A group of conditions where any may match", the popover's column list and its "Apply" are gone.
- New, a condition's controls: a complete one is named by its words ("Price is between 10 and 20") and removed with "Remove “Price is between 10 and 20”". One without a value yet is the "Price filter", removed with "Remove the price filter". A choice or reference value is a button reading "Choose…" or what is chosen ("Travel, Kitchen"); for a screen reader, "Category: choose…" or "Category: Travel, Kitchen. Change…".
- New, the entry picker (CHOOSE-1): titled "Choose a product", "Choose products" or "Choose a page"; from a filter, "Filter by category". The search is "Search products" (placeholder "Search", or "Search by title or address" for pages). "Type" lists each allowed type's plural, then "All types". The columns are "Title" (pages) or "Name", then "Type" when all types are shown, "Address" for pages, "Last changed" and "Status". A row's box is "Select Mug", the heading's "Choose every entry shown". Where several are chosen, the footer has "2 chosen", "Cancel" and "Choose". With nothing to show: "Nothing matches" with "Try other words, or another type.", or "No products yet".
- Changed, a reference field: its button is "Choose…" ("Change…" for one already chosen). "Add…" is gone. A chosen entry shows its name, then its type and second line ("Landing page · /about"), and "Open About" opens it.
- New, for a developer (CHOOSE-4): "Type "thing" names its entries' label by field "title", which it doesn't have." and "… which isn't a text field."
- New, in the gallery: "Dialog with room", "Open a dialog with room".

## M60: the style tab and fragment basics

- Changed, the style panel (BP-1, BP-4): editing starts at "Base · every width". The line under the state reads "Applies at every width." or "Applies from 768px up.", with the state after as before.
- New (BP-2): "Back to Base: the preview is narrower than md." when the preview is narrowed under the breakpoint being edited.
- New (BP-3): "Overridden at md" by a property hidden by a wider breakpoint, with the tooltip "Edit at md"; a spacing side's name ends ", overridden at md".
- New (CSS-1): "View all styles" in Style actions. The dialog "All styles for Hero", "This block's styles at every breakpoint and in every state. To change them, use the Style tab." The code is named "CSS"; its comments "/* The “ghost” variant, under this block's own */", "/* This block */" and "/* Nothing set on this block. */". "Show": "As stored", "As the site writes it". "Copy CSS", then "Copied the CSS", or "Couldn't copy the CSS" with "Select the text and copy it instead." With nothing: "No styles on this block yet".
- New (PARAM-1, PARAM-2): in the Fragment tab, "A parameter is a field that each page using this fragment can set for itself. Where a page leaves it empty, the fragment's own value shows." With none: "No parameters yet." "Add a parameter", with "Block", "Field" and "Add parameter".
- New (PARAM-3): the mark "Parameter", named "Label is a parameter. Show it in the Fragment tab", its tooltip "A parameter: each page can set its own. Show it in the Fragment tab".
- Gone: "Parameter, so each use can set its own value" and "No parameters yet. To add one, select a block and tick “Parameter” under a field. Each page that uses the fragment can then set its own value." (both from qa/copy round 1), with the checkbox they described.

## M61: fragment prototypes

- New (PROTO-1, PROTO-2), in the fragment editor's canvas bar, a group named "Fragment preview": "Show the fragment", with "On its own" and the site's scenes (usafacts: "Among cards", "Between sections", "As a banner"). On its own, "Parent width", empty for the page's width (placeholder "page"), with the tooltip "The width of the block it's placed in. Leave empty for the page's width."
- New, when a scene can't be drawn: "Couldn't show the fragment in “Among cards”", with "Try again, or show it on its own."
- New, a scene's made-up page is titled "A made-up page". The site writes it in cms.config.ts; nobody sees the title, as a basic page draws none.
- New (PROTO-3), on Fragments: "Show as", with "Table" and "Gallery". A tile says "Not used on a page", "Used on 1 page" or "Used on 3 pages" beside the short status, and its drawing is titled "Preview of Tax Decode Newsletter" (hidden from a screen reader, which reads the name's link).
- New, for a developer: 'Scene "cards" needs one Fragment block with no fragment chosen: where the fragment goes.', 'Scene "cards" is a page of "landing", which is not a page type.' and 'Scene "cards" uses unknown component "Hero".'

## M62: the second round

- Changed (OPEN-1), a chosen reference's link, as its label and its tooltip: "Open About" is "Open About in a new tab", since it opens one now.
- New (OPEN-1), in the component gallery only, an example of the new tab link: "Open the design notes in a new tab".
- New (KEEP-2), when an editor kept out of sight comes back and its entry was saved, published or unpublished elsewhere meanwhile: "This page changed while you were away, so it was loaded again." For a fragment: "This fragment changed while you were away, so it was loaded again."
- New (KEEP-2), when its entry was deleted meanwhile, on the list it leads to: "“Pricing” was deleted." ("“Untitled” was deleted." for one with no title).
- BAR-1, BAR-2, ROW-1, NOTES-1 and THUMB-1 add no words. The note mark drawn while text is edited is hidden from a screen reader: the words it marks are read as they are.

## M63: the third round, first part

- New (PER-1), over the asset grid: "Per page", with the whole-row counts nearest 25, 50, 100 and 200 at the columns shown (28, 49, 98 and 196 at seven across). The list layout keeps "Rows per page".
- Changed (after the look), the Fragments gallery's pager: "Per page", over the same round sizes. The Fragments table keeps "Rows per page".
- SAME-1 to SAME-3, THUMB-2, FILL-1, FILL-2, BAR-3, TILE-1, FRAME-1, NOTES-2 and ASIDE-1 add no words.

## M64: the site against live

These are the site's words, not the editor's.

- New (LOAD-1), on a chart's skeleton while it loads, for a screen reader: "Chart loading", as live's.
- Changed (LOAD-3), a chart that can't be drawn: "This chart couldn't be loaded." with a "Try again" button, in place of its picture, or of "This chart isn't available here." when it had none. Without the key, or with no data, the button isn't shown. "This chart isn't available here." stays on a scrollytelling story, which isn't changed.
- Changed (TOP-3), a tag's index: "Load More" in place of "Previous page", "Page 2 of 3" and "Next page", as live's and as a topic's listing. Its rows say how often an answer's or explainer's data is updated ("Updates monthly"), as a topic's listing does, in place of "Explainer".
- TOP-1, TOP-2 and TOP-4 add no words.

## M65: pages that are only code, and fields set once

- New (LOCK-1), under a set-once field on the form that makes an entry, after its own help: "Can't be changed once the entry is made."
- New (LOCK-1, LOCK-2), a set-once or system field once the entry is made, read as text under its label: "Set when the entry was made." or "Filled in by the site."; with no value, "Not set".
- New (LOCK-1, LOCK-2), refusals for a field, after its label: "can't be changed after the entry is made", and "is filled in by the site" when a person gives a system field.
- New (LOCK-3), copying a page whose type has set-once fields: a dialog titled "Duplicate “Mug”", saying "The copy needs its own values for these. They can't be changed once it is made.", with "Cancel" and "Duplicate"; when it fails, "Couldn't duplicate the page" (or "the fragment").
- Changed (LOCK-2), usafacts: the agency's "[DO NOT EDIT] Pyrite ID" is "Pyrite ID", and a category's filter slugs lose their help "Auto generated do not edit".
- New (ROUTE-2), a page's address where a page built into the site is: "is the address of a page built into the site (Search)", after the field's label.
- New (ROUTE-2), a redirect from one: "/search is a page built into the site, which always comes first.", beside "… is the address of a published page, which always comes first."
- New (ROUTE-2), a link field's kinds: "A page built into the site", after "A web address" and "A page of this site", then a choice of those pages by their labels; for one the site no longer declares, "A page the site no longer has". A rich text link's "Link to" has "Built into the site" after "Web address" and "Page".

## M67: asking before publishing, unique fields, and the import's places

- New (HIST-3), an entry's history: a version the import published reads "Imported" as its kind; while it is the live one, "Current version · imported"; its note reads "· imported Dec 3, 2026" where others read "· version 3".
- New (CONFIRM-1), Publish asks first, in a dialog titled "Publish “Mug”?" (or "Publish “Untitled”?"), with "Cancel", "Review changes" and "Publish". A first publish says "This page isn't live yet. Publishing puts it at /mugs." (or, with no address, "This entry isn't live yet. Publishing makes it live."); after that, "1 change goes live.", "3 changes go live." or "Your changes go live.", with "Counting the changes…" while it counts.
- Changed (CONFIRM-1), the page editor's menu and command palette: "Publish…" in place of "Review and publish…"; "See what changed" also answers a search for "review".
- New (CONFIRM-2), removing a redirect asks first, in a dialog titled "Remove the redirect from /old-mugs?", saying "Visitors to /old-mugs are sent to https://example.com/mugs." (or "…are sent to “Mugs” at /mugs.", or "It leads to “Mugs”, which isn't published.") and then "Once it's removed, the address leads nowhere.", with "Cancel" and "Remove redirect".
- New (UNIQUE-1), a refusal for a unique field, after its label: "is already used by “Census Bureau”", the entry's name a link to it.
- Changed (UNIQUE-1), the copy dialog when a type's required unique fields are asked for and it has no set-once ones: "The copy needs its own values for these." (with set-once ones it reads as before).
- New (SAFE-13, SAFE-14), leaving a New form with something typed, or an asset's page with details not saved: a dialog titled "You have unsaved changes", saying "Nothing is made until you press Create, so leaving discards what you typed." or "Your changes to this asset's details aren't saved. Leaving discards them.", with "Cancel" and "Leave without saving".
- RANK-1 to RANK-3 add no words; a page in the command palette now shows its address beside its title.
- New (SCHED-6), the schedule dialog's When, for a time that has passed: "Pick a time in the future." (the server refuses with the same words).
- New (SMALL-16), an admin address that leads nowhere: "This page doesn't exist." (as an unknown type's), "Nothing in the editor is at this address.", "Back to pages".
- New (SCHED-7), the schedule dialog, when the entry already has a change of that kind scheduled: "This replaces the publish scheduled for Mar 20, 2030, 9:00 AM." (or "the unpublish").
- New (SMALL-19), beside a Custom CSS value a save would refuse: "A value can't contain ; { } < or >."; for a property name it would refuse, under the property box: "A property name can only have letters, numbers and dashes."
- SMALL-14 adds no words: "Preview in dark", "Preview in light" and the scheme control, and the Style panel's Dark state, aren't offered on a site that declares no dark scheme. SMALL-15 and SMALL-18 add no words.

## M68: drafts from the import, dates in the site's zone

- New (TZ-1), under a date-and-time field and as the schedule dialog's When help: the editor's time zone with its offset on the date entered, "Pacific time (UTC−8)".
- New (TZ-4), under a date-and-time field whose time is another day where the site is: "The site will show December 1, 2026."
- Changed (IMP-9), the featured visualization's Explore destination help: "Where the component links when clicked. Leave it empty to link to the page picked below." It is no longer required.
- New (IMP-9), the featured visualization's fields "Title" and "Description", with no help.
- Changed (TZ-1), Review changes: a date and time reads as "Nov 22, 2024 at 3:08 PM", in the reader's time, and a picked day or a date as "Nov 25, 2026".
- DEF-1 and PIX-2 add no editor words. An empty field's placeholder is what the site draws for it then: "Our government is complex. Our data doesn’t have to be.", "Read more" or "line".

## Copy round 4 (2026-12-09)

The round deferred in PLAN-v10 8.4, answered by the owner on a tap-to-approve page; `qa/copy/round-4-approved.json` has each row.

- Changed, what refers to what: the unpublish and delete dialogs' title "This product is in use" → "Other content references this product"; the blocked unpublish "Published content uses it, so it can't be unpublished yet. Remove it from these places first." → "This product is still being referenced in other places. Remove those references before unpublishing."; the blocked delete "This can't be deleted while it's in use. Remove it from these places first." → "This product is still being referenced in other places. Remove those references before deleting."; a fragment's "A fragment can't be deleted while it's in use. …" → "A fragment can't be deleted while other content references it. Remove or detach it in these places first."; an asset's "This asset is in use, so it can't be deleted yet. …" → "This asset can't be deleted while other content references it. Remove the references in these places first."
- Changed, bulk delete: "1 is still in use, so it was kept" → "1 is still referenced, so it can't be deleted" ("2 are still referenced, so they can't be deleted"); the list under each "Where “Kitchen” is used" → "“Kitchen” is referenced in/on:".
- Changed, a refused save: the title "That didn't go through" → "Failed to save your changes", on a form and an asset's page; a field's problem reads as one sentence, "Name: is required" → "Name is required.", on forms, New page and the page editor; a style's problem names its place in the Style tab, "Styles/base/ q: is not a valid raw value" → "Text › Style › Custom CSS › --q isn't a valid CSS value." (a breakpoint and state follow the section: "Style › Spacing › md › Hover › padding-top").
- Changed, the discard dialog: "You'll lose every change made since this page was last published on Nov 19. The page reverts to its published version." → "This removes every change made since this page was last published on Nov 19." Its last line is kept.
- New, an upload whose name says image but whose file isn't one: "This file isn't a valid PNG, so it can't be uploaded." (the extension as named, in capitals). Other refused types keep ".txt files can't be uploaded. …".
