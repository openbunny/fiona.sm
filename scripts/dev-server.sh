#!/usr/bin/env bash
set -euo pipefail
umask 077
certificates=$(mktemp -d)
trap 'rm -rf -- "$certificates"' EXIT
openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:secp384r1 -sha384 \
  -noenc -days 1 -subj /CN=localhost \
  -addext 'subjectAltName=DNS:localhost,IP:127.0.0.1,IP:::1' \
  -keyout "$certificates/key.pem" -out "$certificates/cert.pem"
bun x --no-install next dev --experimental-https \
  --experimental-https-key "$certificates/key.pem" \
  --experimental-https-cert "$certificates/cert.pem" "$@"
