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
if [[ $(git rev-parse --is-shallow-repository) != false ]]; then
  echo "::error::refusing to publish $commit: the clone is shallow, so the commits since the previous owner-signed commit cannot be read" >&2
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

signature_status() {
  { git verify-commit --raw "$1" >/dev/null; } 2>&1 || true
}
owner_signed() {
  local status
  status=$(signature_status "$1")
  ! grep -qE '^\[GNUPG:\] (BADSIG|ERRSIG|EXPSIG|EXPKEYSIG|REVKEYSIG|NO_PUBKEY) ' <<<"$status" &&
    grep -qE '^\[GNUPG:\] GOODSIG ' <<<"$status" &&
    grep -qE "^\[GNUPG:\] VALIDSIG $expected " <<<"$status"
}

if ! owner_signed "$commit"; then
  echo "::error::refusing to publish $commit: it carries no valid signature by $expected" >&2
  signature_status "$commit" | grep -E '^\[GNUPG:\] (GOODSIG|VALIDSIG|BADSIG|ERRSIG|EXPSIG|EXPKEYSIG|REVKEYSIG|NO_PUBKEY) ' >&2 || true
  exit 1
fi

# Only public/cv.pdf may change without the owner's signature, and only as a
# regular file: the resume workflow pushes it to main unsigned
# (docs/deployment.md).
empty_tree=$(git hash-object -t tree /dev/null)
cv_only=$'^:[0-7]{6} 100644 [0-9a-f]+ [0-9a-f]+ [AM]\tpublic/cv\\.pdf$'
ancestors=$(git rev-list --first-parent --skip=1 "$commit")
refused=0
for ancestor in $ancestors; do
  if owner_signed "$ancestor"; then break; fi
  parent=$(git rev-parse --verify --quiet "$ancestor^1") || parent=$empty_tree
  changed=$(git diff-tree -r --no-renames --no-abbrev "$parent" "$ancestor")
  if [[ -n $changed && ! $changed =~ $cv_only ]]; then
    echo "::error::refusing to publish $commit: $ancestor, since the previous owner-signed commit, is not signed by $expected and changes more than the regular file public/cv.pdf:" >&2
    printf '%s\n' "$changed" >&2
    refused=1
  fi
done
if ((refused)); then exit 1; fi
echo "$commit is signed by $expected, and every commit since the previous one it signed is signed or changes only public/cv.pdf"
