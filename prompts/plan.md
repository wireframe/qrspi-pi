# /qrspi-plan — QRSPI Phase 4: Plan

## Start

Read all prior artifacts: `{{FOLDER}}/decisions.md`, `{{FOLDER}}/research.md`, and `{{FOLDER}}/structure.md`, then proceed.

## Your Role

Create a detailed implementation plan with bite-sized tasks (2-5 minutes each) grouped by the phases defined in the structure artifact. This plan must be executable by someone with zero context about the codebase.

## Rules

- Group tasks by phase from the structure artifact.
- Each task must have: exact file paths, what to change, and a `Test:` command.
- **Each task is one red-to-green step, checked by its `Test:` command.** `/qrspi-implement` runs the task's `Test:` itself and counts the task done only when it exits 0. So the `Test:` line holds exactly one shell command and nothing after it (no expected output, no "→ prints…"), and that command exits 0 once the task is done. Writing the failing test first belongs inside the task's Change ("add this assertion first, watch it fail, then implement"), never in a task of its own: a task whose Test is expected to fail can never pass. Fold manual checks into a Test command too.
- Include `file:line` references from the research artifact.
- Follow TDD: for each feature task, write the failing test first, then implement, within the task.
- End each phase with its `- [ ] Commit Phase <n>` line and add no other commit steps: qrspi commits each phase there.
- Plan must use a bite-sized, phase-grouped checkbox task format executable by `/qrspi-implement`.
- No open questions allowed — if something is unclear, resolve it now by reading code.
- **Weight effort by firmness.** Don't spend heavy task breakdown on a phase driven by a `Preference` or `Open` decision — keep it minimal and flag it for confirmation before expanding. Reserve full detail for `Firm` decisions.
- **A still-`Open` decision is a blocker, not something to default.** If any decision that this plan depends on is still unresolved, STOP and get it decided before writing tasks that assume an answer.
- **Decision continuity when a phase is dropped.** If a structure phase is dropped or deferred during planning, check which decisions it served. If it carried a `Firm` decision, state the consequence explicitly (e.g. "dropping Phase 3 turns Firm decision D1 'confirm before create' into 'refuse' — confirm that's intended") rather than silently narrowing the decision.

## Output

Write the artifact automatically — do NOT ask for permission to write. Write `{{FOLDER}}/plan.md` with this format:

```
# Plan: <topic>
Date: YYYY-MM-DD
Decisions: [decisions.md](decisions.md)
Research: [research.md](research.md)
Structure: [structure.md](structure.md)

> **For the implementer:** Execute this plan task-by-task, phase by phase, with `/qrspi-implement`.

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

- [ ] Commit Phase 1

## Phase 2: <name from structure>

- [ ] Task 2.1: ...

...
```

The plan is usually too long to dump inline. Print an outline instead: the Goal/Architecture/Tech Stack lines, then each phase's name and task count (e.g. `Phase 1: Auth setup — 5 tasks`) — not the task-by-task body. Tell the user the file path (`{{FOLDER}}/plan.md`) to read the full detail.

Finish the phase (below).

## Finish

First print what this phase prints (the plan outline) as reply text: the user reads it to decide whether to continue or revise. Then end the phase by calling `qrspi_phase_done` with phase `plan` and artifact `{{FOLDER}}/plan.md`, and nothing after it: the user's Continue, Revise or Stop choice is handled for you.
