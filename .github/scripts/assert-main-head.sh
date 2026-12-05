#!/usr/bin/env bash
set -euo pipefail
auth="$(printf 'x-access-token:%s' "$GH_TOKEN" | base64 | tr -d '\n')"
heads="$(
  GIT_TERMINAL_PROMPT=0 \
    GIT_CONFIG_COUNT=1 \
    GIT_CONFIG_KEY_0="http.$GITHUB_SERVER_URL/.extraheader" \
    GIT_CONFIG_VALUE_0="AUTHORIZATION: basic $auth" \
    timeout 60 git ls-remote --exit-code "$GITHUB_SERVER_URL/$GITHUB_REPOSITORY.git" refs/heads/main
)" || heads=""
if [[ "$heads" != "$GITHUB_SHA"$'\t'refs/heads/main ]]; then
  echo "::error::refusing to publish $GITHUB_SHA: main is at ${heads:-an unknown commit}" >&2
  exit 1
fi
