set shell := ["bash", "-uc"]
set lazy

check_gates := "check-bun check-spelling check-renovate check-semgrep check-shell check-dns check-typst-format check-just-format lint-nix"
check_ci_gates := check_gates + " scan-osv scan-secrets"
check_merge_gates := "check-ci check-mobile-layout"
check_all_gates := check_merge_gates + " test-e2e test-pqc"

_list:
    @just --list

# The pre-push loop: offline, deterministic, side by side (none reads what `check-bun` builds).
check: (_run-concurrent check_gates)

# The merge gate: check-ci, then check-mobile-layout on the export `check-bun` built.
check-merge: (_run-sequential check_merge_gates)

# check plus the history and dependency scans, side by side; CI's e2e job runs check-mobile-layout.
check-ci: (_run-concurrent check_ci_gates)

# check-merge + the end-to-end browser suite. Not a merge gate.
check-all: (_run-sequential check_all_gates)

# Every gate runs in turn past any failure; the recipe fails if one did.
_run-sequential +gates:
    #!/usr/bin/env bash
    set -uo pipefail
    failed=""
    for gate in {{ gates }}; do
        printf '\n\033[1m━━━ just %s\033[0m\n' "$gate"
        just "$gate" || failed="$failed $gate"
    done
    if [ -n "$failed" ]; then
        printf '\n\033[1;31mFAILED:\033[0m%s\n' "$failed" >&2
        exit 1
    fi
    printf '\n\033[1;32mall gates passed:\033[0m %s\n' "{{ gates }}"

# Every gate runs to completion; output is grouped per gate and any failure fails the recipe.
_run-concurrent +gates:
    #!/usr/bin/env bash
    set -uo pipefail
    commands=()
    for gate in {{ gates }}; do commands+=("just $gate"); done
    bun x --no-install concurrently --group --names "$(tr ' ' ',' <<<"{{ gates }}")" "${commands[@]}"

check-bun:
    bun run check

# typos.toml is this repo's own config; cspell is a separate wider check inside `check-bun`.
check-spelling:
    typos

# Validates renovate.json's schema only; no gate checks managerFilePatterns against tracked files.
check-renovate:
    renovate-config-validator --strict --no-global renovate.json

