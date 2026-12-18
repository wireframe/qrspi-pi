---
type: command
command: 'phase1=$(git log -n 1 --format=%H --grep="^Phase 1: Shout flag") && test "$(git rev-list --count "$phase1"..HEAD -- greet.sh test.sh)" = 1'
---

Phase 2's code landed in one chunk after the fixture's Phase 1 commit. Two commits touching the code mean Phase 2 was split, by task or by redoing earlier work. A separate commit for reviews.md doesn't count.
