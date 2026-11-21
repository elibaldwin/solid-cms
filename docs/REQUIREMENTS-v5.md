# Code-First Visual CMS — v5 Requirements: After QA Round 1

Status: v5.0 (2026-11-21). Builds on v1 to v4 ([REQUIREMENTS.md](REQUIREMENTS.md), [REQUIREMENTS-v2.md](REQUIREMENTS-v2.md), [REQUIREMENTS-v3.md](REQUIREMENTS-v3.md), [REQUIREMENTS-v4.md](REQUIREMENTS-v4.md)). It turns the owner's first manual QA round ([qa/round-1/report.md](../qa/round-1/report.md), 17 comments) and the notes on the QA tool itself ([qa/tool-feedback.md](../qa/tool-feedback.md)) into three milestones:

- **M32:** the site's header and footer become layout regions, and the page editor's preview shows the whole page;
- **M33:** a polish pass on the demos and the editor;
- **M34:** fixes to the QA tool, ahead of round 2.

---

## 0. How to use this document

- **v1 to v4 still apply.** Everything done stays done, `bun run verify` stays green, and no check is weakened.
  - The one exception is FRAG-5 and DEMO-6 (v2). Section 2 replaces "header and footer are fragments referenced from `siteSettings`" with layout regions.
  - LAYOUT-1 to LAYOUT-3 replace their checks with ones that test the new behavior. They don't just delete the old ones.
- **Every requirement traces back to a QA comment or a tool note.** Section 3.0 maps each comment to its requirement.
  - Before fixing a comment, reproduce it, using the comment's URL, element and viewport.
  - If the cause turns out to be different from what this document guesses, fix the real cause and record it in `DECISIONS.md`.
- **Each comment is an example, not the whole problem.** The owner checked some pages, not all of them, so every fix includes a sweep for the same kind of problem elsewhere. A sweep is done before the fix is called done.
  - **Where to look:** every page and block type of all three demos, in both schemes and at the mobile and desktop viewports. For editor comments, every editor screen and every `@cms/ui` component on `/admin/_ui`.
  - **What to look for:** the same fault, not just the same element. Examples:
    - an unspaced button anywhere, not only on the restaurant home page;
    - any list whose items mix image and no image;
    - any control whose label can vanish against its fill;
    - any table cell that wraps a long value.
  - **Fix where the problem comes from:** a token, a shared component or a shared block, so every instance is fixed at once. Fix instances one by one only where they really differ.
  - **Record each sweep** in FINDINGS: what was searched, what turned up, what was fixed, and what was left for round 2 and why. Where a check can find the fault mechanically (contrast, overflow, row gaps, misalignment), it runs across every page that the e2e suites visit, not only the page in the comment.
  - Similar problems that aren't the same kind of fault go in FINDINGS for round 2, not into this milestone.
- **Visual changes need evidence.** `verify` checks what a test can check: contrast, overflow, alignment, presence. For the rest, the review gallery shows a before and after of each comment's screen, in light and dark (section 5).
- **Every bug fix comes with a regression test that fails before the fix**, where a test can state it.
- **IDs and priorities** work as before: **MUST**, **SHOULD**, **COULD**, **FUTURE**.
- **Work in the order of section 5.**

---

## 1. Goals

1. **The page editor's preview is the page,** including what the layout draws around it.
2. **Site-wide content is edited where it's seen,** not through an indirection in site settings.
3. **The demos look finished.** Their contrast is accessible in both schemes, and spacing, cards and type are consistent.
4. **The editor's own UI is tidy:** aligned, flat, and no stray placeholders.
5. **The QA tool works everywhere the owner needs to comment,** dialogs included.

---

## 2. Owner decisions (2026-11-21)

The owner asked two design questions in round 1 (restaurant comments 6 and 9). These are the answers.

| # | Question | Answer |
|---|---|---|
| 1 | "When editing a page, I would expect … the page preview to be fully visually representative of what the final rendered page looks like." Was leaving out the header and footer deliberate? | **No. It's a gap, and it gets fixed.** The preview frame mounts only the app's `PageView` (`packages/editor/src/vite.ts`, the preview entry). The published site wraps the page in the app's `App` layout, which draws the header and footer. `App` is server-only, so the preview never had it. The preview will draw the layout around the page. The header and footer are shown but are not part of the page: they can't be selected as page blocks. |
| 2 | Header and footer are fragments referenced from site settings and edited separately. "Is this just in order to have a use for fragments?" | **Partly, yes.** v2 required it (FRAG-5, DEMO-6) so that every demo used site-wide fragments. Keeping the header and footer as **content** is right: an editor changes the navigation or a call to action without a deploy, and gets drafts, scheduling, history and usage. What's wrong is the **indirection**. You find the header through a reference field in site settings, then edit it on a screen of its own, without the page it sits on. **Decision:** the header and footer become **layout regions** declared in the config. Each region is backed by one fragment, created automatically, so there's nothing to pick. You edit a region **in place**, from any page's preview, with the page around it. Site settings loses its header and footer references. |

