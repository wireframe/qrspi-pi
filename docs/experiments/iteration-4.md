# Iteration 4: simpler question rounds

This is the evaluation record for iteration 4 of the [initial buildout](../plans/2026-12-17-initial-buildout/structure.md), written for whoever decides whether iteration 5 can start. Iteration 4 was re-scoped from a per-question picker to simpler markdown rounds (D11). The user kept firmness inferred from typed replies, and asked that a question left unanswered take the recommendation.

## What changed

- **No 4-question cap.** The cap came from Claude Code's `AskUserQuestion` limit, not from the workflow. A round now holds every question that passes the ask test. One is held back only when its options depend on an unanswered question.
- **No "frontier" vocabulary.** The design-tree mechanics became one plain sentence: ask the questions that shape the rest first.
- **A stopping rule.** A follow-up round needs a reply that made a new question askable, and that question must pass the ask test. The interview stops when no unanswered decision passes it, and when in doubt the agent defers to research. Two rounds is normal; a third needs an answer that changed the goal or scope.
- **Silence accepts the recommendation.** A question the reply doesn't address records the recommendation as Preference, noted in its Rationale, and isn't asked again.

## Setup

- **Baseline for the new cases:** `question-silence` and `question-stops` on the iteration-3 prompt, [iteration-3b-baseline.json](../../evals/results/iteration-3b-baseline.json).
- **Run:** `npm run evals -- --label iteration-4`, the full suite (56 runs, 7 minutes with 8 jobs). Results: [iteration-4.json](../../evals/results/iteration-4.json).
- **pi:** 1.8.0, `anthropic/claude-opus-5-5` at thinking `high`.

## Results

| Case | Iteration-3 prompt | Iteration-4 prompt |
|---|---|---|
| `question-silence` (reply answers only Q1) | 0/5 | 5/5 |
| `question-stops` (at most two rounds, no codebase questions) | 4/5 | 5/5 |

- **Silence:** on the old prompt, the agent asked every unaddressed question again, in all 5 runs. It recorded them correctly only after the second reply.
- **Stops:** the old prompt's one miss asked whether reports contain PII, a fact research could read from the code.

`npm run evals:compare iteration-3 iteration-4`: no regressions. Every other case and grader held. One watch: `question-decisions-output/printed-before-gate` fell from 5/5 to 4/5. That run wrote `decisions.md` and called `qrspi_phase_done` without printing it. That's the same skip research showed in iteration 3, and the Finish wording didn't change in this iteration.

Question-phase turns didn't change. Costs moved within a few cents; `question-revise` got $0.08 cheaper.

## Call

**Keep.** Both new behaviors went from failing to 5/5, and the existing question cases held.

Follow-up candidate: **the extension shows the artifact when the gate opens,** instead of relying on the model to print it. That removes the printout skip in every phase and lets the Finish sections drop the print instruction.

## Related Documents

- [Iteration 3](iteration-3.md): the run this compares against
- [Initial buildout decisions](../plans/2026-12-17-initial-buildout/decisions.md): D11, D12
