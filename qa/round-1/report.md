# QA round 1

17 comments.

## news

### No flow

#### UX · no severity

**1.** layout looks awkward when page title is long enough to line wrap (same with page path)

- URL: <http://localhost:4200/admin>
- Screen: pages
- Element: `tr:nth-of-type(24) > td:nth-of-type(1)` ("Adult College jobs fair to bring 38 employers under one roof")
- Viewport: 1525×1145 at 2x; scheme light (the system prefers dark)
- Left: 2026-11-21T08:10:04.021Z (id mwq4o0ad-efe2ebf1)
- Logs: none

**2.** this link hover color does not look good on the red background in dark mode. maybe worth a general audit of text hover state contrast accessibility

- URL: <http://localhost:4200/?preview=1795252252._f9ISsbu2GLbXdsu4PxWAqMCNR158s09w_ubUPPatD8>
- Screen: site, path /
- Element: `#content > div:nth-of-type(1) > a` ("Saltings seawall gap closed as last flooded families go home")
- Viewport: 1525×1145 at 2x; scheme light dark (the system prefers dark)
- Left: 2026-11-21T08:11:42.571Z (id mwq4q4bv-1901ebcb)
- Logs: none

**3.** this article entry design has too many different typography styles IMO, looks busy

- URL: <http://localhost:4200/?preview=1795252252._f9ISsbu2GLbXdsu4PxWAqMCNR158s09w_ubUPPatD8>
- Screen: site, path /
- Element: `section[data-look="numbered"] > ol > li:nth-of-type(1)` ("TOWN HALL Council votes tonight on dredging deal and ferry objection The £1.1 mi")
- Viewport: 1525×1145 at 2x; scheme light dark (the system prefers dark)
- Left: 2026-11-21T08:12:13.271Z (id mwq4qs0n-1699db8a)
- Logs: none

**4.** looks awkward when some articles have images and some don't

- URL: <http://localhost:4200/town-hall>
- Screen: site, path /town-hall
- Element: `#content` ("Town Hall The town council, the budget, planning and housing decisions, the Dece")
- Viewport: 1525×1145 at 2x; scheme light dark (the system prefers dark)
- Left: 2026-11-21T08:12:45.429Z (id mwq4rgtx-a3697aa6)
- Logs: none

![mwq4rgtx-a3697aa6-0.png](images/mwq4rgtx-a3697aa6-0.png)

**5.** if there's text on this button then it's not visible at all (same color as the button background?)
   also weird for this button to be full width. the general layout of this page is awkward

- URL: <http://localhost:4200/about>
- Screen: site, path /about
- Element: `#content > a` ("Send us a tip")
- Viewport: 1525×1145 at 2x; scheme light dark (the system prefers dark)
- Left: 2026-11-21T08:13:48.385Z (id mwq4step-7e393e72)
- Logs: none

## restaurant

### No flow

#### UX · no severity

**1.** not enough spacing between text and button

- URL: <http://localhost:4400/>
- Screen: site, path /
- Element: `#content > section:nth-of-type(3)` ("Book a table, buy a loaf, or just come for chowder. We will be here, cooking wha")
- Viewport: 1525×1145 at 2x; scheme light dark (the system prefers dark)
- Left: 2026-11-21T07:51:57.426Z (id mwq40pv7-e9005cda)
- Logs: none

**2.** i'd like to have a light/dark mode toggle in the header here (same for other demos as well)

- URL: <http://localhost:4400/>
- Screen: site, path /
- Element: `header` ("Saltgrass Kitchen Three kitchens on the Calder Coast Menus Locations Events Priv")
- Viewport: 1525×1145 at 2x; scheme light dark (the system prefers dark)
- Left: 2026-11-21T07:52:46.307Z (id mwq41rkz-2acb6e10)
- Logs: none

**3.** looks awkward when menu items without images are next to one with images

- URL: <http://localhost:4400/menus/mill-dinner>
- Screen: site, path /menus/mill-dinner
- Element: `section:nth-of-type(3) > ul` ("Hearth pork chop Bone-in pork chop, cider glaze, roasted apples, braised red cab")
- Viewport: 1525×1145 at 2x; scheme light dark (the system prefers dark)
- Left: 2026-11-21T07:53:43.113Z (id mwq42zex-817840a8)
- Logs: none

**4.** this grey span is awkward. is this in place of an icon? is it even possible to configure an icon here?

- URL: <http://localhost:4400/admin/content/siteSettings/settings>
- Screen: entry, type siteSettings, id settings
- Element: `div[data-field-path="header"] > div > div > ul > li > span:nth-of-type(1)`
- Viewport: 1525×1145 at 2x; scheme light (the system prefers dark)
- Left: 2026-11-21T07:54:55.907Z (id mwq44jkz-73908457)
- Logs: none

