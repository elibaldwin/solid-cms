# Requirements audit: core, supporting, incidental, archived

Done 2026-12-09 with the owner, over v1 to v10 through M90 (779 requirements). It decides what evidence each requirement keeps, so tests hold what the project is for and not every fix ever made. `docs/PROGRESS.md` carries the result: "Gallery and QA" lists the incidental ones, "Archived" the done-once ones, and `scripts/requirements.ts` asks no test of either.

## The yardstick

A requirement is core when it answers one of the project's goals (`docs/original-notes.md`, v1's purpose):

1. Schema as code, typed, with a tested path for stored content when it changes.
2. Relational storage with real references, drafts apart from published, and no lost content.
3. One round trip per page, fetching only what is needed (Q2).
4. Least JS: clean server output, islands only where interactive, no tracking (Q1).
5. The host owns caching, with precise tags and purge by key.
6. Visual editing as good as Builder's, the preview drawing what the page draws (Q3).
7. Extensible with ordinary code.

| Class | Count | Evidence |
| --- | --- | --- |
| Core | 148 | A strict test in `verify` |
| Supporting | 410 | One test of its behavior, a unit test where it only tests logic; no pixel pins |
| Incidental | 117 | Gallery and QA: the owner's eye, no pinned test |
| Archived | 104 | Its record in FINDINGS or PROGRESS; no test |

## The owner's decisions

- **Fidelity to live.** Keep today's level, where browsing shows no obvious mismatch, without aiming for pixel parity. Tests don't pin live's sizes or motion; the fidelity report's "nothing gets worse" (FID-10 to FID-12) at a milestone's end holds the level.
- **Layout from the owner's reviews** (column widths, sticky heads, screen arrangement, labels, icon sizes) is judged by eye. A fix with deterministic behavior (Escape cancels a drag, a saved search keeps its view, old addresses keep working) keeps its test.
- **The demos stay** as sites to check migrations against, tested lightly: their migrations, one smoke test each, the platform specs that live in them, and the page sweep.
- **The QA tool is cut.** The owner comments through the built-in browser. `packages/qa` and `qa/flows.json` are gone; the rounds' reports and `qa/copy/` stay.
- **The Builder import stays a living tool,** as content will be imported again; the generator's tests stay.
- **Content features the import needed** (rich text tables, Flourish's embed kinds, carousels, chart skeletons) are supporting: one test that each draws and works.
- **Done-once requirements are archived:** measurements, sweeps, one-off migrations and import steps, process rules.

## Ids that were used twice

Renamed so each id names one requirement: v8's MODEL-1 to MODEL-6 are UMODEL-1 to UMODEL-6, v10's LOAD-1 to LOAD-7 are CLOAD-1 to CLOAD-7, and v10's LINK-1 is SLINK-1. Earlier entries in PROGRESS, DECISIONS and FINDINGS keep the old names.

## What changed in the tests

Browser tests that held only incidental or archived requirements were retired: about 65 titles, with `tidy`, `palette`, `list-fill`, `list-fit`, `topbar`, `form-head`, `asset-sizes`, `about` and `icons` specs gone, and the news and store demos' stories. Mixed tests keep their behavior checks. Unit tests were left alone: they are quick and don't flake.
