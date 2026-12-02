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
