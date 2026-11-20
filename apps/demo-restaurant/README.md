# Saltgrass Kitchen: a restaurant demo

Three restaurants on a fictional stretch of coast, built on the CMS. It is the third of three demos (DEMO-FOOD in
`docs/REQUIREMENTS-v2.md`) and pushes free-form layout built in the editor, structured menus, a reservation flow
across pages, forms, and a fragment with parameters.

```sh
bun run demo restaurant    # from the repository root: database, migrations, seed, and the site on :4400
```

The site is at http://localhost:4400 and the editor at http://localhost:4400/admin (admin / admin).

## What it exercises

- **Layout built in the editor.** The home page and "Our story" are Columns, Stacks and Boxes with token styles at
  the base, tablet and desktop breakpoints, not component code. The site's own components are the structured parts:
  menus, locations, events, press.
- **Structured menus.** A menu (a page) lists sections, which list dishes, each with a price, dietary tags, a photo
  and a sold-out flag. The menu island filters by diet, with the choice in the address (`?diet=vegan`).
- **Booking a table** is four pages an editor composed (`/reserve`, `/reserve/time`, `/reserve/details`,
  `/reserve/confirmed`), each with one step of the reservation island. The choices are kept in the browser between
  pages. Free tables come from a mock reservation service (`reservations/server.ts`, port 4490): a location's
  `availability` is an `f.external("reservations")` field, read for every restaurant on a page with **one call**,
  beside the page's **one database round trip** (`scripts/reservations.test.ts` counts both). The details form posts
  to the site, which books the table with the service.
- **Forms**: the contact and private dining forms are the starter Form block; what they send is kept as
  `submission` entries, which the editor lists under "Form submission".
- **Open now** is worked out in the browser from each location's structured hours and holidays, so a cached page is
  never wrong about it. Locations also have a photo gallery with a lightbox.
- **Fragments**: the header and footer, and a "Seasonal promo" placed on several pages with its own headline, words,
  photo and link each time.
- **Identity**: brine green and coral on salt white, Fraunces over Instrument Sans, all from
  `src/design/tokens.ts`, with dark values.

Content: 3 locations, 6 menus of 80 dishes, 7 events and 8 press mentions, written for the demo. Photos and fonts are
listed in `ASSETS.md`. Not built: the scheduled seasonal menu switch (DEMO-FOOD-7), which waits for scheduled
publishing (PLAT-12).
