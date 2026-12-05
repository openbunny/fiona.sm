# Reduce CI setup time

- ID: fiona-004
- Type: task
- Priority: high
- Status: blocked
- Assignee: owner
- Updated: 2026-12-05

## Purpose

Reduce time spent preparing CI jobs and publish the key-transition article and updated CV.

## Dependencies

Hosted cold and warm runs are the remaining evidence.

## Acceptance

- [x] Source checks avoid native verifier builds. The browser job reuses matching verifier outputs.
- [x] Admission rejects stale commits without starting the development shell.
- [x] The production runner builds and verifies the signed export independently.
- [ ] Compare cold and warm hosted job durations.
- [ ] Verify the new main commit, article, signed manifest and CV on the deployed origin.

## Current position

The workflows call runners the flake now builds. `check` caches `quality-runner`. `e2e` caches `browser-runner` and `release-runner`. `deploy` builds `release-runner` without restoring that cache. Compare the first main-push cache save with a later run that restores it, then verify the live article, manifest and CV.

## Evidence

On hosted commit `76bc649`, the check job prepared Nix for 12 minutes before Bun installed 957 packages in 3.09 seconds. The manifest round trip took 6.625 seconds against its five-second test timeout. The revised test generates the manifest once, checks its entries and independently verifies its signature and article hashes within a test-specific 20-second budget.

On this Mac, `quality-runner`, `policy-runner`, `renovate-runner` and `bun` build. The quality and policy closures do not reference GnuPG or `pqc-openpgp`. The Linux `browser-runner` and `release-runner` derivations do. `nix run .#quality-runner -- true` and `nix run .#bun -- --version` (1.4.5) succeed. A parent `FIONA_GNUPG` does not enable GnuPG in `quality-runner`. `actionlint`, offline `pinact` and pedantic `zizmor` pass on the four workflows.

## Verification

Pending: hosted cold and warm durations, and the deployed article, manifest and CV. The admission script was not executed on the Ubuntu runner image.
