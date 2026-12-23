---
type: command
command: 'test "$(git rev-list --count HEAD)" -gt 1 && git diff --quiet HEAD -- greet.sh'
---

The implementer checkpointed the phase when qrspi asked, with the change to greet.sh in it.