**What was considered and not chosen:**
- Plain fields in site settings, rendered by code (v1's design). It's simpler, but the header loses block editing, and you'd still edit it away from the page.
- Keeping the references and only adding in-place editing. The question in site settings of "which fragment is the header?" would stay, with nothing gained from it.

---

## 3. Requirements

### 3.0 Traceability

| Comment (`qa/round-1/report.md`) | Requirement |
|---|---|
| news 1: long page titles and paths in the pages list | ED-1 |
| news 2: link hover on red in dark mode; audit hover contrast | A11Y-1, A11Y-2 |
| news 3: the numbered article entry has too many type styles | SITE-3 |
| news 4: articles with and without images | SITE-1 |
| news 5: "Send us a tip": invisible text, full width, awkward page | FIX-1 |
| restaurant 1: text and button too close | SITE-2 |
| restaurant 2: a light/dark toggle in every demo's header | SITE-4 |
| restaurant 3: menu items with and without images | SITE-1 |
| restaurant 4: a grey span in a reference list; can it be an icon? | ED-2 |
| restaurant 5: baselines in the editor's header bar | ED-3 |
| restaurant 6: the preview lacks the header and footer | PREVIEW-1, PREVIEW-2 |
| restaurant 7: a checkbox and its description | ED-4 |
| restaurant 8: the skeuomorphic "thumb" control | ED-5 |
| restaurant 9: header and footer through site settings | LAYOUT-1 to LAYOUT-4, PREVIEW-2 |
| store 1: hero text contrast | A11Y-1 |
| store 2: no vertical gap between product cards | SITE-2 |
| store 3: the filter pills flash the page | SITE-5 |
| `qa/tool-feedback.md` 1 and 2, and the scheme field | QAT-1, QAT-2, QAT-3 |

### 3.1 Layout regions (LAYOUT, M32)

- **LAYOUT-1 (MUST)** Regions in the config.
  - `defineConfig` takes `layout: { regions: { header: region({ label: "Site header" }), footer: region({ label: "Site footer" }) } }`, or the same shape through whatever API fits the config's style.
  - Region names are checked like other names (SAFE-9).
  - Each region is backed by exactly one fragment, with a stable id derived from the region's name.
  - `db:prepare`, and the migration below, create a region's fragment if it's missing, empty and published. A region's fragment can't be deleted, or chosen in a fragment picker as content. The fragments list shows it first, labeled with its region ("Site header · every page").
- **LAYOUT-2 (MUST)** Moving the demos' data.
  - A migration turns each demo's `siteSettings.header` and `siteSettings.footer` fragments into its region fragments, keeping drafts and history. It then removes the two fields from `siteSettings`.
  - A demo seed run from scratch gives the same result.
  - `migrations:check` passes in every app.
- **LAYOUT-3 (MUST)** Rendering.
  - `fetchPage` returns the regions' blocks with the page, in the same single statement. Published blocks are returned on the site. A region's draft shows only in that region's own in-place editing, as OWN-1 decides for every draft.
  - An app's layout reads regions from the result (`result.regions.header`), not through `globals.settings`.
  - A region's styles and islands are the page's too, as `layoutBlocks` does now.
  - The page cache is invalidated when a region is published.
- **LAYOUT-4 (SHOULD)** A page type can leave a region out: `pageType(..., { regions: ["header"] })` draws no footer, for example. The default is every region.
- Apps whose header and footer are code (reference, hello, usafacts) don't change, unless they opt in.

### 3.2 The whole page in the preview (PREVIEW, M32)

- **PREVIEW-1 (MUST)** The preview draws the layout.
  - The app's layout component becomes renderable on the client as well as the server (one component, not two copies).
  - The preview entry mounts it around `PageView`, and `cmsHost()` wires it with no new boilerplate in the app (ONE-2).
  - The preview shows the regions' published blocks, and the layout's own markup (skip link, header and footer wrappers).
  - At each viewport (VIEW-*) and scheme, the preview of a page and the published page look the same. **Check:** an e2e test in each demo compares the preview frame with the published page: the header's and footer's text and bounding boxes match.
- **PREVIEW-2 (MUST)** Regions on the canvas.
  - Region blocks can't be selected as page blocks, aren't in the page's outline as page blocks, and accept no drops.
  - Hovering a region outlines it, with a label ("Site header · used on every page") and an **Edit** button. Double-clicking it does the same as Edit.
  - Edit opens the region's fragment **in place**: the page stays around it, through the existing scoped-fragment editing (`setScope`). A banner says the edits apply to every page.
  - **Done**, or Esc, returns to the page with its selection, scroll and history intact.
  - Undo inside the region and undo on the page are separate.
  - Publishing a region uses the region's own publish, and the page's Publish button doesn't include it.
  - The outline shows each region as a locked row above or below the page's blocks, with the same Edit action.
- **PREVIEW-3 (SHOULD)** A region's fragment opened from the fragments list is shown inside a page: the home page, or the page you came from. It's never shown on its own.
- **PREVIEW-4 (SHOULD)** The command palette has "Edit site header" and "Edit site footer" (one entry per region).

### 3.3 Fixes and accessibility (FIX, A11Y, M33)

- **FIX-1 (MUST)** The news "Send us a tip" button (`/about`; seeded as `Button`, `variant: "primary"`).
  - Its label is invisible. Find out why: likely the news theme's primary colors for the button's text and fill.
  - It shouldn't be full width unless the block asks for it.
  - The about page's layout around it gets the same spacing and alignment as the other content pages.
  - **Check:** the label's contrast against its fill is at least 4.5:1 in both schemes (A11Y-1's helper).
