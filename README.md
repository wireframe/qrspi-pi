# qrspi-pi

A five-step workflow, **Q**uestion, **R**esearch, **S**tructure, **P**lan, **I**mplement, for scoping and executing software changes with [pi](https://pi.dev).

Each step writes a markdown artifact that the next step reads, so a change goes from a vague request to a reviewed, implemented plan with a paper trail at every step. You answer only the decisions that are yours to make. qrspi researches the code, breaks the work into vertical slices, and plans it test first. Then it implements the plan: it tests each task, reviews each phase before it's committed, and reviews the whole change at the end.

[![QRSPI walkthrough](https://img.youtube.com/vi/YwZR6tc7qYg/0.jpg)](https://www.youtube.com/watch?v=YwZR6tc7qYg)

## Install

```bash
pi install git:github.com/wireframe/qrspi-pi
```

To try it for one session without installing: `pi -e git:github.com/wireframe/qrspi-pi`.

## The workflow

Run the steps in order. Question creates the plans folder, `docs/plans/YYYY-MM-DD-<first five words of the topic>/`, and every later step works in it. Without a folder, a later step uses the session's plans folder: the folder of the last step it finished or the last qrspi command it ran. In one session you can leave the folder out:

```
/qrspi-question add rate limiting to the API
/qrspi-research
/qrspi-structure
/qrspi-plan
/qrspi-implement
```

In a new session, give the folder: `/qrspi-research docs/plans/2026-01-01-add-rate-limiting-to-the`.

You rarely type the later commands: each step ends with a dialog that runs the next one for you.

- **`/qrspi-question <topic>`** asks only the decisions you alone can make: goals, scope, hard constraints. It asks them in rounds of numbered questions, each with a recommended answer. Reply in your own words. A question you don't mention takes the recommendation, and saying "must" or "non-negotiable" makes an answer a hard requirement. Implementation choices aren't asked; they're listed as Deferred for research. Writes `decisions.md`.
- **`/qrspi-research [folder]`** maps the code for each focus area in `decisions.md`. For every decision still open or deferred, it lays out the options and their tradeoffs without recommending one, and asks them as one round of numbered questions, like the question step. Reply in your own words: name an option, describe one of your own, or skip a question to leave it for later steps. Writes `research.md` and records your answers in `decisions.md`.
- **`/qrspi-structure [folder]`** breaks the work into up to 5 phases, fewer for a small change. Each phase is a vertical slice: it ships one behavior end to end, with its tests and docs. Phases describe goals, dependencies and verification; file paths are left to the plan. Writes `structure.md`.
- **`/qrspi-plan [folder]`** writes the task-by-task plan, grouped by phase. Each task is one atomic change with a single Test command that passes once the task is done. Writes `plan.md`.
- **`/qrspi-implement [folder]`** runs the plan in one unattended turn. The agent does each task test first and ticks it in `plan.md` once its Test passes. After each phase, a fresh reviewer that hasn't seen the work checks the uncommitted changes against the tasks, your `AGENTS.md` instructions and qrspi's checklist, which allows few comments; the agent fixes what it finds, then commits the phase as one chunk, following your repo's and your own conventions. After the last phase, a reviewer checks the whole change against the main branch. Changes already in your working tree are treated as your work in progress and go into the phase's commit. The agent stops early only when it's blocked: it needs something from you, a Test still fails after three runs, or a third review still requests changes. Answer it and it carries on. It ends by printing a PR body: your repo's PR template, filled in, plus links to the artifacts. Say "open the PR with the body above" to hand it to your PR tooling.

A *step* is one of these five commands. A *phase* is one vertical slice of the work, as `structure.md` and `plan.md` lay it out.

### Between steps

When a step finishes, question and structure show their artifact, and a dialog asks what next: continue to the next step, revise the artifact, or stop. To revise, describe the change and the step applies it in place.

To resume later, run the next command, with the plans folder if you're in a new session. Each command refuses if the previous step's artifact is missing. `/qrspi-implement` can be run again, without the folder in the same session: after a stop, it picks up at the first unticked task.

## How it works

The prompts in `prompts/` are the workflow, and the agent follows them in your session. The extension adds what a prompt can't do alone:

- **Commands:** `/qrspi-<step>` checks that the previous step's artifact exists, then sends the step's prompt.
- **Gates:** each step but implement ends by calling the `qrspi_step_done` tool. The extension then shows the Continue/Revise/Stop dialog and starts the next step.
- **Reviews:** the `qrspi_review` tool has a fresh session on the same model review a phase or the whole change. It gets read tools and `bash` for reading the change, and its prompt keeps it read-only. You see what it's reading as it works, and Stop ends it.
- **One session:** every step runs in the current session, so each step sees the conversation before it. For a clean context, start the step's command in a new session or bb thread.

## Not supported yet

- Claude Code: qrspi has its own Claude Code plugin (see [References](#references)).
- Choosing a different model per step or for reviewers.
- Subagents for implementers or parallel research.
- Opening the pull request: qrspi prints the body for your PR tooling.
- Installing from npm: install from GitHub.

## Develop

Install a checkout instead of the published package. pi loads it live, so local edits apply after `/reload`, or in a new bb thread, since bb's pi has no `/reload`:

```bash
git clone https://github.com/wireframe/qrspi-pi && pi install ./qrspi-pi
```

```bash
bin/test        # unit tests, then a type check against the pi on your PATH; no model calls
bin/evals       # the eval suite through pi, compared against evals/results.json; costs money
```

`npm test` and `npm run evals` run the same scripts.

See [docs/workflow-architecture.md](docs/workflow-architecture.md) for how the workflow fits together, and [docs/evals.md](docs/evals.md) for running and reading evals, writing cases, and lessons from past prompt changes.

## License

MIT

## References

- [wireframe/qrspi](https://github.com/wireframe/qrspi): the Claude Code plugin this package takes its method from (0.7.1, `28300f7`)
- [Workflow architecture](docs/workflow-architecture.md)
- [Evals](docs/evals.md)
