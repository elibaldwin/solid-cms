# Start here

You are building the prototype described in [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md): a code-first visual CMS on Solid 2.0 and Postgres. This file works both for the first session and for resuming later ones.

## 1. Orient

1. Read `docs/REQUIREMENTS.md` in full. It is the goal. Section 0 explains how to read it, and section 11 sets the working agreements.
2. Read these if they exist:
   - `docs/PROGRESS.md`: where things stand, and the next step;
   - `docs/DECISIONS.md`: choices already made (don't re-litigate them);
   - `docs/SOLID-NOTES.md`: Solid 2.0 facts you confirmed earlier;
   - `docs/FINDINGS.md`: results so far for Q1–Q3.
3. Run `git log --oneline -20`, and `bun run verify` if it exists.
   - If `verify` is red, fixing it is your first task.
4. Work out the current milestone (section 9). It's the earliest one whose exit criteria aren't all green.

If `docs/PROGRESS.md` doesn't exist, this is the first session. Start at M0, and do the Solid 2.0 reading in WORK-7 before writing any Solid code.

## 2. Work loop

Repeat until every milestone through M9 is done:

1. Pick the next unfinished requirement in the current milestone.
2. Implement it, plus the automated check behind its acceptance criteria, wired into `bun run verify`.
3. Run `bun run verify` until it's green.
4. Commit with a conventional commit message.
5. Update `docs/PROGRESS.md`: the requirement's status and the next step.
6. When a milestone's exit criteria are all green, record the milestone's results in `docs/FINDINGS.md` (required for M1, M3 and M9) and move on.

## 3. Rules

- Don't stop to ask questions. Take the simplest reversible option, record it in `docs/DECISIONS.md`, and continue (WORK-5).
- Stop only if a fixed decision (section 4) turns out to be infeasible. Write up the evidence and the alternatives in `docs/FINDINGS.md`, commit, and end with a summary.
- Never weaken an acceptance check to get it passing. If something can't be met, record why.
- Keep `docs/PROGRESS.md` accurate at all times, so a fresh session can pick up from it after a crash, a context reset or a restart.

## 4. When you finish or stop

End with a short report: the milestones completed, anything blocked, the headline findings for Q1–Q3, and the next step.
