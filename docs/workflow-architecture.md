# Workflow architecture

How a qrspi run gets from a topic to a PR body: who owns each decision, what each step reads and writes, and where a run can stop. It's for anyone changing `src/`, `extensions/` or `prompts/`.

## The pieces

- **The extension** (`extensions/`, `src/`) owns control flow: commands, gates, the task loop, running Tests, ticking `plan.md`, and starting reviewers.
- **The prompts** (`prompts/`) own judgment: what to ask, how to research, how to slice and plan, how to implement and review.
- **The artifacts** in `docs/plans/<date>-<slug>/` carry state between steps. Each step reads the earlier artifacts and refuses to run without the previous step's.
- **The implementer** is the current pi session. Every step, task, fix, checkpoint and the PR body runs there.
- **A reviewer** is a fresh, read-only session on the same model, started for one review and then thrown away.

| Step | Command | Writes | Ends with |
|---|---|---|---|
| 1 | `/qrspi-question <topic>` | `decisions.md` | gate |
| 2 | `/qrspi-research` | `research.md`, answers in `decisions.md` | gate |
| 3 | `/qrspi-structure` | `structure.md` | gate |
| 4 | `/qrspi-plan` | `plan.md` | gate |
| 5 | `/qrspi-implement` | code, ticks in `plan.md`, one commit per phase | PR body |

## Key steps

```mermaid
flowchart TD
    Q["1 Question<br/>decisions.md"] -- gate --> R["2 Research<br/>research.md"]
    R -- gate --> S["3 Structure<br/>structure.md"]
    S -- gate --> P["4 Plan<br/>plan.md"]
    P -- gate --> T

    subgraph each["5 Implement: each phase"]
        T["Run the phase's tasks"] --> PR["Review the uncommitted changes"]
        PR -- request changes --> PF["Fix, don't commit"] --> PR
        PR -- approve --> C["Commit the phase"]
    end

    C -- more phases --> T
    C -- last phase --> FR["Final review<br/>branch vs main"]
    FR -- request changes --> FF["Fix, don't commit"] --> FR
    FR -- approve --> B["Commit the fixes, draft the PR body"]
```

Every task and every fix goes through the same Test loop: qrspi runs the Tests, and red output goes back to the implementer, up to 3 runs. A blocker pauses the run for the user instead of ending it; see [Pauses and stops](#pauses-and-stops).

## Steps 1–4: write an artifact, then a gate

Each step sends its prompt to the session. The model writes the artifact and calls `qrspi_step_done`. The extension then shows the gate:

- **Continue** runs the next step's command with the plans folder.
- **Revise** sends your revision back to the same step, which edits the artifact in place and calls `qrspi_step_done` again.
- **Stop** ends the run and prints the command to resume with.

## Step 5: implement

Implement has no gates. `runImplement` (`src/implement.ts`) reads `plan.md` and works through it phase by phase.

### Each phase

1. **Tasks.** qrspi sends one unfinished task at a time through the Test loop and ticks it in `plan.md` when its Test passes.
2. **Phase review.** A reviewer reads the uncommitted changes in the working tree, including new files, against the phase's tasks.
3. **Checkpoint.** After approval, qrspi ticks `Phase <n> checkpointed` and asks the implementer to commit everything as one chunk: the phase's changes, `plan.md`'s ticks, and any changes that were already in the working tree. The implementer follows the repository's and the user's conventions for the commit.

### End of work

4. **Final review.** A reviewer reads everything the branch changes compared with main, committed or not, against every task in the plan. It catches problems that span phases.
5. **PR body.** The implementer commits the final review's fixes, then drafts the PR body from the repository's template and the artifacts. It doesn't open the PR.

### The review loop

Phase reviews and the final review share one loop, `reviewChange` (`src/review-loop.ts`). They differ only in which change the reviewer reads and which tasks it checks it against.

1. The reviewer replies with a JSON verdict: `approve` or `request_changes`, a summary, and findings rated Critical, Important or Suggestion. The verdict is posted to the session.
2. On `request_changes`, the implementer fixes the Critical and Important findings test first, without committing. The fix goes through the Test loop with every Test the reviewed tasks name.
3. The reviewer reviews the change again, up to 3 reviews.

### Pauses and stops

| | When | Then |
|---|---|---|
| Pause | The implementer replies `BLOCKED:`, or a Test is still red after 3 runs, for a task or for a review's fixes | The implementer tells the user what it needs. The user's next message is the answer, and after the implementer's reply qrspi runs the Tests again, with 3 fresh runs |
| Stop | A review still requests changes after 3 reviews | The implementer reports the findings, and the run ends |
| Stop | The user presses Stop during a run qrspi is waiting on | The run ends |

Tasks that need the user, such as an approval or a credential, pause rather than end the run, so the user's answer is handled inside the loop: qrspi still runs the Test and ticks the task. A stop commits nothing, and the run's state stays on disk: ticked tasks and the working tree.

### What the user sees

Between the implementer's replies, qrspi runs Tests and reviewers, which can take minutes. It posts each step into the session as a `qrspi-notice` message: the Tests it runs, a reviewer starting, a pause and what ends it, and its own failures. It doesn't use pi's status line or notifications, because bb shows neither.

### The user and the loop share one session

- **qrspi's messages wait their turn.** Each goes to the session as a follow-up, so it queues behind a run the user started. qrspi then waits for the reply to that message, found by the message itself, not for whichever run ends next.
- **The user can talk to the agent while the loop works.** Their message reaches the agent with a note to answer it but leave the plan's tasks, ticks and checkpoints to qrspi.
- **One run per session.** `/qrspi-implement` refuses while a run works. While a run is paused, a new one replaces it.

### Resuming

Run `/qrspi-implement` again; within the session it needs no folder, since each qrspi command records its plans folder there. It starts at the first phase without a ticked `Phase <n> checkpointed` line and skips that phase's ticked tasks. If those tasks are all ticked, the phase goes straight to its review. The implementer prompt goes with the run's first message, whether that's a task, a review fix or a checkpoint.

A resumed run doesn't tick a task just because its Test already passes. Many plans use Tests such as a build or a type check that pass before the task is done.

## Rules that hold everywhere

- **qrspi runs no version control.** The implementer commits, and reviewers read the change through the repository's version control.
- **Uncommitted changes are part of the work.** qrspi acts as a copilot: changes already in the working tree are the user's work in progress. The implementer keeps them and commits them with the phase, and reviewers raise no findings on them.
- **Reviewers are read-only.** They get `read`, `grep`, `find`, `ls` and `bash`; their prompt forbids changing files, the staging area or history.
- **Tests decide, not the implementer.** qrspi runs every Test itself before ticking a task or sending a fixed change back for review.

## Related documents

- [README](../README.md): install and use qrspi
- [Evals](evals.md): checking that a change doesn't make the workflow worse
- [Initial buildout plan](plans/2026-12-17-initial-buildout/plan.md)
