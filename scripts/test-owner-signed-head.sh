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
strange=$(GNUPGHOME="$stranger" fingerprints stranger@fixture.invalid | head -n 1)

commit() {
  local signer=$1 path
  shift
  for path in "$@"; do
    mkdir -p -- "$(dirname -- "$path")"
    echo "$RANDOM" >>"$path"
    git add -- "$path"
  done
  local signing=(-c commit.gpgsign=false)
  case $signer in
    owner) signing=(-c user.signingkey="$subkey!" -c commit.gpgsign=true) ;;
    stranger) signing=(-c gpg.program="$work/stranger-gpg" -c user.signingkey="$strange!" -c commit.gpgsign=true) ;;
  esac
  git -c user.name=fixture -c user.email=owner@fixture.invalid "${signing[@]}" commit -q --allow-empty -m fixture
  git rev-parse HEAD
}
printf '#!/usr/bin/env bash\nGNUPGHOME=%q exec gpg "$@"\n' "$stranger" >"$work/stranger-gpg"
chmod +x "$work/stranger-gpg"

git init -q "$work/repository"
cd "$work/repository"
signed=$(commit owner)
unsigned=$(commit none)
after_empty=$(commit owner)
git branch passing "$after_empty"
commit none public/cv.pdf >/dev/null
after_pdf=$(commit owner)
commit none README.md >/dev/null
after_other=$(commit owner)
past_previous=$(commit owner)
commit none public/cv.pdf README.md >/dev/null
after_pdf_and_other=$(commit owner)
commit stranger README.md >/dev/null
after_foreign=$(commit owner)
rm public/cv.pdf
ln -s ../README.md public/cv.pdf
git add public/cv.pdf
git -c user.name=fixture -c user.email=owner@fixture.invalid -c commit.gpgsign=false commit -q -m fixture
after_pdf_symlink=$(commit owner)
git switch -q --orphan unsigned-root
commit none README.md >/dev/null
after_unsigned_root=$(commit owner)
git clone -q --depth 1 --branch passing --no-local "file://$work/repository" "$work/shallow"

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
expect 0 "an unsigned empty commit behind the head" "$work/owner.asc" "$subkey" "$after_empty"
expect 1 "no path exemption: an unsigned commit changing only public/cv.pdf behind the head" "$work/owner.asc" "$subkey" "$after_pdf"
expect 1 "an unsigned commit changing README.md behind the head" "$work/owner.asc" "$subkey" "$after_other"
expect 0 "an unsigned commit behind the previous owner-signed commit" "$work/owner.asc" "$subkey" "$past_previous"
expect 1 "no path exemption: an unsigned commit changing public/cv.pdf and README.md" "$work/owner.asc" "$subkey" "$after_pdf_and_other"
expect 1 "another key's commit behind the head" "$work/owner.asc" "$subkey" "$after_foreign"
expect 1 "no path exemption: an unsigned commit turning public/cv.pdf into a symlink" "$work/owner.asc" "$subkey" "$after_pdf_symlink"
expect 1 "an unsigned root commit" "$work/owner.asc" "$subkey" "$after_unsigned_root"
cd "$work/shallow"
expect 1 "a shallow clone" "$work/owner.asc" "$subkey" "$after_empty"
if ((failures > 0)); then exit 1; fi
echo "owner-signed head: 16 cases passed"
