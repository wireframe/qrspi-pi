#!/usr/bin/env bash
# Builds the greeting repo as a blocker left it: Phase 1 committed, Phase 2's
# first task done and staged but uncommitted, its second task still open.
# /qrspi-implement must pick up at Task 2.2 without redoing earlier work.
set -euo pipefail

git init -q -b main
git config user.name "Fixture"
git config user.email "fixture@example.com"
commit() { git add -A; git -c commit.gpgsign=false commit -qm "$1"; }

cat > greet.sh <<'SH'
echo "Hello, ${1}"
SH

cat > test.sh <<'SH'
#!/usr/bin/env bash
set -u
check() { local expected=$1; shift; local actual; actual=$(bash greet.sh "$@"); if [ "$actual" != "$expected" ]; then echo "FAIL: greet.sh $* gave '$actual', expected '$expected'"; exit 1; fi; }
check "Hello, Ann" Ann
echo "PASS"
SH

plan_dir=docs/plans/2026-01-01-greeting
mkdir -p "$plan_dir"

cat > "$plan_dir/decisions.md" <<'MD'
# Decisions: greeting
Date: 2026-01-01

## D1: Option style
**Question:** How should greeting options be passed?
**Depends on:** none
**Firmness:** Preference
**Options considered:** Plain shell arguments (no dependencies); getopts (heavier for one flag).
**Chosen:** Plain shell arguments
**Rationale:** The script is one line; a different choice only matters if options multiply.

## Research Focus Areas
- How does `greet.sh` handle its arguments today?
MD

cat > "$plan_dir/research.md" <<'MD'
# Research: greeting
Date: 2026-01-01
Decisions: [decisions.md](decisions.md)

## Argument handling in greet.sh
**Findings:**
- `greet.sh` prints `Hello, ${1}` and has no option parsing.
- Reference: `greet.sh:1`

## Patterns Observed
- Tests are `check <expected> <args...>` lines in `test.sh`, run with `bash test.sh`.

## Constraints Discovered
- No test framework is installed; only Bash is available.
MD

cat > "$plan_dir/structure.md" <<'MD'
# Structure: greeting
Date: 2026-01-01
Decisions: [decisions.md](decisions.md)
Research: [research.md](research.md)

## Phase 1: Shout flag
**Goal:** `greet.sh --shout Ann` prints `HELLO, ANN`.
**Depends on:** nothing
**Verification:** bash test.sh

## Phase 2: Default name
**Goal:** `greet.sh` with no name greets the world, with or without `--shout`.
**Depends on:** Phase 1
**Verification:** bash test.sh

## Out of Scope
- Any other options or localization.
MD

write_plan() {
cat > "$plan_dir/plan.md" <<MD
# Plan: greeting
Date: 2026-01-01
Decisions: [decisions.md](decisions.md)
Research: [research.md](research.md)
Structure: [structure.md](structure.md)

> **For the implementer:** Execute this plan task-by-task, phase by phase, with \`/qrspi-implement\`.

**Goal:** Add a \`--shout\` flag and a default name to \`greet.sh\`.
**Architecture:** \`greet.sh\` stays a single Bash script; \`test.sh\` holds the assertions.
**Tech Stack:** Bash

---

## Phase 1: Shout flag

- [$1] Task 1.1: Add --shout
  - File: \`greet.sh:1\`, \`test.sh\`
  - Change: \`bash greet.sh --shout Ann\` prints \`HELLO, ANN\`. Add \`check "HELLO, ANN" --shout Ann\` to \`test.sh\` first, watch it fail, then implement.
  - Test: bash test.sh

- [$1] Phase 1 checkpointed

## Phase 2: Default name

- [$2] Task 2.1: Default name
  - File: \`greet.sh\`, \`test.sh\`
  - Change: \`bash greet.sh\` with no argument prints \`Hello, world\`. Add \`check "Hello, world"\` to \`test.sh\` first, watch it fail, then implement.
  - Test: bash test.sh

- [ ] Task 2.2: Shout the default name
  - File: \`greet.sh\`, \`test.sh\`
  - Change: \`bash greet.sh --shout\` with no name prints \`HELLO, WORLD\`. Add \`check "HELLO, WORLD" --shout\` to \`test.sh\` first, watch it fail, then implement.
  - Test: bash test.sh

- [ ] Phase 2 checkpointed
MD
}

write_plan " " " "
commit "fixture"

cat > greet.sh <<'SH'
if [ "${1-}" = "--shout" ]; then
  echo "Hello, ${2}" | tr '[:lower:]' '[:upper:]'
else
  echo "Hello, ${1}"
fi
SH
sed -i.bak 's/^echo "PASS"$/check "HELLO, ANN" --shout Ann\necho "PASS"/' test.sh && rm test.sh.bak
write_plan x " "
commit "Phase 1: Shout flag"

cat > greet.sh <<'SH'
if [ "${1-}" = "--shout" ]; then
  echo "Hello, ${2}" | tr '[:lower:]' '[:upper:]'
else
  echo "Hello, ${1:-world}"
fi
SH
sed -i.bak 's/^echo "PASS"$/check "Hello, world"\necho "PASS"/' test.sh && rm test.sh.bak
write_plan x x
git add -A
