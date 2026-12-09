# Code-First Visual CMS — v8 Requirements: Fidelity, Component by Component

Status: v8.39 (2026-11-27); on 2026-12-09 section 3.17's MODEL-1 to MODEL-6 were renamed UMODEL-1 to UMODEL-6, since v1 uses those ids (docs/REQUIREMENTS-AUDIT.md). v8.39: the space between a page's blocks and its shell is read and matched (FID-21). v8.38: text keeps this build's consistent sizes where live's are inconsistent, and the space between blocks is held to "close enough" (row 30, FID-20's end). v8.37: the space between an article's blocks is live's, and the between-blocks list is worked to its causes (FID-20). v8.36: stored white space in rich text draws as live's, pasted code blocks get a look of their own, and live's scrollytelling fault isn't copied (PROSE-1 to PROSE-5). v8.35: the answer carousel's motion matches live's (ANIM-5). v8.34: the scale AI indicator button is culled from the three answer pages that hold it (UMODEL-6). v8.33: the scale templates and every reference to them are discarded (UMODEL-6), at the owner's word: "we can discard all scale template pages for now along with any references to them so that we don't need to do any gymnastics for keeping them around". v8.32: the Insert panel's groups, icons and folding (v8.31's INSERT-1 to INSERT-5) move to v9, at the owner's word: "since these are editor improvements I was thinking they could be included with the v9 work, they don't need to be slotted in right away". v8.30: Builder's own entry thumbnails aren't imported as assets (UMODEL-5). v8.29: the header and footer models fill the layout's regions and aren't types (UMODEL-4). v8.28: a redirect can be edited (REDIR-8). v8.27: the five empty models: answer-card becomes a field group, and the other four aren't imported as types (section 2, row 27; section 3.17, UMODEL-1 to UMODEL-3). v8.26: the answer and explainer shells draw the banner themselves, from page fields (GRID-6); type styles, dialogs and the list link each become one shared thing (section 3.16, SHARE-1 to SHARE-6); section 2, rows 25 and 26. v8.25: one layout grid component, used by every shell and component as the live site's is, done in M48 before the remaining gaps (section 2, row 24; section 3.15, GRID-1 to GRID-5). v8.24: what FID-18 lists is scored, gaps inside a component among it (section 2, row 23; FID-19; M48). v8.23: grounds, borders, corners and gaps inside a block are compared and listed, unscored for now (FID-18). v8.22: the length is read from each video's watch page once, with no key (DUR-3). v8.21: a video's length may be read from its host, on the server and once per video (section 2, row 22; section 3.14, DUR-1 to DUR-4). v8.20 puts motion into M46, after the place picker's search: modal surfaces open and close as the live ones do, by CSS, with a polyfill for closing where `overlay` is missing (section 3.13, ANIM-1 to ANIM-4). v8.18: the place picker draws its first list as links and only the matches as the reader types, from the question's places carried in the page as compact data (PLACES-1, PLACES-2, PLACES-4, PLACES-6); the shared and per-question files stay held (PLACES-3, PLACES-5). v8.15: the place picker shows a first list and searches a compact list of places, as the live one does (section 2, row 21; PLACES-1 to PLACES-5). v8.14: no page scrolls sideways at phone width, and the runs check it (MATCH-9). v8.13: the library takes Word documents (FILES-5). v8.12: the Builder files the export failed to download are fetched once (section 2, row 20; FILES-1 to FILES-4). v8.11 adds M47: SEO metadata as the SEO plugin's fields, not as an imported model (section 2, row 19; SEO-1 to SEO-7). v8.10: the side-by-side is redone at v8's end or when the owner asks, not at each milestone (section 2, row 18). v8.9: the topic listings are a MUST, early in M46 (section 2, row 17; LIST-1). v8.8: frames from the site's own blob store are allowed (section 2, row 16). v8.7: long runs happen at a milestone's end, not after each change (section 2, row 15; FID-17). v8.6: the link paths that lead nowhere here are looked up as redirects, so REDIR-6 is a MUST and takes LINK-4's list (section 2, row 14). v8.5: links to the site itself are stored as internal links or paths, not as `https://usafacts.org/…` (section 2, row 13; LINK-1 to LINK-4). v8.4: Datawrapper charts are embedded (section 2, row 11; CHART-9), and a difference kept by the owner's decision is scored apart (row 12; FID-11). v8.3 adds site search on the CMS's own text search (SEARCH, section 3.7). v8.1 made opened states a MUST (FID-9). v8.2 replaces its short list with the inventory in appendix B, asks that what opens be the same kind of surface opened the same way (MATCH-8), and measures hover and focus (FID-14). Builds on v1 to v7 ([REQUIREMENTS-v7.md](REQUIREMENTS-v7.md)). v7 drew every published page of the USAFacts import with real components. The owner's look at the side-by-side found that many components have a different layout, or different font weights and sizes, from the live site's. v8 measures that, component by component, and raises it. It also registers the live site's redirects and brings in its icons. Four milestones:

- **M43:** the fidelity measurement and its baseline; redirects; icons;
- **M44:** the causes every component shares, and the shells;
- **M45:** states, hover and focus measured; then components, most-seen first, and what they open;
- **M46:** the rest, and phone width.
- **M47:** SEO metadata as the SEO plugin's fields.
- **After M47, before v8's end:** DUR-1 to DUR-4, with the items M46 deferred. Done when the lengths are drawn and VideoBanner and FeaturedVideo have been measured again.
- **M48:** inside components: grounds, borders, corners and gaps are scored, and the differences worked down; one layout grid component.

---

## 0. How to use this document

- **v1 to v7 still apply,** except where section 2 replaces them. v7's rules on the key, the fonts, real content in git, and the services that aren't called all hold.
- **Measure, then fix.** No component is restyled before FID-7's baseline exists, and each fix is followed by a new measurement. A fix that doesn't move its number is looked at again.
- **Shared causes before components** (MATCH-1). Section 5's pilot found that four causes account for most of the mismatches it saw.
- **The owner still judges the look.** The measurement orders the work and shows what changed. It doesn't replace the side-by-side (SIDE-3).
- **Nothing made from the real content goes into git,** as in v7: the measurements, the crops and the sheets live under `.data`. A table of numbers per component isn't content, and goes in PROGRESS.
- **The live site is asked once, and what it answered is kept** (FID-13): one page at a time, headless, with analytics and consent hosts held back. Changing the tool is never a reason to ask again.

---

## 1. Goals

1. **Every component matches the live one in layout, color and typography,** at desktop and phone widths.
2. **How close each component is, is a number,** from the same pages on both sites, and the work is ordered by it.
3. **A link that the live site redirects, works here,** and redirects are easy to add in this CMS, one at a time or many.
4. **The icons and the logo are the real ones.**

---

## 2. Owner decisions (2026-11-24)

| # | Decision | Replaces |
|---|---|---|
| 1 | **The bar is higher than "at a glance".** A component matches the live one's layout, colors and type styles. Exact spacing, and how a layout behaves between screen sizes, may come later. | v7 section 2, row 1 |
| 2 | **Fidelity is compared component by component,** and the baseline is raised from that comparison. | v7's SIDE-3 as the only evidence of the look |
| 3 | **The icons, the logo among them, are migrated as committed SVG files,** kept as the source repository keeps them. | v7 section 2, row 7, for icons only. Component code is still not ported, and the fonts stay out of git. |
| 4 | **Redirects are stored in this CMS, in a way that is easy to add to.** How the live system serves its redirects is not this project's concern. | — |
| 5 | **To restyle a component, the build reads the live component's source for which token each element uses and how it lays out at each breakpoint, and writes that down as notes. The component is still written new. | Makes explicit what v7's row 7 allowed ("only token values") |
| 6 | **The fidelity sample is about 120 pages. What usafacts.org answers is cached,** so the live site isn't fetched over and over: a page is asked for once and measured from the kept copy from then on. | v7's SIDE-1 (30 pages) stays for the side-by-side; v7's SIDE-2 rule on retakes |
| 7 | **What opens on a click is measured too:** the header's menus, the location picker, a chart's sources, an accordion, a table's tabs and the video modal. The pages that show them, about ten, may be asked of usafacts.org once more so the recorder can open them. | v8.0's FID-9 as a SHOULD in M46; row 6's "asked for once", for those pages only |
| 8 | **Every part with an open or closed, shown or collapsed state is covered,** found by a search of the live source and of the recorded pages, not by a hand-made list. A part that is a dialog, a side panel, a sheet or a dropdown on the live site is that here, opened the same way: the header's "More" opens on hover, the sources' methodology note is a panel and not a section that unfolds. | v8.1's list of seven; v7's "opens in place" for the pickers, the sources and the chart's parts |
| 9 | **Hover and focus are part of the match:** a link, button or field changes on hover and on keyboard focus as the live one does. | — |
| 10 | **Site search is drawn, on this CMS's own text search.** The search control and the results page are there so their design can be matched; which results come back doesn't have to match. No search service is called. Three live search pages may be recorded for the comparison. | v7's exclusion of `/search` (`scope.ts`); appendix B's "left out" for the search page |
| 11 | **Datawrapper charts are embedded, as on the live site** (2026-11-25). That the embed also calls Datawrapper's view counter is accepted. | v7 section 2, row 10 (shown as their images); DECISIONS 0149 |
| 12 | **Rich text's retired grey stays as it is, recorded as an exception** (2026-11-25). The live site draws the stored `#54555b`; this build draws it as grey 700 (OWN-4). | — |
| 13 | **A link to the site itself isn't stored with its host** (2026-11-25). The owner saw `/guides-and-reports` link its reports as `https://usafacts.org/…`; the import rewrites such links. | — |
| 14 | **The links that lead to no page here are redirects not yet included** (2026-11-25). Each such path is asked of usafacts.org once, and what redirects to a page here is registered. | REDIR-6 as a SHOULD |
| 15 | **Long, exhaustive checks are slowing the work, and that trend isn't sustainable** (2026-11-25). Work is checked by the quickest run that can show the change; the full run, the named save and `verify` are for a milestone's end. The build session runs its own imports. | The habit, through M45, of a full saved run after each batch and each import |
| 16 | **Frames from the site's own blob store are allowed** (2026-11-25): `usafactsstatic.blob.core.windows.net`, which stored HTML embeds. QUIET-1's allowlist gains that host for frames, and the stored HTML itself is still not run as stored (QUIET-2). | v7's QUIET-1, where the only frame host beside the chart hosts was the video host |
| 17 | **The topic listings are drawn** (2026-11-25). The owner found `/crime/index` and the others answering "not found" on the dev server; the content links to them. | LIST-1 as a SHOULD |
| 18 | **The side-by-side waits for v8's end, unless the owner asks for it** (2026-11-25, said to the build session): "I haven't been finding them super valuable as progress along the way, we could probably put off running it until the end of v8 unless I request it to save time". | MATCH-7 and section 6, where each milestone ended with it; v7's SIDE-3 |
| 19 | **"SEO metadata" is not a data model.** In Builder it was a model with no entries, made so several page types could repeat the same fields. Here its values become the SEO plugin's fields, and what else the page types duplicate (the basic page's share fields, a guide's browser title, `indexable`) is unified under the same fields (2026-11-25). A milestone after M46. | The import of `seo-metadata` as a type, and of `seoMetadata` as an object on five page types |
| 20 | **The Builder files the export never got are fetched once** (2026-11-25): "go ahead and try the sample, and if that works then fetch the rest of the missing files". About 983 files on `cdn.builder.io` that 525 published pages name: 248 images and 735 data files. Pages still don't ask that host. | QUIET-1's effect on them: the import kept their addresses and the pages drew nothing |
| 21 | **The place picker carries a short first list and a compact list to search,** not a link for every place (2026-11-25). The owner: each place needs only a display name, an address and a kind, so the data can be compact; the live site shows a preset ten counties at first and a fuzzy-found list as the reader types. Tried before any lazy loading of the panel. Held the same day: no performance target asks for it yet. | v7's picker, which lists every place as a link (about 3,200 on the largest questions), and its search field, which doesn't filter |
| 22 | **A video's length may be read from the video's host** (2026-11-26): "i'm ok with reading video duration from video hosts". Every video the content names is YouTube's. The server reads it, once per video; a reader's browser still asks the video host nothing before play. | QUIET-1's effect on VideoBanner and FeaturedVideo: the length was drawn only where a block stored one |
| 23 | **Inside a component, vertical gaps are scored, and so are its inner grounds, borders and corners** (2026-11-26): "I think within distinct components vertical gaps should probably be scored. When I originally decided not to worry too much about spacing, I was imagining a more basic way of checking fidelity that would compare snapshots of whole pages, and my concern was that measuring vertical alignment across the length of a whole page might cause cascading impacts based on small spacing differences. however the fidelity system we've set up seems to avoid this problem nicely by directly comparing exactly matched components". | Row 1's "exact spacing may come later", for spacing inside a component; FID-4's "spacing is reported, not scored" |
| 24 | **The layout grid is one component, reused everywhere, as on the live site** (2026-11-26). The owner: "on the live site it's a single component that's reused pretty consistently"; asked whether to unify it after M48 or later: "yeah let's go ahead and do that. I'd even slot it in earlier potentially since it avoid duplicating work on spacing/layout". | The three ways this build made the same grid |
| 25 | **The banner is part of the answer page's shell, not a block** (2026-11-26). The owner, on how the live shell pulls the title block out of the content: "I'm personally not a huge fan of how they were implemented; it had to do with working around a migration from an old location picker design that was a smaller component on the page the large banner. In theory the large banner should now be part of every answer page (unless there are still some old ones kicking around) and so to me it would almost make more sense just being a part of the answer page shell and not as a block that needs to get pulled out and placed separately during rendering". The content agrees: none of the old ones is left. | The live shell's structure, for this one part |
| 26 | **Type styles, dialogs and the list link are each one shared thing** (2026-11-26). "i do like the idea of the text styles refactor, and the dialogs sound reasonable too (although from what I can remember of the live site's dialog/modal component it maybe felt a bit over-abstracted to me in some ways to the point of overcomplication?)"; "i think the list-link class is worth reusing as well". The dialogs are unified on this build's own simple frame, not on a copy of live's modal family. | — |
| 27 | **The five empty models** (2026-11-26). The owner asked why answer cards, banners, insights dashboards, page tags and search experience contacts have no entries, guessing some were reusable schemas as SEO metadata was. Read against the export, the live source and the Builder plugin: one is, two are live features with nothing published, two are unused. Shown the table: "ok, your suggestions here sound good. I'm not familiar with the sticky banner at all, let's leave it just as a note for later. It might even make sense to remove or hide it for now since it's not being used and I don't know when it would". | The import making a type of every model in the export |
| 28 | **The scale templates are discarded** (2026-11-26). The build session was working around the 192 scale template pages that answer pages point to (keeping their title blocks after GRID-6 took them off every other page). The owner: "i saw in the cli session that it ran into issues with the scale template pages (which are referenced by answer pages). to be clear, we can discard all scale template pages for now along with any references to them so that we don't need to do any gymnastics for keeping them around". UMODEL-6. |
| 29 | **What the gap list's causes left for the owner** (2026-11-26). Shown the causes written for the last 80 differences, and which of them this build could still close: "the white space between paragraphs is something I'd like to see fixed ideally. it looks kind of bad on articles where that makes a difference. for inline styles - i don't necessarily want to include all of them, but it would certainly be nice if things like that code block rendered more nicely. definitely don't need to leave the scrollytelling bug in though, that makes sense". PROSE-1 to PROSE-5. |
| 30 | **Consistent text sizes over live's inconsistencies; spacing close enough** (2026-11-27). Told how live sizes a real paragraph, loose text and a block's stored size differently, and what matching each would take: "i can see how this is starting to get tricky. I actually care more about the spacing being consistent than the text size perfectly matching live given those inconsistencies with styling on the live page. I'd prefer if we stuck to consistent text size styling but made sure spacing between blocks was close enough to live. it sounds like we might be close enough to call it good on this for now". So no further rule is written to reproduce a size live draws only through an inconsistency of its own; such a difference takes that as its cause. FID-20 ends as below. |

---

## 3. Requirements

### 3.1 Measuring fidelity (FID, M43)

**The idea.** Both sites draw the same content, block for block. Builder's markup on the live site carries each block's id (`builder-id`), and the import kept those ids. So a block here and the same block there can be paired exactly, and so can the text inside them. For each pair the browser can say where it is and how it is styled. Comparing those answers, over every instance of a component in a sample of pages, gives the component a score for each thing the owner named: layout, color, type.

- **FID-1 (MUST): blocks can be found on both sides.**
  - Here: in a measurement mode, each block's root element carries its stored id and its component's name, and each part of a shell carries a name (header, footer, banner, byline, date rail, sources, related, parent guides). The mode is off for readers unless the build finds it costs nothing to leave on; record which.
  - There: blocks carry `builder-id`. Shell parts, which aren't blocks, are found by a short list of selectors kept in the tool.
- **FID-2 (MUST): the collector.** For each sample page, on both sides, at 1280 and 390 wide, with fonts loaded and lazy content scrolled into view once:
  - for each marked element: its box, background, border, radius, shadow, and how it lays out its children (direction, columns, gap);
  - for each run of text: the text, its box, and its family, size, weight, line height, letter spacing, case, color and decoration;
  - for each image, icon and frame: its box.
  - for each form field (input, select, text area): its box, background, border and radius, and its placeholder or value as a run of text. A field the live site draws and this one doesn't is missing (presence), as a missing image or icon is;
  - for each run of text, how its glyphs are smoothed (`-webkit-font-smoothing`), counted with its type: the live site sets `antialiased` on its body, and text drawn without it looks heavier at the same weight. (Both found at M44 by eye, where the footer scored 100 for type with heavier text and 97.4 for presence without its email field.)
  It writes one file per page, side and width under `apps/usafacts/.data/fidelity/`. The live side is read from its recording (FID-13).
- **FID-3 (MUST): pairing.** Blocks pair by id; shell parts by name; inside a pair, text runs pair by their text, in order, and images by order. What only one side has is counted (FID-4's presence). Content that differs by decision is left out by a rule listed in the tool, each with its reason: related lists (REL-1), the rotating headline's current line, entries the live site hides behind a flag, the inert states of QUIET-3.
- **FID-4 (MUST): four scores for each component,** each 0 to 100, over every instance in the sample, at each width:
  - **Type:** the share of paired runs equal in family, size, weight, line height, letter spacing and case.
  - **Color:** the share of paired runs equal in color, with the pair's background, border and radius counted as runs of their own. Colors are compared as resolved values, alpha included, so one color written two ways is equal.
  - **Layout:** the share of paired runs and images that sit where the live ones do, measured from their block's own corner: within 8 px across, and in the same order down and across (the same rows and columns). The block itself counts too: its width within 2%, and its left edge within 4 px of the live one's, measured from the page's content edge.
  - **Presence:** the share of the live block's runs and images that exist here, and the count of extra ones here.
  - **Reported, not scored:** the gaps above and below each block, and each block's height, beside the live ones. Spacing is the part the owner expects to take longer (section 2, row 1).
- **FID-5 (MUST): the report.** `bun run fidelity` in the app writes, under `.data/fidelity/`:
  - a table of every drawn component and shell part: its four scores at each width, the pages that use it (COVER-1's count), and a rank by the gap times the pages;
  - a sheet for each component: the same instance cropped from both sites, side by side at both widths, and under it each mismatch as "live value → value here", grouped by kind;
  - for each mismatched value, the token whose value the live one equals, or "no token" (a TOK-4 case: the live site off its own design system). The fix is then "use this token", not a number.
  The table of numbers goes in PROGRESS at the end of each milestone.
- **FID-6 (MUST): the fidelity sample.** Every drawn component is in at least three pages of it where the content has that many, and each look-changing choice of a component (a variant, a size, a background) at least once. It is chosen by query, as the side-by-side's sample was, and kept in the app. About 120 pages, the side-by-side's 30 among them; say so before going far past that.
- **FID-7 (MUST): the baseline** is measured and recorded before any restyling, for the whole sample, and kept, so the end of v8 can be set beside it.
- **FID-8 (MUST): the tool is checked against itself.** A page measured against itself scores 100 everywhere; a test on invented content plants one wrong size, one wrong color and one moved element, and the tool reports exactly those. This test is in `verify`. The measurement of the real sites is run by hand, as the sweep is.
- **FID-13 (MUST): the live site is recorded once and replayed.** The first time a sample page is needed, the tool loads it from usafacts.org and keeps everything the page fetched (the document, styles, scripts, fonts, images, at both widths) under `.data`, for example as a recording the browser can replay. Every later measurement, with any version of the collector, loads the page from that recording with the network closed.
  - A run that finds a recording makes no request to usafacts.org or the hosts its pages use. A test in `verify` checks this on a stand-in site.
  - A page is asked for again only by naming it (`--refresh-live <path>`), and each retake is noted in the milestone report with its reason. There is no "refresh all". FID-9's one retake of its state pages is the only planned one. SEARCH-5's three pages are new to the sample, each asked for once.
  - The side-by-side's live shots and REDIR-6's lookups use the same kept copies and the same rule. This replaces v7's "retaken when the tool's way of shooting changes".
  - The report says, for each page, when its recording was made, since the live site moves on.
- **FID-9 (MUST, M45 and M46): opened states.** What a reader sees only after acting is measured too. Appendix B lists every state found, where it is met, what opens it and what kind of surface it is. Each state measured is a named part (`state:<name>`), as a shell part is (FID-1), since what opens often sits outside its block's markup.
  - **Opening.** The tool opens a state as appendix B says the live site does (click, hover or keyboard), the same way on both sides, waits for it to settle (a hover menu has a delay), then collects, pairs and scores it as FID-2 to FID-4 say. A state that doesn't open here by the live site's trigger scores 0 for presence.
  - **The surface counts.** The opened surface's own box is compared with the live one's against the screen: its left and top edges and its width and height, within 8 px or 2%. So does what lies behind it (the scrim's color, a blurred or dimmed page). A panel drawn as a section that unfolds fails on layout.
  - **Nested states** (appendix B's last column) are measured one level deep: an agency's entry inside the sources panel, a group inside the location picker.
  - **Sample.** Each state is measured on two sample pages where the content has them, named in the tool. A state appendix B marks as not in the sample gets a page added to the sample if the import has one (FID-6's rule on going past 120 applies).
  - **Recording.** The tool first opens each state from the existing recording with the network closed. A trial on one answer page opened seven states this way (the "More" menu, subscribe, search, the location picker, a chart's sources and downloads, the AI note) with nothing refused but two tracking calls. A page is retaken only when opening a state asks for something its recording lacks, with the recorder doing the opening (section 2, row 7); each retake is listed in the milestone report, and the owner is told before the count passes ten.
  - **Left out, each with its reason in the tool:** what needs a service this project doesn't call (appendix B's last table), the player inside a video overlay, and lists the search service fills (REL-1), where the frame and its controls are measured and the entries aren't.
  - FID-10 applies to each state. A state drawn differently by decision (an inert part, QUIET-3) is scored on what is drawn, with its exception written down (FID-11).
  - FID-8's test plants a difference inside an opened state on invented content, and one state that fails to open, and the tool reports both.
- **FID-14 (MUST, M45): hover and focus.** At 1280, for each link, button, summary and field, the tool reads its styles at rest, under the pointer, and with keyboard focus, on both sides, with transitions switched off.
  - **What is read,** on the control and what is inside it (an icon, an underline): color, background, border (when it has a width), text decoration, outline (when it has a style: its style, width, offset and color), shadow, opacity and transform. Colors are compared as resolved values (FID-4).
  - **Pairing.** Controls pair as text runs do, by their text or label inside their block or shell part. One control of each kind in a block is enough on a page: the tool skips a second whose resting styles are the same.
  - **A fifth score, Interaction:** the share of paired controls whose hover change and whose focus change both equal the live one's. The sheet lists each mismatch as "live change → change here". Not measured at 390, where there is no pointer.
  - Hover and focus need only the styles a recording already holds: no page is asked for again.
  - Where the live site falls back to the browser's own focus ring (some card links do), the design system's ring is drawn and the exception written down (TOK-4, FID-11).
  - FID-8's test plants one wrong hover color and one missing focus ring, and the tool reports exactly those.
- **FID-15 (MUST, M45): no state goes unlisted.** On every run the tool lists each control in the recorded live pages that says it opens or switches something (`aria-expanded`, `aria-haspopup`, a tab, a `summary`, a control whose press adds a dialog or a menu) and that no state in the tool's list covers. The report shows them under "Controls with no state". M45 ends with that list empty, each control either given a state or left out with its reason. This is what keeps the list from being hand-made again.
- **FID-16 (MUST, before M45's restyling): the tool is quick to work with.** A full run took about 20 minutes on 2026-11-24, most of it waiting.
  - **Only what changed.** `--component <name>` and `--part <name>` measure the few sample pages that hold it (the tool knows each page's components) and merge the result into the last full table, so the report stays whole. A full run is for a milestone's end.
  - **The live side is measured once per collector.** Its last measure is kept until the collector's code or the page's recording changes, found by a hash, without a flag.
  - **This site's side doesn't wait on the network.** What its pages fetch from other hosts (charts, frames, thumbnails) is recorded once and replayed, as the live side is. The scroll's waits are then cut to what a replay needs.
  - **No side is scored half-loaded.** A side that reaches the time limit is measured again alone at the end; if it still does, it is reported and left out of the scores. On 2026-11-24, 31 of 240 sides reached the limit, all on this site's side.
  - **Shots only where they are used:** the pages a sheet shows, or a milestone run.
  - **More workers only when shown safe.** The same pages measured at the present count and at a higher one give the same collected data, with no side at the limit; the count is raised to the highest that holds, and the check is kept as a command. The machine has 8 cores (4 fast) and 16 GB.
  - Say in FINDINGS what a full run and a one-component run take before and after.
- **FID-17 (MUST, v8.7): how often, and how long.** On 2026-11-25 the run with shots went from about 5 minutes to 16 as states, hover and focus were added, and it was run eight times in a day.
  - **While working:** the touched components (`--component`, `--part`, `--page`), and before a batch is called done, the quick full run: no shots, the live side kept. Its falls are the batch's falls list.
  - **At a milestone's end only:** the full run with shots, the named save, the sweep and `verify`. Not after an import, and not after each batch.
  - **At v8's end, or when the owner asks:** the side-by-side (section 2, row 18).
  - **The live side's shots are kept as its measures are** (FID-16), by the same hash, so the milestone run takes them again only for a page whose recording changed.
  - **Changes to the tool are batched.** Each one measures the live side again, so they land together, and only when a score can't be trusted without them, not to gain a last point.
  - **Every run says where its time went:** seconds per phase (build, the live side, this site's side, states, hover and focus, shots, scoring) in the report, and one line in FINDINGS per milestone. A run a quarter slower than the last recorded one says so.
  - **The last point is time-boxed.** A component within a point of FID-10 whose cause is known (content, the tool, a kept difference) is written down in PROGRESS with that cause, and the work moves on. It is picked up again at the milestone's end if it still misses.
  - **Imports:** the build session runs its own, once per batch of importer changes, where the owner has allowed the command in that session. Before one it checks that every stored version is the import's own; after one, that the counts per type, the redirects and the regions' links are as before, and then the quick run.
- **FID-18 (MUST, v8.23, after DUR): what the scores don't see inside a block is listed.** On 2026-11-26 the owner found two differences that every score read as 100: the hairline in "Explore other guides" sat against its card instead of mid-gap, and Keep exploring's cards had no ground at rest. The cause is how the scores are taken: a ground is read only on a block's root, and layout is scored across and by order, not down (FID-4).
  - **Inner looks.** For each element inside a block that draws a ground, a border or a rounded corner on either side, the two sides are paired as runs are and compared: ground, each border's width and color, radius. A link or list item with nothing drawn on both sides isn't listed.
  - **Inner gaps.** Between a block's own parts that pair, the distance down from one to the next, and from the block's edge to its first and last part. A difference of 4 px or more is listed.
  - Both are a list in the report, by component, with the pages each difference is on, the commonest first. Not scored yet: the owner decides whether they join FID-10 once the list's size is known.
  - Read in the pass that already measures the page, at 1280 and 390, with no new phase and no new request (FID-17). The time it adds is said.
- **FID-19 (MUST, v8.24, M48): what FID-18 lists is scored** (section 2, row 23).
- **FID-20 (MUST, M48, v8.37): the space between an article's blocks is live's, and the list of blocks placed differently is worked like FID-18's.** The owner (2026-11-27), with two screenshots: "what i'm seeing is missing spacing before this card on the congressional clock analyst notes page, and then lack of spacing between paragraph and heading on the congressional time in session viz lab". Found: live gives every top-level block of an article a bottom margin (mXL, dXL from lg; `article.module.css`), and this build gives every block but the first a top margin, which a block's own margin then replaces: the quote card's `margin` shorthand (0 px above both quote cards on the clock article, 80 on live; 60 at 390), and a Box stored with `margin-top: 0px` (the heading on `/articles/congressional-time-in-session`). So: the article body spaces its blocks the way live does, by the same property and with the same winner when a block stores a margin of its own; the same is checked for the other shells that space their blocks. And the report's "Blocks placed differently in their parent" stays unscored (FID-19), but each entry is fixed or carries its written cause, and M48 ends with none without one. **How it ends (v8.38, row 30):** a step under 8 px between two blocks is close enough and isn't listed; a step that follows from a text size this build keeps consistent takes that as its cause; what is ours in spacing is fixed; and an entry that would need more than a quick look is listed as not looked into, with its size, rather than given a cause that wasn't checked.
- **FID-21 (MUST, M48, v8.39): the space between a page's blocks and the shell around them is read and is live's.** The owner (2026-11-27), with a screenshot of an answer page whose last cards touch the grey sources band: "ideally i'd like to see cases like this covered though - this is an example of missing spacing that's present on live and very visibly obvious". Found: live's answer and explainer page pads its grid `pb-mXXL pt-M md:py-dXL` (`client-page.tsx`); this build has the top padding and no bottom one, at every width. On the kept visa explainer the last block ends 200 px above the sources' text on live and 120 here at 1280, 140 and 60 at 390. No read covered it: FID-18 reads inside a block and FID-20 between blocks, and this space is between the last block and a shell part. So: for every page type, the tool reads the space from the shell part above to the first block that draws something, and from the last one to the shell part below, edge to edge of what is drawn, at 1280 and 390; the entries join FID-20's list under its rules (8 px, a cause or a fix); and each shell's own padding around its blocks is checked against live's source at the breakpoints between, since a width between 390 and 1280 isn't measured.
  - **Color** gains the grounds and border colors of the elements inside a block, each as seen over what is behind it.
  - **Layout** gains border widths, corners, and the gaps down: between a block's consecutive parts that pair, and from the block's edges to its first and last part. A gap matches when the two sides differ by less than 4 px.
  - **A gap is measured edge to edge between neighbours,** so a text that runs a line longer on one side moves nothing after it. Where one side has a part between two paired parts that the other lacks, that gap isn't compared; presence already counts the part.
  - Each compared thing counts once per instance, as a run does. FID-10's numbers don't change, and FID-11's kept differences apply as before.
  - **The change lands as one change to the tool** (FID-17). The M47 measures are scored again under it and saved as `M47-rescored`, the point later runs are compared with, so a score that falls because of the scoring isn't read as a fall in the work. No new request: the live side comes from its recordings.
  - Gaps between the blocks of a page stay reported and unscored (MATCH-6).

### 3.2 The standard (FID-10 to FID-12)

- **FID-10 (MUST): what "matches" means,** for a component or shell part at the end of its milestone:

  | Score | At 1280 | At 390 |
  |---|---|---|
  | Type | 98 | 98 |
  | Color | 98 | 98 |
  | Layout | 90 | 85 |
  | Presence | 95 | 95 |
  | Interaction (FID-14) | 95 | not measured |

  A score with nothing compared is not a pass. It prints as a dash, its component or part isn't marked as meeting the standard, and the report's count reads "N of the M measured". Each such component is either paired or listed under FID-3's left-out rules with its reason.

- **FID-11 (MUST): an exception is written down,** in the component table (COVER-2), with its reason and what it costs in points: a live value that is off the design system (TOK-4), an inert part (QUIET-3), a decision (REL-1). An exception is never "it was hard". A mismatch kept by the owner's decision is counted apart: the table shows the score with and without it, and FID-10 is judged without it. Such an exception names exactly what it covers (a pair of values, a part), so the tool applies it and it covers nothing else. Nothing else is taken out of a score: an inert part is scored on what is drawn (FID-9), and a page whose live content is newer than the export is swapped for one that isn't, or left out with its reason (FID-3).
- **FID-12 (MUST): nothing gets worse.** A component that met the standard at one milestone meets it at the next. The report marks any score that fell.

### 3.3 Raising it (MATCH, M44 to M46)

- **MATCH-1 (MUST, M44): shared causes first.** Find where each of the pilot's causes (section 5) comes from, fix it there, and measure again before any component is touched: the weight of small text, the two body sizes, the greys of body text, the white of text on color. Expect them in the type styles' use, the base text color, and the rich text color aliases (OWN-4), but find the real source.
- **MATCH-2 (MUST, M44): the shells,** since every page has them: the header and its menu, the footer, the banners, the date rail and byline, the sources, the parent guides, and the page grid they sit on.
- **MATCH-3 (MUST): how a component is brought up.**
  1. Read its sheet (FID-5).
  2. Read the live component's source for which token each element uses, and how it lays out at each breakpoint: columns, order, alignment, what wraps (section 2, row 5). Write that into the component table as style notes, element by element.
  3. Restyle from the notes, in tokens (TOK-3). No code is carried across.
  4. Measure again. Where the live page's measured value disagrees with the source's token, the content or an override is the cause: follow TOK-4 and record it.
- **MATCH-4 (MUST): the order.**
  - M45: every component on 1,000 pages or more, then every component on HOME-1's pages, by rank.
  - M46: the rest, and whatever is under the standard at 390.
- **MATCH-5 (MUST): variants.** A component meets the standard in every variant the content uses, not only its commonest.
- **MATCH-6 (SHOULD): spacing.** Once a component meets FID-10, the gaps FID-4 reports are brought to the spacing tokens the source names. Not scored. The shell parts' gaps are done in M45, since every page draws them. Since v8.24 this covers the gaps between blocks only: gaps inside a component are scored (FID-19).
- **MATCH-7 (MUST): each milestone ends** with the fidelity table and the list of exceptions added. The side-by-side is redone at v8's end, or when the owner asks (section 2, row 18).
- **MATCH-8 (MUST, M45 and M46): what opens is the same kind of thing, opened the same way.**
  - **Kind.** A state is the surface appendix B names at each width: a panel from the same side, a sheet from the bottom, a full-screen overlay, a dropdown, or in place. v7's simplifications that drew a dialog as a list or section opening in place are replaced: the title pickers and picker cards, the page sources' methodology and AI notes, the sources of a chart, a big-number group and a table, a chart's description, and the downloads (a menu, not links under the chart). Their notes in `states.ts` go when they no longer hold.
  - **Trigger.** It opens on what opens it on the live site. The header's "More" opens on hover and on click.
  - **Closing.** It closes as the live one does: Escape, a press outside, its close button, and focus returns to what opened it. A browser test for each kind of surface checks this; it is behavior, not scored.
  - **How.** The platform's own dialog and popover where they do the job, a script where they don't. A page may carry a script for this.
  - **Order.** M45: the header's states, and every state of a component on 1,000 pages or more. M46: the rest of appendix B.

- **MATCH-9 (MUST, M46, v8.14): no page scrolls sideways at phone width.** The owner found `/economy` scrolling sideways at 390: the topic listing's filter pills, a `fieldset` that doesn't shrink below its content, made the page 760 wide.
  - **The rule.** At 390 a page's document is no wider than the screen, unless the live page's is too. A row that is meant to scroll (pills, a carousel, a wide table) scrolls inside its own box.
  - **The check, where pages are already loaded.** Every fidelity run reads, on this site's side at 390, how far the document is wider than the screen, and names the outermost element that reaches past it without a clipping parent. The report lists such pages under "Pages that scroll sideways", with the live side's reading beside it, and the run's summary counts them. The sweep reads the same at 390 for each page it visits, after its checks at the wide size, and a page that scrolls sideways fails the sweep.
  - **Fixed at the source.** A cause in a shared part (a filter row, a grid, the shell) is fixed there, not page by page, and each fix says which pages it cleared.
  - M46 ends with no page in either list, or each one left with the live page's own reading as its reason.

### 3.4 Redirects (REDIR, M43)

**What exists.** The platform keeps a table of old paths, each pointing at an entry, and fills it when a page's path changes. A missing path that is in the table answers with a redirect. Nothing can be added to it by hand, and it can't point anywhere but an entry.

**What was found.** Of the 51 internal links v7's sweep found failing, the live site redirects 34, and all 34 lead to a page this import has (appendix A). Eight are the topic "See all" listings (LIST-1). Nine fail on the live site too.

- **REDIR-1 (MUST): a redirect is something a person registers.** From a path, to either a page (it follows the page when its path changes) or an address (another site, or a path with a query). The platform's own entries for moved pages are the same kind of thing, marked as made by a move.
- **REDIR-2 (MUST): in the editor.** A Redirects screen lists them, searches them, adds one and removes one. A page's panel lists the other addresses that lead to it, and adds one there. Built from `@cms/ui`, in the copy voice.
- **REDIR-3 (MUST): many at once.** `cms redirects import <file>` reads lines of "from, to" (CSV), and `cms redirects export` writes them. Importing the same file twice changes nothing. It reports, and leaves out, a line whose from is a published page, whose target is missing, or that would make a loop; a chain is stored as its end.
- **REDIR-4 (MUST): the rules, each with a test in `verify`.**
  - A published page always wins over a redirect at the same path.
  - A redirect matches with or without a closing slash, and keeps the request's query.
  - A redirect never answers with a redirect to another redirect.
  - Removing a page removes or reports the redirects that led to it.
  - A redirect to another site is only ever one a person registered: a request can't make one up.
- **REDIR-5 (MUST): usafacts.** `apps/usafacts/redirects.csv`, tracked (it holds addresses, not content), starts as appendix A, and the app's database is loaded from it as part of its set-up. After it, the sweep's link check lists only what is missing on the live site too, and LIST-1's eight.
- **REDIR-6 (MUST, v8.6): finding more.** `bun run redirects:find` in the app takes the link check's failures and LINK-4's list (152 paths behind 327 links when counted on 2026-11-25), asks usafacts.org where each leads, and proposes lines for the file.
  - Each path is asked once, for its headers only, a few a second at most, and the answer is kept (the path, the status, where it ends), so a later run asks nothing again. No page's content is fetched.
  - What it proposes, by what the live site answers: a redirect to a page in the import becomes a line to that page; a redirect to another site or to a path the import lacks is listed with its end, and added only when read and accepted; a path the live site serves itself (a page the export lacks) and a path it doesn't have are listed apart, and get no redirect.
  - The lines are read before they are added to `redirects.csv`, and the report says how many links each one mends.
- **REDIR-7 (SHOULD): a link to a redirected path is drawn to its end,** where the app's link rule can know it without a query per link.
- **REDIR-8 (MUST, v8.28, M48): a redirect can be edited.** The owner (2026-11-26): "i think it should be possible to edit an existing redirect entry. right now the only options are to remove an existing one or add a new one". On the Redirects screen and in a page's panel, a redirect's from and its target can be changed in the form that adds one, filled in. Saving applies REDIR-4's rules as adding does (a published page at the from, a missing target, a loop), keeps the entry and who added it, and changes nothing when nothing changed. A redirect made by a page's move can have its target changed like any other.

### 3.5 Icons (ICON, M43)

**The source.** `cms-application` keeps 158 SVG files in `src/components/icon/svg`, the logo among them, and one component that draws an icon by name.

- **ICON-1 (MUST): the files are copied as they are,** names kept, into the app, and committed.
- **ICON-2 (MUST): one icon component draws by name,** in the current text color, at the sizes the source's names carry. Every icon in the app's components goes through it.
- **ICON-3 (MUST): every stand-in is replaced:** the logo in the header and footer, the footer's social links, the update status's icon, and any arrow, chevron, search, download, play or close drawn by hand. A check in `check` fails on an inline SVG path in the app's components outside the icons folder.
- **ICON-4 (MUST): a stored icon name draws its icon.** Components whose content names an icon (a button's, an icon title's) use the set, and a name the set lacks is listed by the sweep.
- **ICON-5 (SHOULD): the editor's field for an icon** is a picker of the set, by name and picture.

### 3.6 Listings the export lacks (LIST)

- **LIST-1 (MUST, first in M46): the topic listings** (`/economy/index` and the others, one for each category that has an address, with their `filter`). On the live site the app builds each from its category entry and fills it from a search index; none is a stored page, which is why the import has none. Here each is a query on the published pages of that topic, as the tag index pages are (SHELL-7), drawn in the same shell.
  - The category entry gives the title, the address and the filters (`index_page_filters`; Crime has "Crime rate" and "Guns"). A filter narrows the list by tag, in the address, as live's `filter` does.
  - Its design is matched (FID-10) on the live listings the sample can record; which pages it lists and their order don't have to match, since no search service is called. Up to three live listings are recorded once each for the comparison, one of them with a `filter`, as SEARCH's three were (the owner, 2026-11-25: "you can record a few live topic pages"). Each goes in `record.log` with its reason.
  - The three old `/articles/category/…` addresses the live site redirects to listings are registered as redirects once the listings exist (REDIR-6's "missing here" list), and the eight links that wait on them work.

### 3.7 Site search (SEARCH, M46)

The platform already has what this needs: each type's stored, indexed search column, and a query prop that takes its words from the address (`search: { url }`), pages by a parameter and counts its total, inside the page's one statement. The news demo's search page uses it. On the real content, a search of the 36,148 answer pages by title returns ranked rows in 1 to 3 ms.

- **SEARCH-1 (MUST): the page.** `/search`, with the live site's parameter (`query`). With no words: the form, focused, and the trending cards. With words: the form holding them, the results as the live site's cards, and more results as the live site offers them (its paging or "load more"). With words nothing matches: the live site's no-results state and its suggested searches. `/search` leaves `scope.ts`'s excluded routes.
- **SEARCH-2 (MUST): the search.** One query prop, over the published answer, article, explainer, basic and guide pages the content marks as searchable, with its words from the address, ranked as the platform ranks. It runs in the page's statement. No service is called, and the results need not be the live site's.
- **SEARCH-3 (MUST): the ways in.** The header's search overlay, the search card and the home headline's "Explore" send their words to `/search`. The overlay's trending cards and the rotating examples come from the imported `search-examples` entries; if those don't hold what the cards need, say what was used.
- **SEARCH-4 (MUST): left out.** The AI overview, its sources panel and "ask a follow-up": the AI service isn't called. `/gov/search` and `/press/search`: say whether they are the same page with a filter; if so draw them, if not leave them.
- **SEARCH-5 (MUST): measured.** Three live pages are recorded once (section 2, row 10) and join the fidelity sample: a search with results, a search with none, and the page with no words. The words are chosen so this site has results too. Since the entries differ by decision, result cards pair by their place in the list, and inside a card by order, for the first five: the card's type, color and layout are scored though its words differ. The AI overview is left out of the measurement by a rule in the tool. FID-10 applies to the page's frame, the form, the card and the no-results state.
- **SEARCH-6 (SHOULD): known limits, written down, not fixed:** a page's body text isn't in its search document (titles, methodology and address are), there is no tolerance for a misspelt word, and nothing ranks a national page above a county's. Say in FINDINGS what a search page read costs beside PERF-1's numbers.

### 3.8 Datawrapper (v8.4)

- **CHART-9 (MUST, M46): Datawrapper charts are embedded.** The chart's id is read from the stored code and the chart is drawn in Datawrapper's own frame, as v7's CHART-5 first asked; the stored code is still not run (QUIET-2). The frame is as wide as the live one and takes its chart's height. The still image shows until the frame has drawn, and stays if it fails.
  - QUIET-1's allowlist gains the hosts the frame requests, Datawrapper's view counter among them, and no others. The sweep lists them.
  - The fidelity tool keeps what the frame answered, as it does for Flourish, so a run doesn't ask Datawrapper again.

### 3.9 Links to the site itself (LINK, v8.5)

What the content holds (counted 2026-11-25): about 1,640 addresses on `usafacts.org` itself in 736 basic pages, articles, explainers, guides and fragments, and at least one in 5,009 answer pages. They sit in link fields, in text props that hold an address (`LinkedTile.url`), in rich text links and in linked boxes.

- **LINK-1 (MUST): the import rewrites a link to the site's own host.** An address on `usafacts.org` or `www.usafacts.org`, with `http` or `https`, becomes:
  - an internal link to the entry, where the field is a link field and the path is a page in the import, after the import's redirects are followed, so a renamed page keeps its links;
  - the path from the root otherwise, with its query and fragment kept (`/reports/state-of-the-union/`).
  - It applies wherever a link is stored: link fields, menu items, text props that hold an address, rich text links, linked boxes, and an `href` inside stored HTML.
- **LINK-2 (MUST): nothing else is rewritten.** The site's other hosts stay as they are (`cdn.`, `media.`, `static.`, `staticweb.`, `newsletter.`, `annualreport.`, `data.mcp.`), and so do image and file addresses, the canonical address and the share metadata, and an address that is a link's visible text.
- **LINK-3 (MUST): the site's hosts are declared once,** in the app's import settings. Builder's preview hosts (`builder.usafacts.org`, `builder.qa.usafacts.org`; 7 links) count as the site: a link to them is an editing mistake on the live site, so it is rewritten and listed in the report.
- **LINK-4 (MUST): the import report counts what it rewrote,** by kind (to an entry, to a path), and lists each rewritten path that is neither a page nor a redirect in the import (`/signup`, `/search`, `/data`, `/topics` and others), with how many links lead there. Those links stay as paths; they aren't dropped or left with their host. That list is what REDIR-6 looks up: the owner expects most of them to be redirects the import doesn't have yet.
- A component that marks a link as leaving the site (an icon, a new tab, `rel`) treats a rewritten link as staying on it.
- Tests in the importer cover each place a link is stored and each rule above. Importing twice gives the same result.

### 3.10 SEO metadata (SEO, M47)

**What the import holds** (counted 2026-11-25). The `seo-metadata` type has no entries and nothing refers to it. The same fields are an object, `seoMetadata`, on five page types: title, description, image, canonical address, structured data (`ldSchema`), and Open Graph and Twitter overrides. Of 37,248 pages, 731 set the title, 754 the description, 68 the image, 6 the canonical address and 13 structured data; none sets an Open Graph or Twitter override. Nothing in the app reads any of it yet, so no page's head carries a description, a canonical address or share tags.

**What overlaps it.** The basic page also has `shareImage` (14 pages) and `shareDescription` (11), hidden in Builder; all 11 descriptions and 12 of the images sit beside an SEO value, and 5 descriptions are the same text. A guide has `browserTitle` (4 of 5), which the live site uses as the title tag. Every page type has `indexable` (74 answer pages and 4 basic pages are off). `searchable` is about site search and stays as it is.

**How the live site builds a head** (read for the rules, section 2 row 5): the site's defaults, then what the page type computes from its own fields (an article's description and image, a guide's browser title, an answer's chart image), then the SEO metadata over both.

- **SEO-1 (MUST): a model that is only a field group isn't imported as a type.** The app's import settings name it (`seo-metadata`). No type, no table and no editor screen is made for it, and a data migration removes the empty table. The import report lists any other model with no entries whose fields repeat as an object on other models, as a candidate; it doesn't decide for them.
- **SEO-2 (MUST): the SEO plugin holds what a site sets by hand,** on every page type: title, description, canonical address, "hide from search engines", and two it gains: a share image, and structured data as a list of JSON-LD items. The search preview panel shows the image. The demo apps keep working unchanged.
- **SEO-3 (MUST): the import maps into those fields.** `seoMetadata.title`, `description`, `image`, `canonicalUrl` and `ldSchema` go to the plugin's fields, and `indexable: false` becomes "hide from search engines". The Open Graph and Twitter overrides have no field: the import report counts any it meets (none today). The page types lose `seoMetadata` and `indexable`.
- **SEO-4 (MUST): the duplicates are folded in, and the report says how.** A basic page's `shareDescription` and `shareImage` fill the SEO description and image only where those are empty; where both are set the SEO value is kept, and each page whose two values differ is listed. A guide's `browserTitle` fills the SEO title where it is empty. The three fields then leave the schema.
- **SEO-5 (MUST): the head is written,** by the plugin's `seoMeta`, with the page type's own values as its fallback, as the live site computes them: an article's description and image, an answer's and an explainer's chart share image (CHART-3's `share` kind), the page's title otherwise. Title, description, canonical address, robots, Open Graph and Twitter tags with the image, and the JSON-LD items. A browser test checks one page of each type against the recorded live page's head, tag by tag, with the differences that remain written down.
- **SEO-6 (MUST): the sitemap and robots routes** of the plugin are on for the app, and leave out pages hidden from search. The live site's video sitemap is FUTURE.
- **SEO-7 (MUST): nothing is lost.** The import's round trip counts every stored SEO value as carried, mapped or reported, and the counts above are met again after the import: 731 titles, 754 descriptions, 68 images plus those folded in, 6 canonical addresses, 13 pages with structured data, 78 pages hidden from search.

### 3.11 Files the export lacks (FILES, M46)

**What was found** (2026-11-25). The export's own download of Builder's files failed 951 times. The published content names 983 such files on `cdn.builder.io`: 248 images on 327 pages, most of them an article's `image` (266 articles), and 735 other files on 217 pages, of which those looked at are chart wrappers' CSV data. The import kept each as its address, and a page may not ask that host (QUIET-1), so they draw nothing. The sweep, one page per set of components, saw three.

- **FILES-1 (MUST): a sample first.** `bun run files:fetch --sample 20` asks `cdn.builder.io` for twenty of them, images and data files both, and says how many still exist. If most do, the rest follow; if few do, stop and report.
- **FILES-2 (MUST): each file is asked for once,** a few a second at most, and what came back is kept: the file in the app's media folder, outside git like the rest of the content, and the answer (address, status, size, type) in a list, so a later run asks for nothing again. Each run goes in `record.log` with its count and its reason. Nothing else is asked of that host, and nothing is followed from a file.
- **FILES-3 (MUST): the import uses them.** A fetched file becomes a library asset as the archive's files do, wherever its address is stored: a field kept as an address, an address inside a block or rich text, a chart wrapper's CSV. The load report's count of files kept as addresses falls to those that no longer exist, each listed with the pages that name it.
- **FILES-4 (MUST): what it mended is shown.** After the import: how many of the 248 images and 735 data files are now assets, the sweep's three pages draw their image, and whether a chart wrapper that names a CSV draws from it here, traced for one such page.
- **FILES-5 (MUST, v8.13): the library takes Word documents** (`.docx`), as downloads: stored and served as a file to save, never opened or drawn in a page. The 27 the fetch kept, the files behind buttons such as "Download Word doc", become library assets with the next import, and their links stop pointing at `cdn.builder.io` (the owner, 2026-11-25: "allowing word docs is fine"). No other kind is added by this.

### 3.12 The place picker (PLACES: the simple version in M46, the rest held)

**The owner, 2026-11-25.** On the compact data design: "to me this feels a bit overengineered (we don't even have an explicit perf target that requires making the page payload smaller yet) so I'd maybe hold off for now". Then, on matching the live picker's behavior without it: "yeah let's start with the simple version of search to match behavior of the live site, without the perf optimizations".

Then, asked whether only the matches could be drawn, as the live site does: "yeah go ahead with drawing only the matches. that's basically what I meant earlier when talking about a more compact data representation".

So PLACES-1, PLACES-2, PLACES-4 and PLACES-6 are built in M46: **the first list is drawn as links on the server; the question's other places are in the page as compact data, not as rows; typing searches that data and draws only the matches.** No shared file and no per-question file: the data is inline in each page. PLACES-3 and PLACES-5 stay held until the owner asks; a performance target comes first. Where the text below speaks of fetched files, it describes the held design, not this one.

**What was found** (2026-11-25). An answer page is about 4 MB of HTML, 3.2 MB of it the arrow drawn on each of the picker's rows and most of the rest the rows themselves: the largest questions list about 3,200 to 3,700 places, each a link. The search field in the panel doesn't filter. The import has 5,308 places (3,730 counties, 873 metropolitan areas, 54 states and others) across 104 questions; each has a name, display names, a subtitle, other names it goes by, a kind and a slug.

**What the live picker does** (read for its rules, section 2 row 5). The panel first shows, for each kind of place, the question's "top" places where the site names any (ten counties and ten metropolitan areas, by fixed lists), else all of that kind, each section with its total. Typing searches every place the question has, fuzzily, over its names (weight 2), subtitle and other names (weight 1), and shows the results in place of the sections. Both lists reach the page as data; only the first is drawn as links.

- **PLACES-1 (MUST, M46): the first list is the live one.** Each kind's section holds the places the live site shows before any typing: every country and state, and its ten counties and ten metropolitan areas where the question has them (the two lists are values, taken as tokens are). Each is a real link, drawn on the server. The section shows its total as live's does.
- **PLACES-2 (MUST, M46): typing finds any of the question's places.** Results replace the sections as the reader types and come back when the field is cleared. A place is found by its name, its display names, its subtitle and its other names, without regard to case or accents, and a near miss in spelling still finds it, as the live field's does. Names rank above the subtitle and other names, and a match at a word's start above one inside it. Written here, with no new dependency, and tested on a list of queries with the results expected.
- **PLACES-3 (FUTURE): the data is compact, and shared.** The places are one list for the whole site: for each, what PLACES-2 searches and what its address needs, with anything derivable left out (an address is the question's path, the kind's slug and the place's slug). It is served as a file of its own with a hash in its name and a long cache, so a reader fetches it once for every answer page, when the panel first opens. Which of them a question has is a second, small file, one per question: a set of positions in the shared list (one bit per place is 664 bytes for 5,308 places; a whole kind can be said in a word), named with the shared list's hash it counts against, so the two can't disagree. It is made from the question's published, linkable answer pages, the same rule the first list's links follow, and is asked for with the shared list when the panel first opens. It is revalidated, not cached for good: a place published or withdrawn shows in the search without any of the question's thousands of cached pages being redrawn. A page carries only its question's id and the two addresses. A result is offered only when the question has it.
- **PLACES-4 (MUST, M46): it still works plainly.** Without script the panel opens with the first list and its links, and the search field isn't offered. With script, the keyboard moves through results as through the first list, and a result is a real link.
- **PLACES-5 (FUTURE): the sizes are reported,** before and after, for the largest answer page, a state-only question's page and an explainer with a picker: the page's HTML, the picker's part of it, the shared list's size raw and compressed, and what the page cache then holds. The title picker and the picker card share it; the agency and any-pickers, whose lists are short, keep their lists and gain the same filtering.
- **PLACES-6 (MUST, M46): the places are data in the page, and only matches are drawn.** Each answer page carries its question's places once, as a compact block: for each, what PLACES-2 searches and what its address needs, with what can be derived left out (the address is the question's path, the kind's slug and the place's slug; a slug that follows from the name isn't repeated). Only places with a published, linkable page are in it, by the rule the first list's links follow. The panel draws a row for each match, to a limit with the count beyond it, and no row for a place that isn't shown. The report says what the block comes to on the largest question, and the page's size before and after; no target is set.
- The opened state is measured against live's as before (FID-9), now with the same first list.

### 3.13 Motion (ANIM, M46, after the place picker's search; ANIM-5 in M48)

**The owner, 2026-11-25:** animations should go on the fidelity list at some point, the opening and closing of modal surfaces in particular, kept to CSS if that can be done, knowing that CSS alone may not match the live site one to one. Scheduled the same day: "put it into m46 after the picker search".

**What the live site does** (read for its values, section 2 row 5). Every surface animates for 0.3 s, ease-out, by keyframes in its Tailwind config: a side panel slides in across its own width and out again, a sheet slides up from the bottom and down again, a floating modal slides up a short way while fading, and the backdrop fades. Its dialogs are Radix's, which keep a closing surface in the page until its animation ends; that part is script.

**What CSS alone can do today** (MDN's browser-compat-data, read 2026-11-25).

| What | Needs | Chrome and Edge | Safari | Firefox |
|---|---|---|---|---|
| A surface animates in | `@starting-style` | 117 | 17.5 | 129 |
| It stays drawn while it animates out | a transition of `display` with `transition-behavior: allow-discrete` | 117 | 18 | no (bug 1882408) |
| It stays above the page while it animates out | `overlay` in the transition | 117 | no | no |
| An accordion's height opens and closes | `interpolate-size` | 129 | preview only | no |

So with CSS only, the opening matches the live site in all three, values and all. The closing matches in Chrome and Edge; in Safari and Firefox the surface closes at once, since without `overlay` a closing dialog drops out of the top layer.

- **ANIM-1 (MUST, M46): surfaces animate in as the live ones do,** by CSS: each kind of surface (MATCH-8) with live's distance, 0.3 s and ease-out, and the backdrop's fade. Nothing moves for a reader who asks for reduced motion.
- **ANIM-2 (MUST, M46): they animate out the same way by CSS where CSS can,** which is Chrome and Edge today; ANIM-3 covers the others. Written so the other browsers gain it natively when they ship `overlay`, with no change here.
- **ANIM-3 (MUST, M46, included by the owner on 2026-11-25): closing in Safari and Firefox, as a polyfill.** "could we treat it like a polyfill that only runs on unsupported browsers for the overlay close delay? that seems straightforward enough to be included to me". A small script in the shared panel that does nothing where the browser supports `overlay` (asked with `CSS.supports`, since Firefox accepts `allow-discrete` without acting on it). Elsewhere it holds a dialog's closing, by its close button, Escape or a press outside, until the closing animation has ended, then closes it; the CSS and its values are the same ones Chrome uses, so there is one definition of the motion. Without script the surface closes at once. It removes itself from the picture as browsers ship `overlay`: no change here is needed then. A popover's closing can't be held this way (its hiding can't be cancelled), so a note's popover closes at once in those browsers.
- **ANIM-4 (MUST, M46): measured by what is declared, not by frames.** The fidelity tool switches transitions off to measure (FID-14), so motion is compared as values: for each surface, the property, distance, duration and easing each side declares for opening and for closing.
- **ANIM-5 (MUST, M48, v8.35): the answer carousel moves as the live one does.** The owner (2026-11-26), once its faint facts were placed as live's: "now the animation for the carousel doesn't match what's on the live site". At desktop width live's facts travel: each is placed by `top`, `left` and opacity, all changing over 0.3 s on `cubic-bezier(.7, .13, .55, 1)`, so on Next the fact at the foot rises into the row and brightens, the current one rises to the strip at the top and dims, and the ones beyond slide out of the box; Back is the reverse. The current fact's link comes in after it: 0.3 s on `cubic-bezier(.4, 0, .2, 1)`, delayed 0.5 s, rising by XS; a fact that stops being current loses its link at once. The band's color changes over 0.3 s. At phone width a fact slides in from 20% to the side it came from while fading in (0.5 s) and the one leaving slides and fades out (0.3 s). Nothing moves for a reader who asks for reduced motion. Measured as ANIM-4 measures: what each side declares for a step forward and a step back. This is an exception to section 4's "animation and motion"; other carousels and the accordion stay as they are.
- A browser test for each kind of surface checks that it opens and closes with its motion and ends closed, with the polyfill forced on and off, and that reduced motion gives none. It is behavior, not scored.
- Other motion, listed for later and not in M46: an accordion's height (CSS only in Chrome and Edge today), carousels' slides, the header's slide away on scroll (done, MATCH-8).

---

### 3.14 Video lengths (DUR, after M47)

**What was found.** The live site shows a video's length on its still, and reads it from the video's host. This build draws a length only where a block stores one, which is the main cause VideoBanner and FeaturedVideo fall short on presence (73.9 and 68.8 at M47). Every video address in the published content is YouTube's (`youtube.com` or `youtu.be`).

- **DUR-1 (MUST): a video's length is drawn wherever the live site draws one.** A length the block stores wins. Where a block stores none and names a YouTube video, the length is the one YouTube gives, written as the live site writes it.
- **DUR-2 (MUST): the server reads it, once per video, and keeps the answer.** The import asks for each distinct video once, keeps the answers under `.data` and writes the request to `record.log`, as FILES-1 does; a later import uses the kept answers and asks only for videos it hasn't seen. A public page still requests nothing from the video host before the reader presses play (QUIET-1 is unchanged for pages).
- **DUR-3 (MUST): by one plain read of each video's watch page, with no key.** The owner, asked to choose between that and a YouTube Data API key (2026-11-26): "a one-off read without api key is fine with me". The live site reads a length in the reader's browser, from a hidden YouTube player per video, and has no API key; this build doesn't do that (DUR-2). The import makes one GET per distinct video to `https://www.youtube.com/watch?v=<id>`, with no key, no cookies and a generic user agent, and takes the length the page states. Three videos, on four blocks (2026-11-26): only FeaturedVideo and VideoBanner draw a length on the live site, the content has eight such blocks, and four store a length already. All three answered with a length on the first run, made from the orchestrating session at the owner's word ("you can go ahead and run it here"). The other YouTube addresses, about 137 distinct videos in all, are on components where the live site draws no length, and aren't asked for. If YouTube answers with a consent or "unusual traffic" page, the import stops asking and reports it; it doesn't retry or work around it. No other service of the video host is called.
- **DUR-4 (MUST): what wasn't answered is listed.** The import's report says how many videos were asked, how many answered and how many lengths were filled. A video the host gives no length for draws none.
- An editor who adds a video types its length, as today. Filling it when the block is saved is for later.

---

### 3.15 One layout grid (GRID, M48, before the remaining gaps)

**What was found** (2026-11-26). The live site has one `LayoutGrid` with a `GridItem` (`src/components/layout-grid`): a wrapper that sets the page's margins (20 px, 80 px from md) around a grid of 4, 8 or 12 columns with 20, 24 or 28 px gutters, at most the container's width. About 58 files use it, the article page, the header's search and the footer among them. This build has the same numbers once, as variables, in the answer page's stylesheet, and reaches them three ways: a copy of live's structure (`uf-layout`, `uf-layout-grid`, `uf-grid-item`) whose component nothing imports, while eighteen components write its two wrappers by hand; a second grid built another way (`uf-grid`, `uf-answer-grid`, `uf-sources-band`: margins as tracks, named lines, columns by a formula), used by the answer, guide, report, listing and search shells; and hand-written containers with no columns (the article page, the header, the footer, not-found, the home hero). Two stylesheets set the shared margin to zero for themselves. The header narrower than the content at wide screens, a component off the page's margins and the banner sitting 160 px low all came from this.

- **GRID-1 (MUST): one `LayoutGrid` and one `GridItem`,** built as the live component is: the wrapper with the margins, the grid inside it, an item naming its columns and rows for each width. The grid's variables and rules live in the grid's own stylesheet.
- **GRID-2 (MUST): everything the live site builds on its `LayoutGrid` uses the component here.** No wrapper pair written by hand, and the second construction goes. The live source says which shells and components those are; a part live builds without it needn't use it, and the list of those is written down.
- **GRID-3 (MUST): a part changes the grid only through the component,** by what it accepts (as live's `className` and `layoutGridClassName` do), not by setting the grid's variables in its own stylesheet.
- **GRID-4 (MUST): nothing looks different unless it now matches live better.** Done shell by shell, with the quick full run before the first step and after the last, and the touched pages measured in between. No score falls and FID-18's list gains no entry; every difference it removes is named.
- **GRID-5 (SHOULD): a check keeps it one.** `check` fails when a stylesheet other than the grid's sets the grid's variables, or a component writes the wrapper's classes itself.
- **GRID-6 (MUST, v8.26): the answer and explainer shells draw the banner themselves** (section 2, row 25). The live shell takes the title block out of the page's content and draws it above the grid; this build's shells get their blocks as one drawn list, and neither a framework change to pull blocks out nor a banner that breaks out of the grid by CSS is wanted.
  - **What the content holds** (2026-11-26): each of the 36,148 answer pages has exactly one `GeoPickerTitle`, whose only prop is `pageBanner` (a theme on all of them, an icon on 36,146). Each of the 313 explainers has one `AgencyPickerTitle` (201) or `AnyPickerTitle` (112) with `pageBanner`, and `AnyPickerTitle` a `pickerType` on 111. No page lacks the banner.
  - **Fields, not a block.** The two page types gain the banner's fields (theme and icon; the explainer's picker type). The import moves each title block's values into them and leaves the block out, and its report says how many it moved. The three title components leave the block picker.
  - **The shell** draws the banner above the grid from those fields, and the page's blocks inside `LayoutGrid`. The first update status takes columns 1 and 2 from lg by a rule on the grid's items, as live's article places its wide blocks; the rest take columns 3 to 10.
  - **In the editor** the banner's theme and icon are edited with the page's other fields, and the preview draws the banner.
  - **Held to:** 36,148 and 313 banners drawn before and after, each theme's count unchanged, and no score falling for the banner, the title picker or the date rail. The 57 title blocks that carry stored styles are listed with what those styles drew; one that drew something is raised before it is dropped.
- It comes before the remaining gap fixes, so a gap isn't fixed once in each construction.

---

### 3.16 Shared styles and parts (SHARE, M48)

**What was found** (2026-11-26), by ranking the live components by the files that use them and reading how each is built here. Icons, buttons, rich text, the breadcrumb, the card lockup and the card thumb are one implementation each. Three things aren't:
- **Type styles.** Live has one class per style (`display-2`, `body-sm` and the rest), 440 uses in 176 files. Here 285 declarations in 38 stylesheets take a style's size, weight, line height and letter spacing one by one, so a rule can take three from one style and the fourth from another. The guide card's eyebrow did (7 px, found 2026-11-26), and MATCH-1 fixed rules that took only a size.
- **Dialogs.** A shared `Panel` and shared motion exist; four dialogs use the panel and six are written by hand, three of them (the two video dialogs and the search dialog) outside the shared class too.
- **The list link** (live's `list-item-link`: a hairline under a row that turns black on hover and focus): one class on live, four separate rules here.

- **SHARE-1 (MUST, after GRID, before the remaining gaps): one class per type style,** named as live's are and carrying the whole style, its changes by width among it. Markup takes the class. One stylesheet owns the type tokens: an element that must take a style without a class (rich text's own elements, a stored style) is listed there, and no other stylesheet reads a `--type-*` token.
- **SHARE-2 (MUST): nothing looks different unless it now matches live better.** The quick full run before and after; no score falls, FID-18's list gains no entry, and each difference it removes is named.
- **SHARE-3 (MUST, after the gaps): every dialog uses the shared frame.** The frame owns the dialog element, its close, the scroll lock, the motion and the closing polyfill. One component for each kind of surface live draws (the side panel and sheet, the floating modal, the video lightbox), taking props.
- **SHARE-4 (MUST): the frame stays simple.** Live's modal family (root, trigger, content, title, description, close header, navigator, an SEO variant) isn't copied: the owner found it over-abstracted. No compound parts or context unless two dialogs here need the same thing and props can't give it.
- **SHARE-5 (MUST): one class for the list link,** used by every row that draws live's `list-item-link`.
- **SHARE-6 (SHOULD): a check keeps them one.** `check` fails when a stylesheet other than the type one reads a type token, or a `<dialog>` is written outside the frame.

---

### 3.17 Models with no entries, and models not kept (MODEL, M48, with its next import)

**What was found** (2026-11-26). Five of the export's models hold no entries, and the admin lists each as an empty type.

| Model | What it is | Decision |
|---|---|---|
| `answer-card` | A reusable schema: `answer-page.answerCard` is a field of type `model`, as `seoMetadata` was (live's `PageCardDataSchema`, "formerly AnswerCardDataSchema"). The answer page type here already has its fields. | A field group; no type. |
| `banner` | Live's sticky banner at the foot of every page (`sticky-banner.tsx`, a `url` and a `text`). None is published. This build doesn't draw one. | Not imported for now; noted in section 4. |
| `search-experience-contact` | The contact box on live's search page for government and press partners, found by an entry's name. The model defines no fields though the code reads `text`, so live shows its built-in text. | Not imported; noted in section 4. |
| `page-tags` | "Page tags that are not associated with any category". Nothing in the live source or the plugin reads it; the plugin's tag picker takes its tags from the chosen category. | Not imported. |
| `insights-dashboard` | A section model with blocks. Nothing in the live source or the plugin names it. | Not imported. |

- **UMODEL-1 (MUST): `answer-card` is a field group,** declared with `seo-metadata` in the import's `fieldGroups`. Its type goes, and the answer page's `answerCard` fields are as they were.
- **UMODEL-2 (MUST): the other four aren't made into types.** The import's config leaves each out by name, with its reason beside it; the schema and the admin's navigation lose them, by a migration. The import's report lists them as left out.
- **UMODEL-3 (MUST): nothing is dropped silently later.** If an export holds an entry for a model that is left out, the import stops and says which, rather than dropping it.
- **UMODEL-4 (MUST, v8.29): the `header` and `footer` models fill the layout's regions, and aren't types.** The owner (2026-11-26): "do the 'headers' and 'footers' data models point at the same data that's used in the 'Layout' header and footer? or are those created separately by the import/migration? Since we have the ability to edit them with live preview I'm wondering if we can eliminate/hide the data model entries". They are separate: each region's first props are copied once from the imported entry (`headerFromImport`, `footerFromImport`, and `cms regions --refill` after a reset), so the entry is a second copy that nothing reads afterwards, and editing it changes nothing on the site. The import maps the two models straight into the regions; the two types, their one entry each and the copy step go. Held to: the header's and footer's links, text and menus are the same after the import as before it, by count and by address.
- **UMODEL-5 (MUST, v8.30): Builder's entry thumbnails aren't assets.** The owner (2026-11-26) found assets with hex names that are pictures of "401 Authorization Required", and asked whether they had failed to import. They hadn't: the export's download record has each at status 200 as a JPEG, and the picture is what Builder holds. Each is an entry's `screenshot`, the thumbnail Builder's editor makes of an entry by loading its preview address; that address asks for a password, so Builder photographed the refusal. Counted: 1,678 of the 4,758 assets are that picture (1200 by 800, six sizes between 12,519 and 12,736 bytes); 1,502 of them are named by an entry's `screenshot`, and 176 by no entry in the export. Another 18 `screenshot` images are real thumbnails. Nothing on the site refers to any of them. The import doesn't make an asset of an entry's `screenshot`, which is the editor's own and not content, and leaves out a file whose bytes are the same as one of those; its report counts both. An image that content does name is kept whatever it shows. Held to: every asset a page, a block or a field refers to is still there, by count, and no page draws differently.
- **UMODEL-6 (MUST, v8.33): the scale templates aren't imported, and nothing points to them.** Found (2026-11-26): `scale-content-template` is a page type here with 192 entries and no public route; the answer page and the explainer page each hold a `template` reference to one (36,133 of 36,148 answer pages, 310 of 313 explainers); five components (`ScaleContentBigNumber`, `ScaleContentBigNumberGroup`, `ScaleContentFlourishLive`, `ScaleContentTable`, `ScaleContentText`) are held by templates only. The scale process itself was already out of scope. So:
  - The import discards the model's entries by name, with the reason beside it, and its report counts them (192). This is a discard and not UMODEL-2's leaving out: UMODEL-3 still stops the load for a model left out as empty that turns out to hold an entry.
  - The `template` field leaves the answer page and the explainer page, and the import drops the reference rather than keeping an address or a snapshot of it. A reference to a template from anywhere else is dropped the same way and counted.
  - The page type, its table, its route, the five components and anything written only to keep the templates working (the private page type list, a separate list of components a template may hold) go, by a migration and from the code.
  - `ScaleContentAiIndicatorButton` goes too (v8.34). Three published answer pages hold it (the United States pages for migrant encounters at the border, where authorized immigrants come from, and asylum applications), and the live site draws nothing for it there. The owner: "i don't see it showing up on the live version of any of those pages. I think it doesn't render itself (either intentionally or unintentionally) so it would be fine to cull it from those imported answer pages". The import drops the block from a page's blocks and counts it; the component leaves the schema; the three pages leave the fidelity sample unless they are there for another component.
  - Nothing else about an answer page or an explainer changes: same counts, same blocks, same banner fields.
- Held to: every other type's count is unchanged by the import, and the answer page's cards draw as before.

### 3.18 Rich text as it was stored (PROSE, M48, with one import)

**What was found** (2026-11-26). Live's rich text is drawn with `white-space: pre-wrap` (`rich-text.module.css`), so white space Builder stored between two blocks is drawn: a newline between two paragraphs is a blank line. The import keeps no white space between blocks, so those paragraphs touch here (the congressional clock article's card: 32 px on live, none here). The other way round, a paragraph holding only an empty styled mark is a blank line here and nothing on live (the cash page of "Do you qualify"). Content pasted into Builder also carries inline styles the import doesn't keep: a code block's grounds and border on `/mcp`, a signature image's top margin, one heading's line height, one card's font size.

- **PROSE-1 (MUST): white space between blocks draws as it does on live.** Where live draws a blank line for stored white space between two blocks of a rich text, this build draws the same line, in every component that draws rich text; where live draws none, none. Done in the import, as a value the editor shows and an author can remove, not by turning `pre-wrap` on for stored HTML.
- **PROSE-2 (MUST): a paragraph that draws nothing on live draws nothing here.** An empty styled mark alone doesn't make a line.
- **PROSE-3 (MUST): a pasted code block is a code block.** The import recognizes one (preformatted text, with its label where it has one, as `/mcp`'s "json"), and rich text draws it in one look of this site's own, from tokens: a ground, a border, the mono face, padding, and sideways scrolling inside the block, never the page. The pasted colors themselves aren't kept. An author can make and edit one in the editor.
- **PROSE-4 (MUST): the other inline styles are counted, not kept.** The owner: "i don't necessarily want to include all of them". The import's report lists the inline styles it drops from rich text by property, with how many times and on how many pages, and the first few places. The owner picks from that list; nothing more is kept until then.
- **PROSE-5 (MUST): live's scrollytelling fault stays uncopied.** Live's script reads the header's height as 5 px (`parseInt` of a rem value), so its sticky chart is 82 px taller than the space under the header. This build keeps the header's real height, and the difference stays in the list with that cause.
- Held to: the import's round trip reports no new lossy value, and no component that meets FID-10 stops meeting it.

---

## 4. Out of scope (FUTURE)

- A pixel-level match, and matching how a layout moves between 390 and 1280.
- Text sizes that live draws only through an inconsistency of its own (a real paragraph against loose text, a block's stored size that live's stylesheet overrides): this build keeps its own consistent sizes (row 30).
- Animation and motion: how a panel slides in, a crossfade, a transition's timing. Where a state ends up is measured; how it gets there isn't.
- Pressed (`:active`), visited and disabled styles, and what a control does on touch-and-hold.
- Everything v7 left out (its section 4), and v7's open speed items (the editor's largest page, read times, compression and inlined CSS), unless the owner asks for them.
- Reproducing how the live system stores or serves its redirects.
- The sticky banner at the foot of every page (the `banner` model: a link and a line of text) and the search page's partner contact box (`search-experience-contact`). Neither has an entry and neither is drawn; their models aren't imported (UMODEL-2). The owner, of the banner: "let's leave it just as a note for later".
- The scale process: its templates, the reference from a page to the template it was made from, and the components only templates hold (UMODEL-6). The owner: "we can discard all scale template pages for now". If scaling comes back, the templates are in the export.
- Searching the text inside a page's blocks, as a general feature of the CMS (SEARCH-6 names the limit). The simple form works on the real content: the rich-text extraction applied to `blocks`, about 0.7 ms a page to build. What needs thought before it is general: which block props count as text (from the component registry, most simply on save), text held in fragments and referenced entries, weighting against titles, and near-duplicate pages. The owner wants to come back to how it could be generalized without adding much complexity.

---

## 5. The pilot (2026-11-24)

A rough version of FID-2 to FID-4 was run on six pages (home, a topic page, an answer page, an article, an explainer, a guide) at 1280 wide, pairing text by its words alone and reading blocks' ids on the live side only. It is evidence that the method works and where the gap is, not the baseline.

- 1,100 text runs on the live pages; 826 (75%) found here with the same words.
- Of those 826: the same size 71%, the same weight 62%, the same color 70%, the same line height 95%, the same family 98%. **All of them the same: 33%.** Within 8 px across of the live position: 54%.
- Four causes cover most of it:
  - weight: the live site draws 500 where this one draws 400, in 294 of 826 runs;
  - size: 16 and 14 are swapped, in 209 runs (124 one way, 85 the other);
  - color: body text is `rgb(84, 85, 91)` there and `rgb(78, 78, 78)` here (54 runs), or black here (31);
  - color: text on a colored ground is white at 90% there and solid white here (62 runs), or black here (52).
- By component, the furthest from the live site were: Answer Card, the footer, LinkedGuideTile, the header, GuideSectionWrapper, Chart wrapper and MediaMentionCard. Answer Card, LinkedGuideTile and GuideSectionWrapper sat 190 to 270 px from the live position at the median, which is a different layout, not a spacing difference. RichText, BigNumberGroup, InlineNewsletter and the carousels were already close on type.
- What the pilot got wrong, and FID must not: text that appears twice on a page paired with the wrong twin; one color written two ways counted as different; nothing was measured at 390; shell parts weren't told apart.

---

## 6. Milestones

Each ends with `bun run verify` passing and the fidelity table in PROGRESS. The side-by-side is redone at v8's end, or when the owner asks.

- **M43:** FID-1 to FID-8 and FID-13, REDIR-1 to REDIR-5, ICON-1 to ICON-4. Done when the baseline is recorded, appendix A's links work, and no stand-in icon is left.
- **M44:** MATCH-1 to MATCH-3, on the shared causes and the shells. Done when every shell part meets FID-10 at 1280, and the baseline has been measured again to show what the shared fixes moved.
- **M45:** FID-16, then FID-9, FID-14 and FID-15, so states, hover and focus have a baseline before restyling; then MATCH-4's first list, MATCH-5, and MATCH-8's first list. Done when every component on 1,000 pages or more, every component on HOME-1's pages, every shell part and every state on MATCH-8's first list meets FID-10 at 1280, Interaction included, and FID-15's list is empty.
- **M46:** the rest, the rest of appendix B among it; FID-10 at 390 for all, opened states among them; SEARCH-1 to SEARCH-6, LIST-1, MATCH-6, REDIR-6, REDIR-7, ICON-5. CHART-9. LINK-1 to LINK-4, with the next batch of importer changes. FILES-1 to FILES-5. MATCH-9. PLACES-1, PLACES-2, PLACES-4 and PLACES-6. ANIM-1 to ANIM-4, after PLACES.
- **M47:** SEO-1 to SEO-7, with one import. Done when the empty type is gone, the five page types share the plugin's fields, a page of each type has the live page's head, and SEO-7's counts hold.
- **After M47:** DUR-1 to DUR-4 and FID-18, with the items M46 deferred. Done (2026-11-26).
- **M48:** FID-19, then FID-18's list worked down: the shell's looks first, then the other looks, then gaps, each by the pages it reaches. GRID-1 to GRID-6, then SHARE-1 and SHARE-2 (type styles) and SHARE-5 (the list link), come in before the remaining gaps; SHARE-3 and SHARE-4 (dialogs) after them (v8.25, v8.26). PROSE-1 to PROSE-5 with one import, before the milestone's save (v8.36). Done when every component, shell part and state that met FID-10 at M47 meets it again under FID-19 or has a written cause, the list has no entry without one, and `verify` passes. The side-by-side that ends v8 follows it.

---

## Appendix A: redirects found on the live site (2026-11-24)

Each failing link was asked of usafacts.org once. Every target below is a published page in the import.

| From | To |
|---|---|
| `/answers/how-many-people-are-on-medicaid/country/united-states` | `/answers/how-many-people-are-on-medicaid-in-the-us/country/united-states` |
| `/answers/how-many-refugees-come-to-the-us/country/united-states` | `/answers/how-many-refugees-come-to-the-us-each-year/country/united-states` |
| `/answers/how-much-does-medicare-cost-the-federal-government` | `/answers/how-much-does-medicare-cost-the-federal-government/country/united-states` |
| `/answers/what-percent-of-jobs-in-the-us-are-held-by-immigrants/state/california` | `/answers/what-percent-of-the-workforce-in-the-us-are-immigrants/state/california` |
| `/articles/anonymously-reported-sexual-assaults-at-military-academies-reached-a-14-year-high-in-202122` | `/articles/sexual-assault-reports-increased-28-at-us-military-academies-in-2022` |
| `/articles/detailed-methodology-rape-kit-backlog-data` | `/articles/how-many-rape-kits-are-awaiting-testing-in-the-us-see-the-data-by-state` |
| `/articles/green-card-defnition` | `/articles/green-card-definition` |
| `/articles/how-are-hurricanes-predicted` | `/answers/how-active-is-the-latest-hurricane-season/country/united-states` |
| `/articles/how-black-population-changed-in-the-last-census` | `/articles/where-has-diversity-changed-in-recent-years` |
| `/articles/how-have-abortion-laws-changed-since-the-dobbs-ruling` | `/articles/which-states-ban-the-abortion-pill` |
| `/articles/how-many-us-children-receive-a-free-or-reduced-price-school-lunch` | `/answers/how-many-us-children-receive-free-or-reduced-price-school-lunches` |
| `/articles/how-will-the-obbba-impact-medicaid` | `/articles/how-will-the-obbb-impact-medicaid` |
| `/articles/internet-access-students-at-home` | `/articles/how-many-americans-have-broadband-internet-access` |
| `/articles/meat-industry-2020-covid-19-outbreak` | `/` |
| `/articles/money-matters-charter-schools-with-education-department-grants-are-more-likely-to-succeed` | `/articles/which-states-have-the-most-students-enrolled-in-charter-schools` |
| `/articles/what-are-the-biggest-mental-health-issues-facing-young-americans` | `/articles/the-cdc-says-teen-mental-health-is-in-crisis-who-is-most-at-risk` |
| `/articles/what-gdp-and-why-it-such-important-number` | `/answers/what-is-the-gross-domestic-product-gdp/country/united-states` |
| `/articles/what-is-the-women-infants-and-children-wic-program` | `/explainers/what-is-the-wic-program` |
| `/articles/whats-the-financial-situation-of-the-us-postal-service` | `/articles/how-does-the-us-postal-service-serve-rural-americans` |
| `/articles/which-generation-has-the-most-wealth` | `/articles/how-has-wealth-distribution-in-the-us-changed-over-time` |
| `/articles/women-congress-senate-house-history` | `/articles/is-congress-representative-of-the-american-people` |
| `/data/topics/people-society/population-and-demographics/our-changing-population` | `/answers/how-many-people-live-in-the-us/country/united-states` |
| `/data/topics/people-society/poverty/poverty-measures/persons-in-poverty` | `/population` |
| `/data/topics/security-safety/crime-and-justice/jail-and-prisons/correctional-population` | `/crime` |
| `/editorial-guidelines` | `/our-data` |
| `/methodology` | `/our-data` |
| `/reports/america-in-facts` | `/research-and-initiatives/reports/america-in-facts` |
| `/reports/state-of-the-union` | `/reports/state-of-the-union/home` |
| `/state-of-the-union/immigration` | `/guides/immigration-authorized-unauthorized` |
| `/topics/crime-justice` | `/crime` |
| `/topics/elections` | `/articles/how-many-americans-voted-in-2024` |
| `/visualizations/agency-spending` | `/articles/agency-spending` |
| `/visualizations/obbb-timeline` | `/articles/obbb-timeline` |
| `/visualizations/weekly-unemployment-claims` | `/answers/what-is-the-unemployment-rate/country/united-states` |

**The topic listings (LIST-1),** which exist on the live site and aren't in the export: `/crime/index`, `/defense-and-security/index`, `/economy/index`, `/education/index`, `/environment/index`, `/government-spending/index` (also with `?filter=elections`), `/health/index?filter=healthcare`.

**Missing on the live site too:** `/government-programs`, `/answers/state/washington-dc`, `/documents/154/USAFacts_AIF_2023_Recommendations.pdf`, `/metrics/25823`, `/oral-college/results`, `/signup/Shape`, a relative link that resolves to `/articles/articles/…`, and two addresses with text pasted into them.

---

## Appendix B: states found (2026-11-24)

Found two ways: a read of the live source for every part a reader can switch (about 70 rows, with the dead code and what no visitor reaches removed here), and a replay of the 120 recorded pages, with the network closed, listing every control that says it opens or switches something. "Pages" is how many of the 120 recorded pages carry the control; "—" means none does. Widths: "phone" is under 768 px and "wide" is 768 px and up, unless a row says otherwise. Panels are 520 px wide unless a row says otherwise.

### The shell

| State | Opened by | What it is | Pages | Inside it |
|---|---|---|--:|---|
| Header "More" (1025 px and up) | hover or click on "More" | a dropdown under the bar; which links it holds depends on the width, up to 1220 px | 120 | |
| Header menu (under 1025 px) | click on "Menu" | a full-screen panel from the left | 120 | the newsletter form |
| Header subscribe (wide header) | click on "Subscribe" | a panel from the right, as tall as its content on a phone | 120 | the newsletter form |
| Header search | click on the search button | phone: a full-screen white sheet with "Cancel"; wide: a blurred page with a centered search box and a round close button | 120 | trending cards, from the imported examples (SEARCH-3) |
| Header on scroll | scrolling down past 80 px, then up | the fixed header slides away and comes back | 120 | reported, not scored |

### Answer, explainer and article pages

| State | Opened by | What it is | Pages | Inside it |
|---|---|---|--:|---|
| Title picker (location, agency, or other explainers) | click on the underlined end of the title | phone: a full-height sheet with a back arrow; wide: a panel from the left | 46 | groups that fold; typing swaps the list for results |
| Picker card ("Find new location", "Find new agency") | click | the same panel | 3 | the same |
| Sources: methodology | click on "Methodology for this page" | phone: a full-height sheet; wide: a panel from the right | 23 | |
| Sources: "Our approach to AI" | click | the same | 49 | |
| Sources: agencies "See all" | click | the other agencies unfold in place; the button goes | 11 | |
| Guide "Jump to" | click | a dropdown that scrolls, at most 250 px tall | 6 | |
| Rich text annotation | click on an annotated phrase | phone: a sheet from the bottom; wide: a panel from the right | 7 | |

### Charts and tables

| State | Opened by | What it is | Pages | Inside it |
|---|---|---|--:|---|
| Chart sources (also on a big-number group and a table) | click on "Source: …" | phone: full screen; wide: a panel from the right | 68 | with several agencies, each is an entry that unfolds |
| Chart downloads | click on the round download button | a dropdown, 13 rem wide | 67 | |
| "This chart described" | click | a full-screen overlay: the chart again beside its text from 1025 px, stacked below that | 5 | |
| Interactive chart: location in its title | click | a dropdown, 16 rem wide | 4 | a helper bubble shows on a first visit (left out: it depends on stored state) |
| Interactive chart: steps | "Next", "Back", "Restart", the dots | the next slide and its text | to be confirmed | |
| Chart cards | click on a card ("See details" on a phone) | phone: a sheet from the bottom; wide: a panel from the right, 1142 px, with the chart | — | the chart's own states |
| Table: "See all (N)" | click | the other rows, in place | 13 | |
| Table: a row | click | its details unfold under it | 5 | |
| Table: tabs, and sorting by a column | click | the other tab's rows; the rows in order | — | |

### Other components

| State | Opened by | What it is | Pages | Inside it |
|---|---|---|--:|---|
| Collapsed newsletter | click on its row | phone: a sheet 75% of the screen tall; wide: a panel from the right | 33 | the newsletter form |
| Collapsible section | click on its button | unfolds in place | 11 | |
| Accordion list | click on an entry | unfolds in place | 5 | |
| Sheet (content modal) | click on its button, or its bar fixed to the bottom | phone: full height; wide: a side panel three quarters of the screen wide | 1 | jump links; whatever blocks it holds |
| Peekaboo | "Show more" (under 1025 px) | opens the sheet it names | 1 | |
| Archive | its heading; previous and next arrows | folds; scrolls its row of cards | 3 | |
| Trust module | click on a card | the card's text unfolds | 1 | |
| "How we can help" | its tabs; its button | the other panel; a dialog | 1 | |
| Related by place | the place in its heading; its tabs | a dropdown; the other list | 1 | lists (REL-1: left out) |
| Related pages index | "More topics"; the filter pills; the search button | a panel from the right; the list filtered; a filter field | 9 | lists (REL-1: left out) |
| Brand articles "See all" | click | a side panel three quarters wide, with groups that fold | 2 | lists it asks for on opening (left out) |
| Asset list | click on a button with an arrow | a dropdown of downloads | 1 | |
| Carousels (dots, arrows, autoplay, answers) | next, previous, a dot | the next slide; arrows show from 768 or 1025 px by kind | 21 | measured on slide 2 |
| Home headline | the pause ring; previous and next when paused | stops the rotation; the other headline | 1 | |
| Newsletter hero | click on a newsletter's card | the card is chosen and the form unfolds | to be confirmed | |
| Forms (newsletter, contact) | sending with a bad or empty field | the field's error | 120 | sending itself is off (QUIET-3) |
| Inflation calculator | its date fields; "Add items" | a month picker; a list in place | 1 | |
| Copy buttons | click | the label changes for a few seconds | 3 | |

### Video

| State | Opened by | What it is | Pages | Inside it |
|---|---|---|--:|---|
| Video lightbox | click on the thumbnail | a full-screen black overlay | 28 | the player (not measured) |
| Video in place, "Watch full screen" | after play starts | the same overlay | to be confirmed | |
| Video call to action and its dialog | click on its bar; its close button | phone: a sheet from the bottom; wide: a centered box | 2 | the player (not measured) |

### Left out, with the reason

| State | Reason |
|---|---|
| The AI chat: its panel, the "Ask" buttons on a chart, the floating button | the chat service isn't called; the live site shows the buttons by a feature flag |
| The search page's AI overview and its sources panel | the AI service isn't called. The page itself is drawn (SEARCH) |
| The consent banner and its preferences | a third party's script |
| The promotion bar fixed to the bottom | drawn in the browser from a model the import doesn't hold; say if it turns out to |
| A quiz's results chart | it asks the live site's own service |
| What a form shows after it is sent | sign-up and contact are off (QUIET-3) |
| A video's annotations and share toast | fetched when opened; only while a video plays |
| Buttons that fade near the footer, the story that steps as it scrolls, rows that scroll sideways on a phone | driven by scrolling, not by a control; reported where they change a collected page |

