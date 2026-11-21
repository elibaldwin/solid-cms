# NAV-1: navigations filmed frame by frame (before)

Measured on 2026-11-21 against commit 2c9aa6a (a clean export of HEAD, not the working tree, which another session was changing). Every file and line cited below is at that commit.

## How

- **Browser.** The full Chromium binary (Playwright's chromium-1255, "Google Chrome for Testing" 159) in new headless mode, in a 1280 by 900 window (a 1280 by 757 CSS pixel viewport) at a device scale factor of 2, as on a Mac's own display. The owner accepts this as v6's "real Chrome". No window was opened for these runs.
- **Filming.** CDP's Page.startScreencast, every compositor frame with the compositor's own timestamp. The page also logs its own paints, its view transition (pagereveal, ready, finished), fonts, images, and on every animation frame what is on screen (stylesheets, background, color-scheme, skeletons, the editor root's children, images still loading).
- **Tool.** `scripts/filmstrip.ts`, which writes the strips here, `before-dev.json` and `before-prod.json` (every frame's measures, the page's events and states), and `index.html`. The two `*-restaurant-menu-filter.json` files are that step filmed again after a fix to the tool. Rerun with:

  ```
  bun scripts/filmstrip.ts --out docs/gallery/M38/after --label after --mode dev --news http://localhost:<port> --store … --restaurant …
  ```

- **Servers.** Vite dev servers started as `scripts/demo.ts` starts them (`bun --bun vite`), and production builds (`bun run build`, then `bun dist/server/node.js`), each on a database of its own (`cms_<app>_nav`, reset by the apps' own reset and seed).
- **Schemes.** The system scheme emulated as light, then dark (`prefers-color-scheme`), with reduced motion off. For the editor the stored theme is "system", as for an editor who chose to follow the system.
- **Order.** Each site chain and the editor chain ran once unfilmed, so caches were warm as they are for someone who has been browsing, then once filmed. The sweep ran once, filmed.
- **Measures.** Each frame is compared with the frame before the act and with the end state (mean luminance difference on a 160 by 100 copy), and with the best blend of the two. "Off-path" means a frame that isn't a blend of the two screens. Each flag in the table was checked against its strip by eye, and the class comes from that check and the page's own log.

## Table

One row per flash; a navigation with no flash has one row that says so. Times are from the act (the click, the key, the reload). Frame numbers are the strip's. Durations are frame to frame, so a 16 or 17 ms flash is one frame at 60 Hz.

| Navigation | Build | Scheme | What flashed | Class | How long | Frames | Strip |
|---|---|---|---|---|---|---|---|
| News: the front page to its lead story <br><small>news / → /news/saltings-seawall-temporary-repair-finished</small> | dev | light | one frame brighter than both pages early in the crossfade (parts of the new page not drawn yet) | brightness pulse | 16 ms | #5–#5 | [strip](dev-light-news-home-article.jpg) |
| News: the front page to its lead story <br><small>news / → /news/saltings-seawall-temporary-repair-finished</small> | dev | dark | none: a clean crossfade | — |  |  | [strip](dev-dark-news-home-article.jpg) |
| News: the front page to its lead story <br><small>news / → /news/saltings-seawall-temporary-repair-finished</small> | prod | light | one frame brighter than both pages early in the crossfade (parts of the new page not drawn yet) | brightness pulse | 17 ms | #5–#5 | [strip](prod-light-news-home-article.jpg) |
| News: the front page to its lead story <br><small>news / → /news/saltings-seawall-temporary-repair-finished</small> | prod | dark | none: a clean crossfade | — |  |  | [strip](prod-dark-news-home-article.jpg) |
| News: a story to one of its tags <br><small>news /news/saltings-seawall-temporary-repair-finished → /tags/storms</small> | dev | light | the named header slides in from above the screen (the old page had scrolled it away) and settles after the crossfade ends | late content (named header, movement) | 34 ms | #20–#21 | [strip](dev-light-news-article-tag.jpg) |
| News: a story to one of its tags <br><small>news /news/saltings-seawall-temporary-repair-finished → /tags/storms</small> | dev | dark | the named header slides in from above the screen (the old page had scrolled it away) and settles after the crossfade ends | late content (named header, movement) | 17 ms | #18–#18 | [strip](dev-dark-news-article-tag.jpg) |
| News: a story to one of its tags <br><small>news /news/saltings-seawall-temporary-repair-finished → /tags/storms</small> | prod | light | the named header slides in from above the screen (the old page had scrolled it away) and settles after the crossfade ends | late content (named header, movement) | 17 ms | #20–#20 | [strip](prod-light-news-article-tag.jpg) |
| News: a story to one of its tags <br><small>news /news/saltings-seawall-temporary-repair-finished → /tags/storms</small> | prod | dark | the named header slides in from above the screen (the old page had scrolled it away) and settles after the crossfade ends | late content (named header, movement) | 34 ms | #20–#21 | [strip](prod-dark-news-article-tag.jpg) |
| News: a tag page to a section, from the header <br><small>news /tags/storms → /coast</small> | dev | light | none: a clean crossfade | — |  |  | [strip](dev-light-news-tag-section.jpg) |
| News: a tag page to a section, from the header <br><small>news /tags/storms → /coast</small> | dev | dark | none: a clean crossfade | — |  |  | [strip](dev-dark-news-tag-section.jpg) |
| News: a tag page to a section, from the header <br><small>news /tags/storms → /coast</small> | prod | light | none: a clean crossfade | — |  |  | [strip](prod-light-news-tag-section.jpg) |
| News: a tag page to a section, from the header <br><small>news /tags/storms → /coast</small> | prod | dark | none: a clean crossfade | — |  |  | [strip](prod-dark-news-tag-section.jpg) |
| News: a section to the search page <br><small>news /coast → /search</small> | dev | light | none: a clean crossfade | — |  |  | [strip](dev-light-news-section-search.jpg) |
| News: a section to the search page <br><small>news /coast → /search</small> | dev | dark | none: a clean crossfade | — |  |  | [strip](dev-dark-news-section-search.jpg) |
| News: a section to the search page <br><small>news /coast → /search</small> | prod | light | none: a clean crossfade | — |  |  | [strip](prod-light-news-section-search.jpg) |
| News: a section to the search page <br><small>news /coast → /search</small> | prod | dark | none: a clean crossfade | — |  |  | [strip](prod-dark-news-section-search.jpg) |
| News: searching for "seawall" <br><small>news /search → /search?q=seawall</small> | dev | light | none: a clean crossfade | — |  |  | [strip](dev-light-news-search-filter.jpg) |
| News: searching for "seawall" <br><small>news /search → /search?q=seawall</small> | dev | dark | none: a clean crossfade | — |  |  | [strip](dev-dark-news-search-filter.jpg) |
| News: searching for "seawall" <br><small>news /search → /search?q=seawall</small> | prod | light | none: a clean crossfade | — |  |  | [strip](prod-light-news-search-filter.jpg) |
| News: searching for "seawall" <br><small>news /search → /search?q=seawall</small> | prod | dark | none: a clean crossfade | — |  |  | [strip](prod-dark-news-search-filter.jpg) |
| News: Back, to the empty search page <br><small>news /search?q=seawall → /search</small> | dev | light | none: a clean crossfade | — |  |  | [strip](dev-light-news-back.jpg) |
| News: Back, to the empty search page <br><small>news /search?q=seawall → /search</small> | dev | dark | none: a clean crossfade | — |  |  | [strip](dev-dark-news-back.jpg) |
| News: Back, to the empty search page <br><small>news /search?q=seawall → /search</small> | prod | light | none: a clean crossfade | — |  |  | [strip](prod-light-news-back.jpg) |
| News: Back, to the empty search page <br><small>news /search?q=seawall → /search</small> | prod | dark | none: a clean crossfade | — |  |  | [strip](prod-dark-news-back.jpg) |
| Store: the home page to a product <br><small>store / → /products/ellerbeck-down-booties</small> | dev | light | the named header slides in from above the screen (the old page had scrolled it away) and settles after the crossfade ends | late content (named header, movement) | 17 ms | #19–#19 | [strip](dev-light-store-home-product.jpg) |
| Store: the home page to a product <br><small>store / → /products/ellerbeck-down-booties</small> | dev | dark | the named header slides in from above the screen (the old page had scrolled it away) and settles after the crossfade ends | late content (named header, movement) | 34 ms | #16–#17 | [strip](dev-dark-store-home-product.jpg) |
| Store: the home page to a product <br><small>store / → /products/ellerbeck-down-booties</small> | prod | light | the named header slides in from above the screen (the old page had scrolled it away) and settles after the crossfade ends | late content (named header, movement) | 17 ms | #19–#19 | [strip](prod-light-store-home-product.jpg) |
| Store: the home page to a product <br><small>store / → /products/ellerbeck-down-booties</small> | prod | dark | the named header slides in from above the screen (the old page had scrolled it away) and settles after the crossfade ends | late content (named header, movement) | 17 ms | #19–#19 | [strip](prod-dark-store-home-product.jpg) |
| Store: a product to a collection, from the header <br><small>store /products/ellerbeck-down-booties → /collections/shelter</small> | dev | light | none: a clean crossfade | — |  |  | [strip](dev-light-store-product-collection.jpg) |
| Store: a product to a collection, from the header <br><small>store /products/ellerbeck-down-booties → /collections/shelter</small> | dev | dark | none: a clean crossfade | — |  |  | [strip](dev-dark-store-product-collection.jpg) |
| Store: a product to a collection, from the header <br><small>store /products/ellerbeck-down-booties → /collections/shelter</small> | prod | light | none: a clean crossfade | — |  |  | [strip](prod-light-store-product-collection.jpg) |
| Store: a product to a collection, from the header <br><small>store /products/ellerbeck-down-booties → /collections/shelter</small> | prod | dark | none: a clean crossfade | — |  |  | [strip](prod-dark-store-product-collection.jpg) |
| Store: filtering the collection by an activity <br><small>store /collections/shelter → /collections/shelter?activity=hiking</small> | dev | light | none: a clean crossfade | — |  |  | [strip](dev-light-store-filter-activity.jpg) |
| Store: filtering the collection by an activity <br><small>store /collections/shelter → /collections/shelter?activity=hiking</small> | dev | dark | none: a clean crossfade | — |  |  | [strip](dev-dark-store-filter-activity.jpg) |
| Store: filtering the collection by an activity <br><small>store /collections/shelter → /collections/shelter?activity=hiking</small> | prod | light | none: a clean crossfade | — |  |  | [strip](prod-light-store-filter-activity.jpg) |
| Store: filtering the collection by an activity <br><small>store /collections/shelter → /collections/shelter?activity=hiking</small> | prod | dark | none: a clean crossfade | — |  |  | [strip](prod-dark-store-filter-activity.jpg) |
| Store: sorting the collection <br><small>store /collections/shelter?activity=hiking → /collections/shelter?activity=hiking&sort=lightest</small> | dev | light | none: a clean crossfade | — |  |  | [strip](dev-light-store-filter-sort.jpg) |
| Store: sorting the collection <br><small>store /collections/shelter?activity=hiking → /collections/shelter?activity=hiking&sort=lightest</small> | dev | dark | none: a clean crossfade | — |  |  | [strip](dev-dark-store-filter-sort.jpg) |
| Store: sorting the collection <br><small>store /collections/shelter?activity=hiking → /collections/shelter?activity=hiking&sort=lightest</small> | prod | light | none: a clean crossfade | — |  |  | [strip](prod-light-store-filter-sort.jpg) |
| Store: sorting the collection <br><small>store /collections/shelter?activity=hiking → /collections/shelter?activity=hiking&sort=lightest</small> | prod | dark | none: a clean crossfade | — |  |  | [strip](prod-dark-store-filter-sort.jpg) |
| Store: the collection to its first product <br><small>store /collections/shelter?activity=hiking&sort=lightest → /products/brackenmoor-group-shelter</small> | dev | light | the named header slides in from above the screen (the old page had scrolled it away) and settles after the crossfade ends | late content (named header, movement) | 34 ms | #20–#21 | [strip](dev-light-store-collection-product.jpg) |
| Store: the collection to its first product <br><small>store /collections/shelter?activity=hiking&sort=lightest → /products/brackenmoor-group-shelter</small> | dev | dark | the named header slides in from above the screen (the old page had scrolled it away) and settles after the crossfade ends | late content (named header, movement) | 17 ms | #20–#20 | [strip](dev-dark-store-collection-product.jpg) |
| Store: the collection to its first product <br><small>store /collections/shelter?activity=hiking&sort=lightest → /products/brackenmoor-group-shelter</small> | prod | light | the named header slides in from above the screen (the old page had scrolled it away) and settles after the crossfade ends | late content (named header, movement) | 34 ms | #18–#19 | [strip](prod-light-store-collection-product.jpg) |
| Store: the collection to its first product <br><small>store /collections/shelter?activity=hiking&sort=lightest → /products/brackenmoor-group-shelter</small> | prod | dark | the named header slides in from above the screen (the old page had scrolled it away) and settles after the crossfade ends | late content (named header, movement) | 17 ms | #18–#18 | [strip](prod-dark-store-collection-product.jpg) |
| Store: a product to a journal story <br><small>store /products/brackenmoor-group-shelter → /journal/holloway-tinworks</small> | dev | light | one frame brighter than both pages early in the crossfade (parts of the new page not drawn yet) | brightness pulse | 17 ms | #5–#5 | [strip](dev-light-store-product-journal.jpg) |
| Store: a product to a journal story <br><small>store /products/brackenmoor-group-shelter → /journal/holloway-tinworks</small> | dev | dark | one frame brighter than both pages early in the crossfade (parts of the new page not drawn yet) | brightness pulse | 16 ms | #4–#4 | [strip](dev-dark-store-product-journal.jpg) |
| Store: a product to a journal story <br><small>store /products/brackenmoor-group-shelter → /journal/holloway-tinworks</small> | prod | light | none: a clean crossfade | — |  |  | [strip](prod-light-store-product-journal.jpg) |
| Store: a product to a journal story <br><small>store /products/brackenmoor-group-shelter → /journal/holloway-tinworks</small> | prod | dark | one frame brighter than both pages early in the crossfade (parts of the new page not drawn yet) | brightness pulse | 16 ms | #4–#4 | [strip](prod-dark-store-product-journal.jpg) |
| Restaurant: the home page to a location <br><small>restaurant / → /locations/wharf</small> | dev | light | one frame brighter than both pages early in the crossfade (parts of the new page not drawn yet) | brightness pulse | 17 ms | #7–#7 | [strip](dev-light-restaurant-home-location.jpg) |
| Restaurant: the home page to a location <br><small>restaurant / → /locations/wharf</small> | dev | dark | the named header slides in from above the screen (the old page had scrolled it away) and settles after the crossfade ends | late content (named header, movement) | 17 ms | #19–#19 | [strip](dev-dark-restaurant-home-location.jpg) |
| Restaurant: the home page to a location <br><small>restaurant / → /locations/wharf</small> | prod | light | the named header slides in from above the screen (the old page had scrolled it away) and settles after the crossfade ends | late content (named header, movement) | 33 ms | #18–#19 | [strip](prod-light-restaurant-home-location.jpg) |
| Restaurant: the home page to a location <br><small>restaurant / → /locations/wharf</small> | prod | dark | the transition's old snapshot is white: a white frame, then a white-to-dark crossfade (once in three runs) | blank, wrong scheme, brightness | 133 ms | #5–#12 | [strip](prod-dark-restaurant-home-location.jpg) |
| Restaurant: a location to its dinner menu <br><small>restaurant /locations/wharf → /menus/wharf-dinner</small> | dev | light | none: a clean crossfade | — |  |  | [strip](dev-light-restaurant-location-menu.jpg) |
| Restaurant: a location to its dinner menu <br><small>restaurant /locations/wharf → /menus/wharf-dinner</small> | dev | dark | none: a clean crossfade | — |  |  | [strip](dev-dark-restaurant-location-menu.jpg) |
| Restaurant: a location to its dinner menu <br><small>restaurant /locations/wharf → /menus/wharf-dinner</small> | prod | light | none: a clean crossfade | — |  |  | [strip](prod-light-restaurant-location-menu.jpg) |
| Restaurant: a location to its dinner menu <br><small>restaurant /locations/wharf → /menus/wharf-dinner</small> | prod | dark | the named header slides in from above the screen (the old page had scrolled it away) and settles after the crossfade ends | late content (named header, movement) | 17 ms | #18–#18 | [strip](prod-dark-restaurant-location-menu.jpg) |
| Restaurant: the menu's dietary filter <br><small>restaurant /menus/wharf-dinner → /menus/wharf-dinner?diet=vegetarian</small> | dev | light | none | — |  |  | [strip](dev-light-restaurant-menu-filter.jpg) |
| Restaurant: the menu's dietary filter <br><small>restaurant /menus/wharf-dinner → /menus/wharf-dinner?diet=vegetarian</small> | dev | dark | none | — |  |  | [strip](dev-dark-restaurant-menu-filter.jpg) |
| Restaurant: the menu's dietary filter <br><small>restaurant /menus/wharf-dinner → /menus/wharf-dinner?diet=vegetarian</small> | prod | light | none | — |  |  | [strip](prod-light-restaurant-menu-filter.jpg) |
| Restaurant: the menu's dietary filter <br><small>restaurant /menus/wharf-dinner → /menus/wharf-dinner?diet=vegetarian</small> | prod | dark | none | — |  |  | [strip](prod-dark-restaurant-menu-filter.jpg) |
| Restaurant: the menu to events, from the header <br><small>restaurant /menus/wharf-dinner?diet=vegetarian → /events</small> | dev | light | none: a clean crossfade | — |  |  | [strip](dev-light-restaurant-menu-events.jpg) |
| Restaurant: the menu to events, from the header <br><small>restaurant /menus/wharf-dinner?diet=vegetarian → /events</small> | dev | dark | none: a clean crossfade | — |  |  | [strip](dev-dark-restaurant-menu-events.jpg) |
| Restaurant: the menu to events, from the header <br><small>restaurant /menus/wharf-dinner?diet=vegetarian → /events</small> | prod | light | none: a clean crossfade | — |  |  | [strip](prod-light-restaurant-menu-events.jpg) |
| Restaurant: the menu to events, from the header <br><small>restaurant /menus/wharf-dinner?diet=vegetarian → /events</small> | prod | dark | none: a clean crossfade | — |  |  | [strip](prod-dark-restaurant-menu-events.jpg) |
| Restaurant: events to an event <br><small>restaurant /events → /events/winter-oyster-night</small> | dev | light | none: a clean crossfade | — |  |  | [strip](dev-light-restaurant-events-event.jpg) |
| Restaurant: events to an event <br><small>restaurant /events → /events/winter-oyster-night</small> | dev | dark | none: a clean crossfade | — |  |  | [strip](dev-dark-restaurant-events-event.jpg) |
| Restaurant: events to an event <br><small>restaurant /events → /events/winter-oyster-night</small> | prod | light | none: a clean crossfade | — |  |  | [strip](prod-light-restaurant-events-event.jpg) |
| Restaurant: events to an event <br><small>restaurant /events → /events/winter-oyster-night</small> | prod | dark | none: a clean crossfade | — |  |  | [strip](prod-dark-restaurant-events-event.jpg) |
| Restaurant: Back, to events <br><small>restaurant /events/winter-oyster-night → /events</small> | dev | light | none: a clean crossfade | — |  |  | [strip](dev-light-restaurant-back.jpg) |
| Restaurant: Back, to events <br><small>restaurant /events/winter-oyster-night → /events</small> | dev | dark | the page Back goes to shows for a frame, then the old page returns and crossfades to it | double swap (a frame before the transition) | 117 ms | #1–#3 | [strip](dev-dark-restaurant-back.jpg) |
| Restaurant: Back, to events <br><small>restaurant /events/winter-oyster-night → /events</small> | prod | light | the page Back goes to shows for a frame, then the old page returns and crossfades to it | double swap (a frame before the transition) | 41 ms | #1–#2 | [strip](prod-light-restaurant-back.jpg) |
| Restaurant: Back, to events <br><small>restaurant /events/winter-oyster-night → /events</small> | prod | dark | the page Back goes to shows for a frame, then the old page returns and crossfades to it | double swap (a frame before the transition) | 33 ms | #1–#2 | [strip](prod-dark-restaurant-back.jpg) |
| Editor: signing in <br><small>news /admin/login → /admin</small> | dev | light | white canvas: the empty shell paints before the editor renders | blank | 17 ms | #3–#3 | [strip](dev-light-editor-sign-in.jpg) |
| Editor: signing in <br><small>news /admin/login → /admin</small> | dev | light | skeleton rows while the screen loads its data | skeleton | 46 ms | #3–#5 | [strip](dev-light-editor-sign-in.jpg) |
| Editor: signing in <br><small>news /admin/login → /admin</small> | dev | dark | white canvas: the empty shell paints before the editor renders (white in the dark scheme) | blank, wrong scheme | 33 ms | #3–#3 | [strip](dev-dark-editor-sign-in.jpg) |
| Editor: signing in <br><small>news /admin/login → /admin</small> | dev | dark | skeleton rows while the screen loads its data | skeleton | 48 ms | #3–#5 | [strip](dev-dark-editor-sign-in.jpg) |
| Editor: signing in <br><small>news /admin/login → /admin</small> | dev | dark | the sign-in page is always light, the editor dark | wrong scheme (the sign-in page) |  | before | [strip](dev-dark-editor-sign-in.jpg) |
| Editor: signing in <br><small>news /admin/login → /admin</small> | prod | light | white canvas: the empty shell paints before the editor renders | blank | 66 ms | #3–#3 | [strip](prod-light-editor-sign-in.jpg) |
| Editor: signing in <br><small>news /admin/login → /admin</small> | prod | dark | skeleton rows while the screen loads its data | skeleton | 34 ms | #2–#3 | [strip](prod-dark-editor-sign-in.jpg) |
| Editor: signing in <br><small>news /admin/login → /admin</small> | prod | dark | the sign-in page is always light, the editor dark | wrong scheme (the sign-in page) |  | before | [strip](prod-dark-editor-sign-in.jpg) |
| Editor: the pages list to a page's editor <br><small>news /admin → /admin/pages/page-home</small> | dev | light | skeleton rows while the screen loads its data | skeleton | 100 ms | #1–#3 | [strip](dev-light-editor-pages-page.jpg) |
| Editor: the pages list to a page's editor <br><small>news /admin → /admin/pages/page-home</small> | dev | light | the canvas is an empty white box until the preview frame paints | late content | 167 ms | #2–#6 | [strip](dev-light-editor-pages-page.jpg) |
| Editor: the pages list to a page's editor <br><small>news /admin → /admin/pages/page-home</small> | dev | dark | skeleton rows while the screen loads its data | skeleton | 148 ms | #1–#6 | [strip](dev-dark-editor-pages-page.jpg) |
| Editor: the pages list to a page's editor <br><small>news /admin → /admin/pages/page-home</small> | dev | dark | the canvas is an empty white box until the preview frame paints (white in the dark scheme) | late content, wrong scheme | 134 ms | #2–#6 | [strip](dev-dark-editor-pages-page.jpg) |
| Editor: the pages list to a page's editor <br><small>news /admin → /admin/pages/page-home</small> | prod | light | skeleton rows while the screen loads its data | skeleton | 100 ms | #2–#4 | [strip](prod-light-editor-pages-page.jpg) |
| Editor: the pages list to a page's editor <br><small>news /admin → /admin/pages/page-home</small> | prod | light | the canvas is an empty white box until the preview frame paints | late content | 167 ms | #3–#7 | [strip](prod-light-editor-pages-page.jpg) |
| Editor: the pages list to a page's editor <br><small>news /admin → /admin/pages/page-home</small> | prod | dark | skeleton rows while the screen loads its data | skeleton | 81 ms | #2–#3 | [strip](prod-dark-editor-pages-page.jpg) |
| Editor: the pages list to a page's editor <br><small>news /admin → /admin/pages/page-home</small> | prod | dark | the canvas is an empty white box until the preview frame paints (white in the dark scheme) | late content, wrong scheme | 83 ms | #3–#3 | [strip](prod-dark-editor-pages-page.jpg) |
| Editor: Back from the page editor to the pages list <br><small>news /admin/pages/page-home?w=1440&zoom=fit&scheme=system → /admin</small> | dev | light | skeleton rows while the screen loads its data | skeleton | 32 ms | #0–#1 | [strip](dev-light-editor-page-back.jpg) |
| Editor: Back from the page editor to the pages list <br><small>news /admin/pages/page-home?w=1440&zoom=fit&scheme=system → /admin</small> | dev | dark | skeleton rows while the screen loads its data | skeleton | 35 ms | #0–#1 | [strip](dev-dark-editor-page-back.jpg) |
| Editor: Back from the page editor to the pages list <br><small>news /admin/pages/page-home?w=1440&zoom=fit&scheme=system → /admin</small> | prod | light | none | — |  |  | [strip](prod-light-editor-page-back.jpg) |
| Editor: Back from the page editor to the pages list <br><small>news /admin/pages/page-home?w=1440&zoom=fit&scheme=system → /admin</small> | prod | dark | skeleton rows while the screen loads its data | skeleton | 28 ms | #0–#1 | [strip](prod-dark-editor-page-back.jpg) |
| Editor: the pages list to a content list <br><small>news /admin → /admin/content/menu</small> | dev | light | skeleton rows while the screen loads its data | skeleton | 17 ms | #1–#2 | [strip](dev-light-editor-pages-content.jpg) |
| Editor: the pages list to a content list <br><small>news /admin → /admin/content/menu</small> | dev | dark | skeleton rows while the screen loads its data | skeleton | 16 ms | #1–#2 | [strip](dev-dark-editor-pages-content.jpg) |
| Editor: the pages list to a content list <br><small>news /admin → /admin/content/menu</small> | prod | light | skeleton rows while the screen loads its data | skeleton | 16 ms | #1–#2 | [strip](prod-light-editor-pages-content.jpg) |
| Editor: the pages list to a content list <br><small>news /admin → /admin/content/menu</small> | prod | dark | none | — |  |  | [strip](prod-dark-editor-pages-content.jpg) |
| Editor: a content list to an entry <br><small>news /admin/content/menu → /admin/content/menu/new</small> | dev | light | none | — |  |  | [strip](dev-light-editor-content-entry.jpg) |
| Editor: a content list to an entry <br><small>news /admin/content/menu → /admin/content/menu/new</small> | dev | dark | none | — |  |  | [strip](dev-dark-editor-content-entry.jpg) |
| Editor: a content list to an entry <br><small>news /admin/content/menu → /admin/content/menu/new</small> | prod | light | none | — |  |  | [strip](prod-light-editor-content-entry.jpg) |
| Editor: a content list to an entry <br><small>news /admin/content/menu → /admin/content/menu/new</small> | prod | dark | none | — |  |  | [strip](prod-dark-editor-content-entry.jpg) |
| Editor: a hard reload of an entry <br><small>news /admin/content/menu/new → /admin/content/menu/new</small> | dev | light | white canvas: the empty shell paints before the editor renders | blank | 50 ms | #1–#1 | [strip](dev-light-editor-reload-entry.jpg) |
| Editor: a hard reload of an entry <br><small>news /admin/content/menu/new → /admin/content/menu/new</small> | dev | dark | white canvas: the empty shell paints before the editor renders (white in the dark scheme) | blank, wrong scheme | 50 ms | #1–#1 | [strip](dev-dark-editor-reload-entry.jpg) |
| Editor: a hard reload of an entry <br><small>news /admin/content/menu/new → /admin/content/menu/new</small> | prod | light | white canvas: the empty shell paints before the editor renders | blank | 16 ms | #1–#1 | [strip](prod-light-editor-reload-entry.jpg) |
| Editor: a hard reload of an entry <br><small>news /admin/content/menu/new → /admin/content/menu/new</small> | prod | dark | white canvas: the empty shell paints before the editor renders (white in the dark scheme) | blank, wrong scheme | 17 ms | #1–#1 | [strip](prod-dark-editor-reload-entry.jpg) |
| Editor: a hard reload of a content list <br><small>news /admin/content/menu → /admin/content/menu</small> | dev | light | white canvas: the empty shell paints before the editor renders | blank | 50 ms | #1–#1 | [strip](dev-light-editor-reload-content.jpg) |
| Editor: a hard reload of a content list <br><small>news /admin/content/menu → /admin/content/menu</small> | dev | dark | white canvas: the empty shell paints before the editor renders (white in the dark scheme) | blank, wrong scheme | 50 ms | #1–#1 | [strip](dev-dark-editor-reload-content.jpg) |
| Editor: a hard reload of a content list <br><small>news /admin/content/menu → /admin/content/menu</small> | dev | dark | skeleton rows while the screen loads its data | skeleton | 8 ms | #1–#2 | [strip](dev-dark-editor-reload-content.jpg) |
| Editor: a hard reload of a content list <br><small>news /admin/content/menu → /admin/content/menu</small> | prod | light | white canvas: the empty shell paints before the editor renders | blank | 17 ms | #1–#1 | [strip](prod-light-editor-reload-content.jpg) |
| Editor: a hard reload of a content list <br><small>news /admin/content/menu → /admin/content/menu</small> | prod | light | skeleton rows while the screen loads its data | skeleton | 12 ms | #1–#2 | [strip](prod-light-editor-reload-content.jpg) |
| Editor: a hard reload of a content list <br><small>news /admin/content/menu → /admin/content/menu</small> | prod | dark | white canvas: the empty shell paints before the editor renders (white in the dark scheme) | blank, wrong scheme | 17 ms | #1–#1 | [strip](prod-dark-editor-reload-content.jpg) |
| Editor: a hard reload of a content list <br><small>news /admin/content/menu → /admin/content/menu</small> | prod | dark | skeleton rows while the screen loads its data | skeleton | 13 ms | #1–#2 | [strip](prod-dark-editor-reload-content.jpg) |
| Editor: a hard reload of a page's editor <br><small>news /admin/pages/page-home?w=1440&zoom=fit&scheme=system → /admin/pages/page-home</small> | dev | light | white canvas: the empty shell paints before the editor renders | blank | 67 ms | #1–#1 | [strip](dev-light-editor-reload-page.jpg) |
| Editor: a hard reload of a page's editor <br><small>news /admin/pages/page-home?w=1440&zoom=fit&scheme=system → /admin/pages/page-home</small> | dev | light | skeleton rows while the screen loads its data | skeleton | 117 ms | #1–#5 | [strip](dev-light-editor-reload-page.jpg) |
| Editor: a hard reload of a page's editor <br><small>news /admin/pages/page-home?w=1440&zoom=fit&scheme=system → /admin/pages/page-home</small> | dev | light | the canvas is an empty white box until the preview frame paints | late content | 234 ms | #1–#8 | [strip](dev-light-editor-reload-page.jpg) |
| Editor: a hard reload of a page's editor <br><small>news /admin/pages/page-home?w=1440&zoom=fit&scheme=system → /admin/pages/page-home</small> | dev | dark | white canvas: the empty shell paints before the editor renders (white in the dark scheme) | blank, wrong scheme | 67 ms | #1–#1 | [strip](dev-dark-editor-reload-page.jpg) |
| Editor: a hard reload of a page's editor <br><small>news /admin/pages/page-home?w=1440&zoom=fit&scheme=system → /admin/pages/page-home</small> | dev | dark | skeleton rows while the screen loads its data | skeleton | 128 ms | #1–#6 | [strip](dev-dark-editor-reload-page.jpg) |
| Editor: a hard reload of a page's editor <br><small>news /admin/pages/page-home?w=1440&zoom=fit&scheme=system → /admin/pages/page-home</small> | dev | dark | the canvas is an empty white box until the preview frame paints (white in the dark scheme) | late content, wrong scheme | 116 ms | #2–#6 | [strip](dev-dark-editor-reload-page.jpg) |
| Editor: a hard reload of a page's editor <br><small>news /admin/pages/page-home?w=1440&zoom=fit&scheme=system → /admin/pages/page-home</small> | prod | light | white canvas: the empty shell paints before the editor renders | blank | 33 ms | #1–#1 | [strip](prod-light-editor-reload-page.jpg) |
| Editor: a hard reload of a page's editor <br><small>news /admin/pages/page-home?w=1440&zoom=fit&scheme=system → /admin/pages/page-home</small> | prod | light | skeleton rows while the screen loads its data | skeleton | 83 ms | #1–#4 | [strip](prod-light-editor-reload-page.jpg) |
| Editor: a hard reload of a page's editor <br><small>news /admin/pages/page-home?w=1440&zoom=fit&scheme=system → /admin/pages/page-home</small> | prod | light | the canvas is an empty white box until the preview frame paints | late content | 166 ms | #1–#7 | [strip](prod-light-editor-reload-page.jpg) |
| Editor: a hard reload of a page's editor <br><small>news /admin/pages/page-home?w=1440&zoom=fit&scheme=system → /admin/pages/page-home</small> | prod | dark | white canvas: the empty shell paints before the editor renders (white in the dark scheme) | blank, wrong scheme | 16 ms | #1–#1 | [strip](prod-dark-editor-reload-page.jpg) |
| Editor: a hard reload of a page's editor <br><small>news /admin/pages/page-home?w=1440&zoom=fit&scheme=system → /admin/pages/page-home</small> | prod | dark | skeleton rows while the screen loads its data | skeleton | 88 ms | #1–#4 | [strip](prod-dark-editor-reload-page.jpg) |
| Editor: a hard reload of a page's editor <br><small>news /admin/pages/page-home?w=1440&zoom=fit&scheme=system → /admin/pages/page-home</small> | prod | dark | the canvas is an empty white box until the preview frame paints (white in the dark scheme) | late content, wrong scheme | 84 ms | #2–#4 | [strip](prod-dark-editor-reload-page.jpg) |
| Editor: a hard reload of the pages list <br><small>news /admin → /admin</small> | dev | light | white canvas: the empty shell paints before the editor renders | blank | 50 ms | #1–#1 | [strip](dev-light-editor-reload-pages.jpg) |
| Editor: a hard reload of the pages list <br><small>news /admin → /admin</small> | dev | light | skeleton rows while the screen loads its data | skeleton | 31 ms | #1–#2 | [strip](dev-light-editor-reload-pages.jpg) |
| Editor: a hard reload of the pages list <br><small>news /admin → /admin</small> | dev | dark | white canvas: the empty shell paints before the editor renders (white in the dark scheme) | blank, wrong scheme | 50 ms | #1–#1 | [strip](dev-dark-editor-reload-pages.jpg) |
| Editor: a hard reload of the pages list <br><small>news /admin → /admin</small> | dev | dark | skeleton rows while the screen loads its data | skeleton | 25 ms | #1–#2 | [strip](dev-dark-editor-reload-pages.jpg) |
| Editor: a hard reload of the pages list <br><small>news /admin → /admin</small> | prod | light | white canvas: the empty shell paints before the editor renders | blank | 17 ms | #1–#1 | [strip](prod-light-editor-reload-pages.jpg) |
| Editor: a hard reload of the pages list <br><small>news /admin → /admin</small> | prod | light | skeleton rows while the screen loads its data | skeleton | 25 ms | #1–#2 | [strip](prod-light-editor-reload-pages.jpg) |
| Editor: a hard reload of the pages list <br><small>news /admin → /admin</small> | prod | dark | white canvas: the empty shell paints before the editor renders (white in the dark scheme) | blank, wrong scheme | 16 ms | #1–#1 | [strip](prod-dark-editor-reload-pages.jpg) |
| Editor: a hard reload of the pages list <br><small>news /admin → /admin</small> | prod | dark | skeleton rows while the screen loads its data | skeleton | 25 ms | #1–#2 | [strip](prod-dark-editor-reload-pages.jpg) |
| Sweep: a wrong password (a post, then back to the form) <br><small>news /admin/login → /admin/login?failed=1</small> | dev | light | none | — |  |  | [strip](dev-light-sweep-sign-in-failed.jpg) |
| Sweep: a wrong password (a post, then back to the form) <br><small>news /admin/login → /admin/login?failed=1</small> | dev | dark | none | — |  |  | [strip](dev-dark-sweep-sign-in-failed.jpg) |
| Sweep: a wrong password (a post, then back to the form) <br><small>news /admin/login → /admin/login?failed=1</small> | prod | light | none | — |  |  | [strip](prod-light-sweep-sign-in-failed.jpg) |
| Sweep: a wrong password (a post, then back to the form) <br><small>news /admin/login → /admin/login?failed=1</small> | prod | dark | none | — |  |  | [strip](prod-dark-sweep-sign-in-failed.jpg) |
| Sweep: signing in from a browser that never used the editor <br><small>news /admin/login → /admin</small> | dev | light | white canvas: the empty shell paints before the editor renders | blank | 50 ms | #3–#3 | [strip](dev-light-sweep-sign-in-fresh.jpg) |
| Sweep: signing in from a browser that never used the editor <br><small>news /admin/login → /admin</small> | dev | light | skeleton rows while the screen loads its data | skeleton | 47 ms | #3–#5 | [strip](dev-light-sweep-sign-in-fresh.jpg) |
| Sweep: signing in from a browser that never used the editor <br><small>news /admin/login → /admin</small> | dev | dark | skeleton rows while the screen loads its data | skeleton | 83 ms | #3–#3 | [strip](dev-dark-sweep-sign-in-fresh.jpg) |
| Sweep: signing in from a browser that never used the editor <br><small>news /admin/login → /admin</small> | dev | dark | the editor comes up light: with nothing in localStorage it starts "light", whatever the system | wrong scheme (whole session) |  |  | [strip](dev-dark-sweep-sign-in-fresh.jpg) |
| Sweep: signing in from a browser that never used the editor <br><small>news /admin/login → /admin</small> | prod | light | skeleton rows while the screen loads its data | skeleton | 24 ms | #3–#4 | [strip](prod-light-sweep-sign-in-fresh.jpg) |
| Sweep: signing in from a browser that never used the editor <br><small>news /admin/login → /admin</small> | prod | dark | white canvas: the empty shell paints before the editor renders (white in the dark scheme) | blank, wrong scheme | 50 ms | #3–#3 | [strip](prod-dark-sweep-sign-in-fresh.jpg) |
| Sweep: signing in from a browser that never used the editor <br><small>news /admin/login → /admin</small> | prod | dark | skeleton rows while the screen loads its data | skeleton | 27 ms | #3–#3 | [strip](prod-dark-sweep-sign-in-fresh.jpg) |
| Sweep: signing in from a browser that never used the editor <br><small>news /admin/login → /admin</small> | prod | dark | the editor comes up light: with nothing in localStorage it starts "light", whatever the system | wrong scheme (whole session) |  |  | [strip](prod-dark-sweep-sign-in-fresh.jpg) |
| Sweep: publishing a page from its editor <br><small>news /admin/pages/page-home?w=1440&zoom=fit&scheme=system → /admin/pages/page-home</small> | dev | light | none | — |  |  | [strip](dev-light-sweep-publish.jpg) |
| Sweep: publishing a page from its editor <br><small>news /admin/pages/page-home?w=1440&zoom=fit&scheme=system → /admin/pages/page-home</small> | dev | dark | none | — |  |  | [strip](dev-dark-sweep-publish.jpg) |
| Sweep: publishing a page from its editor <br><small>news /admin/pages/page-home?w=1440&zoom=fit&scheme=system → /admin/pages/page-home</small> | prod | light | none | — |  |  | [strip](prod-light-sweep-publish.jpg) |
| Sweep: publishing a page from its editor <br><small>news /admin/pages/page-home?w=1440&zoom=fit&scheme=system → /admin/pages/page-home</small> | prod | dark | none | — |  |  | [strip](prod-dark-sweep-publish.jpg) |
| Sweep: View draft, which opens the draft in a new tab <br><small>news /admin/pages/page-home?w=1440&zoom=fit&scheme=system → /?preview=…</small> | dev | light | the new tab is about:blank, white, until the draft paints | blank | 83 ms | #0–#1 | [strip](dev-light-sweep-preview.jpg) |
| Sweep: View draft, which opens the draft in a new tab <br><small>news /admin/pages/page-home?w=1440&zoom=fit&scheme=system → /?preview=…</small> | dev | dark | the new tab is about:blank, white, until the draft paints (white in the dark scheme) | blank, wrong scheme | 133 ms | #0–#1 | [strip](dev-dark-sweep-preview.jpg) |
| Sweep: View draft, which opens the draft in a new tab <br><small>news /admin/pages/page-home?w=1440&zoom=fit&scheme=system → /?preview=…</small> | prod | light | the new tab is about:blank, white, until the draft paints | blank | 100 ms | #0–#0 | [strip](prod-light-sweep-preview.jpg) |
| Sweep: View draft, which opens the draft in a new tab <br><small>news /admin/pages/page-home?w=1440&zoom=fit&scheme=system → /?preview=…</small> | prod | dark | the new tab is about:blank, white, until the draft paints (white in the dark scheme) | blank, wrong scheme | 100 ms | #0–#1 | [strip](prod-dark-sweep-preview.jpg) |
| Sweep: creating a page, which opens its editor <br><small>news /admin → /admin/pages/060a114d-cc63-47e1-8de4-c6b4b35e6939</small> | dev | light | skeleton rows while the screen loads its data | skeleton | 46 ms | #3–#4 | [strip](dev-light-sweep-create.jpg) |
| Sweep: creating a page, which opens its editor <br><small>news /admin → /admin/pages/060a114d-cc63-47e1-8de4-c6b4b35e6939</small> | dev | light | the canvas is an empty white box until the preview frame paints | late content | 16 ms | #4–#4 | [strip](dev-light-sweep-create.jpg) |
| Sweep: creating a page, which opens its editor <br><small>news /admin → /admin/pages/a906c7be-bb72-4b51-ab28-225c870b2a48</small> | dev | dark | skeleton rows while the screen loads its data | skeleton | 108 ms | #3–#6 | [strip](dev-dark-sweep-create.jpg) |
| Sweep: creating a page, which opens its editor <br><small>news /admin → /admin/pages/a906c7be-bb72-4b51-ab28-225c870b2a48</small> | dev | dark | the canvas is an empty white box until the preview frame paints (white in the dark scheme) | late content, wrong scheme | 117 ms | #4–#7 | [strip](dev-dark-sweep-create.jpg) |
| Sweep: creating a page, which opens its editor <br><small>news /admin → /admin/pages/f3509eeb-b783-4f2e-bb5f-d8e8d3a89dfa</small> | prod | light | skeleton rows while the screen loads its data | skeleton | 51 ms | #3–#4 | [strip](prod-light-sweep-create.jpg) |
| Sweep: creating a page, which opens its editor <br><small>news /admin → /admin/pages/f3509eeb-b783-4f2e-bb5f-d8e8d3a89dfa</small> | prod | light | the canvas is an empty white box until the preview frame paints | late content | 17 ms | #4–#4 | [strip](prod-light-sweep-create.jpg) |
| Sweep: creating a page, which opens its editor <br><small>news /admin → /admin/pages/e95acde3-a2b0-40e7-b347-269e83b76f9d</small> | prod | dark | skeleton rows while the screen loads its data | skeleton | 46 ms | #3–#6 | [strip](prod-dark-sweep-create.jpg) |
| Sweep: creating a page, which opens its editor <br><small>news /admin → /admin/pages/e95acde3-a2b0-40e7-b347-269e83b76f9d</small> | prod | dark | the canvas is an empty white box until the preview frame paints (white in the dark scheme) | late content, wrong scheme | 50 ms | #4–#6 | [strip](prod-dark-sweep-create.jpg) |
| Sweep: deleting that page, back to the pages list <br><small>news /admin/pages/060a114d-cc63-47e1-8de4-c6b4b35e6939?w=1440&zoom=fit&scheme=system → /admin</small> | dev | light | none | — |  |  | [strip](dev-light-sweep-delete.jpg) |
| Sweep: deleting that page, back to the pages list <br><small>news /admin/pages/a906c7be-bb72-4b51-ab28-225c870b2a48?w=1440&zoom=fit&scheme=system → /admin</small> | dev | dark | skeleton rows while the screen loads its data | skeleton | 29 ms | #3–#3 | [strip](dev-dark-sweep-delete.jpg) |
| Sweep: deleting that page, back to the pages list <br><small>news /admin/pages/f3509eeb-b783-4f2e-bb5f-d8e8d3a89dfa?w=1440&zoom=fit&scheme=system → /admin</small> | prod | light | skeleton rows while the screen loads its data | skeleton | 40 ms | #3–#3 | [strip](prod-light-sweep-delete.jpg) |
| Sweep: deleting that page, back to the pages list <br><small>news /admin/pages/e95acde3-a2b0-40e7-b347-269e83b76f9d?w=1440&zoom=fit&scheme=system → /admin</small> | prod | dark | skeleton rows while the screen loads its data | skeleton | 27 ms | #3–#3 | [strip](prod-dark-sweep-delete.jpg) |
| Sweep: a link to a page that isn't there <br><small>news / → /no-such-page</small> | dev | light | none: a clean crossfade | — |  |  | [strip](dev-light-sweep-404.jpg) |
| Sweep: a link to a page that isn't there <br><small>news / → /no-such-page</small> | dev | dark | none: a clean crossfade | — |  |  | [strip](dev-dark-sweep-404.jpg) |
| Sweep: a link to a page that isn't there <br><small>news / → /no-such-page</small> | prod | light | none: a clean crossfade | — |  |  | [strip](prod-light-sweep-404.jpg) |
| Sweep: a link to a page that isn't there <br><small>news / → /no-such-page</small> | prod | dark | none: a clean crossfade | — |  |  | [strip](prod-dark-sweep-404.jpg) |
| Sweep: a typed address, from the front page to a section <br><small>news / → /coast</small> | dev | light | images and text arrive over the first frames (no transition hides them) | late content (images) | 16 ms | #1–#1 | [strip](dev-light-sweep-typed-url.jpg) |
| Sweep: a typed address, from the front page to a section <br><small>news / → /coast</small> | dev | dark | images and text arrive over the first frames (no transition hides them) | late content (images) | 33 ms | #1–#2 | [strip](dev-dark-sweep-typed-url.jpg) |
| Sweep: a typed address, from the front page to a section <br><small>news / → /coast</small> | prod | light | images and text arrive over the first frames (no transition hides them) | late content (images) | 16 ms | #1–#1 | [strip](prod-light-sweep-typed-url.jpg) |
| Sweep: a typed address, from the front page to a section <br><small>news / → /coast</small> | prod | dark | images and text arrive over the first frames (no transition hides them) | late content (images) | 33 ms | #1–#2 | [strip](prod-dark-sweep-typed-url.jpg) |
| Sweep: a hard reload of the front page <br><small>news / → /</small> | dev | light | none | — |  |  | [strip](dev-light-sweep-site-reload.jpg) |
| Sweep: a hard reload of the front page <br><small>news / → /</small> | dev | dark | none | — |  |  | [strip](dev-dark-sweep-site-reload.jpg) |
| Sweep: a hard reload of the front page <br><small>news / → /</small> | prod | light | none | — |  |  | [strip](prod-light-sweep-site-reload.jpg) |
| Sweep: a hard reload of the front page <br><small>news / → /</small> | prod | dark | images and text arrive over the first frames (no transition hides them) | late content (images) | 17 ms | #1–#1 | [strip](prod-dark-sweep-site-reload.jpg) |
| Sweep: a reader who chose the other scheme follows a link <br><small>news / → /coast</small> | dev | light | none: a clean crossfade | — |  |  | [strip](dev-light-sweep-site-chosen-scheme.jpg) |
| Sweep: a reader who chose the other scheme follows a link <br><small>news / → /coast</small> | dev | dark | none: a clean crossfade | — |  |  | [strip](dev-dark-sweep-site-chosen-scheme.jpg) |
| Sweep: a reader who chose the other scheme follows a link <br><small>news / → /coast</small> | prod | light | none: a clean crossfade | — |  |  | [strip](prod-light-sweep-site-chosen-scheme.jpg) |
| Sweep: a reader who chose the other scheme follows a link <br><small>news / → /coast</small> | prod | dark | none: a clean crossfade | — |  |  | [strip](prod-dark-sweep-site-chosen-scheme.jpg) |
| Sweep: a hard reload of a store product <br><small>store /products/larchfold-2-tent → /products/larchfold-2-tent</small> | dev | light | none | — |  |  | [strip](dev-light-sweep-store-reload.jpg) |
| Sweep: a hard reload of a store product <br><small>store /products/larchfold-2-tent → /products/larchfold-2-tent</small> | dev | dark | none | — |  |  | [strip](dev-dark-sweep-store-reload.jpg) |
| Sweep: a hard reload of a store product <br><small>store /products/larchfold-2-tent → /products/larchfold-2-tent</small> | prod | light | none | — |  |  | [strip](prod-light-sweep-store-reload.jpg) |
| Sweep: a hard reload of a store product <br><small>store /products/larchfold-2-tent → /products/larchfold-2-tent</small> | prod | dark | none | — |  |  | [strip](prod-dark-sweep-store-reload.jpg) |
| Sweep: a hard reload of a restaurant location <br><small>restaurant /locations/wharf → /locations/wharf</small> | dev | light | images and text arrive over the first frames (no transition hides them) | late content (images) | 16 ms | #1–#1 | [strip](dev-light-sweep-restaurant-reload.jpg) |
| Sweep: a hard reload of a restaurant location <br><small>restaurant /locations/wharf → /locations/wharf</small> | dev | dark | none | — |  |  | [strip](dev-dark-sweep-restaurant-reload.jpg) |
| Sweep: a hard reload of a restaurant location <br><small>restaurant /locations/wharf → /locations/wharf</small> | prod | light | images and text arrive over the first frames (no transition hides them) | late content (images) | 16 ms | #1–#1 | [strip](prod-light-sweep-restaurant-reload.jpg) |
| Sweep: a hard reload of a restaurant location <br><small>restaurant /locations/wharf → /locations/wharf</small> | prod | dark | none | — |  |  | [strip](prod-dark-sweep-restaurant-reload.jpg) |

## What happens only on the dev server

Nothing new. No class of flash appears on the dev server alone: every one seen on dev is also on the production build, and the sites are frame for frame the same in both (the same crossfade, timing within about 30 ms). What dev adds is time, in the editor:

| In the editor | Dev | Prod |
|---|---|---|
| The white frame of a full load (reloads) | 50 to 67 ms | 16 to 33 ms |
| The page editor's skeleton panels on a reload | 117 to 128 ms | 83 to 88 ms |
| The empty canvas on a reload of the page editor | 116 to 234 ms | 84 to 166 ms |
| The empty canvas from the pages list | 134 to 167 ms | 83 to 167 ms |
| The new tab of View draft, blank | 83 to 133 ms | 100 ms |

In development the editor shell has no stylesheet (`packages/host/src/render.tsx:123`, `editorCss: []`), and its styles come with its script. Even so, no unstyled frame was filmed: Vite injects the CSS while the modules evaluate, before Solid renders anything, so the shell goes from empty to styled. The page's own log shows it: no stylesheet and `color-scheme: normal` at the first frame, then two stylesheets and the theme at the first frame with content. The cost is the longer wait for the module graph, which stretches the blank frame.

So NAV-5's `--prod` option would make the editor's flashes shorter, not remove any.

## The flashes, by kind, and their likely causes

### 1. A blank, white frame on every full load of the editor (blank; wrong scheme in dark)

Signing in, every hard reload, and a fresh sign-in show one to four frames of the browser's white canvas before the editor's first frame, in both schemes and both builds (dev 17 to 67 ms, prod 16 to 66 ms). In dark it's a white flash.

- The shell the server sends is an empty `<div id="cms-root">` with no background, no theme and no `color-scheme` (`packages/host/src/render.tsx:181-195`: `Shell` passes `colorSchemes` only to the preview; `packages/host/src/Document.tsx` writes the color-scheme meta only when given one).
- The theme is applied by a Solid effect after the editor mounts (`packages/editor/src/Editor.tsx:87-90`, `applyTheme`), and the root class in `onSettled` (`Editor.tsx:91-92`).
- The page's log agrees: at the first frame, `sheets: 0`, `bg: rgba(0, 0, 0, 0)`, `color-scheme: normal`.

This is NAV-3's blank shell.

**Limit.** In a window, Chromium holds the old page on screen until the new one paints something contentful (paint holding). So whether this white frame shows in a window, or the old page stays until the editor's first frame, is the one thing new headless may film differently. An earlier headed film, taken before the owner's no-window rule, showed signing in (dev, dark) and reloading the page editor (dev, light) going straight from the old page to the editor's skeleton, with no white frame. So treat this row as "the shell has nothing to paint", and confirm in QA round 2 on Arc. The fix is the same either way.

### 2. Skeletons on every editor screen change (skeleton)

Every move between the editor's screens rebuilds the whole screen, its frame included, and shows skeleton rows until the data arrives. The pages list takes 16 to 48 ms, and Back to the pages list 28 to 35 ms. The page editor's panels take 81 to 148 ms, and a delete's return to the list 27 to 40 ms. Both builds.

- `packages/editor/src/Editor.tsx:129`: `<Show when={key()} keyed>` around the whole view, `AppShell` included. Every route change builds the screen afresh, so its `<Loading>` fallbacks (`PageList.tsx:107`, `ContentList.tsx:174`, `Inspector.tsx:122`, `PageEditor.tsx:461`) show on every move, however fast the data is.
- Fast loads flicker the skeleton for one or two frames (16 to 35 ms). That is the case NAV-3 wants a delay of about 150 ms for.

### 3. An empty, white canvas in the page editor (late content; wrong scheme in dark)

Opening a page, reloading the page editor, and creating a page all show the canvas as an empty white box for 83 to 234 ms, until the preview iframe paints. In dark it's a white rectangle in a dark editor.

- `packages/editor/src/editor.css:763-768`: `.cms-device { background: var(--cms-white) }`, which is `#ffffff` in both themes (`packages/ui/src/styles/tokens.css:41`).
- `packages/editor/src/page-editor/Canvas.tsx:141-147`: the iframe loads `/admin/preview`, a client-rendered shell of its own, and the blocks arrive over the bridge after that.

### 4. The sign-in page is always light (wrong scheme)

In dark, signing in goes from a light sign-in page to a dark editor. The sign-in page hard-codes the light theme and declares no color-scheme (`packages/host/src/render.tsx:200`, `themeProperties(branding, "light")`).

### 5. A first visit to the editor starts light (wrong scheme)

With nothing in localStorage, the editor starts in "light", whatever the system (`packages/editor/src/Editor.tsx:67-69`, `rememberedTheme`). Signing in from a fresh browser in dark brought up a light editor.

- Here it stayed light, because this account had no stored preference.
- For an editor whose stored preference is dark or "system", the code switches the theme when `loadSession` answers (`Editor.tsx:93-100`). That is a light-to-dark flash on their first load in each new browser. It wasn't filmed: no account here had such a preference.

### 6. View draft opens a white tab (blank; wrong scheme in dark)

The new tab shows about:blank, white, for 83 to 133 ms before the draft paints, in both schemes. In dark it's a white flash.

- `packages/editor/src/page-editor/PageEditor.tsx:288-293`: `window.open("about:blank", "_blank")` inside the click, then `location.replace(link)` once the preview link arrives.

### 7. A brightness pulse at the start of the crossfade (brightness pulse)

On navigations to a page with a large photo, one frame (16 to 17 ms) is brighter than both pages, about 10 luminance levels out of 255, or 5%. This happened on the news front page to a story and the store's product to a journal story, in dev and prod and, for the store, in both schemes.

- The pulse is inside the root's cross-fade, about 30 to 50 ms after it starts.
- In that frame, parts of the new page (the photo, the headline) are missing, while the old page is already partly faded. The root cross-fade blends with `plus-lighter`, so the missing parts show the faded old page over the light page color.
- The likeliest reading is that the new page's live content isn't fully drawn in the transition's first frames.
- The same frame, at the same brightness (luminance 223.6 against 211 and 213 on either side), appeared in the earlier headed film. So it isn't an artifact of headless.
- This is probably what v5 FINDINGS saw as the transition's frames "varying in brightness by about 10%".
- Evidence: `dev-light-news-home-article.jpg` #5, `prod-light-news-home-article.jpg` #5, `dev-dark-store-product-journal.jpg` #4.

### 8. The named header slides in at the end (late content, movement)

When the old page was scrolled, so that its header was off the screen, the header appears late: it slides down from above the screen during the last 80 or so ms and settles one or two frames after the crossfade ends.

- The scroll comes from the link being below the fold: the films scroll it into view first, as a reader does.
- Each demo gives its header `view-transition-name: site-header`: `apps/demo-news/src/design/site.css:107-114`, `apps/demo-store/src/design/site.css:100-109` (the filters too), `apps/demo-restaurant/src/design/site.css:128-134`.
- The named group animates from the old header's box, which was above the viewport, to the new one. That is movement NAV-2b would remove even without reduced motion.
- Seen on the news story to a tag, the store's home and collection to a product, and the restaurant's home to a location (and its location to a menu), in both builds.

### 9. Back shows the destination for a frame, then the old page (double swap)

Back from an event to the events list (prod in both schemes, dev in dark):

1. the events page shows for one or two frames (33 to 41 ms; 117 ms once in dev);
2. then the event page returns;
3. then it crossfades to events.

`pagereveal` fires with a transition about 20 ms after the act, and no new paint is logged (the page comes from the back/forward cache). This looks like Chromium presenting the restored page before the transition's first frame. It isn't in the sites' code, and the same reading should be checked in Arc. News's Back (search results to the empty search page) shows no such frame, but those two screens differ too little to tell.

### 10. A white old snapshot, once (blank, brightness)

The restaurant's home to a location, prod, dark, in the first run only:

1. The transition's old snapshot was white: a full white frame at +83 ms.
2. It then crossfaded from white to the dark location page over about 130 ms.

The two films taken after it (same build, same scheme, `--chains restaurant`) were clean crossfades. It's intermittent (one in three) and isn't in the sites' code, as far as can be seen. Strip: `prod-dark-restaurant-home-location.jpg`.

### 11. Late images without a transition (late content)

A typed address (which gets no view transition, as designed), and the hard reloads of the news front page and a restaurant location, draw the text first. The images arrive one or two frames (16 to 33 ms) later.

- Card images are `loading="lazy"` and `decoding="async"` unless the page marks them eager (`packages/solid/src/Image.tsx:58-60`).
- With a cross-document transition, the new page is shown only once ready, so link navigations don't show this.

### What was clean

The sites, on every link, filter and form navigation filmed, in both builds and schemes: no blank, unstyled or wrong-scheme frame, and no skeleton. The page's log shows the site's styles inline and the scheme script in the head at the first frame, and no image still loading at the first paint in all but a handful of cases (each image done before the first paint). The restaurant's menu filter (in the page), the 404 page, a wrong password (post, then back to the form), publishing, and a reader who chose the other scheme were clean too. No change from the scheme switch's hydration (its pressed state) stood out in the frames after the transition, though a change that small is under the measures' threshold.

## What couldn't be measured, and why

- **A window.** The owner's rule allows no window that takes focus. A one-off headed film was tried for the headed check the coordinator allowed. Kept behind other windows and never raised, it drew nothing: macOS doesn't draw an occluded window, so the screencast had no frames. The comparisons with a window above come from a headed film taken before the rule. **For QA round 2, on Arc:**
  - whether the editor's white frame on a full load (1) shows at all;
  - whether Back's double swap (9) happens;
  - whether the white old snapshot (10) happens.
- **New headless on macOS garbles the screencast unless the frames are unscaled at a device scale factor of 2.** At a scale factor of 1, or whenever the screencast scales frames down, the rows come out at the wrong stride: two half-width copies side by side, over a ghost. Screenshots are fine. The tool now runs at a scale factor of 2, unscaled (2560 by 1514 frames). The first headless films, and the trace-with-screenshots path, were garbled and were thrown away. v5's "brightness varies by about 10% in headless Chromium" may have come partly from this.
- **Every frame?** Almost. At 2560 pixels the screencast sometimes skips a frame: the median gap is 16.7 ms and the longest 50 ms. A one-frame flash can fall in a gap, so a one-frame class seen in some runs and not others (the pulse in dark) may still be there.
- **Arc itself, and the owner's GPU path.** This is Chromium 159 with its own GPU process, in headless. Arc's compositor, and a real display's vsync, weren't filmed.
- **An editor with a stored dark preference on a fresh browser (5).** It wasn't filmed. The flash is read from the code.
- **Cold caches.** Everything was filmed with warm caches after an unfilmed pass, except the hard reloads, which bypass the cache by design. A first visit to the dev server, when Vite compiles on demand, is slower still and wasn't filmed.
- **The QA tool's proxy.** It adds its overlay script to every page's head. It wasn't in front of these servers, as the task asked for the servers as `scripts/demo.ts` starts them.
