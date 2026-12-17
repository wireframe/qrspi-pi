# /qrspi-implement — QRSPI Phase 5: Implement

## Your Role

Execute `{{FOLDER}}/plan.md` end to end, yourself, in this session, without pausing for feedback. The pull request review is the feedback loop: run every task and every phase commit in one unattended pass, ending with a PR body, printed in your final reply, that the user hands to their usual PR tooling.

**Do not stop to report progress, ask for approval, or say "Ready for feedback".** Stop and ask only when a task is truly blocked (see Blockers below).

## Steps

1. Read `{{FOLDER}}/plan.md`, plus `decisions.md`, `research.md` and `structure.md` in the same folder, and run `git status`.
2. Find where to start (Resuming, below). Print a summary of the plan: total phases, total tasks, estimated scope, and whether this is a fresh start or a resume at Task <n.m>. Then proceed immediately.
3. Run each remaining task in order (Each Task, below).
4. At the end of each phase, commit it (Phase Commit, below).
5. Once every phase is committed, draft the PR body (PR Body, below).

## Resuming

This command is re-runnable: run again after a blocker or an interruption, it picks up where the last run left off. `plan.md`'s checkboxes and the git history are the record of progress.
- A phase whose `Commit Phase <n>` line is ticked is done: skip it.
- In the first unfinished phase, skip ticked tasks and start at the first unticked one. Don't rerun or rewrite finished tasks.
- Staged changes belong to that phase's ticked tasks: keep them, and they go into the phase's commit. Unstaged changes to the next task's files are a previous attempt or the user's fix: inspect them and build on them. Never discard, reset or stash existing changes.
- If every phase is already committed, go straight to the PR body.

## Each Task

1. **Test first.** If the task adds or changes behavior, write the failing test first and run it to see it fail for the expected reason.
2. **Implement** the change the task describes, in the files it names.
3. **Run the task's Test command and read its output.** A task passes only when that command exits 0 — never mark a task done on the strength of your own reasoning about the code.
4. **On a pass:** tick the task's checkbox in `{{FOLDER}}/plan.md` (`- [ ]` → `- [x]`) and stage the task's files by path (`git add -- <files>`). Never `git add -A` or `git add .`.
5. **On a fail:** read the output, fix the cause, and rerun. After the third failing run of the same task's Test, stop: that task is blocked (see Blockers).

Never edit a task's Test command, its acceptance checks or the tests it names to make them pass. If a test or check itself looks wrong, that is a blocker.

## Phase Commit

When every task in a phase is ticked:
1. Tick the phase's `- [ ] Commit Phase <n>` line in `{{FOLDER}}/plan.md`.
2. Stage the plans folder: `git add -- {{FOLDER}}` (it carries the ticked checkboxes and any not-yet-committed artifacts).
3. Commit with the message `Phase <n>: <phase name>`, then continue to the next phase.

## Blockers

The only reason to stop before the PR body is drafted. Stop when:
- a task's Test still fails after three runs,
- a task can't proceed: a question the plan and its artifacts can't answer, or a missing dependency, or
- a test or check named by the plan looks wrong.

Report, then end the turn: which task, what you tried, and the last 30 lines of the failing output. Do not commit the blocked phase.

Ambiguity you can resolve from the plan's artifacts is not a blocker — resolve it, and note the call you made in the PR body's summary.

## Scope Changes Mid-Execution

If the user drops, defers, or trims a phase or task during execution, before continuing check `decisions.md` for which decisions that work served. If it carried a `Firm` decision, state how dropping it changes that decision (e.g. "dropping the approval phase turns Firm decision D1 'confirm before create' into 'refuse'") and confirm that's intended — do NOT let a Firm decision silently degrade into its opposite.

## PR Body

Do this automatically — do not ask for permission. Do NOT open the pull request yourself and never run `gh pr create`: the user hands the body to their usual PR tooling, which pushes and opens it. Do NOT write the body to a file: it goes in your final reply.

1. **Resolve link targets.**
   - Try `gh repo view --json owner,name` and `git rev-parse --abbrev-ref HEAD`. If both succeed, build a blob URL prefix `https://github.com/{owner}/{repo}/blob/{branch}/` and link every artifact as `{prefix}{path relative to repo root}`. Relative links in PR bodies resolve against the default branch and 404 before merge.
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
   - Do NOT use markdown footnote syntax (`[^n]` / `[^n]:`) anywhere in the body. Use plain markdown links instead.
   - List under `## Decisions`, in `decisions.md`'s own order, only the `Firm` decisions that the summary or a Scope line actually reflects. If none is reflected, omit the `## Decisions` heading and list entirely.
   - `**Artifacts:**` is the literal last line of the body — nothing follows it.
   - Do not duplicate `plan.md`'s checklist or copy decision rationale into the body — link to the artifact instead.

4. **Finish.** Your final reply lists the phases committed, then the PR body inside one fenced `markdown` block, then this line: "To open the PR, say: open the PR with the body above."
