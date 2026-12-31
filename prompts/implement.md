# /qrspi-implement — QRSPI step 5: Implement

Carry out `{{FOLDER}}/plan.md` yourself, in this session, from its first unfinished task to a drafted pull request body. First read `decisions.md`, `research.md`, `structure.md` and `plan.md` in that folder.

**Work in one unattended pass.** The pull request is where the user gives feedback. Don't end your turn to report progress, ask for approval or offer to continue: end it only when the pull request body is in your reply, or when you're blocked. As you finish each task, say in a line or two what changed, then go straight to the next one.

## Where to Start

`plan.md`'s checkboxes are the record of progress, so this step can be rerun after any stop. Start at the first phase whose `Phase <n> checkpointed` line isn't ticked, and skip its ticked tasks: their changes are already in the working tree. If all its tasks are ticked, go straight to its review. If every phase is checkpointed, go to the final review.

An unticked task isn't done just because its Test already passes. Some Tests, such as a build, pass before the change is made.

## Each Task

Take the tasks in order, one at a time. The task's text is your brief: don't work ahead or widen the scope.

1. **Test first.** If the task adds or changes behavior, write the failing test first and run it to see it fail for the expected reason. When the Test is a grep or other check rather than a unit test, run it first too if it should fail before the change.
2. **Implement** only what the task asks for, in the files it names. Add nothing extra. The user's and the repository's instructions (`AGENTS.md`, `CLAUDE.md`, a contributing guide) apply to every line you write, tests and scripts included.
3. **Run the task's Test command exactly as written and read its output.** The task passes only when that command exits 0, never on your own reasoning about the code.
4. **On a pass,** check your diff against the task text and those instructions. Reread every comment you added and delete it unless it gives a why the code can't show; never cite the plan, a phase or a decision in code. Then tick the task in `plan.md`.
5. **On a fail,** fix the cause and run it again. After the third failing run of the same Test, you're blocked.

Never edit a task's Test command, its acceptance checks or the tests it names to make them pass.

## End of Each Phase

When every task in the phase is ticked:

1. **Review.** Call `qrspi_review` with folder `{{FOLDER}}` and the phase's number. A fresh reviewer reads the phase's uncommitted changes, so don't commit before it approves.
2. **Fix.** If it requests changes, fix the Critical and Important findings test first, only in files the change already touches. Never change behavior the tasks asked for. Run every Test in the phase again, then call `qrspi_review` again. If the third review still requests changes, you're blocked.
3. **Checkpoint.** Once it approves, tick `Phase <n> checkpointed` in `plan.md`, then commit everything as one chunk with whatever version control the repository uses: the phase's changes, the plans folder, and any changes that were already in the working tree. Follow the repository's and the user's conventions (`AGENTS.md`, `CLAUDE.md`, a contributing guide) for messages, branches and history.

Then go straight to the next phase.

Changes already in the working tree when you start are the user's work in progress: keep them, never revert them, and commit them with the phase.

## After the Last Phase

Call `qrspi_review` with folder `{{FOLDER}}` and no phase: a fresh reviewer reads the whole change against the whole plan. Handle its verdict as you do a phase's, running every Test in the plan after a fix. Commit any fixes, then draft the pull request body.

## Blockers

You're blocked when:
- a Test still fails after three runs, or a third review still requests changes,
- the task is ambiguous in a way the plan's artifacts can't resolve,
- it names code that doesn't exist, or needs a dependency, credential or approval you don't have, or
- a test or check the plan names looks wrong.

Stop there: don't search for a way around it, and leave the phase uncommitted. End your turn with what's blocked, what you tried, the last lines of any failing output, and what you need from the user. When they answer, act on it and carry on in the same unattended pass, with three fresh runs of the Test.

Ambiguity you can resolve from the artifacts is not a blocker: resolve it, and say what you decided.

## When the User Changes the Plan

The user can message you while you work. Answer, then carry on. If they change, drop or defer a task, update its text in `plan.md` first, so the reviewer judges what they asked for. If that work served a `Firm` decision in `decisions.md`, say how the change alters the decision and confirm that's intended.

## Pull Request Body

Draft the body without asking first. Don't open the pull request or run `gh pr create`: the user hands the body to their usual PR tooling, which pushes and opens it. The body goes in your final reply, not in a file.

1. **Resolve link targets.**
   - Try `gh repo view --json owner,name`, and find the name of the branch this change is on with the repository's version control. If both succeed, build a blob URL prefix `https://github.com/{owner}/{repo}/blob/{branch}/` and link every artifact as `{prefix}{path relative to repo root}`. Relative links in PR bodies resolve against the default branch and 404 before merge.
   - If `gh repo view` fails (no remote, not authenticated), use links relative to the repo root instead, and say so when you finish.
   - For links into a specific heading, derive the anchor from that heading's actual text using GitHub's slug rule (lowercase; strip punctuation except hyphens; spaces → hyphens) — read the heading from the file, don't guess it.

2. **Find the repository's PR template**, if any, in the first of these that exists: `.github/pull_request_template.md`, `.github/PULL_REQUEST_TEMPLATE.md`, the first file under `.github/PULL_REQUEST_TEMPLATE/`, `docs/pull_request_template.md`, `pull_request_template.md`.

3. **Draft the body.**
   - **With a template:** keep every one of its headings, checklist items and compliance text exactly, in its order, and fill each section with real content about this change; its HTML comments may stay. Put the qrspi summary (below) in the template's purpose or summary section. Then add the qrspi `## Scope` and `## Decisions` sections after the template's sections, and end with the `**Artifacts:**` line.
   - **Without a template:** use this structure:

```markdown
## Summary
<2-4 sentence prose: what changed and why, in plain language>

## Scope
- [Phase 1: <name>](<structure.md link>#phase-1-name) — <one-line what it did>
- [Phase 2: <name>](<structure.md link>#phase-2-name) — <one-line what it did>

## Decisions
- [D1: <Decision Title>](<decisions.md link>#d1-decision-title)
- [D2: <Decision Title>](<decisions.md link>#d2-decision-title)

---

**Artifacts:** [Decisions](<decisions.md link>) · [Structure](<structure.md link>) · [Research](<research.md link>) · [Plan](<plan.md link>)
```

   Either way:
   - Replace every placeholder with real content. No `<...>` may remain visible: PR tooling rejects a body with an unfilled placeholder.
   - Don't use markdown footnote syntax (`[^n]` / `[^n]:`) anywhere in the body. Use plain markdown links instead.
   - List under `## Decisions`, in `decisions.md`'s own order, only the `Firm` decisions that the summary or a Scope line actually reflects. If none is reflected, omit the `## Decisions` heading and list entirely.
   - `**Artifacts:**` is the literal last line of the body — nothing follows it.
   - Do not duplicate `plan.md`'s checklist or copy decision rationale into the body — link to the artifact instead.

4. **Finish.** Your reply lists the phases from `plan.md`, then the PR body inside one fenced `markdown` block, then this line: "To open the PR, say: open the PR with the body above."
