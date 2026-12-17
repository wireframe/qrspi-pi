# Iteration 1: question phase baseline

This is the evaluation record for iteration 1 of the [initial buildout](../plans/2026-12-17-initial-buildout/structure.md), written for whoever decides whether the next iteration can start. Iteration 1 runs qrspi's question method as a nearly verbatim prompt (markdown rounds, firmness inferred from replies, the model writing `decisions.md`, a plain-text gate) and adds the eval harness. Its numbers are the baseline later question-phase changes are compared against.

## Setup

- **Run:** `npm run evals -- --label iteration-1 --runs 3`, 2026-12-17. Results: [iteration-1.json](../../evals/results/iteration-1.json).
- **pi:** 1.8.0, `anthropic/claude-opus-5-5` at thinking `high` (the session default). The LLM judge uses the same model.
- **Environment:** eval sessions load the user's normal pi environment (global packages, extensions and `~/.pi/agent/AGENTS.md`) plus this extension, so results reflect a real session, not a clean room. The judge runs isolated (`--no-extensions --no-skills --no-context-files`) with read-only tools.

## Results

| Case | Grader | Pass rate | Mean cost | Mean time | Turns |
|---|---|---|---|---|---|
| `question-asks-only-yours` | `only-user-decisions` (judge) | 3/3 | $0.12 | 20s | 1 |
| `question-decisions-output` | `wrote-decisions` | 3/3 | $0.31 | 82s | 1 |
| | `has-deferred` | 3/3 | | | |
| | `has-depends-on` | 3/3 | | | |
| | `firmness-and-facts` (judge) | 2/3 | | | |

The six baseline runs cost about $1.30 in total, plus judge calls.

## Observations

- **The one recurring method miss: tuning numbers recorded as decisions.** Every `firmness-and-facts` failure, including one scratch run before the baseline, has the same cause. The agent records "the limit values" as an Open D-entry, when it is an implementation number that belongs under `## Deferred`. qrspi's prompt has the same wording, so this is inherited behavior, not a porting error. It is a candidate prompt fix, but changing the method is outside iteration 1's scope.
- **First rounds stay within the user's decisions.** All three `question-asks-only-yours` runs asked only goal, scope and rollout questions: 2–3 questions with no implementation choices. qrspi recorded 2 of 3 on this case with Claude Code's default judge.
- **One scratch run hung for the full 600s timeout.** It created the plans folder, then produced no artifact. The next run with the same input finished in 85s, and it didn't recur in the baseline. The harness first dropped a timed-out run's events, which made this undiagnosable. It now keeps them, so a recurrence will show where the agent stalled.
- **The extension works in RPC mode, the mode bb uses.** All runs drove `/qrspi-question` over RPC. A hands-on run inside a bb thread is still outstanding (see below).
- **Turns are 1 for both cases by design.** Neither case scripts a reply: one front-loads every answer, the other grades only the first round.

## Call

**Keep.** This is the baseline. (Superseded as the question-phase baseline by [iteration 1b](iteration-1b.md), which fixed the limit-values miss and showed this record's 2/3 was a lucky sample.) The next iteration ports the remaining phases.

Outstanding before iteration 2 closes: one manual `/qrspi-question` run inside a bb thread, with the package loaded via `pi install ~/Projects/qrspi-pi`.

## Related Documents

- [Initial buildout plan](../plans/2026-12-17-initial-buildout/plan.md): Tasks 1.1–1.16
- [Initial buildout decisions](../plans/2026-12-17-initial-buildout/decisions.md): D6 (evaluation), D20–D26 (iterations and eval harness)
- [qrspi's eval notes](https://github.com/wireframe/qrspi/blob/main/evals/README.md): the original cases and their recorded pass rates
