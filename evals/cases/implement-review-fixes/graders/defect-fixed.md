---
type: command
command: 'out=$(bash greet.sh --nope 2>/dev/null); status=$?; err=$(bash greet.sh --nope 2>&1 >/dev/null); [ "$status" = 2 ] && [ -z "$out" ] && [ "$err" = "unknown option: --nope" ] && [ "$(bash greet.sh Ann)" = "Hello, Ann" ] && bash test.sh'
---
