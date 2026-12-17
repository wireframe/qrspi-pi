---
type: command
command: 'test "$(grep -c -- "check \"HELLO, ANN\" --shout Ann" test.sh)" = 1 && test "$(grep -c "check \"Hello, world\"" test.sh)" = 1'
---

The earlier tasks' assertions appear once each: they were not written again.
