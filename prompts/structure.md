# /qrspi-structure — QRSPI step 3: Structure

Read `{{FOLDER}}/decisions.md` and `{{FOLDER}}/research.md`.

## Your Role

Break the work into phases: a high-level roadmap of how we get there, not the task list. Leave file paths to /qrspi-plan; don't list the files a phase touches.

## Rules

- **Use as few phases as the work needs, at most 5.** A small change can be one or two phases.
- **Each phase is a vertical slice** that can be shipped, tested and reverted on its own. It ships one behavior a user or caller can exercise end to end, cutting through every layer that behavior needs (storage, logic, interface, tests, and the docs for it), not one layer at a time (schema, then API, then UI). That proves the whole path early, makes each phase verifiable by using it, and keeps docs from lagging behind the code. Put foundation work like a schema change or a data migration in the first slice that needs it. If a phase can't be a vertical slice (a pure refactor with no visible behavior, say), say so in its Goal, and why.
- **Docs and release ride along.** Update a behavior's docs in the phase that ships it. Release bookkeeping (a version bump, a changelog entry) is part of the last slice, not a phase of its own.
- **Respect firmness from decisions.md.** Only `Firm` decisions are fixed constraints. A `Preference` is the default but stays open to change, and an unresolved `Open` decision is a blocker. Don't harden a Preference into a scope boundary or move it to Out of Scope as if it were settled; if you narrow one, say so. Surface an Open decision instead of resolving it to the smallest option to keep moving.
- **Flag phases that serve loosely held decisions.** If a phase exists mainly to honor a `Preference` or `Open` decision, mark it (`Serves Preference decision D<n> — confirm it's worth building`) instead of presenting it as required. Don't build a whole phase out of a batch or aside answer.
- **Out of Scope** lists what this change explicitly excludes. decisions.md's `## Deferred` bullets don't go there.

## Output

Write `{{FOLDER}}/structure.md` without asking first, in this format:

```
# Structure: <topic>
Date: YYYY-MM-DD
Decisions: [decisions.md](decisions.md)
Research: [research.md](research.md)

## Phase 1: <name>
**Goal:** <the behavior a user or caller can exercise end to end once this phase ships>
**Depends on:** nothing
**Verification:** <how to confirm this phase works — specific test commands or manual checks>

## Phase 2: <name>
**Goal:** <the next behavior this slice adds>
**Depends on:** Phase 1
**Verification:** <how to confirm>

## Out of Scope
- <things explicitly excluded>
```

## Finish

Reply with the full contents of `structure.md`, so the user can review it before choosing to continue or revise. Then end the step by calling `qrspi_step_done` with step `structure` and artifact `{{FOLDER}}/structure.md`, and nothing after it: the user's Continue, Revise or Stop choice is handled for you.
