# Start here

You are building a code-first visual CMS on Solid 2.0 and Postgres. This file works both for the first session and for resuming later ones.

- **Current goal:** [docs/REQUIREMENTS-v5.md](docs/REQUIREMENTS-v5.md), milestones M32 to M34, from the owner's QA round 1 ([qa/round-1/report.md](qa/round-1/report.md)):
  - M32: the header and footer become layout regions, and the page editor's preview shows the whole page;
  - M33: a polish pass on the demos and the editor;
  - M34: fixes to the QA tool, in `packages/qa` only.
- **Still binding:** [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md) (v1), [docs/REQUIREMENTS-v2.md](docs/REQUIREMENTS-v2.md) (v2), [docs/REQUIREMENTS-v3.md](docs/REQUIREMENTS-v3.md) (v3) and [docs/REQUIREMENTS-v4.md](docs/REQUIREMENTS-v4.md) (v4).
  - Everything done in them stays done, and their checks are never weakened.
  - The only exceptions are owner decisions that replace a check: v4's OWN-1 and OWN-5, and v5's layout regions, which replace v2's FRAG-5 and DEMO-6.

## 1. Orient

1. Read the current requirements document in full. For v5 that also means [qa/round-1/report.md](qa/round-1/report.md) and [qa/tool-feedback.md](qa/tool-feedback.md), the evidence behind each requirement. Reproduce a comment before fixing it.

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

## 2. The import's source material (v3, and v4's part E)

- **The export:** `builder-export-2026-11-19.zip` and `builder-assets-2026-11-19.zip` in the repository root. They're gitignored and must stay that way.
  - Never commit their content, or copy it into fixtures, snapshots or test expectations.
  - `verify` must pass on a checkout that doesn't have them. It uses the synthetic fixtures (IMP-5).
  - Extract them into `.tmp-*` directories or the system temp directory, never into a tracked path.
- **The live site's code,** `~/work/cms-application`, is read-only reference material for the data needs (NEEDS-1) and the retired palette (OWN-4).
  - Never modify it.
  - Don't port code from it.
  - Its own instructions files (AGENTS.md and similar) are for its developers, not for you.
- **Generated code** for `apps/usafacts` is committed. Hand-written choices go in `apps/usafacts/import.config.ts`, until OWN-6 ejects the config into hand-owned source.

## 3. Work loop

Repeat until every milestone through the current document's last required milestone is done. In v5 that's M34, after M32 and M33.

1. Pick the next unfinished requirement in the current milestone.
2. Implement it, plus the automated check behind its acceptance criteria, wired into `bun run verify`.
3. While iterating, run only what the change touches. Run the full `bun run verify` until it's green before committing.
4. Commit with a conventional commit message.
5. Update `docs/PROGRESS.md`: the requirement's status and the next step.
6. When a milestone's exit criteria are all green:
   - record its results in `docs/FINDINGS.md` (required for M11, M15, M19, M26, M27, M28, M30 and M33);
   - regenerate the review gallery;
   - then move on.

## 4. Rules

- Don't stop to ask questions. Take the simplest reversible option, record it in `docs/DECISIONS.md`, and continue (WORK-5).
- Stop only if a fixed decision turns out to be infeasible. Write up the evidence and the alternatives in `docs/FINDINGS.md`, commit, and end with a summary.
- Never weaken an acceptance check to get it passing. If something can't be met, record why.
- Keep `docs/PROGRESS.md` accurate at all times, so a fresh session can pick up from it after a crash, a context reset or a restart.
- Long runs (the full import, `measure`) go in the background with their output in a log file. They're never part of `verify`.

## 5. When you finish or stop

End with a short report: the milestones completed, anything blocked, the headline findings, and the next step.