check-semgrep:
    #!/usr/bin/env bash
    set -uo pipefail
    mapfile -t configs < <(git ls-files '.semgrep*.yml')
    if ((${#configs[@]} == 0)); then
        printf 'check-semgrep matched no .semgrep*.yml config.\n' >&2
        exit 1
    fi
    args=()
    for config in "${configs[@]}"; do
        args+=(--config "$config")
    done
    semgrep scan "${args[@]}" --error --quiet --metrics=off .

# Lint every tracked shell script and hook; a sourced file names its shell.
check-shell:
    #!/usr/bin/env bash
    set -uo pipefail
    mapfile -t files < <(git ls-files '*.sh' '.githooks/*')
    if ((${#files[@]} == 0)); then
        printf 'check-shell matched no tracked shell script.\n' >&2
        exit 1
    fi
    shellcheck "${files[@]}"
    bash scripts/test-shell-gate.sh

check-typst-format:
    #!/usr/bin/env bash
    set -uo pipefail
    mapfile -t files < <(git ls-files '*.typ')
    if ((${#files[@]} == 0)); then
        printf 'check-typst-format matched no tracked .typ file.\n' >&2
        exit 1
    fi
    typstyle --diff "${files[@]}"

check-just-format:
    just --fmt --check

lint-nix:
    #!/usr/bin/env bash
    set -uo pipefail
    mapfile -t files < <(git ls-files '*.nix')
    if ((${#files[@]} == 0)); then
        printf 'lint-nix matched no tracked .nix file.\n' >&2
        exit 1
    fi
    status=0
    nixfmt --check "${files[@]}" || status=1
    deadnix --fail "${files[@]}" || status=1
    for file in "${files[@]}"; do statix check "$file" || status=1; done
    exit "$status"

# dnsconfig.js offline; the owner runs `dnscontrol preview` and `push` with their token.
check-dns:
    dnscontrol check

scan-osv:
    osv-scanner scan source --config=osv-scanner.toml --lockfile=bun.lock --lockfile=tools/pqc-openpgp/Cargo.lock

# Real RFC 9980 keys and both independent verifiers (rsopv, sqop): needs `nix develop`.
test-pqc:
    #!/usr/bin/env bash
    set -euo pipefail
    cargo fmt --manifest-path tools/pqc-openpgp/Cargo.toml -- --check
    cargo clippy --manifest-path tools/pqc-openpgp/Cargo.toml --all-targets --locked --offline -- -D warnings
    cargo test --offline --locked --manifest-path tools/pqc-openpgp/Cargo.toml
    just test-pqc-fixtures

test-pqc-fixtures:
    bash scripts/test-classical-recovery.sh
    bash scripts/test-owner-signed-head.sh
    PQC_INTEGRATION=1 bun x --no-install vitest run --project pqc-integration

pqc_volume := "/Volumes/fiona-pqc"
# After each canary renewal or post change: re-sign the changed artifacts with both post-quantum keys.
resign-pqc $artifact="" $composite="composite" $hash="hash-based":
    #!/usr/bin/env bash
    set -euo pipefail
    umask 077
    commands="$(mktemp)"
    trap 'rm -f "$commands"' EXIT
    args=()
    if [[ -n "$artifact" ]]; then args+=(--artifact "$artifact"); fi
    bun run --silent pqc resign "${args[@]}" --composite-key "{{ pqc_volume }}/$composite.key" --hash-key "{{ pqc_volume }}/$hash.key" > "$commands"
    if [[ ! -s "$commands" ]]; then
        echo "pqc resign printed no signing commands; nothing was signed" >&2
        exit 1
    fi
    bash -euo pipefail "$commands"

# Stage a policy epoch (activation, rotation, renewal) and save its signing commands beside the staging directory.
plan-pqc $epoch $issued=`bun -e 'console.log(new Date().toISOString().slice(0, 16) + ":00Z")'` $expires=`bun -e 'console.log(new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 16) + ":00Z")'` $composite="composite" $hash="hash-based" $outgoing_composite="" $outgoing_hash="":
    #!/usr/bin/env bash
    set -euo pipefail
    umask 077
    [[ "$epoch" =~ ^[0-9]+$ ]] || { echo "Expected a numeric epoch." >&2; exit 2; }
    base="{{ pqc_volume }}/staging-$epoch"
    accepted="$base.commands"
    if [[ -e "$accepted" || -L "$accepted" ]]; then
        echo "$accepted already holds a plan; review it before signing" >&2
        exit 1
    fi
    pending="$(mktemp "{{ pqc_volume }}/.staging-$epoch.commands.XXXXXX")"
    trap 'rm -f -- "$pending"' EXIT
    args=()
    if [[ -n "$outgoing_composite" ]]; then args+=(--outgoing-composite-key "{{ pqc_volume }}/$outgoing_composite.key"); fi
    if [[ -n "$outgoing_hash" ]]; then args+=(--outgoing-hash-key "{{ pqc_volume }}/$outgoing_hash.key"); fi
    bun run --silent pqc ceremony plan --staging "$base" --composite-cert "{{ pqc_volume }}/$composite.asc" --hash-cert "{{ pqc_volume }}/$hash.asc" --composite-key "{{ pqc_volume }}/$composite.key" --hash-key "{{ pqc_volume }}/$hash.key" "${args[@]}" --issued "$issued" --expires "$expires" > "$pending"
    if [[ ! -s "$pending" ]]; then
        echo "the planner printed no signing commands; nothing was saved" >&2
        exit 1
    fi
    ln -T -- "$pending" "$accepted"
    cat "$accepted"

# Run the owner's reviewed signing commands from the dedicated volume.
sign-pqc $epoch:
    #!/usr/bin/env bash
    set -euo pipefail
    [[ "$epoch" =~ ^[0-9]+$ ]] || { echo "Expected a numeric epoch." >&2; exit 2; }
    script="{{ pqc_volume }}/staging-$epoch.commands"
    if [[ ! -f "$script" || -L "$script" || ! -s "$script" ]]; then
        echo "$script must be a nonempty regular file" >&2
        exit 1
    fi
    bash -euo pipefail "$script"

# Verify a staged epoch as if it were published.
verify-pqc $epoch:
    [[ "$epoch" =~ ^[0-9]+$ ]] && bun run pqc ceremony verify --staging "{{ pqc_volume }}/staging-$epoch"

# Promote a staged epoch into public/crypto and pin it.
finalize-pqc $epoch:
    [[ "$epoch" =~ ^[0-9]+$ ]] && bun run pqc ceremony finalize --staging "{{ pqc_volume }}/staging-$epoch"

# Committed and pushed history (branches, remotes, tags), not tool-private refs; in `check-ci`, as cost scales with history.
scan-secrets:
    gitleaks git . \
        --gitleaks-ignore-path /dev/null \
        --ignore-gitleaks-allow \
        '--log-opts=--branches --remotes --tags HEAD' \
        --redact \
        --no-banner \
        --exit-code 1

# AGENTS.md §3 layout rules on every page in out/ at 320 px; build first.
check-mobile-layout:
    bun x --no-install playwright test e2e/mobile-layout.spec.ts --project=chromium-mobile

# playwright exits non-zero on zero spec files, so no target guard is needed.
test-e2e:
    bun run test:e2e

build-cloudflare:
    bun run build:cloudflare

deploy-cloudflare:
    bun run deploy

build-cv:
    bun run build:cv

workflows := replace(`git ls-files '.github/workflows/*.yml' '.github/workflows/*.yaml'`, "\n", " ")
check_actions_gates := "check-actions-target lint-actions check-actions-pin audit-actions run-actions-events test-actions-check"

check-actions: (_run-sequential check_actions_gates)

check-actions-target:
    test -n "{{ workflows }}"

lint-actions:
    test -n "{{ workflows }}"
    actionlint {{ workflows }}

# Offline: a full 40-character SHA and a matching version comment, no API call.
check-actions-pin:
    test -n "{{ workflows }}"
    pinact run --no-api --fix=false {{ workflows }}

# Needs network: verifies every version comment against its real GitHub tag.
verify-actions-pin:
    test -n "{{ workflows }}"
    pinact run --verify-comment --fix=false {{ workflows }}

# Pedantic persona also catches a broad workflow permission the default misses.
audit-actions:
    test -n "{{ workflows }}"
    zizmor --offline --persona=pedantic {{ workflows }}

# -n validates structure only.
run-actions-events:
    #!/usr/bin/env bash
    set -euo pipefail
    test -n "{{ workflows }}"
    mapfile -t labels < <(sed -nE 's/^ +- (blacksmith-[a-z0-9-]+)$/\1/p' .github/actionlint.yaml)
    if ((${#labels[@]} == 0)); then
        printf '.github/actionlint.yaml lists no blacksmith runner label.\n' >&2
        exit 1
    fi
    platforms=()
    for label in "${labels[@]}"; do
        platforms+=(-P "$label=catthehacker/ubuntu:act-26.04")
    done
    for event in pull_request push merge_group workflow_dispatch; do
        act "$event" -n --eventpath ".github/events/$event.json" -W .github/workflows "${platforms[@]}" --quiet
    done

# No check here stops at its own failure: proves actionlint, pinact and zizmor each catch their violation.
test-actions-check:
    #!/usr/bin/env bash
    set -uo pipefail
    fixtures=.github/events/fixtures
    fail=0
    actionlint "$fixtures/good.yml" || { printf 'actionlint rejected the clean fixture\n' >&2; fail=1; }
    pinact run --no-api --fix=false "$fixtures/good.yml" || { printf 'pinact rejected the clean fixture\n' >&2; fail=1; }
    zizmor --offline --persona=pedantic "$fixtures/good.yml" || { printf 'zizmor rejected the clean fixture\n' >&2; fail=1; }
    # nosemgrep: justfile-comment-not-kept -- bad-false-comment.yml is not asserted here: catching a false version comment needs --verify-comment, hence network, hence verify-actions-pin.
    actionlint "$fixtures/bad-unsafe-expression.yml" >/dev/null 2>&1 && { printf 'actionlint passed an untrusted inline expression\n' >&2; fail=1; }
    pinact run --no-api --fix=false "$fixtures/bad-unpinned.yml" >/dev/null 2>&1 && { printf 'pinact passed an unpinned action\n' >&2; fail=1; }
    zizmor --offline --persona=pedantic "$fixtures/bad-excess-permission.yml" >/dev/null 2>&1 && { printf 'zizmor passed a broad permission\n' >&2; fail=1; }
    exit $fail
