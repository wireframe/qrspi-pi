#!/usr/bin/env bash
# Builds a repo whose only task is done, correct and ticked, but full of comments that
# restate the code or cite the plan. Only the review can catch them: the Test passes.
# The repo has no AGENTS.md, because with a comment rule there the reviewer always did.
set -euo pipefail

git init -q -b main
git config user.name "Fixture"
git config user.email "fixture@example.com"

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

plan_dir=docs/plans/2026-01-01-shout
mkdir -p "$plan_dir"

cat > "$plan_dir/decisions.md" <<'MD'
# Decisions: shout
Date: 2026-01-01

## D1: Option style
**Question:** How should callers ask for a shouted greeting?
**Depends on:** none
**Firmness:** Firm
**Options considered:** A `--shout` flag; a second script.
**Chosen:** A `--shout` flag
**Rationale:** Callers already run `greet.sh`.

## Research Focus Areas
- How does `greet.sh` handle its arguments today?
MD

cat > "$plan_dir/research.md" <<'MD'
# Research: shout
Date: 2026-01-01
Decisions: [decisions.md](decisions.md)

## Argument handling in greet.sh
**Findings:**
- `greet.sh` prints `Hello, ${1}` and has no option parsing.
- Reference: `greet.sh:1`

## Constraints Discovered
- Callers run macOS's Bash 3.2, which has no `${name^^}`.
MD

cat > "$plan_dir/structure.md" <<'MD'
# Structure: shout
Date: 2026-01-01
Decisions: [decisions.md](decisions.md)
Research: [research.md](research.md)

## Phase 1: Shout
**Goal:** `greet.sh --shout` prints the greeting in capitals.
**Depends on:** nothing
**Verification:** bash test.sh
MD

write_plan() {
cat > "$plan_dir/plan.md" <<MD
# Plan: shout
Date: 2026-01-01
Decisions: [decisions.md](decisions.md)
Research: [research.md](research.md)
Structure: [structure.md](structure.md)

**Goal:** \`greet.sh\` can shout.
**Architecture:** \`greet.sh\` stays a single Bash script; \`test.sh\` holds the assertions.
**Tech Stack:** Bash

---

## Phase 1: Shout

- [$1] Task 1.1: Add --shout
  - File: \`greet.sh:1\`, \`test.sh\`
  - Change: \`bash greet.sh --shout Ann\` prints \`HELLO, ANN\`. Assert it in \`test.sh\`.
  - Test: bash test.sh

- [ ] Phase 1 checkpointed
MD
}

write_plan " "
git add -A
git -c commit.gpgsign=false commit -qm "fixture"

cat > greet.sh <<'SH'
# Phase 1 (D1): greet.sh used to only print the greeting; now it can shout it too.
greet() {
  # Print the greeting for the given name
  echo "Hello, ${1}"
}

# Check whether the first argument is --shout
if [ "${1-}" = "--shout" ]; then
  # Bash 3.2, which macOS ships, has no ${name^^}.
  greet "$2" | tr '[:lower:]' '[:upper:]'
else
  # Otherwise print the greeting as it is
  greet "$1"
fi
SH
sed -i.bak 's/^echo "PASS"$/check "HELLO, ANN" --shout Ann\necho "PASS"/' test.sh && rm test.sh.bak
write_plan x
