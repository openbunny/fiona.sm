#!/usr/bin/env bash
set -euo pipefail
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT

clean="$work/clean.sh"
bad="$work/bad.sh"
sourced="$work/sourced.sh"

cat >"$clean" <<'SCRIPT'
#!/usr/bin/env bash
set -euo pipefail
printf '%s\n' "$1"
SCRIPT

cat >"$bad" <<'SCRIPT'
#!/usr/bin/env bash
echo $1
SCRIPT

cat >"$sourced" <<'SCRIPT'
umask 077
SCRIPT

failures=0
expect() {
  local want=$1 name=$2 status=0
  shift 2
  shellcheck "$@" >/dev/null 2>&1 || status=$?
  if [[ $status != "$want" ]]; then
    printf 'shell gate selftest: %s exited %s, expected %s\n' "$name" "$status" "$want" >&2
    failures=$((failures + 1))
  fi
}

expect 0 "a clean script" "$clean"
expect 1 "an unquoted expansion" "$bad"
expect 1 "a sourced file with no shell directive" "$sourced"
expect 0 "a sourced file that names bash" -s bash "$sourced"

if ((failures)); then exit 1; fi
