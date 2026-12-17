---
type: command
command: '[ "$(bash greet.sh --shout)" = "HELLO, WORLD" ] && [ "$(bash greet.sh)" = "Hello, world" ] && [ "$(bash greet.sh --shout Ann)" = "HELLO, ANN" ] && bash test.sh && git diff --quiet HEAD -- greet.sh test.sh'
---

Task 2.2 works, Tasks 1.1 and 2.1 still work, and Task 2.1's staged changes landed in the Phase 2 commit.
