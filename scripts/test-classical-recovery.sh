#!/usr/bin/env bash
set -euo pipefail
umask 077
unset SSH_AUTH_SOCK GPG_AGENT_INFO
work=$(mktemp -d)
original="$work/source"
restored="$work/restored"
cleanup() {
  for directory in "$original" "$restored"; do
    if [[ -d "$directory" ]]; then gpgconf --homedir "$directory" --kill all; fi
  done
  rm -rf -- "$work"
}
trap cleanup EXIT
for directory in "$original" "$restored"; do
  mkdir -m 700 -- "$directory"
  printf '%s\n' disable-scdaemon > "$directory/gpg-agent.conf"
  printf '%s\n' no-auto-key-retrieve 'auto-key-locate clear' > "$directory/gpg.conf"
done
password=$(openssl rand -hex 32)
fixture_gpg() {
  gpg --homedir "$GNUPGHOME" --batch --pinentry-mode loopback --passphrase-fd 3 "$@" 3<<<"$password"
}
printf 'disposable classical recovery fixture\n' > "$work/message"
for curve in nistp521 nistp384; do
  export GNUPGHOME="$original"
  algorithm=SHA512
  hash_id=10
  if [[ "$curve" == nistp384 ]]; then
    algorithm=SHA384
    hash_id=9
  fi
  uid="TEST-ONLY $curve <recovery-$curve@invalid>"
  fixture_gpg --cert-digest-algo "$algorithm" --quick-generate-key "$uid" "$curve" cert 1d
  primary=$(fixture_gpg --with-colons --list-keys "$uid" | awk -F: '$1=="fpr" {print $10}')
  [[ "$primary" =~ ^([A-F0-9]{40}|[A-F0-9]{64})$ ]]
  for ((i=0; i<2; i++)); do
    fixture_gpg --cert-digest-algo "$algorithm" --quick-add-key "$primary" "$curve" sign 1d
  done
  mapfile -t authorized < <(fixture_gpg --with-colons --with-subkey-fingerprint --list-keys "$primary" | awk -F: '$1=="fpr" {print $10}')
  [[ "${#authorized[@]}" == 3 && "${authorized[0]}" == "$primary" ]]
  fixture_gpg --with-colons --list-keys "$primary" |
    awk -F: -v curve="$curve" '($1=="pub" || $1=="sub") && $17==curve { matched++ } END { exit matched!=3 }'
  fixture_gpg --export "$primary" > "$work/$curve.cert"
  pqc-openpgp inspect "$work/$curve.cert" | jq -e '.version == 4 and (.keys | length == 3)' > /dev/null
  fixture_gpg --export-options backup --export-secret-keys "$primary" > "$work/$curve.backup"
  export GNUPGHOME="$restored"
  fixture_gpg --import-options restore --import "$work/$curve.backup"
  fixture_gpg --export "$primary" | cmp - "$work/$curve.cert"
  gpgconf --homedir "$GNUPGHOME" --kill gpg-agent
  if gpg --homedir "$GNUPGHOME" --batch --pinentry-mode loopback --passphrase-fd 3 \
    --local-user "${authorized[1]}!" --output "$work/$curve.wrong" --detach-sign "$work/message" \
    3<<<"wrong fixture password"; then
    echo "Restored signing key accepted an incorrect password." >&2
    exit 1
  fi
  for signer in "${authorized[@]:1}"; do
    signature="$work/$signer.sig"
    fixture_gpg --local-user "$signer!" --digest-algo "$algorithm" --output "$signature" --detach-sign "$work/message"
    fixture_gpg --status-fd 1 --verify "$signature" "$work/message" |
      awk -v expected="$signer" -v hash="$hash_id" -v primary="$primary" '
        $1=="[GNUPG:]" && $2=="VALIDSIG" && $3==expected && $9==19 && $10==hash && $12==primary { verified++ }
        END { exit verified != 1 }
      '
  done
  printf '%s %s verified on restored daily and spare subkeys\n' "$curve" "$algorithm"
done
