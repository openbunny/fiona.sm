#!/usr/bin/env bash
set -euo pipefail
umask 077
unset SSH_AUTH_SOCK GPG_AGENT_INFO
check=$(realpath .github/scripts/assert-owner-signed-head.sh)
work=$(mktemp -d)
owner="$work/owner"
stranger="$work/stranger"
cleanup() {
  for directory in "$owner" "$stranger"; do
    if [[ -d "$directory" ]]; then gpgconf --homedir "$directory" --kill all; fi
  done
  rm -rf -- "$work"
}
trap cleanup EXIT
for directory in "$owner" "$stranger"; do
  mkdir -m 700 -- "$directory"
  printf '%s\n' disable-scdaemon >"$directory/gpg-agent.conf"
  printf '%s\n' no-auto-key-retrieve 'auto-key-locate clear' >"$directory/gpg.conf"
done

fixture_gpg() {
  gpg --batch --quiet --pinentry-mode loopback --passphrase '' "$@"
}
fingerprints() {
  gpg --batch --with-colons --list-keys "$1" | awk -F: '/^fpr/ { print $10 }'
}

export GNUPGHOME="$owner"
fixture_gpg --quick-generate-key 'owner fixture <owner@fixture.invalid>' ed25519 cert never
primary=$(fingerprints owner@fixture.invalid | head -n 1)
fixture_gpg --quick-add-key "$primary" ed25519 sign never
subkey=$(fingerprints owner@fixture.invalid | sed -n 2p)
gpg --batch --armor --export "$primary" >"$work/owner.asc"

GNUPGHOME="$stranger" fixture_gpg --quick-generate-key 'stranger fixture <stranger@fixture.invalid>' ed25519 sign never
GNUPGHOME="$stranger" gpg --batch --armor --export stranger@fixture.invalid >"$work/stranger.asc"

git init -q "$work/repository"
cd "$work/repository"
commit() {
  git -c user.name=fixture -c user.email=owner@fixture.invalid "$@" commit -q --allow-empty -m fixture
  git rev-parse HEAD
}
signed=$(commit -c user.signingkey="$subkey!" -c commit.gpgsign=true)
unsigned=$(commit -c commit.gpgsign=false)

failures=0
expect() {
  local want=$1 name=$2 status=0
  shift 2
  bash "$check" "$@" >/dev/null 2>&1 || status=$?
  if [[ $status != "$want" ]]; then
    echo "owner-signed head: $name exited $status, expected $want" >&2
    failures=$((failures + 1))
  fi
}
expect 0 "the pinned signing subkey" "$work/owner.asc" "$subkey" "$signed"
expect 0 "a lowercase fingerprint" "$work/owner.asc" "${subkey,,}" "$signed"
expect 1 "the primary instead of the signing subkey" "$work/owner.asc" "$primary" "$signed"
expect 1 "another key's certificate" "$work/stranger.asc" "$subkey" "$signed"
expect 1 "an unsigned commit" "$work/owner.asc" "$subkey" "$unsigned"
expect 1 "a missing certificate" "$work/absent.asc" "$subkey" "$signed"
expect 2 "a short fingerprint" "$work/owner.asc" "${subkey:24}" "$signed"
if ((failures > 0)); then exit 1; fi
echo "owner-signed head: 7 cases passed"