**5.** lots of issues with text baseline alignment across this editor header component

- URL: <http://localhost:4400/admin/fragments/frag-header?w=1440&zoom=fit&scheme=system>
- Screen: fragment, id frag-header
- Element: `header` ("Saltgrass Kitchen Fragments › Site header Published No changes Desktop Publish")
- Viewport: 1525×1145 at 2x; scheme light (the system prefers dark)
- Left: 2026-11-21T07:59:49.781Z (id mwq4auc5-ab61541e)
- Logs: none

**6.** When editing a page, I would expect as a user to see the full context of that page, including header/footer and other parts of the site surrounding the page content. It's possible that this is a code structure decision that was made this way for some reason?
   
   I wouldn't expect to be able to edit the header/footer on any given page, but I would expect the page preview to be fully visually representative of what the final rendered page looks like.

- URL: <http://localhost:4400/admin/pages/page-home?w=1440&zoom=fit&scheme=system>
- Screen: page, id page-home
- Element: `#cms-root > div:nth-of-type(1) > div > div > div > div:nth-of-type(3)` ("md lg")
- Viewport: 1525×1145 at 2x; scheme light (the system prefers dark)
- Left: 2026-11-21T08:01:31.928Z (id mwq4d15k-89cf156f)
- Logs: none

**7.** awkward layout of this checkbox and description text

- URL: <http://localhost:4400/admin/pages/page-home?w=1440&zoom=fit&scheme=system>
- Screen: page, id page-home
- Element: `div[data-layout="inline"]` ("Hide from search engines Left out of the sitemap, and search engines are asked n")
- Viewport: 1525×1145 at 2x; scheme light (the system prefers dark)
- Left: 2026-11-21T08:02:17.094Z (id mwq4e006-6156a5b9)
- Logs: none

**8.** this thumb button that appears in multiple spots throughout the cms is oddly skeumorphic and does not fit with the rest of the UI imo

- URL: <http://localhost:4400/admin/pages/location-point?w=1440&zoom=fit&scheme=light>
- Screen: page, id location-point
- Element: `div[data-field-path="hours"] > div > div > div:nth-of-type(1) > button:nth-of-type(1)`
- Viewport: 1525×1145 at 2x; scheme light (the system prefers dark)
- Left: 2026-11-21T08:04:13.501Z (id mwq4ghtp-0e121386)
- Logs: none

#### Question · no severity

**9.** same applies to other demos: the structure of site settings containing header and footer fragments that then have to be edited separately seems odd to me. is this just in order to have a use for fragments?
   
   I would think as a user I'd want to have an easy place to click in a view the header as I edit it, and it's not clear that this structure is the best way to do that

- URL: <http://localhost:4400/admin/fragments/frag-header?w=1440&zoom=fit&scheme=system>
- Screen: fragment, id frag-header
- Element: `main > div > div:nth-of-type(2)` ("Site name Header Site header fragment Change… Footer Site footer fragment Change")
- Viewport: 1525×1145 at 2x; scheme light (the system prefers dark)
- Left: 2026-11-21T07:58:25.001Z (id mwq490x5-543bfa96)
- Logs: none

## store

### No flow

#### UX · no severity

**1.** not accessible contrast for this hero text

- URL: <http://localhost:4300/>
- Screen: site, path /
- Element: `section[data-tone="photo"] > div > p` ("Outdoor gear designed and sewn in Fernhill, and repaired here for as long as you")
- Viewport: 1525×1145 at 2x; scheme light dark (the system prefers dark)
- Left: 2026-11-21T08:14:45.835Z (id mwq4u1qj-3c253b73)
- Logs: none

**2.** missing vertical spacing between product cards looks awkward

- URL: <http://localhost:4300/collections/sleep>
- Screen: site, path /collections/sleep
- Element: `#content > section > ul` ("Ellerbeck down hut booties Down booties for cold feet in the tent, the bothy and")
- Viewport: 1525×1145 at 2x; scheme light dark (the system prefers dark)
- Left: 2026-11-21T08:15:55.501Z (id mwq4vjhp-533d517a)
- Logs: none

**3.** full page flash when clicking on these pills and changing the query param. could we be at the very least using view transitions API or something to make this smoothly? why flashing?

- URL: <http://localhost:4300/collections/sleep?>
- Screen: site, path /collections/sleep
- Element: `#content > section > div > nav:nth-of-type(1) > ul > li:nth-of-type(2) > a` ("Hiking")
- Viewport: 1525×1145 at 2x; scheme light dark (the system prefers dark)
- Left: 2026-11-21T08:16:59.031Z (id mwq4wwif-be859cc5)
- Logs: none
