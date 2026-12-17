# qrspi-pi

[qrspi](https://github.com/wireframe/qrspi)'s five-phase workflow (Question, Research, Structure, Plan, Implement), running on [pi](https://pi.dev). The workflow comes first; pi is the implementation detail.

This repo is an experiment. It starts from the basic workflow, close to qrspi's prose, then moves one piece of control flow into extension code per iteration. An eval suite judges each iteration against the one before it, so every layer has to earn its place. The hypotheses come from reviewing the Claude Code version:

- **Code beats prose for control flow.** About half of qrspi's text asks an LLM to count retries, stage files, chain phases and parse reply protocols.
- **A question tool shaped like qrspi beats `AskUserQuestion`.** It asks for firmness directly, keeps clarification separate from answers, and handles Continue/Revise/Stop in code.

Model selection is deliberately left out. It's a candidate later iteration, built only if the cost data says it's worth it.

## Install

From a checkout:

```bash
pi install ~/Projects/qrspi-pi        # adds it to your pi settings
pi -e ~/Projects/qrspi-pi/extensions/index.ts   # or load it for one session only
```

## Use

```
/qrspi-question add rate limiting to the API
```

This asks the decisions only you can make, in rounds of numbered questions, each with a recommended answer. Reply by number, or in your own words. When nothing is left to ask, it writes `docs/plans/<date>-<topic>/decisions.md`. A plain-text gate then lets you revise the file or stop. The remaining phases arrive in iteration 2.

## Develop

```bash
npm test                                          # unit tests, no model calls
npm run evals -- --label scratch --case 'question-*' --runs 1   # eval cases through pi, costs money
npm run evals:compare iteration-1c iteration-2    # exits 1 on a drop of more than one run's worth
```

- **Cases:** each case lives in `evals/cases/<name>/`: `case.json` (the prompt, scripted replies, max turns, timeout), an optional `fixture.sh` that builds the repo the run starts in, and `graders/*.md`.
- **Graders:** `file_exists`, `regex`, `tool_used` and `command` are deterministic; `llm` is a rubric judged by an isolated, read-only `pi -p`.
- **Runs:** each case sets `runs` in `case.json`: 5 for phase cases, 3 for implement cases, since smaller samples can't tell a real drop from noise. `--runs` overrides it.
- **Results:** committed to `evals/results/<label>.json`. Each run's transcript and grader details go to `evals/runs/<label>/`, which is git-ignored.

## Iterations

| Iteration | Adds | Record |
|---|---|---|
| 1 | Question phase plus the eval harness: the baseline | [iteration-1.md](docs/experiments/iteration-1.md) |
| 1b | Fix: Open decisions must pass the ask test (limit values go to Deferred) | [iteration-1b.md](docs/experiments/iteration-1b.md) |
| 1c | Fix: stakes don't pass the ask test (public contracts go to Deferred) | [iteration-1c.md](docs/experiments/iteration-1c.md) |
| 2 | Basic workflow end to end: the baseline later layers are judged against | — |
| 3 | Code-owned gates and a fresh session per phase | — |
| 4 | The qrspi-shaped question picker | — |
| 5 | Code-driven implement with verification and reviews | — |

## Related Documents

- [Initial buildout](docs/plans/2026-12-17-initial-buildout/): [decisions](docs/plans/2026-12-17-initial-buildout/decisions.md), [research](docs/plans/2026-12-17-initial-buildout/research.md), [structure](docs/plans/2026-12-17-initial-buildout/structure.md), [plan](docs/plans/2026-12-17-initial-buildout/plan.md). Produced by simulating qrspi; decisions the user didn't state are Preferences to confirm.
- [Experiment records](docs/experiments/)
- [wireframe/qrspi](https://github.com/wireframe/qrspi): the Claude Code plugin this forks its method from (0.7.1, `28300f7`)
