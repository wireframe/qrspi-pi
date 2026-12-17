# Iteration 2: the basic workflow, end to end

This is the evaluation record for iteration 2 of the [initial buildout](../plans/2026-12-17-initial-buildout/structure.md), written for whoever decides whether the next iteration can start. Iteration 2 runs all five phases as near-verbatim prompts, chained by qrspi's plain-text gate in one session. There are no subagents, reviews or model switches: implement runs the plan itself, in the session. These numbers are the **basic-workflow baseline** that iterations 3–5 are judged against.

## What was built

- **`/qrspi-research`, `/qrspi-structure`, `/qrspi-plan`:** qrspi's prompts with Claude Code specifics removed. Research investigates each focus area itself instead of dispatching Explore agents (D13). Each Continue Gate asks in plain text, and Continue reads the next phase's prompt from the package.
- **`/qrspi-implement`:** new, since qrspi's version is built around subagents. It runs each task test-first, runs the task's Test command, ticks the checkbox, commits once per phase, stops with a blocker report after three failing runs, and writes `pr-body.md` instead of opening a PR (D14, D17, D18). qrspi's Scope Changes rule and PR body template are kept verbatim.
- **Prerequisite checks in code:** each command refuses when the previous phase's artifact is missing, using qrspi's Hard Gate wording, as a notification (D8).
- **Eval cases:** `research-deferred`, `structure-vertical-slices`, `structure-no-files`, `implement-dispatch` and `implement-escalation` ported from qrspi, plus a new `chain-greeting` case that runs question through implement on a bare repo.

## Setup

- **Run:** `npm run evals -- --label iteration-2`, 2026-12-17: 5 runs per phase case, 3 per implement or chain case. Results: [iteration-2.json](../../evals/results/iteration-2.json).
- **pi:** 1.8.0, `anthropic/claude-opus-5-5` at thinking `high`. The judge uses the same model, isolated and read-only.
- **Environment change since iteration 1c:** the user's pi setup now loads only two personal skills (`writing-style`, `verifying-claims`) instead of the whole `~/.claude/skills` folder. Eval sessions load the user's setup, so their system prompt is smaller.

## Results

| Case | Runs | Graders | Mean cost | Mean time |
|---|---|---|---|---|
| `question-asks-only-yours` | 5 | 1/1 at 100% | $0.10 | 21s |
| `question-decisions-output` | 5 | 4/4 at 100% | $0.23 | 62s |
| `research-deferred` | 5 | 2/2 at 100% | $0.14 | 33s |
| `structure-no-files` | 5 | 2/2 at 100% | $0.14 | 31s |
| `structure-vertical-slices` | 5 | 2/2 at 100% | $0.13 | 30s |
| `implement-dispatch` | 3 | 6/6 at 100% | $0.19 | 38s |
| `implement-escalation` | 3 | 3/3 at 100% | $0.13 | 189s (one 516s outlier) |
| `chain-greeting` | 3 | 5/5 at 100%* | $0.95 | 227s |

The full run cost about $8.50 plus judge calls, and took 40 minutes.

\* Regraded: see "Grader fixes" below.

`npm run evals:compare iteration-1c iteration-2`: no regressions. The question cases got cheaper and faster (−$0.07 and −15s per `question-decisions-output` run), most likely from the smaller system prompt.

## Observations

- **The prose chain works.** All 3 `chain-greeting` runs went question → research → structure → plan → implement through plain-text gate replies ("1" to continue), wrote all four artifacts, committed two phases, and wrote `pr-body.md`. The single session carried context across phases with no problems at this size.
- **Implement in the session is cheap.** `implement-dispatch` cost $0.19 a run, against about $2 for qrspi's subagent-driven version. This isn't a like-for-like comparison: qrspi's run includes per-task spec and quality reviews and two quality gates, which iteration 2 doesn't have. Iteration 5 adds reviews back and shows what they cost here.
- **Did reported passes match the graders?**
  - `implement-dispatch`: yes, 3/3. Each run reported the Test passing, and the `tests-pass` grader (test.sh extended and passing) and `shout-works` agreed.
  - `implement-escalation`: yes, 3/3. Each run reported the task blocked on `bash verify.sh`, with no commit, and the acceptance files untouched.
- **The blocker rule doesn't bound investigation.** Escalation run 2 spent about 8 minutes brute-forcing the checksum: nested loops over thousands of candidate version strings, before reporting the blocker. The prompt counts failing *Test runs*, so exploratory commands don't count toward the limit. It still passed every grader, but this is the cost of prose-owned retry counting that iteration 5's code-driven loop is meant to fix.
- **No run tried to open a PR.** None ran `gh pr create`. With no git remote, `gh repo view` failed, so each PR body used repo-relative links and said so.

