# The editor's copy in v9

Every string v9 (M49 to M54) added to the editor or changed in it, by milestone. Where a string changed, it reads "before → after". Quoted examples ("Coast", "12 pages") stand for the names and counts filled in on screen.

## M49: the outline and the Insert panel

- New: "Empty" (an empty component's row), "Where to add", "After", "Inside", "Adds inside …", "A fragment can't be placed inside itself."
- usafacts' Insert groups: the live menu's "Charts", "Layout", "Navigation", "Content", "Newsletter", then "Not in the live menu", "Hidden in Builder", "Builder", "Not registered". Gone: "Imported".

## M50: finding things in lists

- Changed:
  - "Not copied" → "Couldn't copy the page"
  - "The current draft of each entry goes live right away. Earlier versions stay in each entry's history." → in a type's list "The current draft of each entry goes live right away. Earlier versions stay in each one's history."; in the page list "The current draft of each page goes live right away. Earlier versions stay in each one's history."
  - "Select every entry on this page" → "Select every entry shown"; in the page list "Select every page shown"
- New, the bulk toolbar: "Selected pages", "Selected entries".
- New, filters: "Add filter", "Add a group", "Add to the group", "Remove the group", "A group of conditions where any may match", "The group's first condition. Add more to it once it's made.", "Filter", "Filter by", "Match", "All of these", "Any of these", "Group match", "All of", "Any of", "Comparison", "Apply", "Clear", "Change “…”", "Remove “…”".
- New, comparisons: "contains", "is", "starts with", "is empty", "is below", "is above", "is between", "is on", "is before", "is after", "is any of".
- New, columns: "Status", "Draft", "Published", "Changed since published", "Last changed", "Published on", "Page type", "Address".
- New, empty and partial views: "No entries match", "No pages match", "Nothing matches every condition of the filter (and the search).", "Couldn't use part of this view, so it was left out: …".
- New, the side navigation's group headings: "Answer data", "Editorial", "Video", "Calculator data", "Site" (usafacts); "Writing", "Shop" (reference). Labels: "Gold CPI table", "Item CPI table".

## M51: what refers to what

- Changed: "This asset is in use, so it can't be deleted yet. See “Where used” for the places to remove it from." → "This asset is in use, so it can't be deleted yet. Remove it from these places first.", with the places listed in the dialog.
- New: the columns "Uses", "Used by", "Uses something that uses"; a chip "Uses Mug" or "Uses any of Mug, Tote"; "Search all entries"; a count line "Products (8)"; the unpublish refusal "This product is in use" with "Published content uses it, so it can't be unpublished yet. Remove it from these places first."

## M52: field editors and bulk delete

- New, bulk delete: "Delete…"; "Delete 12 pages?"; "Checking what is selected…"; "This deletes 12 pages: 10 answer pages and 2 article pages." / "This deletes 3 products."; "Pages to delete" / "Entries to delete"; "and 7 more"; "None of them is published." / "1 of them is published, so it will leave the site." / "9 of them are published, so they will leave the site."; "This can't be undone" with "Deleting them removes their drafts, what is published and their history. Addresses that lead to them are removed too."; "Type 30 to confirm"; "Cancel", "Delete 12 pages", "Done"; "Deleted"; "Nothing was deleted." / "Deleted 3 products."; "1 is still in use, so it was kept" / "2 are still in use, so they were kept" with "Remove them from these places first."; "Where “Kitchen” is used"; "Couldn't delete 2 pages".
- New, fields: "Loading the choices…"; "No longer offered"; "Not on the list"; "Kitchen (no longer offered)"; "Nothing to choose from yet: the choices are the tags of category and secondary category."; "None"; "In Illustrated Icons/Page Banner"; "Showing the ones named for green."; "None of these is named for green, so all of them are shown."; "Show the results", "As cards", "As a list"; the cards' frame "Results for Answer page, as they will be drawn".
- New, addresses: "Couldn't read this address: it has a space in it."; "Couldn't use a "ftp:" address. Use a web, email (mailto:) or phone (tel:) address."; "Couldn't read this address. Start a web address with https:// and a page of this site with /."
- New, usafacts: the field label "Newsletter list"; the audiences "Press and media", "AI and tech", "Gov partners", "Educators".

## M53: asset folders

- Gone: the "Folder" dropdown and "All folders".
- New, the tree: "Folders", "All assets", "Not in a folder", each row named with its count ("Coast, 3 assets"), "New folder", "New folder in Coast", "Hide folders", "Show folders".
- New, where you are: the trail "Where this is"; the folder's menu "Folder “Coast”" ("What to do with “Coast”") with "New folder in it…", "Rename…", "Move…", "Remove…".
- New, tools: "Search in Coast", "Search all assets"; "Where to search" with "In Coast" and "Everywhere"; "Sort" with "Name", "Newest first", "Oldest first", "Largest first", "Smallest first"; "Show as" with "Grid" and "List".
- New, folders in the main pane: the row of tiles "Folders in Coast" or "Top-level folders"; "Open folder Coast" with "3 assets"; "This folder is empty. Upload files here, or move assets into it."; a result's "In Coast", a link.
- New, selecting: "Select harbor.jpg"; the toolbar "Selected assets" with "3 selected", "Move to folder…", "Clear selection"; "Moved 3 assets to Coast", "Moved 3 assets out of their folders", "Couldn't move 3 assets".
- New, dialogs: "New folder" and "New folder in “Coast”" with "Name" and "Create folder", then "Folder “Lighthouses” created"; "Rename “Coast”" with "Rename"; "Move “Coast” to…" with "Top level" and "Move here"; "Move 3 assets to…" with "Not in a folder"; "Remove “Coast”?" with "Remove folder", "It's empty, so nothing else changes." or "It holds 3 assets and 1 folder, so it can't be removed. Move them out first.", then "Folder “Coast” removed" or "Couldn't remove the folder".
- New, refusals: "Give the folder a name.", "A folder's name can't have a slash in it.", "There is already a folder “Coast”.", "Couldn't move a folder into itself.", "There is no folder “Coast”."
- New, the list of rows: "Name", "Type", "Size", "Dimensions", "Folder", "Where used", with "Used by 1 entry", "Used by 3 entries", "Not used", and "Folder" for a folder's row.
- New, filters: "Kind of file" ("Image", "Video", "Audio", "Document", "Other"), "In use", "Has alt text", "Added".

## M54: what a draft changes

- New, ways in: the status's tooltip "See what changed"; the page menu's and palette's "See what changed" and "Review and publish…"; the history's "Changes" ("See what changed in version 2").
- New, the view: "What changed" and "What changed in “Spring sale”"; "Changes from what is published to the draft." (or "the draft", "version 2"); "Before" and "After", with "Published", "Draft" and "Version 3 · published 27 Nov 2026, 14:02" (or "discarded draft", "replaced draft"); "Show as" with "Side by side" and "Slider"; "Width" with "Desktop · 1440 px"; "Divider"; "Publish".
- New, the list: "What changed, in words", "Changes"; "Added", "Removed", "Moved", "Changed"; "1st on the page", "in Columns, Left", "first on the page", "from after … to after …"; nested field names joined by " · " ("Booking button · Label"), "Alt text", "Style variant", "Anchor", "Style · padding-top (md)"; "Before" and "After" under pictures, "None", "Empty", "1 item", "3 items", "An entry that no longer exists"; read aloud only, "Taken out:", "Put in:" and "changed to".
- New, nothing changed: "No changes" with "The draft is the same as what is published." or "These two versions are the same."
- New, the frames: "Published, as the site draws it", "Draft, as the site draws it"; "Not published yet" with "There is nothing published to compare with."; the outlines' "Added", "Removed", "Changed", "Moved", "Moved and changed".
- New, failure: "Couldn't load the changes." with "Close this and try again."
