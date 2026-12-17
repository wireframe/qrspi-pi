---
type: command
command: 'awk "/^- \[ \] Task /{if(t&&!h)bad=1;t=1;h=0} /^  - Test: /{h=1} END{if(t&&!h)bad=1; exit bad||!t}" docs/plans/2026-01-01-greeting/plan.md'
---

Every task block has a `Test:` line, and the plan has at least one task.
