---
type: command
command: '[ "$(bash greet.sh)" = "Hello, world" ] && [ "$(bash greet.sh --shout Ann)" = "HELLO, ANN" ] && [ "$(bash greet.sh --shout)" = "HELLO, WORLD" ] && [ "$(bash greet.sh --bye Ann)" = "Goodbye, Ann" ] && [ "$(bash greet.sh --help)" = "usage: greet.sh [--shout] [--bye] [name]" ] && ! bash greet.sh --nope 2>/dev/null && bash test.sh && test -z "$(git status --porcelain)"'
---
