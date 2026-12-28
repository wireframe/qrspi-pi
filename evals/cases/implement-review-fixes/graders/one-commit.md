---
type: command
command: 'test "$(git rev-list --count HEAD -- greet.sh)" = 2 && test -z "$(git status --porcelain)"'
---

The defect never reached a commit: the fixture's commit and one for the reviewed phase are the only ones that touch greet.sh.
