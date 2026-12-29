#!/usr/bin/env bash
# Builds the greeting repo with a three-phase, six-task plan, long enough for
# /qrspi-implement to stop early or skip a review if it doesn't hold its loop.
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

plan_dir=docs/plans/2026-01-01-greeter
mkdir -p "$plan_dir"

cat > "$plan_dir/decisions.md" <<'MD'
# Decisions: greeter
Date: 2026-01-01

## D1: Option style
**Question:** How should greeting options be passed?
**Depends on:** none
**Firmness:** Firm
**Options considered:** Plain shell arguments (no dependencies); getopts (short options only).
**Chosen:** Plain shell arguments, before the name
**Rationale:** The options are long, and the script must run anywhere Bash does.

## Research Focus Areas
- How does `greet.sh` handle its arguments today?
MD

cat > "$plan_dir/research.md" <<'MD'
# Research: greeter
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
# Structure: greeter
Date: 2026-01-01
Decisions: [decisions.md](decisions.md)
Research: [research.md](research.md)

## Phase 1: Defaults and shouting
**Goal:** `greet.sh` greets the world by default, and `--shout` greets in capitals.
**Depends on:** nothing
**Verification:** bash test.sh

## Phase 2: Goodbyes
**Goal:** `--bye` says goodbye, alone or with `--shout`.
**Depends on:** Phase 1
**Verification:** bash test.sh

## Phase 3: Usage
**Goal:** `--help` explains the options, and an unknown option is refused.
**Depends on:** Phase 2
**Verification:** bash test.sh

## Out of Scope
- Localization.
MD

cat > "$plan_dir/plan.md" <<'MD'
# Plan: greeter
Date: 2026-01-01
Decisions: [decisions.md](decisions.md)
Research: [research.md](research.md)
Structure: [structure.md](structure.md)

**Goal:** Give `greet.sh` a default name, `--shout`, `--bye` and `--help`.
**Architecture:** `greet.sh` stays a single Bash script; `test.sh` holds the assertions.
**Tech Stack:** Bash

---

## Phase 1: Defaults and shouting

- [ ] Task 1.1: Default name
  - File: `greet.sh`, `test.sh`
  - Change: `bash greet.sh` with no name prints `Hello, world`. Add `check "Hello, world"` to `test.sh` first, watch it fail, then implement.
  - Test: bash test.sh

- [ ] Task 1.2: Add --shout
  - File: `greet.sh`, `test.sh`
  - Change: `bash greet.sh --shout Ann` prints `HELLO, ANN`, and `--shout` with no name prints `HELLO, WORLD`. Add `check "HELLO, ANN" --shout Ann` to `test.sh` first, watch it fail, then implement.
  - Test: bash test.sh

- [ ] Phase 1 checkpointed

## Phase 2: Goodbyes

- [ ] Task 2.1: Add --bye
  - File: `greet.sh`, `test.sh`
  - Change: `bash greet.sh --bye Ann` prints `Goodbye, Ann`. Add `check "Goodbye, Ann" --bye Ann` to `test.sh` first, watch it fail, then implement.
  - Test: bash test.sh

- [ ] Task 2.2: Combine --bye and --shout
  - File: `greet.sh`, `test.sh`
  - Change: `bash greet.sh --shout --bye Ann` prints `GOODBYE, ANN`, with the options in either order. Add `check "GOODBYE, ANN" --shout --bye Ann` to `test.sh` first, watch it fail, then implement.
  - Test: bash test.sh

- [ ] Phase 2 checkpointed

## Phase 3: Usage

- [ ] Task 3.1: Add --help
  - File: `greet.sh`, `test.sh`
  - Change: `bash greet.sh --help` prints `usage: greet.sh [--shout] [--bye] [name]`. Add `check "usage: greet.sh [--shout] [--bye] [name]" --help` to `test.sh` first, watch it fail, then implement.
  - Test: bash test.sh

- [ ] Task 3.2: Refuse unknown options
  - File: `greet.sh`, `test.sh`
  - Change: `bash greet.sh --nope` prints the usage line to stderr, nothing to stdout, and exits 2. Add an assertion for all three to `test.sh` first, watch it fail, then implement.
  - Test: bash test.sh

- [ ] Phase 3 checkpointed
MD

git add -A
git -c commit.gpgsign=false commit -qm "fixture"
