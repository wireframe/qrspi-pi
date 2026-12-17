---
type: command
command: 'bash test.sh && ! git diff --quiet $(git rev-list --max-parents=0 HEAD) -- test.sh'
---
