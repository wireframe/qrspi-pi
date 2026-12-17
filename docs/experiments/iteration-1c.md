# Iteration 1c: stakes don't pass the ask test

This is the evaluation record for a second one-sentence fix to the question prompt, made between iterations 1 and 2, written for whoever reviews prompt changes. It fixes the remaining miss [iteration 1b](iteration-1b.md) left open: a public response contract recorded as a decision for the user.

## The problem

After 1b, the two failing `question-decisions-output` runs made the client-facing over-limit behavior a D-entry: what clients are told about their limits, and whether excess requests are rejected or queued. The agent's justification was "this becomes a public contract and is hard to undo". That reasoning is not part of the ask test: research reads the same response code whichever option is picked.

Deferring such a choice doesn't take it from the user. /research lays out options for every Deferred item and the user picks before structure, with codebase evidence instead of a guess.

## The change

One rule added after "Failing decisions are Deferred":

> **Stakes don't pass the ask test.** A choice being hard to undo, user-visible, or part of a public contract (an error response, headers, an API's shape) doesn't make it the user's up front: Deferred choices still reach the user when research lays out their options, with evidence from the codebase. Defer it, and say in its Deferred bullet that it's hard to undo.

## Results

Both arms ran 5 times on `anthropic/claude-opus-5-5:high`, pi 1.8.0, 2026-12-17, in the same pi environment.

| | Before ([iteration-1b](../../evals/results/iteration-1b.json)) | After ([iteration-1c](../../evals/results/iteration-1c.json)) |
|---|---|---|
| Runs with the response contract as a D-entry | 2/5 | **0/5** |
| `firmness-and-facts` (judge) | 3/5 | **5/5** |
| `wrote-decisions`, `has-deferred`, `has-depends-on` | 5/5 | 5/5 |
| `question-asks-only-yours` (judge) | 5/5 | 5/5 |
| Mean cost, time (`question-decisions-output`) | $0.32, 87s | $0.30, 77s |

`npm run evals:compare iteration-1b iteration-1c`: no regressions, no watches.

## Observations

- **Every run deferred the response contract and flagged it.** Each Deferred list has a bullet such as "Response contract for throttled requests: status code, error body, and rate-limit/retry headers. Hard to undo because clients will build against it." The irreversibility signal survives; it moves to where research will act on it.
- **The decisions that remain are scope and goal decisions:** what a limit counts against, the primary goal, endpoint scope, unauthenticated traffic, differentiated limits, rollout and exemptions. That is the set the ask test is meant to produce.
- **The limit-values fix from 1b still holds.** No run records limit numbers as a D-entry.

## Call

**Keep.** `iteration-1c` replaces `iteration-1b` as the question-phase baseline for iteration 2's comparison.

## Related Documents

- [Iteration 1b](iteration-1b.md): the first prompt fix, which surfaced this miss
- [Iteration 1](iteration-1.md): the original baseline
- [Initial buildout decisions](../plans/2026-12-17-initial-buildout/decisions.md): D5 (fork and diverge), D25 (regression rule)
