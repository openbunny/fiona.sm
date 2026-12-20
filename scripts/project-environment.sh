# shellcheck shell=bash
umask 077
scratch=$(mktemp -d)
trap 'rm -rf -- "$scratch"' EXIT
credential=
if [[ "${1:-}" == --ci-* ]]; then
  case "$1" in
    --ci-renovate) credential=RENOVATE_TOKEN ;;
    --ci-deploy) credential=CLOUDFLARE_API_TOKEN ;;
    --ci-admit) credential=GH_TOKEN ;;
    --ci-pin-review) credential=GITHUB_TOKEN ;;
    *) echo "Unknown CI command profile $1." >&2; exit 2 ;;
  esac
  [[ "${GITHUB_ACTIONS:-}" == true ]] || { echo "CI credentials require a workflow run." >&2; exit 2; }
  shift
fi
while IFS= read -r name; do
  case "$name" in
    PATH|TMPDIR|TERM|LANG|LC_ALL|HOME|PWD|AGENT|CLAUDECODE|CODEX_THREAD_ID|PI_CODING_AGENT|CI|GITHUB_ACTIONS|GIT_INDEX_FILE|GIT_DIR|GIT_WORK_TREE|GIT_COMMON_DIR|GITHUB_SHA|GITHUB_SERVER_URL|GITHUB_REPOSITORY|RUNNER_TEMP|COMMIT_DATE|COMMIT_SHA|PQC_INTEGRATION|FIONA_GNUPG|FIONA_PINENTRY|FIONA_CARGO_VENDOR|PLAYWRIGHT_BROWSERS_PATH|SSL_CERT_FILE|GIT_SSH|GIT_SSH_COMMAND|PKG_CONFIG_PATH|OPENSSL_NO_VENDOR|LIBCLANG_PATH|BINDGEN_EXTRA_CLANG_ARGS|NIX_CFLAGS_COMPILE|NIX_LDFLAGS|NIX_CC|SDKROOT|MACOSX_DEPLOYMENT_TARGET|"$credential") ;;
    NIX_CC_WRAPPER_TARGET_HOST_*|NIX_BINTOOLS_WRAPPER_TARGET_HOST_*|NIX_PKG_CONFIG_WRAPPER_TARGET_HOST_*) ;;
    *) export -n "${name?}" ;;
  esac
done < <(compgen -e)
if [[ "$credential" == RENOVATE_TOKEN ]]; then
  export RENOVATE_PLATFORM=github RENOVATE_REPOSITORIES="$GITHUB_REPOSITORY"
  export RENOVATE_ONBOARDING=false RENOVATE_REQUIRE_CONFIG=required RENOVATE_BINARY_SOURCE=global
fi
export BUN_INSTALL_CACHE_DIR="$scratch/bun-cache" FIONA_NIX_RUNNER=1
export NEXT_TELEMETRY_DISABLED=1 WRANGLER_SEND_METRICS=false DO_NOT_TRACK=1 CLOUDFLARE_CF_FETCH_ENABLED=false
mkdir -m 700 -- "$scratch/home"
if [[ -v FIONA_CARGO_VENDOR ]]; then
  export CARGO_HOME="$scratch/cargo" CARGO_NET_OFFLINE=true
  mkdir -m 700 -- "$CARGO_HOME"
  printf '[source.crates-io]\nreplace-with = "vendored"\n[source.vendored]\ndirectory = "%s"\n' "$FIONA_CARGO_VENDOR" > "$CARGO_HOME/config.toml"
fi
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
use_gnupg=0
if [[ "${1:-}" == --owner-home ]]; then
  : "${FIONA_GNUPG:?owner ceremonies require the development runner}"
  : "${FIONA_PINENTRY:?owner ceremonies require the development runner}"
  for marker in AGENT CLAUDECODE CODEX_THREAD_ID PI_CODING_AGENT; do
    if [[ -n "${!marker:-}" ]]; then
      echo "A hardware ceremony requires an owner session." >&2
      exit 2
    fi
  done
  shift
  : "${1:?supply a new absolute directory outside the checkout}"
  if [[ "$1" != /* || -e "$1" || -L "$1" ]]; then
    echo "The owner session needs a new, absolute GnuPG home." >&2
    exit 2
  fi
  parent=$(realpath -e -- "$(dirname -- "$1")")
  checkout=$(git rev-parse --show-toplevel 2>/dev/null || pwd -P)
  case "$parent/" in
    "$(realpath -- "$checkout")/"*|/nix/store/*) echo "Choose a directory outside the checkout and store." >&2; exit 2 ;;
  esac
  GNUPGHOME="$parent/$(basename -- "$1")"
  export GNUPGHOME
  shift
  mkdir -m 700 -- "$GNUPGHOME"
  printf 'pinentry-program %s\n' "$FIONA_PINENTRY" > "$GNUPGHOME/gpg-agent.conf"
  use_gnupg=1
elif [[ -v FIONA_GNUPG ]]; then
  export GNUPGHOME="$scratch/gnupg"
  mkdir -m 700 -- "$GNUPGHOME"
  printf '%s\n' disable-scdaemon > "$GNUPGHOME/gpg-agent.conf"
  use_gnupg=1
fi
if [[ "$use_gnupg" == 1 ]]; then
  command -v gpgconf >/dev/null
  trap 'gpgconf --homedir "$GNUPGHOME" --kill all; rm -rf -- "$scratch"' EXIT
  printf '%s\n' no-auto-key-retrieve 'auto-key-locate clear' > "$GNUPGHOME/gpg.conf"
else
  trap 'rm -rf -- "$scratch"' EXIT
fi
unset use_gnupg
if [[ "${1:-}" == --preflight ]]; then
  binaries=(bash git gpg gpg-agent gpgconf curl grep sha256sum timeout bun node pqc-openpgp rsopv sqop)
  if [[ -v FIONA_PINENTRY ]]; then
    binaries+=(ssh ykman openssl jq dig python3 rustc cargo just expect)
    test -x "$FIONA_PINENTRY"
    openssl version
    ssh -V
    rustc --version
  fi
  for binary in "${binaries[@]}"; do
    resolved=$(command -v "$binary")
    [[ "$resolved" == /nix/store/*/bin/* ]] || exit 1
    printf '%s %s\n' "$binary" "$resolved"
  done
  gpg --version
  git --version
  bun --version
  rsopv version --extended
  sqop version --extended
  exit
fi
if [[ $# == 0 ]]; then
  env HOME="$scratch/home" bash --noprofile --norc
else
  env HOME="$scratch/home" "$@"
fi
