#!/usr/bin/env bash
set -euo pipefail
if (($# != 3)); then
  echo "usage: assert-owner-signed-head.sh <certificate> <signing-key-fingerprint> <commit>" >&2
  exit 2
fi
certificate=$1
expected=${2^^}
commit=$3
if [[ ! $expected =~ ^[0-9A-F]{40}$ ]]; then
  echo "::error::$2 is not a full version 4 fingerprint" >&2
  exit 2
fi
if [[ ! -s $certificate ]]; then
  echo "::error::refusing to publish $commit: $certificate holds no owner commit-signing certificate" >&2
  exit 1
fi

home=$(mktemp -d)
cleanup() {
  gpgconf --homedir "$home" --kill all >/dev/null 2>&1 || true
  rm -rf -- "$home"
}
trap cleanup EXIT
export GNUPGHOME=$home
printf '%s\n' no-auto-key-retrieve 'auto-key-locate local' >"$home/gpg.conf"
gpg --batch --quiet --import "$certificate"

status=$(git verify-commit --raw "$commit" 2>&1 >/dev/null) || true
refused=$(grep -E '^\[GNUPG:\] (BADSIG|ERRSIG|EXPSIG|EXPKEYSIG|REVKEYSIG|NO_PUBKEY) ' <<<"$status" || true)
if [[ -n $refused ]] ||
  ! grep -qE '^\[GNUPG:\] GOODSIG ' <<<"$status" ||
  ! grep -qE "^\[GNUPG:\] VALIDSIG $expected " <<<"$status"; then
  echo "::error::refusing to publish $commit: it carries no valid signature by $expected" >&2
  printf '%s\n' "$status" | grep -E '^\[GNUPG:\] (GOODSIG|VALIDSIG|BADSIG|ERRSIG|EXPSIG|EXPKEYSIG|REVKEYSIG|NO_PUBKEY) ' >&2 || true
  exit 1
fi
echo "$commit is signed by $expected"
