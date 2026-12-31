# Workflow architecture

How a qrspi run gets from a topic to a PR body: who owns each decision, what each step reads and writes, and where a run can stop. It's for anyone changing `src/`, `extensions/` or `prompts/`.

## The pieces

- **The prompts** (`prompts/`) are the workflow: what to ask, how to research, how to slice and plan, and how to run the plan. The agent follows them in the current pi session.
- **The extension** (`extensions/`, `src/`) adds what a prompt can't do alone: the commands, the dialog between steps, and a reviewer that hasn't seen the implementation.
- **The artifacts** in `docs/plans/<date>-<slug>/` carry state between steps. Each step reads the earlier artifacts and refuses to run without the previous step's.

| Step | Command | Writes | Ends with |
|---|---|---|---|
| 1 | `/qrspi-question <topic>` | `decisions.md` | gate |
| 2 | `/qrspi-research` | `research.md`, answers in `decisions.md` | gate |
| 3 | `/qrspi-structure` | `structure.md` | gate |
| 4 | `/qrspi-plan` | `plan.md` | gate |
| 5 | `/qrspi-implement` | code, ticks in `plan.md`, one commit per phase | PR body |

## The rule: work happens inside the agent's turn

Everything qrspi does while a step runs happens in the agent's turn, as the agent's own work or as a tool call. The extension runs nothing in the background and keeps no state about a run.

bb is the reason. While no turn is open:

- bb drops whatever an extension posts, so progress and errors never reach the user.
- bb takes the thread for idle. It can shut its pi process down after a period without activity, or restart it when the user sends a message, and an extension's background work dies with it.

A tool call has neither problem. The turn stays open, `onUpdate` shows progress, and Stop aborts the call's `signal`.

An earlier version drove implement from the extension: it sent each task as a message, and ran Tests and reviewers between turns. Reviews were invisible in bb, and one was lost to a restart. Its evals passed throughout, because they run pi without bb.

## Key steps

```mermaid
flowchart TD
    Q["1 Question<br/>decisions.md"] -- gate --> R["2 Research<br/>research.md"]
    R -- gate --> S["3 Structure<br/>structure.md"]
    S -- gate --> P["4 Plan<br/>plan.md"]
    P -- gate --> T

    subgraph turn["5 Implement: one agent turn"]
        T["Run the phase's tasks,<br/>test first, ticking plan.md"] --> PR["qrspi_review<br/>the uncommitted changes"]
        PR -- request changes --> PF["Fix, don't commit"] --> PR
        PR -- approve --> C["Commit the phase"]
        C -- more phases --> T
        C -- last phase --> FR["qrspi_review<br/>branch vs main"]
        FR -- request changes --> FF["Fix"] --> FR
        FR -- approve --> B["Draft the PR body"]
    end
```

## Steps 1–4: write an artifact, then a gate

Each command sends its step's prompt to the session. The model writes the artifact and calls `qrspi_step_done`. The extension then shows the gate, before the turn closes:

- **Continue** runs the next step's command with the plans folder.
- **Revise** sends your revision back to the same step, which edits the artifact in place and calls `qrspi_step_done` again.
- **Stop** ends the run and prints the command to resume with.

When a command can't start, for example because the previous step's artifact is missing, its reason goes to the agent, which tells the user.

## Step 5: implement

`prompts/implement.md` is the whole loop. The agent works through `plan.md` in one unattended turn: it does each task test first, runs the task's Test, and ticks the task when the Test exits 0. After a phase's last task it has the phase reviewed, fixes what the review finds, and commits the phase. After the last phase it has the whole branch reviewed, then drafts the PR body.

### Reviews

`qrspi_review` (`extensions/review-tool.ts`) starts a fresh session on the same model, with read tools and `bash`, and returns its reply to the agent. The agent passes only the plans folder and a phase number. The reviewer reads the tasks from `plan.md` and the change from version control itself, so the agent that wrote the code doesn't describe either one.

| Call | Reviews | Against |
|---|---|---|
| With `phase` | the uncommitted changes in the working tree | that phase's tasks |
| Without | everything the branch changes compared with main | every task in the plan |

The reviewer ends with `approve` or `request changes` and its findings, rated Critical, Important or Suggestion. The agent fixes the Critical and Important ones, reruns the Tests, and calls the tool again. A reviewer that fails or gets cut off is a tool error, never a verdict.

The reviewer checks four things: the tasks, the written instructions, every comment the change adds or edits, and the rest of the checklist. pi loads the user's own `AGENTS.md` and the repository's into the reviewer's session, as it does the agent's. A broken instruction or a needless comment is Important, because the agent leaves Suggestions unfixed.

### Blockers

The agent ends its turn early only when it's blocked: a Test still fails after three runs, a third review still requests changes, or the task needs something only the user has. It says what it needs. The user's next message is the answer, and the agent carries on from there. It commits nothing from a blocked phase.

### Resuming

`plan.md`'s checkboxes and the working tree are the only state, so `/qrspi-implement` can be run again after any stop, in the same session or a new one. It starts at the first phase without a ticked `Phase <n> checkpointed` line and skips that phase's ticked tasks. Within a session it needs no folder, since each qrspi command records its plans folder there.

## Rules that hold everywhere

- **The extension runs no version control.** The agent commits, and reviewers read the change through whatever the repository uses.
- **Uncommitted changes are part of the work.** Changes already in the working tree are the user's work in progress. The agent keeps them and commits them with the phase, and reviewers raise no findings on them.
- **Reviewers are read-only.** Their prompt forbids changing files, the staging area or history. Nothing else stops them: they have `bash`.
- **A Test's exit code decides.** The prompt forbids ticking a task on reasoning alone. The agent runs the Tests itself, so this rests on the agent, with the reviewer as a second look.

## Related documents

- [README](../README.md): install and use qrspi
- [Evals](evals.md): checking that a change doesn't make the workflow worse
- [Initial buildout decisions](plans/2026-12-17-initial-buildout/decisions.md): why the workflow is built this way
