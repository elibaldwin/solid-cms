# Code-First Visual CMS — v6 Requirements: Faster Gates, Simpler Regions, Editing Where You Look, No Flash

Status: v6.0 (2026-11-21). Builds on v1 to v5 ([REQUIREMENTS.md](REQUIREMENTS.md), [REQUIREMENTS-v2.md](REQUIREMENTS-v2.md), [REQUIREMENTS-v3.md](REQUIREMENTS-v3.md), [REQUIREMENTS-v4.md](REQUIREMENTS-v4.md), [REQUIREMENTS-v5.md](REQUIREMENTS-v5.md)). It comes from the owner's look at v5 before QA round 2, and from two failed runs of `bun run verify` after v5. Four milestones:

- **M35:** a fast check for each commit, and a full `verify` that is smaller and passes reliably;
- **M36:** a layout region is one component with fields, edited from the page;
- **M37:** inline editing of page fields, a Scheduled screen you can act from, and a discard that can't lose work;
- **M38:** no flash when moving between pages, on the sites or in the editor.

---

## 0. How to use this document

- **v1 to v5 still apply,** except where section 2 replaces them. Each replacement swaps an old check for one that tests the new behavior.
- **M35 comes first.** It changes how every later requirement is checked, and it makes the later work faster.
- **v5's sweep rule carries over** (v5 section 0): each problem here is an example. Each fix includes a sweep for the same kind of fault, fixes it where it comes from, and records the sweep in FINDINGS.
- **Confirm before fixing.** Line numbers are as of commit `8dcb9dc`. Where this document guesses at a cause, find the real one and record it.
- **Which gate a requirement needs** is decided by GATE-5, not by "every requirement has a test in `verify`".
- **IDs and priorities** work as before: **MUST**, **SHOULD**, **COULD**, **FUTURE**.

---

## 1. Goals

1. **A commit is checked in about two minutes,** by tests chosen for what it changed.
2. **The full gate is trusted:** it passes when the code is right, on this machine, every time.
3. **Tests are strict where a regression would be serious,** and absent where they only pin a design.
4. **Data lives on the thing that shows it.** A header's links belong to the header.
5. **What you see on the canvas, you edit on the canvas,** for every text a page shows.
6. **No action in the editor loses work without saying so, and without a way back.**
7. **Moving between pages never flashes,** on the sites or in the editor, without a client-side router.

---

## 2. Owner decisions (2026-11-21)

