# QA tool feedback (from round 1)

Feedback on the QA overlay itself (`packages/qa`), not on the CMS. Held until round 1 is done; don't change the tool mid-round.

## 1. The overlay can't reach elements inside a modal dialog

- **Seen:** with a modal open, the dialog sits above the QA button, so nothing inside it can be tagged.
- **Likely cause:** `@cms/ui`'s `Dialog` opens with `dialog.showModal()` (`packages/ui/src/Dialog.tsx:30`). That puts the dialog in the browser's top layer, above any `z-index`, including the overlay host's `2147483647`. It also makes everything outside the dialog inert, so the overlay couldn't be clicked even if it were visible.
- **Fix idea:** while a `dialog[open]` is modal, move the overlay's shadow host inside that dialog, using a `MutationObserver` on `open`, and move it back when the dialog closes. That fixes both the stacking and the inertness, and needs no change outside `packages/qa`. An alternative is making the host a `popover="manual"` and re-showing it after each modal opens. That fixes the stacking, but check that a modal doesn't still make it inert.
- **Check:** add a `<dialog>` opened with `showModal()` to the invented app in `packages/qa/e2e/server.ts`. Then pick an element inside it and save a comment.

## 2. The comment form overflows sideways

- **Seen:** the panel scrolls horizontally once the text wraps. The textarea and the "Pick again" link run past the panel's right edge (screenshots in the owner's message, 2026-11-21).
- **Likely cause:** `.body` is `display: grid` with an implicit column. That column grows to its widest child's min-content (the element row's `code` plus "Pick again", and the textarea at `width: 100%`) instead of the panel's 360px.
- **Fix idea:** `.body { grid-template-columns: minmax(0, 1fr); }`. Also let the element row wrap (`flex-wrap: wrap; min-width: 0`), so a long selector breaks instead of pushing "Pick again" off the edge.
- **Check:** in `overlay.spec.ts`, type a long comment and pick an element with a long selector. Then assert that the panel's `scrollWidth` equals its `clientWidth`.

## 3. The scheme in a comment's context is the declaration, not what's on screen

- **Seen:** round 1's report reads "scheme light dark" on most site pages.
- **Likely cause:** the overlay records the page's `color-scheme` value. The demos declare `light dark`, which says both are supported, not which one is showing.
- **Fix idea:** record the scheme in effect: `matchMedia("(prefers-color-scheme: dark)")`, overridden by the page's own attribute where one exists (SITE-4 in v5 adds one to the demos).
