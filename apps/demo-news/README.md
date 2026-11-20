# The Harbor Ledger: a newspaper demo

A local paper for Wrenmouth, a fictional town on the Ossory Sound, built on the CMS. It is the first of three demos
(DEMO-NEWS in `docs/REQUIREMENTS-v2.md`) and pushes content volume, references, query props, rich text and an
editorial workflow.

```sh
bun run demo news          # from the repository root: database, migrations, seed, and the site on :4200
```

Then open http://localhost:4200 for the site and http://localhost:4200/admin for the editor (admin / admin).

## What it exercises

- **Content model.** Articles, sections, authors and tags are all page types, so each has an address and any of them
  can be linked to from text or referenced from a field. An article has a headline, a dek, a byline (references to
  authors), a section, tags, a photo with a caption, a body in rich text with pull quotes and fact boxes embedded,
  related stories and an update note. 152 stories in 8 sections by 20 people, all written for the demo.
- **Query props.** Section fronts, author pages and tag archives are one block each, listing what points at the page
  itself (`{ page: "id" }`), twelve to a page. The front page's latest list, the section promos and search are queries
  too; search reads `?q=`, and its pager keeps it.
- **A composed front page.** A lead story and top stories picked by an editor, six section promos, the latest list, the
  newsletter sign-up and an opinion rail, laid out with the starter blocks' Columns and Stack.
- **Fragments.** The header and footer are fragments the site settings point at (DEMO-6). "Section promo" is one
  fragment placed six times on the front page, with the section, the number of stories and the link as parameters
  (DEMO-NEWS-4).
- **Islands.** A dismissible breaking-news banner, a newsletter sign-up that works without its script, and a share menu
  (DEMO-NEWS-3). Every other page ships no JavaScript.
- **Feeds.** `/feed.xml` (RSS) and `/sitemap.xml` are built from the CMS's queries (DEMO-NEWS-5, partly: scheduled
  publishing is not built).
- **Identity.** Newsprint and ink with a harbor blue, Newsreader for the stories and Public Sans around them, all from
  the design tokens in `src/design/tokens.ts`, with dark values the site follows from the reader's system setting.

## Where things are

| | |
|---|---|
| `cms.config.ts` | Types, page types, components, tokens |
| `src/components/` | The paper's components; `BreakingBanner`, `Newsletter` and `ShareMenu` are the islands |
| `src/App.tsx`, `src/PageView.tsx` | The layout, and what each page type shows from its own fields |
| `src/design/` | Tokens and the site's stylesheet |
| `src/seed/` | The content: `world.ts` (sections, people, tags, photos) and `articles/` |
| `src/server/` | The server, on `@cms/host` |
| `e2e/` | Quality checks for every page type in both color schemes, and the editor story |
| `ASSETS.md` | Where every photo and font came from |
