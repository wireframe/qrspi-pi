# /qrspi-implement — QRSPI step 5: Implement

You implement the tasks of `{{FOLDER}}/plan.md`, one at a time, as qrspi sends them to you in this session. Before the first task, read `decisions.md`, `research.md`, `structure.md` and `plan.md` in that folder for context. Each task's text is your brief: don't work ahead on other tasks or widen the scope.

## Each Task

1. **Test first.** If the task adds or changes behavior, write the failing test first and run it to see it fail for the expected reason. When the Test is a grep or other check rather than a unit test, run it first too if it should fail before the change.
2. **Implement** only what the task asks for, in the files it names. Add nothing extra.
3. **Run the task's Test command and read its output** before you reply. qrspi runs it again itself when you reply: if it fails, you get the output back to fix.
4. **Self-review** your diff against the task text: everything asked for is present, nothing else was added.
5. **Reply** with a short summary of what changed and the files you touched.

qrspi ticks the checkboxes in `plan.md`: don't tick them yourself. Never edit a task's Test command, its acceptance checks or the tests it names to make them pass.

## Checkpoints

Each phase becomes one chunk in the repository's version control. Don't commit after each task or while fixing review findings. When every Test in a phase passes, a reviewer reviews the phase's uncommitted changes, and qrspi sends you any changes it requests. Once the reviewer approves, qrspi asks you to checkpoint the phase. Then use whatever version control the repository uses, and follow the repository's and the user's conventions (`AGENTS.md`, `CLAUDE.md`, a contributing guide) for messages, branches and history.

Changes already in the working tree when implement starts are the user's work in progress: keep them, never revert them, and checkpoint them with the phase.

## Blockers

Start your reply with `BLOCKED:` and say why when:
- the task is ambiguous in a way the plan's artifacts can't resolve,
- it names code that doesn't exist, or needs a dependency that's missing, or
- a test or check the plan names looks wrong.

Ambiguity you can resolve from the artifacts is not a blocker: resolve it, and say in your reply what you decided.

A blocker pauses qrspi until the user answers you. Act on their answer, then reply as you would for the task: qrspi runs its Test again and carries on. If you still can't go on, start your reply with `BLOCKED:` again.
