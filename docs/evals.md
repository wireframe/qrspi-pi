# Evals

How to check that a change to qrspi's prompts or extension doesn't make the workflow worse. It's for anyone changing `prompts/`, `src/` or `extensions/`.

The eval suite runs real qrspi sessions through pi against small fixture repos and grades what they produce. It costs money, so it runs by hand, not in CI.

## Run them

```bash
bin/evals                                         # every case: about $14 and 8 minutes
bin/evals --case 'question-*'                     # the cases matching a glob
bin/evals --case structure-no-files --runs 1      # a quick smoke run
```

A run:

1. runs the cases through `pi --mode rpc`, 8 at a time (`--jobs` changes that);
2. compares their pass rates against the committed `evals/results.json` and prints the comparison;
3. merges their results into the working copy of `evals/results.json`;
4. exits 1 on a regression.

Commit `evals/results.json` with the change that produced it. It is then the baseline the next change is compared against. To throw a run away instead, run `git checkout evals/results.json`.

`--runs` overrides a case's own run count. A smaller count replaces the case's committed result with a smaller sample, so discard smoke runs rather than committing them.

## Read the comparison

```
Pass rates, committed → this run
  100% → 100%  structure-no-files/no-files-field
  100% →  60%  structure-no-files/printed-before-gate

Regressions:
  structure-no-files/printed-before-gate: 100% → 60%
```

- **Regression:** a pass rate dropped by more than one run's worth at the smaller sample size, such as 5/5 → 3/5, or a grader went missing.
- **Watch:** a drop of one run, such as 5/5 → 4/5. Rerun the case before acting on it.
- Cost, time and turns per case are reported but not enforced.

Each run's transcript and grader details go to `evals/runs/<case>-<n>.txt`, which is git-ignored and holds only the latest run of each case.

## Write a case

Each case lives in `evals/cases/<name>/`:

- `case.json`: the prompt, scripted replies, dialog answers, max turns, timeout, and `runs`.
- `fixture.sh` (optional): builds the repo the run starts in.
- `graders/*.md`: one grader per file. `file_exists`, `regex`, `tool_used` and `command` are deterministic; `llm` is a rubric judged by an isolated, read-only `pi -p`.

Cases load your configured pi packages, except any installed qrspi-pi, so they run from any checkout. Extensions in `~/.pi/agent/extensions` aren't loaded.

Set `runs` to 5 for a step case and 3 for an implement case. Fewer runs can't tell a real drop from noise.

## Lessons from past changes

- **Small samples mislead.** One judged case passed 2 of 3 runs on a prompt that passed 1 of 5 over five runs. That is why cases run 3 or 5 times, and why a one-run drop is only a watch.
- **A rule can hold up a behavior it never mentions.** Structure printed its artifact reliably only because "3-5 phases" made the model explain each one-phase structure. Relaxing that rule silenced the printout in every run. Run the full suite, not just the cases about the rule you changed.
- **Behavior that has to happen belongs in code, when an eval shows the prompt can't hold it.** Models skipped printing their artifact before the gate under every wording tried. Having the extension show the artifact fixed it. Implement's loop went into code without that evidence: the prose version already passed every case, and the code version brought the bugs described in [workflow architecture](workflow-architecture.md#the-rule-work-happens-inside-the-agents-turn).
- **Evals don't cover bb.** They run `pi --mode rpc` directly, and every case passed while implement was losing reviews in bb. After changing how a step runs, try it in a real bb thread too.
- **Don't make a tool refuse until the model complies.** When the step-done tool refused to end a step without printed text, models called it again with no text, claimed they had printed, and looped. Putting the tradeoffs where the user chooses met the real need: then a pick dialog, now research's round of questions.
- **A finding's severity decides whether it gets fixed.** In a small change, the reviewer noticed every needless comment but filed them as Suggestions, which implement doesn't fix. It treated the same comments as Important only when the repository's own `AGENTS.md` ruled them out, because the prompt named the repository's guidance and not the user's.
- **When code starts enforcing a contract, the prompt that feeds it must state the contract.** Once implement's code counted a task done only when its Test exited 0, plans with separate "red" tasks, or with expected output after the command, failed until the plan prompt asked for one command per Test.

## Related Documents

- [README](../README.md): installing and using qrspi-pi
- [Eval cases](../evals/cases/)
