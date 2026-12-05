set shell := ["bash", "-uc"]

export PATH := `mise bin-paths 2>/dev/null | tr '\n' ':'` + env('PATH')

check_gates := "bun spelling renovate semgrep"
quality_gates := "bun mobile-layout spelling renovate semgrep osv secrets-history"
exhaustive_gates := "bun mobile-layout spelling renovate semgrep osv secrets-history bun-e2e pqc"

_default:
    @just --list

# The pre-push loop: offline, deterministic, and everything in it can fail.
check: (_all check_gates)

# The merge gate: adds the history scan and the dependency scan.
quality: (_all quality_gates)

# quality + the end-to-end browser suite. Not a merge gate.
exhaustive: (_all exhaustive_gates)

# No runner here continues past a failing gate and reports every failure together.
_all +gates:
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

# package.json: prettier, eslint, tsc, markdownlint, cspell, ec, taplo, knip, vitest, stylelint, html-validate, check-pinned-deps.
bun:
    bun run check

# typos.toml is this repo's own config; cspell is a separate wider check inside `bun`.
spelling:
    typos

# Validates renovate.json's schema only; no gate checks managerFilePatterns against tracked files.
renovate:
    renovate-config-validator --strict --no-global renovate.json

semgrep:
    #!/usr/bin/env bash
    set -uo pipefail
    mapfile -t configs < <(git ls-files '.semgrep*.yml')
    if ((${#configs[@]} == 0)); then
        printf 'semgrep matched no .semgrep*.yml config.\n' >&2
        exit 1
    fi
    args=()
    for config in "${configs[@]}"; do
        args+=(--config "$config")
    done
    semgrep scan "${args[@]}" --error --quiet --metrics=off .

osv:
    osv-scanner scan source --config=osv-scanner.toml --lockfile=bun.lock --lockfile=tools/pqc-openpgp/Cargo.lock

# Real RFC 9980 keys and both independent verifiers (rsopv, sqop): needs `nix develop`.
pqc:
    #!/usr/bin/env bash
    set -euo pipefail
    cargo test --locked --manifest-path tools/pqc-openpgp/Cargo.toml
    PQC_INTEGRATION=1 bunx vitest run --project pqc-integration

pqc_volume := "/Volumes/fiona-pqc"
pqc_bundle := "~/fiona-pqc.sparsebundle"

# Mount the encrypted key volume at /Volumes/fiona-pqc.
pqc-volume-attach:
    diskutil image attach {{pqc_bundle}}

# Unmount the encrypted key volume.
pqc-volume-eject:
    diskutil eject {{pqc_volume}}

# After each canary renewal or post change: re-sign the changed artifacts with both post-quantum keys.
pqc-resign artifact="" composite="composite" hash="hash-based":
    #!/usr/bin/env bash
    set -euo pipefail
    commands="$(mktemp)"
    trap 'rm -f "$commands"' EXIT
    bun run --silent pqc resign {{ if artifact == "" { "" } else { "--artifact " + artifact } }} --composite-key {{pqc_volume}}/{{composite}}.key --hash-key {{pqc_volume}}/{{hash}}.key > "$commands"
    if [[ ! -s "$commands" ]]; then
        echo "pqc resign printed no signing commands; nothing was signed" >&2
        exit 1
    fi
    bash -euo pipefail "$commands"

# Stage a policy epoch (activation, rotation, renewal) and save its signing commands beside the staging directory.
pqc-plan epoch issued=`bun -e 'console.log(new Date().toISOString().slice(0, 16) + ":00Z")'` expires=`bun -e 'console.log(new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 16) + ":00Z")'` composite="composite" hash="hash-based" outgoing_composite="" outgoing_hash="":
    #!/usr/bin/env bash
    set -euo pipefail
    accepted={{pqc_volume}}/staging-{{epoch}}.commands
    if [[ -e "$accepted" ]]; then
        echo "$accepted already holds a plan; sign it with just pqc-sign {{epoch}}, or plan a new epoch" >&2
        exit 1
    fi
    pending="$(mktemp {{pqc_volume}}/.staging-{{epoch}}.commands.XXXXXX)"
    trap 'rm -f "$pending"' EXIT
    bun run --silent pqc ceremony plan --staging {{pqc_volume}}/staging-{{epoch}} --composite-cert {{pqc_volume}}/{{composite}}.asc --hash-cert {{pqc_volume}}/{{hash}}.asc --composite-key {{pqc_volume}}/{{composite}}.key --hash-key {{pqc_volume}}/{{hash}}.key {{ if outgoing_composite == "" { "" } else { "--outgoing-composite-key " + pqc_volume + "/" + outgoing_composite + ".key" } }} {{ if outgoing_hash == "" { "" } else { "--outgoing-hash-key " + pqc_volume + "/" + outgoing_hash + ".key" } }} --issued {{issued}} --expires {{expires}} > "$pending"
    if [[ ! -s "$pending" ]]; then
        echo "the planner printed no signing commands; nothing was saved" >&2
        exit 1
    fi
    ln "$pending" "$accepted"
    cat "$accepted"

# Sign a staged epoch: run the saved signing commands in order, stopping at the first failure.
pqc-sign epoch:
    #!/usr/bin/env bash
    set -euo pipefail
    script={{pqc_volume}}/staging-{{epoch}}.commands
    if [[ ! -s "$script" ]]; then
        echo "$script is missing or empty; run just pqc-plan {{epoch}} first" >&2
        exit 1
    fi
    bash -euo pipefail "$script"

# Verify a staged epoch as if it were published.
pqc-verify epoch:
    bun run pqc ceremony verify --staging {{pqc_volume}}/staging-{{epoch}}

# Promote a staged epoch into public/crypto and pin it.
pqc-finalize epoch:
    bun run pqc ceremony finalize --staging {{pqc_volume}}/staging-{{epoch}}

# Cost scales with history, not the tree, hence `quality` not `check`.
secrets-history:
    gitleaks git . \
        --gitleaks-ignore-path /dev/null \
        --ignore-gitleaks-allow \
        --log-opts=--all \
        --redact \
        --no-banner \
        --exit-code 1

# AGENTS.md §3 layout rules on every page in out/ at 320 px; build first.
mobile-layout:
    bunx playwright test e2e/mobile-layout.spec.ts --project=chromium-mobile

# playwright exits non-zero on zero spec files, so no target guard is needed.
bun-e2e:
    bun run test:e2e

cloudflare-build:
    bun run build:cloudflare

cloudflare-deploy:
    bun run deploy

actions_gates := "actions-target actions-lint actions-pin actions-audit actions-events actions-check-selftest"

actions-check: (_all actions_gates)

actions-target:
    test -n "$(git ls-files '.github/workflows/*.yml' '.github/workflows/*.yaml')"

actions-lint:
    test -n "$(git ls-files '.github/workflows/*.yml' '.github/workflows/*.yaml')"
    actionlint $(git ls-files '.github/workflows/*.yml' '.github/workflows/*.yaml')

# Offline: a full 40-character SHA and a matching version comment, no API call.
actions-pin:
    test -n "$(git ls-files '.github/workflows/*.yml' '.github/workflows/*.yaml')"
    pinact run --no-api --fix=false $(git ls-files '.github/workflows/*.yml' '.github/workflows/*.yaml')

# Needs network: verifies every version comment against its real GitHub tag.
actions-pin-verify:
    test -n "$(git ls-files '.github/workflows/*.yml' '.github/workflows/*.yaml')"
    pinact run --verify-comment --fix=false $(git ls-files '.github/workflows/*.yml' '.github/workflows/*.yaml')

# Pedantic persona also catches a broad workflow permission the default misses.
actions-audit:
    test -n "$(git ls-files '.github/workflows/*.yml' '.github/workflows/*.yaml')"
    zizmor --offline --persona=pedantic $(git ls-files '.github/workflows/*.yml' '.github/workflows/*.yaml')

# -n validates structure only: it never pulls the image or runs a step.
actions-events:
    test -n "$(git ls-files '.github/workflows/*.yml' '.github/workflows/*.yaml')"
    act pull_request -n --eventpath .github/events/pull_request.json -W .github/workflows -P ubuntu-24.04=catthehacker/ubuntu:act-24.04 --quiet
    act push -n --eventpath .github/events/push.json -W .github/workflows -P ubuntu-24.04=catthehacker/ubuntu:act-24.04 --quiet
    act merge_group -n --eventpath .github/events/merge_group.json -W .github/workflows -P ubuntu-24.04=catthehacker/ubuntu:act-24.04 --quiet
    act workflow_dispatch -n --eventpath .github/events/workflow_dispatch.json -W .github/workflows -P ubuntu-24.04=catthehacker/ubuntu:act-24.04 --quiet

# No check here stops at its own failure: proves actionlint, pinact and zizmor each catch their violation.
actions-check-selftest:
    #!/usr/bin/env bash
    set -uo pipefail
    fixtures=.github/events/fixtures
    fail=0
    actionlint "$fixtures/good.yml" || { printf 'actionlint rejected the clean fixture\n' >&2; fail=1; }
    pinact run --no-api --fix=false "$fixtures/good.yml" || { printf 'pinact rejected the clean fixture\n' >&2; fail=1; }
    zizmor --offline --persona=pedantic "$fixtures/good.yml" || { printf 'zizmor rejected the clean fixture\n' >&2; fail=1; }
    # nosemgrep: justfile-comment-not-kept -- bad-false-comment.yml is not asserted here: catching a false version comment needs --verify-comment, hence network, hence actions-pin-verify.
    actionlint "$fixtures/bad-unsafe-expression.yml" >/dev/null 2>&1 && { printf 'actionlint passed an untrusted inline expression\n' >&2; fail=1; }
    pinact run --no-api --fix=false "$fixtures/bad-unpinned.yml" >/dev/null 2>&1 && { printf 'pinact passed an unpinned action\n' >&2; fail=1; }
    zizmor --offline --persona=pedantic "$fixtures/bad-excess-permission.yml" >/dev/null 2>&1 && { printf 'zizmor passed a broad permission\n' >&2; fail=1; }
    exit $fail
