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
