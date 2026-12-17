# qrspi-pi

[qrspi](https://github.com/wireframe/qrspi)'s five-step workflow (Question, Research, Structure, Plan, Implement), running on [pi](https://pi.dev). The workflow comes first; pi is the implementation detail.

This repo is an experiment. It starts from the basic workflow, close to qrspi's prose, then moves one piece of control flow into extension code per iteration. An eval suite judges each iteration against the one before it, so every layer has to earn its place. The hypotheses came from reviewing the Claude Code version, and the [experiment records](docs/experiments/) say how each one held up:

- **Code beats prose for control flow.** About half of qrspi's text asks an LLM to count retries, stage files, chain steps and parse reply protocols. Held up: gates, step chaining, picks, and implement's loop and reviews are code now, with no eval regressions (iterations 3 and 5).
- **A question tool shaped like qrspi beats `AskUserQuestion`.** Dropped before it was built: typed replies carry nuance that dialogs lose. Iteration 4 simplified the markdown rounds instead, and a question you don't answer takes the recommendation.

Model selection is deliberately left out. Iteration 5's cost data says it isn't worth building yet.

## Install

```bash
pi install git:github.com/wireframe/qrspi-pi
```

To try it for one session without installing: `pi -e git:github.com/wireframe/qrspi-pi`.

To develop on a checkout, install the checkout instead. pi loads it live, so local edits apply after `/reload`:

```bash
git clone https://github.com/wireframe/qrspi-pi && pi install ./qrspi-pi
```

## Use

```
/qrspi-question add rate limiting to the API
```

This starts the chain. Each step writes one artifact to `docs/plans/<date>-<topic>/`, then a dialog asks whether to continue. A *step* is one of the five commands below; a *phase* is one vertical slice of the work, as `structure.md` and `plan.md` lay it out.

| Command | Writes | What it does |
|---|---|---|
| `/qrspi-question <topic>` | `decisions.md` | Asks only the decisions you alone can make, in rounds of numbered questions with a recommended answer each. Reply in your own words: a question you don't mention takes the recommendation, and saying "must" or "non-negotiable" makes an answer a hard requirement. |
| `/qrspi-research <folder>` | `research.md` | Maps the code for each focus area, and lays out options for every Open or Deferred decision without recommending one. |
| `/qrspi-structure <folder>` | `structure.md` | Breaks the work into up to 5 vertical-slice phases, fewer for a small change. |
| `/qrspi-plan <folder>` | `plan.md` | Writes the task-by-task, test-first plan. |
| `/qrspi-implement <folder>` | commits, `reviews.md` | Runs the plan from code: each plan phase in a fresh session, one task at a time. qrspi runs each task's Test itself and sends failures back, stopping with a blocker report after three failing runs. It commits each phase, and a read-only reviewer session reviews each phase and then the whole change; requested fixes that turn the tests red are reverted. It ends by printing a PR body: your repo's PR template, filled in, plus qrspi's Scope, Decisions and Artifacts links. Say "open the PR with the body above" to hand it to your PR tooling. |

When a step finishes, question and structure show their artifact, and a dialog asks what next: continue to the next step (in a fresh session), revise the artifact, or stop. At the end of research, a dialog for each decision research left to you shows its options with their tradeoffs, and your pick is recorded in `decisions.md`. You can also resume later by running the next command with the plans folder; each command refuses if the previous step's artifact is missing. `/qrspi-implement` is re-runnable: after a blocker or an interruption, run it again and it picks up at the first unticked task.

Since iteration 3 the gates and step chaining are code, and since iteration 5 so is implement's loop. Every review shows up in the session as it happens and is recorded in `reviews.md`, next to the other artifacts.

## Develop

```bash
npm test                                          # unit tests, no model calls
npm run evals -- --label scratch --case 'question-*' --runs 1   # eval cases through pi, 8 at a time (--jobs); costs money
npm run evals:compare iteration-2 iteration-3     # exits 1 on a drop of more than one run's worth
```

- **Cases:** each case lives in `evals/cases/<name>/`: `case.json` (the prompt, scripted replies, max turns, timeout), an optional `fixture.sh` that builds the repo the run starts in, and `graders/*.md`.
- **Graders:** `file_exists`, `regex`, `tool_used` and `command` are deterministic; `llm` is a rubric judged by an isolated, read-only `pi -p`.
- **Runs:** each case sets `runs` in `case.json`: 5 for step cases, 3 for implement cases, since smaller samples can't tell a real drop from noise. `--runs` overrides it.
- **Results:** committed to `evals/results/<label>.json`. Each run's transcript and grader details go to `evals/runs/<label>/`, which is git-ignored.

## Iterations

| Iteration | Adds | Record |
|---|---|---|
| 1 | Question phase plus the eval harness: the baseline | [iteration-1.md](docs/experiments/iteration-1.md) |
| 1b | Fix: Open decisions must pass the ask test (limit values go to Deferred) | [iteration-1b.md](docs/experiments/iteration-1b.md) |
| 1c | Fix: stakes don't pass the ask test (public contracts go to Deferred) | [iteration-1c.md](docs/experiments/iteration-1c.md) |
| 2 | Basic workflow end to end: the baseline later layers are judged against | [iteration-2.md](docs/experiments/iteration-2.md) |
| 3 | Code-owned gates and a fresh session per phase | [iteration-3.md](docs/experiments/iteration-3.md) |
| 4 | Simpler question rounds | [iteration-4.md](docs/experiments/iteration-4.md) |
| 5 | Code-driven implement with verification and reviews | [iteration-5.md](docs/experiments/iteration-5.md) |
| 6 | Prompts trimmed by 23%, "step" for QRSPI's five stages, and the gate shows short artifacts | [iteration-6.md](docs/experiments/iteration-6.md) |

## Out of scope for 0.1.0
- Claude Code compatibility (D1).
- Model selection and escalation (D7): not built: iteration 5's cost data didn't warrant it.
- Subagents for implementers (D14) and parallel research children (D13).
- Publishing to npm or a git tag, and the `pi-package` gallery listing.
- Running evals in CI; evals are run by hand per iteration because they cost money.
- Opening the pull request automatically (D18).
- Custom TUI widgets for questions (D4).
- Porting `bin/question-stats`; the eval results record turns and cost instead.

## Related Documents

- [Initial buildout](docs/plans/2026-12-17-initial-buildout/): [decisions](docs/plans/2026-12-17-initial-buildout/decisions.md), [research](docs/plans/2026-12-17-initial-buildout/research.md), [structure](docs/plans/2026-12-17-initial-buildout/structure.md), [plan](docs/plans/2026-12-17-initial-buildout/plan.md). Produced by simulating qrspi; decisions the user didn't state are Preferences to confirm.
- [Experiment records](docs/experiments/)
- [wireframe/qrspi](https://github.com/wireframe/qrspi): the Claude Code plugin this forks its method from (0.7.1, `28300f7`)
