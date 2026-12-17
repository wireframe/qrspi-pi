# Iteration 5: code-driven implement with verification and reviews

This is the evaluation record for iteration 5 of the [initial buildout](../plans/2026-12-17-initial-buildout/structure.md), the last one, written for whoever decides whether to release 0.1.0 and whether to build a model-selection iteration (D7). Iteration 5 moves implement's loop from the prompt into the extension and adds reviews.

## What was built

- **The task loop is code** (`src/implement.ts`, `extensions/implement-ports.ts`):
  - `/qrspi-implement` parses `plan.md`, runs each unfinished plan phase in a fresh session, and sends one task at a time.
  - The extension runs each task's Test itself and sends red output back to the session. It blocks after three failing runs or a `BLOCKED:` reply.
  - It stages the task's files, ticks the checkbox, and commits each phase.
  - It is still re-runnable: it picks up at the first unticked task.
- **Reviews** (D15, D16):
  - After each phase commit except the last, a read-only reviewer session reviews the phase's commit. Tools are `read`, `grep`, `find` and `ls`; it runs in-process on the session model.
  - A final review of the whole change stands in for the last phase's review.
  - Requested changes go back to the phase session and are verified by rerunning the Tests. A fix that turns the tests red is reverted to a snapshot.
  - Each range gets at most three reviews. Findings still open after that are recorded but don't block.
  - Each review is posted to the session as a `qrspi-review` message, recorded in `reviews.md`, and committed.
- **The PR body** stays a prompt (`prompts/pr-body.md`), since filling a repository template needs the model. It is sent to the last phase session along with the final review's outcome.

## Problems found while building

The first full run passed every implement case but failed `chain-greeting` in every run. Each cause was fixed and is now covered.

1. **Plans didn't fit the new contract.** Code now counts a task done only when its Test exits 0, but the plan prompt produced:
   - separate "red" tasks whose Test is expected to fail;
   - Test lines with expected output after the command;
   - manual-check tasks with no Test.

   The plan prompt now asks for one red-to-green step per task and a Test line holding one command. The new `plan-executable` case went from 0/5 to 5/5.
2. **Parser gaps on real plans.** Task blocks containing code fences with blank lines were cut short. Tests wrapped in backticks would have run as bash command substitutions. Both are fixed, with unit tests.
3. **Silent failures.** A plan parse error in the command handler, or a pick that couldn't be recorded at the research gate, stalled the chain with no message. Both now surface as notifications. A pick that can't be recorded is reported along with the user's choice, the other picks are still recorded, and the gate still runs. Deferred refs now match their bullets loosely (case, whitespace, trailing punctuation, a shortened bullet), but must match exactly one.
4. **The eval harness cut runs short mid-review.** The in-process reviewer emits no RPC events, so the run looked quiet and was ended. Implement now shows a status while it runs, and the harness treats a set status as busy.

## Setup

- **Run:** `npm run evals -- --label iteration-5`, 61 runs, 8 minutes with 8 jobs. Results: [iteration-5.json](../../evals/results/iteration-5.json).
- **pi:** 1.8.0, `anthropic/claude-opus-5-5` at thinking `high`.

## Results

Every grader in every case passed. `npm run evals:compare iteration-4 iteration-5`: no regressions.

| Case | Iteration 2 (prose) | Iteration 4 (prose) | Iteration 5 (code + reviews) |
|---|---|---|---|
| `implement-dispatch` | $0.19, 38s | $0.17, 36s | $0.25, 51s |
| `implement-pr-template` | — | $0.18, 41s | $0.27, 60s |
| `implement-resume` | — | $0.13, 23s | $0.19, 33s |
| `implement-escalation` | $0.13, 189s | $0.13, 61s | $0.13, 31s |
| `chain-greeting` | $0.95, 227s | $1.12, 286s | $1.30, 307s |

- **Reviews cost about $0.06–0.09 each** on these fixtures: one final review for a one-phase plan, and three reviews for the chain's two-phase plans. That accounts for nearly all of the increase.
- **Reviews found nothing to fix here.** All 16 reviews approved, with only Suggestions. The fixtures are tiny and the plans spell out each change, so this shows that reviews run and are cheap, not that they catch problems. A fixture with a planted defect would measure that.
- **Escalation got faster.** The implementer reports `BLOCKED:` and the extension stops it. In iteration 2, one run spent about 8 minutes brute-forcing the checksum. The worst case is now bounded by three Test runs, not by the model's patience.
- **Reported versus real Test passes:** iteration 2 had no false "passed" reports on these fixtures, so code verification shows no measurable gain here. What it adds is a guarantee: a task is ticked only on an exit code.

## Model selection (D7)

On these fixtures the implementer dominates cost, and a review is $0.06–0.09 on the session model. Running reviewers on a cheaper model would save a few cents per review, which doesn't justify an iteration. **Recommendation: don't build model selection now.** Revisit it when a real plan's run shows the review share of cost is large, or implementer sessions hit context limits.

## Call

**Keep, and release 0.1.0.** Implement's loop, verification and reviews are code, every case holds, and the chain runs end to end from question to final review.

Candidates for after 0.1.0:
1. **The gate shows the artifact itself** instead of relying on the model to print it (iteration 4's watch).
2. **A planted-defect implement fixture,** to measure whether reviews catch anything.
3. **A real-PR test** of the PR body hand-off on a throwaway branch.

## Related Documents

- [Iteration 4](iteration-4.md): the run this compares against
- [Iteration 2](iteration-2.md): the prose implement baseline
- [Initial buildout decisions](../plans/2026-12-17-initial-buildout/decisions.md): D7, D14–D18