| # | Decision | Replaces |
|---|---|---|
| 1 | **A layout region is one component with typed fields,** declared in code. The header's links are a list field on the header component. The footer is its own component, free to diverge. Free composition from blocks is something a developer opts in to per region. | v5 section 2, row 2 (one fragment of blocks per region); LAYOUT-1's default; PREVIEW-2's and PREVIEW-3's editing flow |
| 2 | **Data lives on the thing that displays it,** unless a second consumer exists today. References are for things with an identity of their own: an author, a product, a location. The demos stop using menu entries for their header and footer. The built-in menu type stays in the platform as an option. | v2's use of `menuType` in the demos |
| 3 | **Page-level text and rich text fields are edited inline** in the preview, as block props are. References and non-text fields stay in the panel. Inline editing inside rich text embeds (a pull quote's text) is wanted, but not required if it takes gymnastics. | — |
| 4 | **The Scheduled screen edits schedules.** The editor says when an entry is scheduled, and "saved" is never confused with "published". | — |
| 5 | **Discard draft confirms, and can be undone.** | — |
| 6 | **Two gates.** A fast check per commit, and the full `verify` per milestone and before a QA round. The bar is lowered for visual polish, and kept for behavior and data safety, since nobody reviews each change the build session makes. | v1's "a requirement is done only when its check is in `verify`"; CLAUDE.md's "run the full `verify` before every commit" |
| 7 | **No flash between pages.** Every page's first frame is complete, and view transitions sit on top of that. Client-side navigation stays out of scope. | — |
| 8 | **Proposed, for the owner to confirm in round 2:** in the page editor, a region shows its draft when it has one, with an "unpublished" mark on it. Otherwise the header would snap back to its published state the moment you click off it. Published pages and draft preview links still show only the published region (OWN-1). | Narrows OWN-1 inside the page editor only |

---

## 3. Requirements

### 3.1 Gates (GATE, M35)

**The evidence.** After v5, `verify` failed twice in a row on an idle 8-core machine, on a different test each time:
- `packages/e2e` `run.test.ts`: two runs claimed the same slot, `r1`;
- `packages/core` `cli.test.ts`: its `beforeAll` passed 20 s. It takes 1 s alone;
- `packages/import-builder` `load.test.ts` (SAFE-1): it passed the default 5 s.

The run had 661 browser tests: 177 in `dev`, 135 in `prod`, 114 each in `quality-dev` and `quality-prod`, 105 in `site-checks`, 16 others. `scripts/check.ts` starts every job at once: six apps' suites, each with a dev server and a production build, and both unit test runs.

- **GATE-1 (MUST)** The slot claim is atomic.
  - `claimRun` (`scripts/run.ts:55`) creates the lock file and then writes its pid. A second run that reads the file in between sees no pid, takes the slot for abandoned, and claims it too.
  - Write the pid to a temporary file and hard-link it into place, or treat an empty lock as held.
  - **Check:** the existing TEST-2 test, run 50 times in a loop, never gives two runs one id.
- **GATE-2 (MUST)** The full gate runs within the machine's limits.
  - `verify` runs a bounded number of jobs at once: by default sized from the CPU count (two or three on 8 cores), set with an environment variable. Playwright's workers are capped across jobs, not per job.
  - Every package's tests have an explicit timeout (import-builder has none).
  - Browser tests in `verify` get one retry. The summary lists each test that needed it. A test that needs it in two of five runs is fixed, or quarantined with a reason in FINDINGS.
  - **Check:** `verify` passes five times in a row on this machine, with the times recorded. Up to about ten minutes is acceptable.
- **GATE-3 (MUST)** `bun run check`: the gate for a commit.
  - It runs typecheck and lint, then only the tests for what changed.
  - **What changed** is the working tree against `HEAD` (staged, unstaged and untracked), or against a ref given with `--since`. It maps files to workspace packages, and adds every package that depends on them, from the workspace's dependency graph.
    - A change in one app runs that app's unit tests, and its browser tests on the dev build only.
    - A change in a shared package runs its unit tests, its dependents' unit tests, and the reference app's browser tests on the dev build.
    - A change only in docs, `qa/` or `packages/qa` runs lint and that package's tests, at most.
  - It prints what it chose and why, and what it skipped.
  - It has no PGlite pass, no production builds and no page-quality sweep.
  - **Target:** two minutes or less for a change inside one app or one leaf package. Record the real times for five typical commits.
  - **Check:** unit tests of the file-to-package mapping and the dependents' closure, on invented trees.
- **GATE-4 (MUST)** Cut the repetition in `verify`.
  - The page-quality checks run on one build, the production build, not both.
  - The production build otherwise runs a smoke set, plus what only differs in production: caching, hydration of islands, the built output.
  - Platform behavior is tested once, in the reference app. A demo keeps what is its own: its components, one editor story, and its page sweep.
  - A page is loaded once per scheme and viewport, and every check runs on that load (contrast, overflow, row gaps, the quality checks), with soft assertions so that each failing check is still reported.
  - Where a browser test only tests logic, move it to a unit test.
  - **No behavior check is dropped** without a cheaper test that covers it, or a recorded reason.
  - **Target:** about 250 browser tests in `verify`, from 661. Record the count per app and project before and after, what moved, and what was removed.
- **GATE-5 (MUST)** The test policy. It replaces "a requirement is done only when its check is in `verify`".

  | Kind of requirement | Evidence |
  |---|---|
  | Behavior and data safety: saving, autosave, publish, discard, schedule, access, migrations, the import, fetch SQL, cache invalidation | A test in `verify`, strict as before. Prefer a unit or integration test on Postgres to a browser test |
  | Mechanical sweeps: contrast, overflow, row gaps, preview equals published | Kept, one run per page (GATE-4) |
  | Visual polish: alignment, spacing choices, type styles, wording | No pinned test. The gallery's before and after, and the owner's QA round |

  - Retire the existing tests of the third kind (v5's "centers agree within 1px" and "at most three type styles", for example), and list them in FINDINGS.
  - `REQUIREMENT-TESTS.md` may say "gallery and QA" for a requirement.
- **GATE-6 (MUST)** The working rules change, in `CLAUDE.md` and `START.md`:
  - `bun run check` passes before every commit;
  - `bun run verify` passes at the end of each milestone, and before a QA round is handed over;
  - a requirement is done when it has GATE-5's evidence for its kind.

### 3.2 Regions as components (REGION, M36)

**The evidence.** The owner opened the news header to change its links. The region held three blocks (Masthead, Menu, Color scheme switch). The Menu block held no links, only a reference to a `menu` entry, "sections". The page editor can't open that entry. Its own form, under Content, has no preview. The inspector also offered "Parameters", "Offer a style" and "A parameter: each place can set its own", none of which mean anything for a header.

- **REGION-1 (MUST)** A region is a component.
  - `region({ label: "Site header", component: Header })`, where `Header` is declared with `component(...)` and typed props, as any block is.
  - Its fields can be of any kind, lists and links included. The news header's are: a tagline, a list of links (a label and a link each), and whether to show the scheme switch.
  - How it's stored is the builder's choice. A locked fragment holding exactly one block is acceptable, as long as no fragment concept reaches the editor's UI (REGION-3).
  - The region keeps its own draft, publish, schedule and history, and LAYOUT-3's reading and cache rules.
- **REGION-2 (MUST)** Blocks are opt-in. `region({ label, blocks: { allow: [...] } })` gives a region composed from blocks, edited as v5 built it. No demo uses it. One core or reference test keeps it working.
- **REGION-3 (MUST)** Editing a region from the page.
  - One click on a region in any page's preview selects it. The inspector shows its label ("Site header · every page"), its status, its fields, and its own Publish.
  - The preview updates as a field changes. Text marked for inline editing (the tagline, a link's label) is edited in place (INLINE-1).
  - Clicking the page returns to the page. There is no separate mode to enter or leave, and the page's selection, scroll and history are kept.
  - Undo for the region and for the page stay separate, and each follows the selection.
  - The page's Publish never publishes a region.
  - A region with unpublished changes shows its draft in the page editor, with an "unpublished" mark on its outline label and in the page's outline (section 2, row 8).
  - For a component region there is no outline of blocks, insert panel, Fragment tab, parameters or "Offer a style".
- **REGION-4 (MUST)** Ways in. The command palette's "Edit site header" and "Edit site footer", and a "Layout" item in the editor's navigation, each open the home page (or the last page opened) with that region selected. Component regions leave the fragments list.
- **REGION-5 (MUST)** The demos.
  - Each demo gets a `Header` and a `Footer` component with their own fields. The mobile navigation is the header component drawn another way, from the same links.
  - A migration in each demo moves today's content into them: the Masthead's tagline, and the items of the menu entries the Menu blocks pointed at. It then removes the region fragments' blocks, and the menu entries that nothing else uses.
  - A seed run from scratch gives the same result.
  - The demos drop `menuType()` unless something other than the header or footer uses it. Core keeps it, with its tests.
  - PREVIEW-1's check (the preview's header and footer match the published page's) still passes.
- **REGION-6 (SHOULD)** The sweep, for decision 2: list every reference field in the three demos' components and page types, and say for each whether its target has an identity of its own. Move the ones that don't onto what displays them. Record the list in FINDINGS.

### 3.3 Inline editing of page fields (INLINE, M37)

**The evidence.** Inline editing stops at the edge of blocks. A marked element (`data-cms-edit={editable("heading")}`) is looked up by the block it sits in, and the preview gives up when there is none (`packages/solid/src/preview/mountPreview.tsx:322`). The preview already redraws a page from its fields, the session already has a `setField` operation with undo, and the rich text editor already mounts on a marked element.

- **INLINE-1 (MUST)** A marked element outside any block edits a page field (or, in a region, a region field).
  - The same marker, or one like it, names the field. It's typed against the page type's fields if that is cheap.
  - Text fields are typed into. A single-line field ends editing on Enter, and a multi-line field (OWN-2) takes a line break.
  - Rich text fields get the in-place rich text editor and its toolbar.
  - Edits go through the session: undo, autosave, and the field in the side panel stays in step. A required field left empty is flagged as in the panel.
  - Hovering shows that the text can be edited, as it does for a block's text.
  - **Check:** session and preview unit tests for a page field, a region field and a rich text field. One browser test types into a headline and sees it saved.
- **INLINE-2 (MUST)** Fields inside lists and objects can be marked by path (a link's label in the header's list of links, for example).
- **INLINE-3 (MUST)** The demos mark every text and rich text field their page templates and region components show as its own text. For the news article: headline, dek, caption, update note and body.
  - **The sweep:** list every text and rich text field of every page type in the three demos. For each, record whether it's marked or why it can't be (shown formatted, derived, or not shown).
- **INLINE-4 (SHOULD)** Clicking the rendering of a field that can't be typed into (a byline, a date, a section, a photo) selects that field in the panel and scrolls to it.
- **INLINE-5 (COULD)** Text inside a rich text embed (a pull quote, a factbox) is edited in place.
  - First record what happens today when an embed is clicked in the preview.
  - If in-place editing needs more than modest work, stop: record why in DECISIONS, and make sure clicking an embed at least selects it, with its fields in the panel.

### 3.4 Scheduling (SCHED, M37)

**The evidence.** The Scheduled screen's rows have a link to the entry and a small "Cancel" (`packages/editor/src/content/ScheduledList.tsx`). An entry with a scheduled publish reads "Published, with draft changes" (`Status.tsx`), as any draft does, and the schedule is only in the more-actions menu.

- **SCHED-1 (MUST)** Each row of the Scheduled screen has:
  - **Reschedule:** the schedule dialog, filled in;
  - **Publish now** (or **Unpublish now**);
  - **Remove schedule,** which is "Cancel" renamed, and undoable from its toast;
  - **Retry,** on a row that failed.
- **SCHED-2 (MUST)** A scheduled entry says so.
  - Its status in the page editor, the entry form and the lists reads "Scheduled · publishes <when>" (or "unpublishes"). In the editors, clicking it opens the schedule dialog, to change the time or remove it.
- **SCHED-3 (MUST)** Saved is not published.
  - The editors show two separate things: whether your edits are saved ("Saved", "Saving…", "Not saved"), and where the entry stands ("Draft", "Published", "Published · unpublished changes", "Scheduled · …").
  - Review today's wording ("Published, with draft changes", "No changes") against that. No label may leave it unclear which of the two it means.
- **SCHED-4 (MUST)** What a scheduled publish publishes.
  - Confirm in the code that it publishes the draft as it stands at the scheduled time.
  - Say so in the schedule dialog, and beside the status of a scheduled entry: "Edits you make before then go out with it."
- **SCHED-5 (MUST)** No schedule is left pointing at nothing. Discarding a draft or deleting an entry removes its schedules in the same transaction. **Check:** a store test for each.

### 3.5 Discard and other destructive actions (UNDO, M37)

**The evidence.** The owner chose "Discard draft" on a scheduled post, thinking it would drop only edits made by accident. It deleted every unpublished change at once. The menu item runs with no confirmation (`packages/editor/src/page-editor/commands.ts:92`). The store deletes the draft row (`packages/core/src/storage/store.ts:663`), and versions are recorded only on publish, so nothing was kept. The editor's undo doesn't cover it.

- **UNDO-1 (MUST)** Discard draft asks first. The dialog says what will be lost: the unpublished changes since the last publish, with its date, and any scheduled publish, with its time.
- **UNDO-2 (MUST)** A discarded draft can be recovered.
  - Discard records the draft as a version, marked "Discarded draft", before removing it. It's restored from the history like any version.
  - The toast after a discard has **Undo**, which restores the draft, and the schedule that was removed with it.
  - **Check:** a store test (discard, then restore, gives the same draft and references), and the session's test for the toast's Undo.
- **UNDO-3 (MUST)** Restoring a version doesn't lose the draft it replaces: that draft is recorded as a version first.
- **UNDO-4 (MUST)** The sweep: every action in the editor that removes or overwrites content. That means delete (entry, page, asset, list item, block), unpublish, discard, remove schedule, restore version, and the bulk actions.
  - Each either confirms, saying what will be lost, or can be undone. Actions that are cheap to undo are undone from a toast, not confirmed.
  - Record the table in FINDINGS: the action, what it did before, and what it does now.

### 3.6 No flash between pages (NAV, M38)

**The evidence.** After v5, the owner still sees a very noticeable flash on most navigations, on the demo sites and in the editor. Signing in to the editor is the clearest case. v5 already added cross-document view transitions to the demos (SITE-5), so a view transition alone doesn't fix it: it can only blend between two frames, and it shows an incomplete first frame as faithfully as a complete one. What is known from the code:
- the demos, and QA rounds, run on Vite's dev servers (`scripts/demo.ts`), not on production builds;
- the editor is client-rendered. The server sends an empty shell, and in development the shell has no stylesheet until its script runs (`packages/host/src/render.tsx`, `editorCss: []`);
- signing in is a form post, then a full load of that empty shell;
- the editor has 12 `<Loading>` fallbacks that show a skeleton while a screen's data loads;
- v5's FINDINGS noted that the view transition's frames varied in brightness by about 10% in headless Chromium, and that real Chrome was unchecked.

None of these is confirmed as the cause. The owner's browser is Arc (Chromium, so cross-document view transitions are supported), with "Reduce motion" off.

- **NAV-1 (MUST)** Measure first.
  - Record navigations frame by frame in real Chrome, not headless: a screencast or a trace with screenshots. Do it on the dev servers and on production builds, in both schemes.
  - **Sites:** five navigations per demo, including a plain link, a filter, and home to a detail page.
  - **Editor:** sign in; the pages list to a page's editor and back; a content list to an entry; a hard reload of each.
  - Classify every flash: a blank frame, an unstyled frame, a wrong-scheme frame, a skeleton, late content (an image, a font, an island), or a brightness pulse inside the transition. Note which happen only on the dev server.
  - Record the table, and a filmstrip of each, in FINDINGS and the gallery.
- **NAV-2 (MUST)** A site page's first frame is complete: its styles, its scheme, and its text and head image above the fold.
  - An island that draws something visible (the scheme switch) is server-rendered, so hydration changes no pixels.
  - The transition itself adds no pulse. If the root's cross-fade does, the root swaps without animation, and only named parts animate.
  - It holds on the dev server too, as far as Vite allows. Record what can't be fixed there.
- **NAV-2b (MUST)** Reduced motion keeps the transitions and drops the movement.
  - v5 turned view transitions off entirely under `prefers-reduced-motion: reduce`. The owner's rule: a fade is fine, and only animations that move things are removed.
  - Under `reduce`, `@view-transition` stays on. Every part cross-fades in place: no slide, scale or position change, including the default movement of a named part whose box differs between the two pages.
  - The same rule applies to the editor's own animations: sweep `@cms/ui` and the editor for motion that `reduce` should turn into a fade or remove.
  - **Check:** a unit or CSS-level test that the `reduce` rules leave `@view-transition` on and set no transform animation.
- **NAV-3 (MUST)** The editor.
  - **Signing in** doesn't pass through a blank page. Either sign in without a full reload, or have the server render the editor's frame (navigation and header, in the right theme, with its styles in the head) for the script to take over.
  - **Any full load** of the editor paints the theme's background and `color-scheme` first: never the browser's default canvas.
  - **Moving between screens** keeps the screen you're leaving until the next one has its data, or shows a skeleton only after a short delay (about 150 ms). A fast load never flickers a skeleton.
- **NAV-4 (MUST)** Evidence, by GATE-5's kinds.
  - A test in `verify` for what is mechanical: the editor's shell, as served, has its frame and theme styles before any script runs; and a site page's HTML has its styles and scheme script ahead of its body.
  - The gallery has before and after filmstrips of NAV-1's navigations. Smoothness itself is judged in QA round 2.
- **NAV-5 (SHOULD)** If NAV-1 shows that part of the flash exists only on the dev server, `scripts/demo.ts` and the QA tool get a `--prod` option that builds and serves the demos, and round 2's command uses it.
- **The sweep:** every kind of navigation, not only the ones listed: form posts, redirects after publish or delete, preview links, the 404 page.

### 3.7 For round 2 (FLOW, M38)

- **FLOW-1 (MUST)** `qa/flows.json` matches v6: the region flows describe the new editing, and there are flows for inline page fields, the Scheduled screen, discard and moving between pages.
- **FLOW-2 (MUST)** The news demo's database is reset before the handover, so the seeded scheduled post has its draft again. The owner discarded it while testing.

---

## 4. Out of scope (FUTURE)

- **Client-side navigation** (PLAT-13). NAV does without it.
- **Editing a referenced entry in place** (an author or a product, from the block that shows it), and a preview in the content form.
- **Tests of editor components without a browser,** beyond what GATE-4 moves.
- **Running `check` in a hook** on commit.
- Everything v5 listed as FUTURE.

---

## 5. Milestones

| Milestone | Theme | Contents, in order |
|---|---|---|
| **M35** | Gates | GATE-1, GATE-2 (the full gate is reliable first); GATE-3; GATE-4, GATE-5; GATE-6 |
| **M36** | Regions as components | REGION-1 to REGION-5; then REGION-6 |
| **M37** | Editing where you look | INLINE-1 to INLINE-3; SCHED-1 to SCHED-5; UNDO-1 to UNDO-4; INLINE-4, INLINE-5 |
| **M38** | No flash | NAV-1 first; NAV-3's blank shell next, since a client-rendered blank page comes before anything else; NAV-2, NAV-2b, NAV-4; NAV-5 if NAV-1 calls for it; then FLOW-1, FLOW-2 |

From GATE-6 on, each commit passes `check`, and each milestone ends with a passing `verify`.

**Exit criteria:**
- every MUST is done, with GATE-5's evidence for its kind;
- `verify` has passed five times in a row at the end of M35, and passes at the end of M36, M37 and M38;
- `DECISIONS.md` records:
  - how a component region is stored;
  - what `check` selects for each kind of change;
  - what a scheduled publish publishes;
  - INLINE-5's outcome;
  - what each flash was (NAV-1), and what couldn't be fixed on the dev server;
- `FINDINGS.md` "v6":
  - `verify`'s and `check`'s times, and the browser test counts before and after, per app and project;
  - the tests retired under GATE-5, and the ones moved to unit tests;
  - the sweeps: reference fields (REGION-6), text fields (INLINE-3), destructive actions (UNDO-4);
- the review gallery regenerated for the screens that changed: a region selected in the page editor, a headline being edited inline, the Scheduled screen, the discard dialog, and NAV-1's filmstrips before and after;
- PROGRESS ends with the command for QA round 2.
