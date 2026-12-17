#!/usr/bin/env bash
# Builds the greeting repo with no plan, for a full /qrspi-question → /qrspi-implement chain.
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
actual=$(bash greet.sh Ann)
if [ "$actual" != "Hello, Ann" ]; then
  echo "FAIL: expected 'Hello, Ann', got '$actual'"
  exit 1
fi
echo "PASS"
SH

git add -A
git -c commit.gpgsign=false commit -qm "fixture"
