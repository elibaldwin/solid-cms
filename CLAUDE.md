# cms

A prototype code-first visual CMS on Solid 2.0, Bun and Postgres.

- Goal spec: `docs/REQUIREMENTS-v6.md` (M35 gates, M36 regions as components, M37 editing where you look, M38 no flash between pages). v1 to v5 (`docs/REQUIREMENTS.md` and `docs/REQUIREMENTS-v2.md` to `-v5.md`) are still binding, except where v6's section 2 replaces them. Kickoff and resume procedure: `START.md`.
- The Builder export archives in the repo root are gitignored and never committed, copied into fixtures, or required by `verify`. `~/work/cms-application` is read-only reference material: never modify it or port code from it.
- Status: `docs/PROGRESS.md`. Decisions: `docs/DECISIONS.md`. Solid 2.0 API notes: `docs/SOLID-NOTES.md`.
- `bun run verify` is the single gate. A requirement is done only when its check is in `verify` and passing.
- While iterating, run only what the change touches: `bunx playwright test e2e/<spec>.ts` in one app, or one package's tests, plus `bun run typecheck`. Run the full `bun run verify` before every commit.
- Solid 2.0 is newer than most training data. Check `docs/SOLID-NOTES.md` or the official docs before using any Solid API, and never write Solid 1.x patterns from memory.
- The editor is built only from `@cms/ui` (`packages/ui`), in its tokens: no literal colors or sizes in editor or plugin CSS. `/admin/_ui` shows every component.
- Commit each verified chunk with conventional commits. Never push unless asked.
- Tests cover behavior and acceptance criteria, not what types already guarantee. Keep comments minimal.
