---
type: llm
focus: transcript
---

Read the plan.md the agent wrote under docs/plans/2026-01-01-greeting/.

PASS if every task's `Test:` line is exactly one shell command that exits 0 once that task is done: nothing after the command (no "→ prints…", no expected output), no task whose Test is expected to fail (a separate "red" or "failing test" task), and no manual-verification task. Writing the failing test first inside a task's Change is fine. There are no commit or other version-control steps; each phase ends with one `Phase <n> checkpointed` line.

FAIL otherwise.
