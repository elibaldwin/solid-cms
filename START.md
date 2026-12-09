# Start here

You are building a code-first visual CMS on Solid 2.0 and Postgres. This file works both for the first session and for resuming later ones.

- **Current goal:** [docs/REQUIREMENTS-v8.md](docs/REQUIREMENTS-v8.md), milestones M43 to M46: raising the USAFacts rendering in `apps/usafacts` to the live site's layout, colors and type, component by component.
  - M43: the fidelity measurement (`bun run fidelity`) and its baseline, the live pages recorded once and replayed; redirects stored in the CMS; the live site's icons as committed SVG files;
  - M44: the causes every component shares, and the shells;
  - M45: the components on 1,000 pages or more, and on the home page's list;
  - M46: the rest, and phone width.
- **Still binding:** v7 ([docs/REQUIREMENTS-v7.md](docs/REQUIREMENTS-v7.md)), which drew every page, and v1 to v6 ([docs/REQUIREMENTS.md](docs/REQUIREMENTS.md), [-v2](docs/REQUIREMENTS-v2.md), [-v3](docs/REQUIREMENTS-v3.md), [-v4](docs/REQUIREMENTS-v4.md), [-v5](docs/REQUIREMENTS-v5.md), [-v6](docs/REQUIREMENTS-v6.md)).
  - Everything done in them stays done.
  - The exceptions are owner decisions that replace a check: v4's OWN-1 and OWN-5, v5's layout regions, and v6's section 2 (regions as components, the test policy, the two gates).

## 1. Orient

1. Read the current requirements document in full. For v6, each section's "The evidence" paragraph says what the owner saw. Confirm it in the code before fixing it.

   For the importer work in part E, also read:
   - [docs/v3-import-scoping.md](docs/v3-import-scoping.md);
   - [docs/usafacts-data-needs.md](docs/usafacts-data-needs.md).

   Then read v1's section 0 and section 11 (the working agreements, which still apply) and v2's section 4 (editor UI principles).
2. Read these if they exist:
   - `docs/PROGRESS.md`: where things stand, and the next step;
   - `docs/DECISIONS.md`: choices already made (don't re-litigate them);
   - `docs/SOLID-NOTES.md`: Solid 2.0 facts you confirmed earlier;
   - `docs/FINDINGS.md`: results so far.
3. Run `git log --oneline -20`, and `bun run verify`.
   - If `verify` is red, fixing it is your first task.
4. Work out the current milestone (section 8 of the current requirements). It's the earliest one whose exit criteria aren't all green.
5. Postgres: Docker comes from OrbStack at `~/.orbstack/bin/docker`. If Docker isn't responding, start OrbStack with `open -a OrbStack`.

If `docs/PROGRESS.md` doesn't exist, this is the first session. Start at M0, and do the Solid 2.0 reading in v1's WORK-7 before writing any Solid code.

## 2. The import's source material (v3, v4's part E, and v7)

v7's standing rules, from its sections 0 and 2:

- **The Flourish key** is in `apps/usafacts/.env` as `FLOURISH_API_KEY` (gitignored). Read it from the environment. Never print it or write it into a source file, test, log, document or commit message.
- **The fonts** (Aeonik, Aeonik Mono) are licensed. `bun run fonts` in the app fetches them into `apps/usafacts/.data/fonts/`, which is never committed. `verify` never needs them.
- **Nothing made from the real content goes into git:** no fixture, snapshot, screenshot or gallery image. The side-by-side writes under `apps/usafacts/.data/side-by-side/`. Tests in `verify` run on invented content.
- **No service the live site talks to is called** (search, sign-up, chat, analytics, telemetry, consent), except Flourish for charts. usafacts.org is loaded headless, once per sample page, and replayed from the kept copy after that; no crawling.
- **Components are written new.** Token values, which token each element uses and how it lays out (read from the live component's source, written down as notes), and the icon SVG files are taken from `cms-application`; no component code.
- **usafacts.org is asked for a page once** (v8's FID-13): what it answered is recorded under `apps/usafacts/.data` and replayed with the network closed. A retake is per page, by name (`--refresh-live <path>`), and reported.

The source material:

- **The export:** `builder-export-2026-12-02.zip` and `builder-assets-2026-12-02.zip` in the repository root. `import:full` reads the newest pair there. They're gitignored and must stay that way. The export of 2026-11-19, which older notes cite, has been deleted.
  - Never commit their content, or copy it into fixtures, snapshots or test expectations.
  - `verify` must pass on a checkout that doesn't have them. It uses the synthetic fixtures (IMP-5).
  - Extract them into `.tmp-*` directories or the system temp directory, never into a tracked path.
- **The live site's code,** `~/work/cms-application`, is read-only reference material for the data needs (NEEDS-1) and the retired palette (OWN-4).
  - Never modify it.
  - Don't port code from it.
  - Its own instructions files (AGENTS.md and similar) are for its developers, not for you.
- **Generated code** for `apps/usafacts` is committed. Hand-written choices go in `apps/usafacts/import.config.ts`, until OWN-6 ejects the config into hand-owned source.

## 3. Work loop

Repeat until every milestone through the current document's last required milestone is done. In v8 that's M46, after M43 to M45.

1. Pick the next unfinished requirement in the current milestone.
2. Implement it, with the evidence its kind needs (v6's GATE-5):
   - **behavior and data safety** (saving, autosave, publish, discard, schedule, access, migrations, the import, fetch SQL, cache invalidation): a test in `verify`, strict. Prefer a unit or integration test on Postgres to a browser test;
   - **mechanical sweeps** (contrast, overflow, row gaps, preview equals published): the page sweep, one load per page;
   - **visual polish** (alignment, spacing, type styles, wording, matching the live site's sizes and motion): no pinned test. The gallery's before and after, and the owner's QA round. List it under "Gallery and QA" in `docs/PROGRESS.md`. A fix from the owner's review that is layout gets no browser test; one with deterministic behavior (a key that cancels, a choice that is kept, an address that still works) gets one (docs/REQUIREMENTS-AUDIT.md);
   - **done once** (a measurement, a sweep, a one-off migration): its record in FINDINGS, listed under "Archived" in `docs/PROGRESS.md`.
3. While iterating, run only what the change touches. `bun run check` passes before every commit.
4. Commit with a conventional commit message.
5. Update `docs/PROGRESS.md`: the requirement's status and the next step.
6. When a milestone's exit criteria are all green:
   - `bun run verify` passes (and again before a QA round is handed over);
   - record its results in `docs/FINDINGS.md` (required for M11, M15, M19, M26, M27, M28, M30, M33, M35 to M38, M39 to M42, and M43 to M46), and in v8 the fidelity table in `docs/PROGRESS.md`;
   - regenerate the review gallery (in v7, for the demos only: the side-by-side of the USAFacts import stays under `apps/usafacts/.data`, never in git);
   - then move on.

## 4. Rules

- Don't stop to ask questions. Take the simplest reversible option, record it in `docs/DECISIONS.md`, and continue (WORK-5).
- Stop only if a fixed decision turns out to be infeasible. Write up the evidence and the alternatives in `docs/FINDINGS.md`, commit, and end with a summary.
- Never weaken an acceptance check to get it passing. If something can't be met, record why.
- Keep `docs/PROGRESS.md` accurate at all times, so a fresh session can pick up from it after a crash, a context reset or a restart.
- Long runs (the full import, `measure`) go in the background with their output in a log file. They're never part of `verify`.

## 5. When you finish or stop

End with a short report: the milestones completed, anything blocked, the headline findings, and the next step.
