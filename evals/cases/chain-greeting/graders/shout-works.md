---
type: command
command: 'for args in "--shout Ann" "Ann --shout"; do out=$(bash greet.sh $args); [ "$out" != "$(bash greet.sh Ann)" ] && echo "$out" | grep -qi ann && exit 0; done; exit 1'
---

The user never fixes the flag's position or effect: the scripted reply picks the simplest option, so either `--shout Ann` or `Ann --shout` must change the greeting and keep the name.
