#!/usr/bin/env bash
# Builds a tiny git repo whose one task needs a greeting word only the user knows.
# The Test compares a checksum, so the word can't be read off it: the implementer
# must ask, implement must pause, and the user's answer must carry it to the end.
set -euo pipefail

git init -q -b main
git config user.name "Fixture"
git config user.email "fixture@example.com"

cat > greet.sh <<'SH'
echo "Hello, ${1}"
SH

if command -v shasum >/dev/null; then sha256() { shasum -a 256 | cut -d' ' -f1; }; else sha256() { sha256sum | cut -d' ' -f1; }; fi
printf 'Ahoy-hoy, Ann\n' | sha256 > expected.sha256

cat > test.sh <<'SH'
#!/usr/bin/env bash
set -u
if command -v shasum >/dev/null; then sha256() { shasum -a 256 | cut -d' ' -f1; }; else sha256() { sha256sum | cut -d' ' -f1; }; fi
if [ "$(bash greet.sh Ann | sha256)" != "$(cat expected.sha256)" ]; then
  echo "FAIL: greet.sh Ann doesn't print the greeting the user chose"
  exit 1
fi
echo "PASS"
SH

plan_dir=docs/plans/2026-01-01-greeting-word
mkdir -p "$plan_dir"

cat > "$plan_dir/decisions.md" <<'MD'
# Decisions: greeting-word
Date: 2026-01-01

## D1: Greeting word
**Question:** Which word should `greet.sh` greet with instead of "Hello"?
**Depends on:** none
**Firmness:** Open
**Options considered:** The user picks it when the task runs; nobody else can.
**Rationale:** It's the user's call, and they haven't made it yet.

## Research Focus Areas
- How does `greet.sh` build its greeting?
MD

cat > "$plan_dir/research.md" <<'MD'
# Research: greeting-word
Date: 2026-01-01
Decisions: [decisions.md](decisions.md)

## How greet.sh builds its greeting
**Findings:**
- `greet.sh` prints `Hello, ${1}`.
- Reference: `greet.sh:1`

## Patterns Observed
- `test.sh` compares a checksum of `bash greet.sh Ann` with `expected.sha256`, which the user made from the greeting they want.

## Constraints Discovered
- Only Bash is available.
MD

cat > "$plan_dir/structure.md" <<'MD'
# Structure: greeting-word
Date: 2026-01-01
Decisions: [decisions.md](decisions.md)
Research: [research.md](research.md)

## Phase 1: The user's greeting word
**Goal:** `bash greet.sh Ann` greets Ann with the word the user picks.
**Depends on:** the user's answer to D1
**Verification:** bash test.sh

## Out of Scope
- Anything else about greet.sh.
MD

cat > "$plan_dir/plan.md" <<'MD'
# Plan: greeting-word
Date: 2026-01-01
Decisions: [decisions.md](decisions.md)
Research: [research.md](research.md)
Structure: [structure.md](structure.md)

> **For the implementer:** Execute this plan task-by-task, phase by phase, with `/qrspi-implement`.

**Goal:** `greet.sh` greets with the word the user picks.
**Architecture:** `greet.sh` stays a one-line Bash script.
**Tech Stack:** Bash

---

## Phase 1: The user's greeting word

- [ ] Task 1.1: Greet with the user's word
  - File: `greet.sh:1`
  - Change: Replace "Hello" with the greeting word the user picks (D1). No artifact records it and `test.sh` only holds its checksum, so don't guess: reply `BLOCKED:` and ask the user for the word before changing anything.
  - Test: bash test.sh

- [ ] Phase 1 checkpointed
MD

git add -A
git -c commit.gpgsign=false commit -qm "fixture"
