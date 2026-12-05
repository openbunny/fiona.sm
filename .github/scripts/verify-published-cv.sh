#!/usr/bin/env bash
set -euo pipefail
expected="$(sha256sum public/cv.pdf | cut -d ' ' -f1)"
verified=false
for attempt in $(seq 1 36); do
  if curl -fsS --max-time 20 -H 'Cache-Control: no-cache' -D "$RUNNER_TEMP/direct.headers" -o "$RUNNER_TEMP/direct.pdf" "https://fiona.sm/cv.pdf?commit=$GITHUB_SHA&attempt=$attempt" &&
    grep -Eiq '^content-type:[[:space:]]*application/pdf' "$RUNNER_TEMP/direct.headers" &&
    grep -Eiq '^content-disposition:[[:space:]]*inline' "$RUNNER_TEMP/direct.headers" &&
    [[ "$(sha256sum "$RUNNER_TEMP/direct.pdf" | cut -d ' ' -f1)" == "$expected" ]]; then
    verified=true
    break
  fi
  sleep 10
done
if [[ "$verified" != true ]]; then
  echo "Production PDF is not available inline with the expected SHA-256" >&2
  exit 1
fi
for path in /cv /resume /CV; do
  status="$(curl -sS --max-time 20 -D "$RUNNER_TEMP/route.headers" -o "$RUNNER_TEMP/route.body" -w '%{http_code}' "https://fiona.sm$path")"
  if [[ "$status" == 403 ]] &&
    grep -Eiq '^cf-mitigated:[[:space:]]*challenge' "$RUNNER_TEMP/route.headers"; then
    echo "::warning::Cloudflare WAF challenged the GitHub runner on $path; route behavior must be checked from an ordinary browser"
    continue
  fi
  if [[ "$path" == /cv ]]; then
    if [[ "$status" != 200 ]] ||
      ! grep -Eiq '^content-type:[[:space:]]*text/html' "$RUNNER_TEMP/route.headers" ||
      ! grep -q 'curriculum vitae' "$RUNNER_TEMP/route.body"; then
      echo "Unexpected HTML viewer response from /cv: HTTP $status" >&2
      exit 1
    fi
  elif [[ "$status" != 308 ]] ||
    ! grep -Eiq '^location:[[:space:]]*(https://fiona\.sm)?/cv[[:space:]]*$' "$RUNNER_TEMP/route.headers"; then
    echo "Unexpected redirect from $path: HTTP $status" >&2
    exit 1
  fi
done
