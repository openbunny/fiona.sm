#!/usr/bin/env bash
# Run in the project Nix environment with a pinned CA bundle.
set -euo pipefail
umask 077
unset SSLKEYLOGFILE
bundle=${SSL_CERT_FILE:?set SSL_CERT_FILE to the project CA bundle}
case "$bundle" in
  /nix/store/*) ;;
  *) echo "the CA bundle must come from the Nix store" >&2; exit 1 ;;
esac
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
args=(-connect fiona.sm:443 -servername fiona.sm -verify_hostname fiona.sm
  -verify_return_error -no-interactive -no-CApath -no-CAstore -CAfile "$bundle")
timeout 15 openssl s_client "${args[@]}" -brief </dev/null
timeout 15 openssl s_client "${args[@]}" -showcerts </dev/null |
  awk -v dir="$work" '/^-----BEGIN CERTIFICATE-----$/{p=1;n++}
    p {print > (dir "/" n ".pem")}
    /^-----END CERTIFICATE-----$/{p=0}
    END {if (!n || p) exit 1}'
: > "$work/untrusted"
for certificate in "$work"/[0-9]*.pem; do
  openssl x509 -in "$certificate" -noout -subject -issuer -dates
  openssl x509 -in "$certificate" -pubkey -noout |
    openssl pkey -pubin -text -noout | awk '/Public-Key:|ASN1 OID:|NIST CURVE:/'
  if [[ "$certificate" != "$work/1.pem" ]]; then
    cat "$certificate" >> "$work/untrusted"
  fi
done
chain=()
if [[ -s "$work/untrusted" ]]; then chain=(-untrusted "$work/untrusted"); fi
openssl verify -show_chain -purpose sslserver -verify_hostname fiona.sm \
  -no-CApath -no-CAstore -CAfile "$bundle" "${chain[@]}" "$work/1.pem"
