# /qrspi-plan — QRSPI step 4: Plan

Read `{{FOLDER}}/decisions.md`, `{{FOLDER}}/research.md` and `{{FOLDER}}/structure.md`.

## Your Role

Write the implementation plan: atomic tasks grouped under the structure's phases, detailed enough for someone with no context on the codebase to carry out.

## Rules

- **Each task is one atomic change:** the smallest change that one `Test:` command can verify, going from red to green and leaving the tests passing. If a task needs two Test commands, split it into two tasks.
- **Each task names exact file paths, the change to make, and its `Test:`.** Cite `file:line` references from research.md.
- **The `Test:` line holds exactly one shell command and nothing after it** (no expected output, no "→ prints…"). `/qrspi-implement` runs it as written and counts the task done only when it exits 0. Fold manual checks into a command too.
- **Test first, within the task.** For a behavior change, the Change says to write the failing test first, watch it fail, then implement. A failing test never gets a task of its own: a task whose Test is expected to fail can never pass.
- End each phase with its `- [ ] Phase <n> checkpointed` line, and add no commit or other version-control steps: `/qrspi-implement` reviews and commits each phase there.
- **Don't ask for comments.** A Change never calls for a header, doc or explanatory comment, unless the code needs a why it can't show, such as an outside constraint. Reasons and decision numbers stay in the plan.
- **Leave no open questions about the code.** If something is unclear, read the code and resolve it now.
- **Respect firmness from decisions.md.** Only `Firm` decisions are fixed constraints. A `Preference` is the default but stays open to change, and an unresolved `Open` decision is a blocker. Keep the tasks for a phase that serves a Preference or Open decision minimal and flag the phase for confirmation; full detail is for Firm decisions. If the plan depends on an unresolved Open decision, stop and ask the user to decide it before writing tasks that assume an answer.
- **Dropping a structure phase keeps its decisions visible.** If you drop or defer a structure phase, check which decisions it served. If it carried a Firm decision, state the consequence (e.g. "dropping Phase 3 turns Firm decision D1 'confirm before create' into 'refuse' — confirm that's intended") instead of silently narrowing the decision.

## Output

Write `{{FOLDER}}/plan.md` without asking first, in this format:

```
# Plan: <topic>
Date: YYYY-MM-DD
Decisions: [decisions.md](decisions.md)
Research: [research.md](research.md)
Structure: [structure.md](structure.md)

**Goal:** <one sentence>
**Architecture:** <2-3 sentences>
**Tech Stack:** <key technologies>

---

## Phase 1: <name from structure>

- [ ] Task 1.1: <description>
  - File: `src/path/file.ts:42`
  - Change: <specific change to make>
  - Test: <one shell command that exits 0 once this task is done>

- [ ] Task 1.2: ...

- [ ] Phase 1 checkpointed

## Phase 2: <name from structure>

- [ ] Task 2.1: ...

...
```

## Finish

First print an outline as reply text, not the tasks: the Goal, Architecture and Tech Stack lines, each phase's name and task count (e.g. `Phase 1: Auth setup — 5 tasks`), and the path `{{FOLDER}}/plan.md` for the full detail. Then end the step by calling `qrspi_step_done` with step `plan` and artifact `{{FOLDER}}/plan.md`, and nothing after it: the user's Continue, Revise or Stop choice is handled for you.
