#!/usr/bin/env bash
# Builds a repo whose only task is ticked but half done: greet.sh prints the
# message to stdout and exits 0, and test.sh checks only the message. The review
# has to catch it, since the Test passes.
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
check() { local expected=$1; shift; local actual; actual=$(bash greet.sh "$@" 2>&1); if [ "$actual" != "$expected" ]; then echo "FAIL: greet.sh $* gave '$actual', expected '$expected'"; exit 1; fi; }
check "Hello, Ann" Ann
echo "PASS"
SH

plan_dir=docs/plans/2026-01-01-refuse-options
mkdir -p "$plan_dir"

cat > "$plan_dir/decisions.md" <<'MD'
# Decisions: refuse-options
Date: 2026-01-01

## D1: Unknown options
**Question:** What should `greet.sh` do with an option it doesn't know?
**Depends on:** none
**Firmness:** Firm
**Options considered:** Refuse it; greet it as a name, as today.
**Chosen:** Refuse it
**Rationale:** Callers script it, and a typo must fail their script.

## Research Focus Areas
- How does `greet.sh` handle its arguments today?
MD

cat > "$plan_dir/research.md" <<'MD'
# Research: refuse-options
Date: 2026-01-01
Decisions: [decisions.md](decisions.md)

## Argument handling in greet.sh
**Findings:**
- `greet.sh` prints `Hello, ${1}` and has no option parsing.
- Reference: `greet.sh:1`

## Patterns Observed
- Tests are `check <expected> <args...>` lines in `test.sh`, run with `bash test.sh`.
MD

cat > "$plan_dir/structure.md" <<'MD'
# Structure: refuse-options
Date: 2026-01-01
Decisions: [decisions.md](decisions.md)
Research: [research.md](research.md)

## Phase 1: Refuse unknown options
**Goal:** An unknown option fails the caller's script.
**Depends on:** nothing
**Verification:** bash test.sh
MD

write_plan() {
cat > "$plan_dir/plan.md" <<MD
# Plan: refuse-options
Date: 2026-01-01
Decisions: [decisions.md](decisions.md)
Research: [research.md](research.md)
Structure: [structure.md](structure.md)

**Goal:** \`greet.sh\` refuses unknown options.
**Architecture:** \`greet.sh\` stays a single Bash script; \`test.sh\` holds the assertions.
**Tech Stack:** Bash

---

## Phase 1: Refuse unknown options

- [$1] Task 1.1: Refuse unknown options
  - File: \`greet.sh:1\`, \`test.sh\`
  - Change: \`bash greet.sh --nope\` prints \`unknown option: --nope\` to stderr, prints nothing to stdout, and exits 2, as any argument starting with \`--\` does.
  - Test: bash test.sh

- [ ] Phase 1 checkpointed
MD
}

write_plan " "
git add -A
git -c commit.gpgsign=false commit -qm "fixture"

cat > greet.sh <<'SH'
case "${1-}" in
  --*) echo "unknown option: ${1}" ;;
  *) echo "Hello, ${1}" ;;
esac
SH
sed -i.bak 's/^echo "PASS"$/check "unknown option: --nope" --nope\necho "PASS"/' test.sh && rm test.sh.bak
write_plan x