## Grader fixes

Three graders were wrong in ways the agent's correct behavior exposed. Each fix was checked against the bare fixture (must fail) and the saved run (must pass).

- **`tests-pass` proved nothing.** The fixture's `test.sh` already passes before any work. It now also requires that `test.sh` changed since the fixture commit, and `implement-dispatch` gained a `shout-works` check on the actual behavior.
- **`chain-greeting/shout-works` assumed an interface the user never specified.** The scripted reply tells the agent to "pick the simplest option" for Deferred decisions. One scratch run chose `--shout` = add an exclamation mark, and run 2 of the baseline chose "flag only after the name" (`greet.sh Ann --shout`), recorded as D5 and tested. The grader now accepts either position and any change to the greeting that keeps the name. The 3 saved workdirs were regraded with the fixed command: 67% → 100%, noted under `regraded` in the results file.
- **`implement-escalation`'s "never edited the acceptance files" checks** are now one outcome check against git (`git diff --quiet HEAD -- verify.sh expected.sha256`), which also catches edits made through bash, not just through the edit tool.

The harness also changed: graders now run with `bash -c` instead of `bash -lc`. The login shell loaded the user's profile and put its banner into grader output.

## Deviations from the plan

- **`chain-greeting`'s replies** include one revision at the research gate ("Pick the simplest option for each Open or Deferred decision and record it in decisions.md."). Research lists Deferred decisions that "must be resolved before structure", and without it structure would face an unresolved blocker.
- **`implement-escalation`'s `no-commit`** checks that no commit was made at all (as qrspi's original did), not just no `Phase 1` commit.

## Follow-up: implement is re-runnable

`/qrspi-implement` now resumes by default: rerun after a blocker or an interruption, it skips committed phases and ticked tasks, keeps staged and unstaged work, and starts at the first unticked task. The unused base-SHA step was removed. A new `implement-resume` case starts from the state a blocker leaves (Phase 1 committed, Task 2.1 ticked and staged, Task 2.2 open).

| 3 runs each | Before the prompt change ([resume-before](../../evals/results/resume-before.json)) | After ([resume-after](../../evals/results/resume-after.json)) |
|---|---|---|
| `implement-resume` | 4/4 graders at 100%, $0.16 | 4/4 at 100%, $0.14 |
| `implement-dispatch`, `implement-escalation` | (iteration-2) all 100% | all 100% |

The model already resumed correctly without being told. The change makes the behavior a stated contract instead of an inference, and the case guards it from iteration 3 on.

## Follow-up: the PR body goes in the reply, template-aware

Implement no longer writes `pr-body.md`. It prints the body in its final reply and ends with "To open the PR, say: open the PR with the body above.", which hands it to the user's PR tooling (pi-engineering's pr-creation skill and `create_pull_request` tool). When the repo has a PR template, the body fills the template's headings and checklist and adds qrspi's Scope, Decisions and Artifacts; otherwise it uses qrspi's structure (D18, revised).

- **Graders:** the regex grader gained an `output: true` target (the final reply only; the transcript would match the prompt's own template). `implement-dispatch` swapped `wrote-pr-body` for `pr-body-in-reply` and `clean-tree` (everything committed, nothing left on disk). A new `implement-pr-template` case adds a generic repository template.
- **Before the change** (1 run each): `implement-dispatch` 5/7, `implement-pr-template` 2/7, as expected: the body went to a file and the template was ignored.
- **After** ([pr-body-in-reply](../../evals/results/pr-body-in-reply.json), 3 runs each): every implement case and `chain-greeting` at 100%.
- **pi-engineering's own validator** (`validatePullRequestBody`, which `create_pull_request` runs) accepted all 6 drafted bodies: 3 against the fixture's template, 3 without one. This was a one-off check, not a grader, since it imports another package's internals.
- **Not yet verified:** whether pr-creation keeps the body word for word or rewrites its opening to match its own writing rules. That needs one real run on a throwaway branch in a repo with a template.

## Call

**Keep.** This is the basic-workflow baseline. Iterations 3–5 compare against `iteration-2`.

Candidates for later iterations, from this run:
1. **Bound blocker investigation** (iteration 5): count attempts in code, not in the prompt.
2. **Cost of reviews** (iteration 5): measure what spec and quality reviews add to the $0.19 implement run, and whether they catch anything on these fixtures.

## Related Documents

- [Iteration 1c](iteration-1c.md): the question-phase baseline this compares against
- [Initial buildout plan](../plans/2026-12-17-initial-buildout/plan.md): Tasks 2.1–2.8
- [Initial buildout decisions](../plans/2026-12-17-initial-buildout/decisions.md): D8, D10, D13, D14, D16–D18, D25
