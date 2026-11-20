# Fernhill Supply: a store demo

An outdoor gear company in a fictional valley town, built on the CMS. It is the second of three demos (DEMO-STORE in
`docs/REQUIREMENTS-v2.md`) and pushes structured product data, commerce-style islands, and content from a system
that isn't the CMS.

```sh
bun run demo store         # from the repository root: database, migrations, seed, and the site on :4300
```

The site is at http://localhost:4300 and the editor at http://localhost:4300/admin (admin / admin).

## What it exercises

- **Two systems.** The CMS holds what Fernhill says about its products: names, lines, photos, specs, options, what to
  wear with what. Prices and stock belong to a commerce platform, here a mock (`commerce/server.ts`), a separate
  HTTP API on port 4390 that the site starts if nothing is there and only ever reaches over HTTP. A product's `offer`
  is an `f.external("commerce")` field: it stores the platform's id, and every page reads all the ids it shows (in its
  fields, blocks, grids, queries, fragments and text) with **one call to the platform**, beside its **one database
  round trip** (`scripts/commerce.test.ts` counts both).
- **A plugin** (`src/plugins/commerce.ts`) gives every commerce field a search of the platform's catalog, with prices
  and stock, in the editor.
- **Collections** filter by activity and sort by date, weight or name, with the choice in the address (`?activity=`,
  `?sort=`), so they need no script and are cached per address.
- **Islands that share state.** The variant picker, the basket button, the basket in the header, the photo zoom and
  the checkout are separate islands. They share the basket through a small module of signals (`src/cart/store.ts`),
  since islands can't share a context, and each shows the server's empty basket until it has hydrated.
- **A mock checkout** posts the basket to the site, which places the order with the platform (stock is checked there)
  and ends at a confirmation.
- **Fragments**: the header (with the basket) and footer, and a "Feature band" placed on the home page and both
  campaigns with its own heading, words and link each time.
- **Identity**: pine and clay on oatmeal, Bricolage Grotesque over Figtree, soft corners, all from
  `src/design/tokens.ts`, with dark values.

Content: 64 products in 8 collections, six journal stories and two campaigns, written for the demo. Photos and fonts
are listed in `ASSETS.md`.
