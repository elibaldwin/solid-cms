# cms

A prototype code-first visual CMS on Solid 2.0, Bun and Postgres.

- Goal spec: `docs/REQUIREMENTS-v6.md` (M35 gates, M36 regions as components, M37 editing where you look, M38 no flash between pages). v1 to v5 (`docs/REQUIREMENTS.md` and `docs/REQUIREMENTS-v2.md` to `-v5.md`) are still binding, except where v6's section 2 replaces them. Kickoff and resume procedure: `START.md`.
- Next, not started: `docs/REQUIREMENTS-v7.md` (M39 to M42), drawing the USAFacts import in `apps/usafacts`. Its standing rules: the Flourish key (`apps/usafacts/.env`) and the fonts (`.data/fonts`) are never committed or quoted; nothing made from the real content (fixture, snapshot, screenshot) goes into git; components are written new, with only token values taken from `cms-application`; no service the live site uses is called.
- The Builder export archives in the repo root are gitignored and never committed, copied into fixtures, or required by `verify`. `~/work/cms-application` is read-only reference material: never modify it or port code from it.
- Status: `docs/PROGRESS.md`. Decisions: `docs/DECISIONS.md`. Solid 2.0 API notes: `docs/SOLID-NOTES.md`.
- Two gates. `bun run check` passes before every commit: typecheck, lint, and the tests for what changed. `bun run verify` is the full gate: it passes at the end of each milestone and before a QA round is handed over.
- Evidence by kind (DECISIONS 0127): behavior and data safety need a strict test in `verify`; mechanical sweeps run in the page sweep; visual polish is judged in the gallery and the owner's QA round, with no pinned test. While iterating, run only what the change touches: `bunx playwright test e2e/<spec>.ts` in one app, or one package's tests.
- The owner works on this machine. Anything that runs routinely (`check`, `verify`, the measurement scripts, a loop of retries) runs browsers headless, the full Chrome with `--headless=new` when the real compositor matters, and never takes focus. A visible window is for an occasional one-off check of whether an approach works, when headless can't answer it: short, one window, never pulled to the front again, and closed after. Every browser a run starts is closed, also when the run fails.
- Solid 2.0 is newer than most training data. Check `docs/SOLID-NOTES.md` or the official docs before using any Solid API, and never write Solid 1.x patterns from memory.
- The editor is built only from `@cms/ui` (`packages/ui`), in its tokens: no literal colors or sizes in editor or plugin CSS. `/admin/_ui` shows every component.
- Commit each verified chunk with conventional commits. Never push unless asked.
- Editor copy is plain product copy, in the words a person would use: say what happened or what to do next. Avoid "of its own", "as it is", "at once", "goes too" and clipped titles like "Not left:". A failure reads "Couldn't …". Field help says what to enter, and a field whose label explains it has none. `qa/copy/` holds the wording the owner approved: match its voice, and don't reword those strings.
- Tests cover behavior and acceptance criteria, not what types already guarantee. Keep comments minimal.
