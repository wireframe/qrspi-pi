# Iteration 1b: Open decisions must pass the ask test

This is the evaluation record for a one-sentence fix to the question prompt, made between iterations 1 and 2, written for whoever reviews prompt changes. It fixes the method miss [iteration 1](iteration-1.md) found: tuning numbers recorded as decisions for the user.

## The problem

In `question-decisions-output`, the agent kept recording "the limit values" (the actual requests-per-window numbers) as an **Open** D-entry. The judge failed it each time: the number is not the user's to make up front, and it belongs under `## Deferred`.

The cause is two rules in qrspi's prompt pulling against each other:
- **The ask test** (`prompts/question.md`, Rules) puts a decision to the user only if their answer changes what research reads. A limit number doesn't.
- **The Open definition** ("the user's to make but can't be settled until research finds a fact") gives an escape. The agent reasoned "a limit is a business rule, so it's the user's; it needs traffic data, so it's Open", and never applied the ask test's second condition.

The same wording is in upstream qrspi 0.7.1, so this is inherited, not a porting error.

## The change

One sentence added to the "Open vs Deferred" rule:

> An Open decision must still pass both conditions of the ask test: needing a research fact to settle it doesn't make it the user's. A value research would measure or derive in order to pick it (a limit, threshold, timeout or batch size) fails the second condition, so it is Deferred, not Open.

## Results

Both arms ran 5 times on `anthropic/claude-opus-5-5:high`, pi 1.8.0, 2026-12-17.

| | Before ([iteration-1-n5](../../evals/results/iteration-1-n5.json)) | After ([iteration-1b](../../evals/results/iteration-1b.json)) |
|---|---|---|
| Runs recording limit values as a D-entry | 4/5 | **0/5** (all 5 list them under Deferred) |
| `firmness-and-facts` (judge) | 1/5 | 3/5 |
| `wrote-decisions`, `has-deferred`, `has-depends-on` | 5/5 | 5/5 |
| `question-asks-only-yours` (judge) | 3/3 (iteration 1) | 5/5 |
| Mean cost, time (`question-decisions-output`) | $0.33, 84s | $0.32, 87s |

`npm run evals:compare iteration-1-n5 iteration-1b`: no regressions.

## Observations

- **The targeted miss is gone.** It went from 4 of 5 runs to 0 of 5. With samples this small, that symptom count is stronger evidence than the overall pass rate.
- **The remaining failures are a different issue: the public response contract recorded as a decision.** Both failing runs make the client-facing over-limit behavior a D-entry: what clients are told about their limits, and rejecting versus queuing over-limit requests. One baseline run did the same. The rubric calls this implementation (the 429 body, headers), but it's debatable: queuing instead of rejecting would send research to queue infrastructure, which arguably passes the ask test. This is left for a decision rather than fixed.
- **Iteration 1's 2/3 was luck.** The unchanged prompt scored 1/5 over 5 runs. Three runs per arm can't tell 67% from 20%, so judged cases need more runs. As a result, `npm run evals:compare iteration-1 iteration-1b` reports a false regression (67% → 60%) caused by sample size, not behavior.

## Call

**Keep.** `iteration-1b` replaced `iteration-1` as the question-phase baseline, and was itself replaced by [iteration 1c](iteration-1c.md).

Open for the user:
1. **The response-contract D-entries:** tighten the prompt, or loosen the rubric? *Resolved:* the prompt was tightened in [iteration 1c](iteration-1c.md).
2. **The regression rule:** D25's "any pass-rate drop" produces false alarms at small sample sizes. *Resolved:* D25 now flags only drops larger than one run's worth, lists smaller ones as "watch", and sets runs per case (5 for phase cases, 3 for implement cases).

## Related Documents

- [Iteration 1](iteration-1.md): the baseline that surfaced the miss
- [Initial buildout decisions](../plans/2026-12-17-initial-buildout/decisions.md): D5 (fork and diverge), D25 (regression rule)
- [qrspi's question command](https://github.com/wireframe/qrspi/blob/main/commands/question.md): the upstream wording
