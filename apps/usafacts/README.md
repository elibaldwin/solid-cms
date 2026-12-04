# usafacts

A prototype of usafacts.org on this CMS (v7): the Builder export's content, drawn by components written here. The
schema is source kept by hand in `src/schema`, ejected from the import (BASE-1). A component with no view yet keeps
its placeholder in the editor, and draws only its children on a public page.

What never goes into git: the export archives (put them in the repository root), the Flourish key (`.env`, as
`FLOURISH_API_KEY`), the licensed fonts (`.data/fonts`) and anything made from the real content, such as the
side-by-side's screenshots (`.data/side-by-side`).

```sh
bunx cms import builder load ../../builder-export-<date>.zip --app .   # a later export, into the ejected schema
bun run redirects:load                                                # then redirects.csv's redirects (REDIR-5)
bun run import:full --reset  # the whole import into an emptied database; people's saved searches, columns and layouts are kept
bunx cms migrate:generate --name <change>                              # after a change to src/schema
bun run fonts                # the live site's faces, into .data/fonts (once)
bun run dev   # http://localhost:4600/admin, and the design tokens at /admin/tokens
bun scripts/audits/tokens-audit.ts  # the tokens against the live site's code in ~/work/cms-application (TOK-2)
```

The measuring tools, run by hand and never by `check` or `verify`. Each builds the app and serves the build on the
import, read only, unless given `--url` of a server already running; their output stays in `.data`.

```sh
bun run side-by-side   # the sample (src/measuring/sample.ts) here and on usafacts.org: .data/side-by-side/index.html
bun run sweep          # a page for each set of components a page type uses: .data/sweep/summary.md
bun scripts/fidelity/sample-pick.ts   # how the sample was chosen, re-derived
```

## Where things are

```
src/
  App.tsx, PageView.tsx, entry-server.tsx, middleware.ts, islands.ts   the entry files the host looks for
  pages/<page type>/            a page type's shell, its stylesheet and the parts only it uses
  pages/shared/                 parts several page types use: the title banner, the sources, the guides list
  blocks/<family>/<component>/  a block: block.ts (its definition and fields), its view, its stylesheet, its helpers
  blocks/placeholders/          the components that don't have a view yet
  site/                         the header and footer, the search dialog and trending
  shared/                       what several components use: dates, links, the dialog, motion, the helper classes
  design/                       site.css, the fonts, and css.ts, which joins every stylesheet
  schema/                       components.ts (the list of blocks), pages/<page type>.ts, the fields and the tokens
  head/  measuring/  icons/  editor/  server/
scripts/  measuring/  import/  audits/  redirects/  fidelity/
```

A block's folder is named for its label in the editor, in lower case with hyphens; its view keeps the registered name,
so Dropdown List is `blocks/layout/dropdown-list/AccordionList.tsx` and Sheet is `blocks/layout/sheet/ContentModal.tsx`.
The families are layout, text, charts, cards, media, forms, navigation and headers.

`css.ts` joins site.css, the shared helpers, the header and footer, the blocks, the dialog, the page types, the icons
and motion, then the type styles. A block's stylesheet styles only its own classes, and a rule that places a block on a
page type is in that page's stylesheet: `bun run css-owners` lists what breaks this. Before a commit that moves a rule,
`bun run css-order <sheet before> <sheet after, or a page's address>` names the rules that changed order and could
conflict.
