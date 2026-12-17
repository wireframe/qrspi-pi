# qrspi-pi

[qrspi](https://github.com/wireframe/qrspi)'s five-step workflow (Question, Research, Structure, Plan, Implement), as a [pi](https://pi.dev) package. You answer only the decisions that are yours to make. qrspi researches the code, breaks the work into vertical slices, plans it test first, and implements the plan: it runs the tests itself, commits each phase, and reviews the result.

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
| `/qrspi-implement <folder>` | commits, `reviews.md` | Runs the plan: each phase in a fresh session, one task at a time. qrspi runs each task's Test itself and sends failures back, stopping with a blocker report after three failing runs. It commits each phase, and a read-only reviewer session reviews each phase and then the whole change; requested fixes that turn the tests red are reverted. It ends by printing a PR body: your repo's PR template, filled in, plus qrspi's Scope, Decisions and Artifacts links. Say "open the PR with the body above" to hand it to your PR tooling. |

When a step finishes, question and structure show their artifact, and a dialog asks what next: continue to the next step (in a fresh session), revise the artifact, or stop. At the end of research, a dialog for each decision research left to you shows its options with their tradeoffs, and your pick is recorded in `decisions.md`.

You can resume later by running the next command with the plans folder; each command refuses if the previous step's artifact is missing. `/qrspi-implement` is re-runnable: after a blocker or an interruption, run it again and it picks up at the first unticked task.

## How it works

The extension owns the control flow, and the prompts in `prompts/` own the judgment calls:

- **Gates and chaining:** each step ends by calling the `qrspi_step_done` tool. The extension then shows the dialogs, records research's picks, and starts the next step in a fresh session.
- **Implement:** the extension parses `plan.md`, sends one task at a time, runs each Test, stages and ticks each task, and commits each phase. Reviews run in read-only sessions; each one shows up in the session and is recorded in `reviews.md`.

## Not supported yet

- Claude Code: use [qrspi](https://github.com/wireframe/qrspi) itself.
- Choosing a different model per step or for reviewers.
- Subagents for implementers or parallel research.
- Opening the pull request: qrspi prints the body for your PR tooling.
- Custom TUI widgets for questions: questions are markdown rounds you reply to in your own words.
- Installing from npm: install from GitHub.

## Develop

```bash
npm test        # unit tests, no model calls
npm run evals   # the eval suite through pi, compared against evals/results.json; costs money
```

See [docs/evals.md](docs/evals.md) for running and reading evals, writing cases, and lessons from past prompt changes.

## Related Documents

- [Evals](docs/evals.md)
- [wireframe/qrspi](https://github.com/wireframe/qrspi): the Claude Code plugin this package takes its method from (0.7.1, `28300f7`)
