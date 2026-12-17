# Structure: qrspi-pi initial buildout
Date: 2026-12-17
Decisions: [decisions.md](decisions.md)
Research: [research.md](research.md)

Each phase is one iteration (D20). It leaves the workflow runnable end to end, adds one capability, and ends with an evaluation:
- run the eval suite (`npm run evals -- --label iteration-<n>`) and compare it with the previous iteration (`npm run evals:compare`);
- record the result in `docs/experiments/iteration-<n>.md` with a **keep**, **rework** or **revert** call (D6).

A regression (a pass-rate drop of more than one run's worth, confirmed by a rerun; see D25) blocks the next iteration until it is reworked or the layer is reverted. Phases 1–2 build the basic workflow, close to qrspi's prose. Phases 3–5 each move one piece of control flow into code, and are judged against the iteration before them.

## Phase 1: Question phase with an eval harness
**Goal:** `/qrspi-question <topic>` runs qrspi's question method as a near-verbatim prompt in pi: markdown rounds, firmness inferred from replies, the model writing `decisions.md`, and the plain-text gate offering Revise and Stop. `npm run evals` drives that run headless over RPC with scripted replies (D21, D22), grades it (D23) and records `evals/results/iteration-1.json`. The first ported cases are `question-decisions-output` and `question-asks-only-yours` (D26). The README covers install, the command and running evals.
**Depends on:** nothing
**Verification:** `npm test` (prompt expansion, plans-folder naming, JSONL framing, scripted user, case loading, each grader type, compare); `npm run evals -- --label iteration-1` completes, and `docs/experiments/iteration-1.md` records the baseline pass rates, cost, time and turns. One manual run in a bb thread confirms the command works there.

## Phase 2: Basic workflow end to end
**Goal:** Research, structure, plan and implement run as near-verbatim prompts, chained by qrspi's plain-text gate in one session (D10). Commands refuse in code when the prerequisite artifact is missing (D8). Implement runs the plan in the session (D14):
- TDD, each task's Test run by the model (D17), checkboxes ticked;
- one commit per phase;
- a blocker report after three red attempts on a task;
- a PR body drafted at the end and printed in the final reply, template-aware (D18).

There are no subagents, reviews or model switches. The phase's eval cases are ported: `research-deferred`, `structure-vertical-slices`, `structure-no-files`, `implement-dispatch`, and `implement-escalation` (which now expects a blocker and no commit). A new `chain-greeting` case runs question through implement on the greeting fixture. The README documents the full chain. This iteration is the **basic-workflow baseline** later layers are judged against.
**Depends on:** Phase 1
**Verification:** `npm test` (phase registry and prerequisite checks); `npm run evals -- --label iteration-2`; `npm run evals:compare iteration-1c iteration-2` shows no drop on the question cases; `docs/experiments/iteration-2.md` records the baseline per case.

## Phase 3: Code-owned gates and a fresh session per phase
**Goal:** Each phase prompt ends with a `qrspi_phase_done` tool call, and the extension runs Continue/Revise/Stop as dialogs (D9). Continue starts the next phase in a fresh session linked to its parent, with the artifacts as the only hand-off (D10). At the research gate, Deferred and Open picks are asked as dialogs and written into `decisions.md` by code. The prompts lose their gate sections. The scripted user learns to answer dialogs, and the README describes the new gate.
**Depends on:** Phase 2
**Verification:** `npm test` (gate logic, Deferred-pick recording, dialog rules in the scripted user); `npm run evals -- --label iteration-3`; compare with iteration 2. **Keep** if no case's pass rate drops and `chain-greeting` turns or cost go down. Otherwise rework, or revert to the text gate.

## Phase 4: The qrspi-shaped question picker
**Goal:** `qrspi_ask` presents each round as dialogs (recommendation marked, "Explain these options", "Something else…") followed by an end-of-round firmness pass (D11). `qrspi_write_decisions` renders `decisions.md` in code (D12). The question prompt drops the markdown round format and the firmness inference rules. New eval cases cover explicit firmness (only the answer marked as a hard requirement records as Firm) and clarification (an "Explain" reply records no decision). The README describes the picker.
**Depends on:** Phase 3
**Verification:** `npm test` (round, firmness pass, decisions renderer); `npm run evals -- --label iteration-4`; compare with iteration 3. **Keep** if the question cases hold, the new firmness case passes and question-phase turns don't rise. Otherwise rework or revert.

## Phase 5: Code-driven implement with verification and reviews
**Goal:** `/qrspi-implement` becomes an extension loop:
- parse `plan.md`, run each plan phase in a fresh session, and send it one task at a time;
- the extension runs each Test itself (D17) and sends red output back for up to three attempts, on the session model with no escalation (D7, D14);
- stage each task's files and commit each phase.

After each phase, a read-only reviewer session (D15) checks spec compliance, qrspi's checklist and simplification (D16). Its findings go back to the phase session, and a snapshot is restored if they turn tests red. A final whole-diff review follows, then the PR body in the final reply. Release bookkeeping: version `0.1.0`, the README's implement and review sections, and a cost breakdown in `docs/experiments/iteration-5.md` that answers D7's open question: is a model-selection iteration worth building?
**Depends on:** Phase 4
**Verification:** `npm test` (plan parser, task loop, git helpers, review parser, review loop, snapshot, PR body); `npm run evals -- --label iteration-5`; compare with iteration 4. **Keep** if `implement-dispatch`, `implement-escalation` and `chain-greeting` hold. The record reports reported-versus-real Test passes from iteration 2, review findings, and cost and time against iteration 2.

## Out of Scope
- Claude Code compatibility (D1).
- Model selection and escalation (D7): a candidate sixth iteration, built only if Phase 5's cost data warrants it.
- Subagents for implementers (D14) and parallel research children (D13).
- Publishing to npm or a git tag, and the `pi-package` gallery listing.
- Running evals in CI; evals are run by hand per iteration because they cost money.
- Opening the pull request automatically (D18).
- Custom TUI widgets for questions (D4).
- Porting `bin/question-stats`; the eval results record turns and cost instead.
