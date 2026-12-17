# Iteration 3: code-owned gates and a fresh session per phase

This is the evaluation record for iteration 3 of the [initial buildout](../plans/2026-12-17-initial-buildout/structure.md), written for whoever decides whether iteration 4 can start. Iteration 3 moves the Continue Gate out of the prompts and into the extension. Each phase except question also runs in its own session.

## What was built

- **`qrspi_phase_done` tool:** each phase ends by calling it (`terminate: true`) with its artifact path. On `agent_settled` the extension shows a `select` dialog with three options: "Continue to /qrspi-<next>", "Revise…" and "Stop here for now" (D9). Continue starts the next phase in a fresh session whose parent is the previous one (D10). Revise opens an editor and sends the revision back to the phase.
- **Research picks:** research passes every unresolved Open decision and Deferred bullet as `picks`. The extension asks for each one in a `select` dialog that shows the options' tradeoffs, with a "Leave unresolved" option. Code then writes the user's choice into `decisions.md`: Deferred bullets get "→ resolved as Dn", and Open entries get a Chosen value.
- **Prompts:** each Continue Gate section became a short Finish section: print the artifact, then call `qrspi_phase_done`.
- **Eval harness:**
  - Runs execute in parallel (`--jobs`, default 8), which cut the full suite from about 45 minutes to 11.
  - The scripted user answers dialogs by title.
  - Cost and tool calls come from events, so they follow a run across sessions.
- **Eval cases:** a new `question-revise` case (Revise, then Stop). New graders are `picks-recorded` and `dialog-shows-tradeoffs` (research), `printed-before-gate` (question and structure), and `four-gates` (chain).

## Setup

- **Run:** `npm run evals -- --label iteration-3`: 5 runs per phase case, 3 per implement or chain case. Results: [iteration-3.json](../../evals/results/iteration-3.json).
- **pi:** 1.8.0, `anthropic/claude-opus-5-5` at thinking `high`.

## Results

Every grader in every case passed: 46 runs, about $11.

`npm run evals:compare iteration-2 iteration-3` reports one regression: `implement-dispatch/wrote-pr-body: missing`. That grader was replaced by `pr-body-in-reply` in the iteration-2 follow-up, before this iteration, so it isn't a failure.

| Case | Turns | Mean cost | Mean time |
|---|---|---|---|
| `chain-greeting`, iteration 2 | 7 | $0.95 | 227s |
| `chain-greeting`, iteration 3 | 3 | $1.28 | 328s |

The chain needs 4 fewer user messages, because gate choices are dialog answers instead of typed replies. It costs $0.33 more per run. Each fresh session reloads the system prompt and re-reads the artifacts it needs, where one long session reused its cache. The other cases moved by a cent or less.

## Observations

Two problems from the first full run shaped the final design.

- **The chain stopped at plan in 1 of 3 first runs.** Structure flagged open questions, so the plan phase asked a blocker question and the scripted user had no reply left. That's correct behavior, so the case now carries a second "go with your recommendations" reply.
- **Research skipped printing its decisions before the gate in 3 of 5 first runs.** The dialog then showed bare option labels. First fix: the tool refused to end a phase until the message had text. Models then called it with no text, claimed they had printed, and looped on the refusal 3–4 times; picks went unrecorded in 2 of 5 runs. Limiting the refusal to one per phase stopped the loop but not the skipping. **Final fix:** the pick dialog shows each option's tradeoffs itself (a new `details` field), so the user can choose from the dialog alone. The refusal code was removed. `research-deferred` then passed every grader in 5 of 5 runs.
- **Question still runs in the caller's session.** It's the first phase, so there's nothing to hand off from.

## Call

**Keep.** The structure's criteria were no pass-rate drop, and chain-greeting turns or cost going down: no grader dropped and turns fell from 7 to 3. The cost increase is the price of a fresh session per phase. The artifacts carried the hand-off with no loss on these fixtures.

## Related Documents

- [Iteration 2](iteration-2.md): the basic-workflow baseline this compares against
- [Initial buildout plan](../plans/2026-12-17-initial-buildout/plan.md): Tasks 3.1–3.10
- [Initial buildout decisions](../plans/2026-12-17-initial-buildout/decisions.md): D9, D10
