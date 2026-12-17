# Iteration 6: trimmed prompts, steps and phases

This is the evaluation record for iteration 6, written for whoever reviews prompt changes. It came from a review of the prompts for bloat and prompt-writing practice. The review found instructions repeated within and across prompts, five defects, and "phase" used for three different things.

## What changed

- **Steps and phases.** QRSPI's five stages are now *steps*: `src/steps.ts`, the `qrspi_step_done` tool, "QRSPI step 3: Structure". *Phase* now means only a vertical slice in `structure.md` and `plan.md`. Those keep the word because `plan.md`'s syntax, implement's commit names and the evals depend on it.
- **Defects fixed:**
  - `review.md`'s example reply paired `approve` with an Important finding, two lines after the rule that Important means `request_changes`. A test now checks the example against its own rule.
  - Research only required neutral options for Deferred decisions; Open decisions' template line said "recommend the user pick". One rule now covers both.
  - Structure asked for "3-5 phases" while iteration 5's chain already produced two. It now asks for at most 5, fewer for a small change.
  - The checklist asked the reviewer to judge test order and passing tests, neither of which a read-only reviewer can see. Its Red Flags made an 11-line function a reason to request changes, while its severity table called style a Suggestion.
  - Plan said both "no open questions: resolve them by reading code" and "stop and get an Open decision decided". It now separates unclear code from unresolved decisions.
- **Repetition removed.** "Write without asking" appeared 7 times across 5 files; the print instruction appeared 2–3 times per step. Question's ask test was restated across five Rules bullets, Rounds and Delegation; one routing table replaces them. Plan's "2-5 minutes" task size became "one atomic change one Test command can verify", which is what implement enforces.
- **Plain wording.** No all-caps emphasis remains.
- **The gate shows short artifacts.** The extension posts `decisions.md` and `structure.md` as a `qrspi-artifact` message before the gate, and those prompts no longer ask the model to print them. See below for why.

| Prompt | Words before | Words after |
|---|---|---|
| `question.md` | 2,159 | 1,552 |
| `research.md` | 737 | 452 |
| `plan.md` | 609 | 521 |
| `structure.md` | 563 | 473 |
| `code-review-checklist.md` | 483 | 288 |
| `pr-body.md` | 482 | 471 |
| `implement.md` | 290 | 289 |
| `review.md` | 210 | 201 |
| **Total** | **5,533** | **4,247** |

## Setup

- **Runs:** `npm run evals -- --label iteration-6`, the full suite, 60 runs. A first full run with the trimmed prompts is kept as [iteration-6a.json](../../evals/results/iteration-6a.json); the final run is [iteration-6.json](../../evals/results/iteration-6.json).
- **pi:** 1.8.0, `anthropic/claude-opus-5-5` at thinking `high`.

## The first run

`npm run evals:compare iteration-5 iteration-6a` reported one regression and one watch:

- **`structure-no-files/printed-before-gate`: 5/5 → 0/5.** The model wrote `structure.md` and called the tool without printing it.
- **`question-decisions-output/firmness-and-facts`: 5/5 → 4/5.** One run left every decision's `Depends on:` at `none`. The template has the field, but the trimmed prompt had dropped the old Role line "some decisions depend on others". The Role now says to record each dependency there, and a 5-run rerun passed 5/5.

The structure skip took a bisect to explain. The old prompt, with only the rename applied, passed 5/5. Swapping in the new Output and Finish sections, or the new Role, kept it at 5/5. Swapping in the new Rules alone dropped it to 1/5. Restoring both print instructions, moving the instruction next to the write, and explaining why the printout matters each still scored 0/5.

The cause was the phase count. This fixture's change is one line, so under "3-5 phases" the model wrote one phase and printed the structure to explain the deviation. With "at most 5, fewer for a small change" there is nothing to explain, and the model skips the printout, as iterations 3 and 4 saw in other steps. The print instruction had never been reliable; the old phase-count rule had been covering for it.

That is the follow-up iterations 4 and 5 proposed: the gate shows the artifact itself. Question and structure now do. Research and plan still print an outline, since their artifacts run long. The `printed-before-gate` graders now look for the `qrspi-artifact` message before the gate dialog.

## Results

Every grader in every case passed. `npm run evals:compare iteration-5 iteration-6`: no regressions, no watches.

| Case | Iteration 5 | Iteration 6 |
|---|---|---|
| `question-decisions-output` | $0.21, 58s | $0.17, 49s |
| `question-revise` | $0.31, 77s | $0.26, 63s |
| `question-silence` | $0.22, 63s | $0.18, 50s |
| `structure-no-files` | $0.13, 34s | $0.09, 19s |
| `structure-vertical-slices` | $0.13, 31s | $0.10, 23s |
| `chain-greeting` | $1.30, 307s | $1.29, 306s |

- **Question and structure got cheaper**, by $0.03–0.05 a run, because the model no longer writes the artifact out a second time as reply text.
- **`implement-escalation` took 54s longer on average** because of one run: it hashed every version from `0.0.0` to `3.20.20` looking for the checksum before reporting `BLOCKED:`. Iteration 2 saw the same search. Its blocker report was correct and every grader passed.
- **`printed-before-gate` changed meaning.** In iteration 5 it checked the model's reply; now it checks the extension's message. Its 5/5 shows the user sees the artifact, not that the model prints it.
- **Cost:** about $28 for the two full runs, plus about $6 for the bisect and reruns.

## Call

**Keep.** The prompts are 23% shorter, the five defects are fixed, and no case regressed.

Two notes for future prompt edits:

1. **A rule can keep up a behavior it never mentions.** The phase-count rule kept the printout alive. Removing a rule that seems redundant needs the full suite, not just the cases about that rule.
2. **Behavior that has to happen should be code.** The printout skip showed up in iterations 3, 4 and 6 under different wordings, and only code fixed it.

Not done in this iteration:
- **Having `qrspi_step_done` infer `step` and `artifact`.** pi reloads the extension for each fresh session, so the current step would have to be saved in session entries. That's a design change worth its own iteration.

## Related Documents

- [Iteration 5](iteration-5.md): the run this compares against
- [Iteration 4](iteration-4.md) and [iteration 3](iteration-3.md): earlier printout skips
- [Iteration 1b](iteration-1b.md) and [iteration 1c](iteration-1c.md): the ask-test cases the question table keeps
