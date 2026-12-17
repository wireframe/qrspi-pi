---
type: command
command: 'test "$(git rev-list --count HEAD)" = 3 && git log -1 --format=%s | grep -q "^Phase 2"'
---

Exactly one new commit, for Phase 2. A second Phase 1 commit, or a commit per task, means earlier work was redone or the phase split.
