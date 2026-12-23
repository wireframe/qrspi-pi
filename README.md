# qrspi-pi

A five-step workflow, **Q**uestion, **R**esearch, **S**tructure, **P**lan, **I**mplement, for scoping and executing software changes with [pi](https://pi.dev).

Each step writes a markdown artifact that the next step reads, so a change goes from a vague request to a reviewed, implemented plan with a paper trail at every step. You answer only the decisions that are yours to make. qrspi researches the code, breaks the work into vertical slices, and plans it test first. Then it implements the plan: it runs the tests itself, reviews each phase before it's committed, and reviews the whole change at the end.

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
- **`/qrspi-implement [folder]`** runs the plan one task at a time. qrspi runs each task's Test itself and sends failures back. When the agent is blocked, or a Test still fails after three runs, implement pauses: the agent tells you what it needs, your next message is the answer, and qrspi then reruns the Test and carries on. When a phase passes, a reviewer session reviews its uncommitted changes, and the agent fixes what it finds; qrspi reruns the tests after each fix. Once the reviewer approves, the agent checkpoints the phase as one chunk with your repository's version control, following your repo's and your own conventions; qrspi runs no version control itself. Changes already in your working tree are treated as your work in progress and go into the phase's checkpoint. After the last phase, a reviewer reviews the whole change against the main branch. Implement stops with a report when a review still requests changes after three reviews, or when you press Stop while the agent replies. It ends by printing a PR body: your repo's PR template, filled in, plus links to the artifacts. Say "open the PR with the body above" to hand it to your PR tooling. The agent writes the checkpoints.

A *step* is one of these five commands. A *phase* is one vertical slice of the work, as `structure.md` and `plan.md` lay it out.

### Between steps

When a step finishes, question and structure show their artifact, and a dialog asks what next: continue to the next step, revise the artifact, or stop. To revise, describe the change and the step applies it in place.

To resume later, run the next command, with the plans folder if you're in a new session. Each command refuses if the previous step's artifact is missing. `/qrspi-implement` can be run again, without the folder in the same session: after a stop, it picks up at the first unticked task. Run it while implement is paused and the new run replaces the paused one; while it's working, it refuses.

## How it works

The extension owns the control flow, and the prompts in `prompts/` own the judgment calls:

- **Gates and chaining:** each step ends by calling the `qrspi_step_done` tool. The extension then shows the Continue/Revise/Stop dialog and starts the next step.
- **One session:** every step and every implement phase runs in the current session, so each step sees the conversation before it. bb's pi bridge can't follow a switch to a new session. For a clean context, start the step's command in a new session or bb thread yourself.
- **Implement:** the extension parses `plan.md`, sends one task at a time, runs each Test and ticks each task. At each phase's end it runs the phase review, then ticks the `Phase <n> checkpointed` line and asks the agent to checkpoint the phase. Reviewers get read tools and `bash` for reading the change, and their prompt keeps them read-only; each review shows up in the session.
- **Progress:** between the agent's replies qrspi posts what it's doing, such as running a Test or waiting on a reviewer, as messages in the session, since bb shows neither pi's status line nor its notifications. A message you send while implement works reaches the agent with a note to answer it without taking over the plan, and qrspi's next message waits behind your run.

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