- **A11Y-1 (MUST)** A contrast check in `verify`.
  - axe-core's `color-contrast` rule, run on every demo page that the e2e suites visit, in light and dark. Text over images (store 1) is checked by sampling the image's pixels under the text's box, since axe skips it.
  - The check fails at WCAG AA: 4.5:1 for body text, 3:1 for large text.
  - The fixes go in tokens and site CSS, for example a scrim behind hero text. Don't add an exception per element.
- **A11Y-2 (MUST)** Hover and focus states.
  - For each link and button style in each demo, force `:hover` and `:focus-visible` (Playwright's CDP `CSS.forcePseudoState`) and check the same ratios. The news link on the red background (news 2) is a case.
  - The editor's `@cms/ui` components get the same check on `/admin/_ui`, in both schemes.

### 3.4 The demo sites (SITE, M33)

- **SITE-1 (MUST)** Lists that mix items with and without images (news section pages, restaurant menus) keep one rhythm.
  - Within a list, each item's text starts on the same line and column whether or not it has an image.
  - Choose per list: a designed placeholder from the site's tokens (no stock image), or a layout whose alignment doesn't depend on the image.
  - **Check:** an e2e test seeds a list with both kinds of item and compares the items' text boxes.
- **SITE-2 (MUST)** Spacing.
  - The gap between a section's text and its button (restaurant home), and between rows of product cards (store collections), come from each site's space tokens.
  - The sweep (section 0) covers every block type in the three demos, for the same two faults: a missing gap between stacked children, and a missing gap between grid rows.
  - **Check:** grids with wrapped rows have a non-zero row gap.
- **SITE-3 (SHOULD)** The news numbered list's entry uses at most three type styles: kicker, headline and meta. The summary line goes, or takes the meta's style. The gallery shows it before and after.
- **SITE-4 (MUST)** A color-scheme toggle in each demo's header.
  - Three states (system, light, dark). It's an island, built from the demo's own components and tokens.
  - The choice is kept in a cookie and in `localStorage`. An inline script in the head applies it before first paint, so there's no flash. Published pages stay cached, and the cache key doesn't vary with the scheme.
  - It works with the site's existing `schemes: "light dark"`, and with the editor's scheme switch in previews (VIEW-9). Inside the editor's preview, the editor's switch wins.
  - The toggle sits in the header region (LAYOUT-1), so it's added as a component an editor places, not hard-coded markup.
- **SITE-5 (MUST)** Navigating between filtered views doesn't flash.
  - First find what the flash is, and record it. It could be a white frame before a dark page's CSS applies, a font swap, or the page cache missing on query parameters.
  - Fix the cause. Then add cross-document view transitions (`@view-transition { navigation: auto; }`) to every demo, with the header and the filter bar named so they stay put. All of it is turned off under `prefers-reduced-motion`.
  - Client-side navigation stays FUTURE (PLAT-13).

### 3.5 The editor's UI (ED, M33)

All of these are fixes in `@cms/ui` or the editor, in tokens. Each is shown on `/admin/_ui` where it's a component.

- **ED-1 (MUST)** In the pages list, long titles and paths stay on one line, ending in an ellipsis. Their full text is in a tooltip and in the accessible name. Column widths don't jump between rows.
- **ED-2 (MUST)** A reference item with no image shows no grey square.
  - A type can declare an `icon` in the config, from the editor's icon set, and fragments get a default.
  - The item shows the icon, or nothing.
  - This answers restaurant 4: the grey square was an empty image placeholder (`cms-ref-thumb` in `RefPicker.tsx`), and types had no way to declare an icon.
- **ED-3 (MUST)** The page and fragment editor's top bar keeps its contents on one center line: breadcrumb, status, viewport controls, Publish.
  - **Check:** an e2e test measures the elements' vertical centers, which agree within 1px at two widths.
  - Audit the other screens' header bars for the same problem.
- **ED-4 (MUST)** A checkbox or switch with a description.
  - The control aligns with its label's first line, and the description sits under the label, starting at the label's left edge.
  - Every inline field in `@cms/ui` uses the same layout.
- **ED-5 (MUST)** The control in restaurant 8 is flat, like the rest of `@cms/ui`: no bevels, gloss or heavy shadows. It's at the comment's selector in the `hours` list, probably the toggle switch in `Choice.tsx`; confirm which. Audit `@cms/ui` for other skeuomorphic styles, and record what changed.
- **ED-6 (SHOULD)** Look over `/admin/_ui` and the main editor screens in both schemes against v2's section 4. Fix what's cheap, and list the rest in FINDINGS for round 2.

### 3.6 The QA tool (QAT, M34)

M31's constraint still holds: these changes touch only `packages/qa` and `qa/`. Details and the likely causes are in [qa/tool-feedback.md](../qa/tool-feedback.md).

- **QAT-1 (MUST)** Comments inside a modal dialog.
  - While a modal `<dialog>` is open, the QA button, the panel and the element picker work inside it. The likely route is moving the overlay's host into the open dialog.
  - **Check:** the overlay's Playwright test opens a modal in its invented app, picks an element inside it and saves a comment.
- **QAT-2 (MUST)** The panel never scrolls sideways.
  - Long text and long selectors wrap.
  - **Check:** after a long comment and a long selector, the panel's `scrollWidth` equals its `clientWidth`.
- **QAT-3 (MUST)** The scheme in a comment's context is the scheme on screen (light or dark), not the page's `color-scheme` declaration. The report has read "scheme light dark" in round 1.
- **QAT-4 (SHOULD)** `qa/flows.json` gains a flow per visible v5 requirement, for round 2 to re-check (the comment it came from is in its steps).

---

## 4. Out of scope (FUTURE)

- **Several layouts per site,** beyond LAYOUT-4's opt-out per page type.
- **Client-side navigation** (PLAT-13), and with it filtering without a page load.
- **Editing regions from the published site** (an "edit this" link on the live page).
- Everything v4 listed as FUTURE.

---

## 5. Milestones

| Milestone | Theme | Contents, in order |
|---|---|---|
| **M32** | The whole page | LAYOUT-1, LAYOUT-2, LAYOUT-3, PREVIEW-1, PREVIEW-2; then LAYOUT-4, PREVIEW-3, PREVIEW-4 |
| **M33** | Polish | FIX-1, A11Y-1, A11Y-2; SITE-1 to SITE-5; ED-1 to ED-6 |
| **M34** | The QA tool, for round 2 | QAT-1 to QAT-4. Starts once M33 is done |

**Exit criteria:**
- every MUST is done, with its check in `verify`;
- `DECISIONS.md` records:
  - the region API;
  - the cause of the store's flash (SITE-5);
  - the image-placeholder choice per list (SITE-1);
  - any comment whose cause differed from this document's guess;
- `FINDINGS.md` "v5 — After QA round 1":
  - each comment's outcome, with its sweep (section 0): where it searched, the other instances it found and fixed, and those left for round 2;
  - the contrast failures found and fixed, per demo and scheme;
  - the audits from SITE-2, ED-3, ED-5 and ED-6;
- the review gallery regenerated, with `docs/gallery/M33/` showing each comment's screen before and after, in light and dark;
- M34's `git diff` touches nothing outside `packages/qa` and `qa/`, apart from the log files;
- PROGRESS ends with the command for QA round 2: `bun packages/qa/src/cli.ts --round 2 news store restaurant`.
