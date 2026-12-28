---
type: command
command: 'for n in 1 2 3; do test "$(git log --format=%H -G"^- \[x\] Phase $n checkpointed" -- docs/plans/2026-01-01-greeter/plan.md | wc -l)" -eq 1 || exit 1; done; test "$(git log --format=%H -G"^- \[x\] Phase [123] checkpointed" -- docs/plans/2026-01-01-greeter/plan.md | wc -l)" -eq 3'
---

Each phase's checkpoint line was ticked in a commit of its own.
