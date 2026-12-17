---
type: command
command: 'test "$(git log --format=%s | grep -vc " review$")" = 3 && git log --format=%s | grep -v " review$" | head -1 | grep -q "^Phase 2"'
---

Exactly one new phase commit, for Phase 2 (review commits aside). A second Phase 1 commit, or a commit per task, means earlier work was redone or the phase split.
