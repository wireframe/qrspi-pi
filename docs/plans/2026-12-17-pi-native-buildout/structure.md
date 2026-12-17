# Structure: pi-native qrspi initial buildout
Date: 2026-12-17
Decisions: [decisions.md](decisions.md)
Research: [research.md](research.md)

## Phase 1: Question phase with a qrspi-shaped picker
**Goal:** After `pi install ./` from the repo, a user runs `/qrspi-question <topic>` in the TUI or bb, answers rounds through `qrspi_ask` (recommendation marked, "Explain these options", "Something else…", an end-of-round firmness pass), and gets a code-rendered `docs/plans/<date>-<slug>/decisions.md`. The phase ends with `qrspi_phase_done`, and the gate offers Revise (editor text applied to the artifact in the same session) and Stop. Continue appears but reports that research isn't available yet. The README covers install and this command. Serves Preference decisions D8, D9, D11, D12.
**Depends on:** nothing
**Verification:** `npm test` (round, firmness-pass, decisions renderer, gate and plans-folder logic against fake dialogs); manual run of `/qrspi-question add a --shout flag to greet.sh` in the TUI and in a bb thread, confirming every dialog works in both and `decisions.md` has the expected sections.

## Phase 2: Phase chaining through research, structure and plan
**Goal:** Continue at any gate starts a fresh session (D10) running the next phase: `/qrspi-research`, `/qrspi-structure`, `/qrspi-plan`, each refusing in code when its prerequisite artifact is missing. Research runs in one session (D13), and at its gate the user picks options for Deferred Decisions, which are recorded back into `decisions.md` as new D-entries. Each phase's method text is forked from qrspi (D5) without tool-shaped instructions. The README documents the full chain.
**Depends on:** Phase 1
**Verification:** `npm test` (phase registry, prerequisite checks, prompt expansion, Deferred-pick recording); manual chain from `/qrspi-question` to a written `plan.md` on the greeting fixture repo, confirming each phase starts in a new session whose parent is the previous one.

## Phase 3: Code-driven implement loop
**Goal:** `/qrspi-implement <folder>` parses `plan.md`, opens a fresh session per plan phase on `claude-sonnet-5-5`, sends each task, runs the task's Test itself (D17), sends failures back up to two times, then switches the same session to `claude-opus-5-5` (D14) for two more attempts before reporting a blocker. Passing tasks get their checkboxes ticked; each passing phase is committed as `Phase N: <name>` with only the task files and plans folder staged. The README documents implement and its blocker behavior. No reviews yet.
**Depends on:** Phase 2
**Verification:** `npm test` (plan parser, checkbox ticking, retry and escalation state machine, commit staging list); greeting fixture: both tasks ticked, `bash test.sh` passes, one `Phase 1` commit; escalation fixture: an Opus switch, a blocker report, no phase commit, acceptance files untouched.

## Phase 4: Isolated reviews, PR body and the experiment record
**Goal:** After each phase commit, a read-only reviewer session on `claude-sonnet-5-5` reviews the phase's diff (computed by the extension) for spec compliance, qrspi's checklist and simplification, returning structured findings (D16). Findings go back to the phase's implementer session; the extension snapshots before fixes and reverts if tests go red. A final whole-diff review runs on `claude-opus-5-5`. The run ends by writing `pr-body.md` (D18) with blob-URL links and recording cost and wall time in `docs/experiments/greeting-run.md` against qrspi's comparison numbers (D6). This slice starts by spiking `createAgentSession` inside an extension (D15) and uses the subprocess fallback if it fails. Release bookkeeping: version `0.1.0` and the README's review and experiment sections. Serves Preference decision D16 — confirm dropping per-task reviews is worth testing.
**Depends on:** Phase 3
**Verification:** `npm test` (review prompt builder, findings parser, snapshot/restore command sequence, PR-body links and GitHub heading slugs); greeting fixture run end to end showing one phase review, one final review, a `pr-body.md`, and a filled-in experiment record.

## Out of Scope
- Claude Code compatibility (D1).
- Publishing to npm or a git tag, and the `pi-package` gallery listing.
- An RPC-driven eval harness and porting qrspi's `evals/` and `bin/question-stats`.
- Opening the pull request automatically.
- Custom TUI widgets for questions.
- Parallel research child sessions (D13 leaves the door open once Phase 4's child sessions exist).
