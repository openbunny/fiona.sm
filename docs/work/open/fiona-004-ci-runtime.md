# Reduce CI setup time

- ID: fiona-004
- Type: task
- Priority: high
- Status: in_progress
- Assignee: owner
- Updated: 2026-12-06

## Purpose

Reduce time spent preparing CI jobs and publish the key-transition article and updated CV.

## Dependencies

The warm e2e restore of the runner saved by `ca587df` is the remaining evidence.

## Acceptance

- [x] Source checks avoid native verifier builds. The browser job reuses matching verifier outputs.
- [x] Admission rejects stale commits without starting the development shell.
- [x] The production runner builds and verifies the signed export independently.
- [ ] Compare cold and warm hosted job durations.
- [x] Verify the new main commit, article, signed manifest and CV on the deployed origin.

## Current position

`ca587df` is deployed. `check` restored `quality-runner`. `e2e` missed its cache, built `browser-runner` and `release-runner`, and saved them. `deploy` built `release-runner` again without that cache. The origin serves that commit, the key-transition article, the signed manifest, and the CV. The next run that leaves those derivations unchanged restores the e2e cache.

## Evidence

On hosted commit `76bc649`, the check job prepared Nix for 12 minutes before Bun installed 957 packages in 3.09 seconds. The manifest round trip took 6.625 seconds against its five-second test timeout. The revised test generates the manifest once, checks its entries and independently verifies its signature and article hashes within a test-specific 20-second budget.

On `7374e90`, `check` missed the `quality-runner` cache, built that runner in 8 seconds, and saved it. The source checks then failed. On `ca587df`, `check` restored the same runner in 103 seconds and the build step did not run. `just ci-quality` took 2 minutes 11 seconds. The job took 4 minutes 24 seconds.

On `ca587df`, `e2e` missed its cache. Building `browser-runner` and `release-runner` took 7 minutes 2 seconds, and saving them took 17 seconds. The agent preflight took 52 seconds because `flake.nix` had changed. Fixtures took 1 minute 5 seconds, the signed export 11 seconds, and Playwright 32 seconds. The job took 10 minutes 25 seconds. An earlier restore of the previous runner, on `fb119a4`, finished in 17 seconds and then failed because that runner had no `jq`. `admit` passed in 5 seconds. `deploy` built `release-runner` in 6 minutes 54 seconds and its release and CV checks passed. The job took 7 minutes 28 seconds.

On this Mac, `quality-runner`, `policy-runner`, `renovate-runner` and `bun` build. The quality and policy closures do not reference GnuPG or `pqc-openpgp`. The Linux `browser-runner` and `release-runner` derivations do. `nix run .#quality-runner -- true` and `nix run .#bun -- --version` (1.4.5) succeed. A parent `FIONA_GNUPG` does not enable GnuPG in `quality-runner`. `actionlint`, offline `pinact` and pedantic `zizmor` pass on the four workflows.

## Verification

`https://fiona.sm/` serves build `ca587df`. `/blog/what-a-key-transition-preserves` and `/posts/what-a-key-transition-preserves.txt` return 200. The text's SHA-256 is `adf6f53b31dca26212827625096c6f461fe6ee46a6a2136210c2a4796294d707`, and `/posts.asc` is a clearsigned manifest containing that digest for the slug. `/cv.pdf` is `application/pdf` inline and matches `public/cv.pdf` (`68191d6a2764dc5385102b791cfba5abb84591b47a6b59a8ec18f5304594d5c9`). `/cv` is the HTML viewer. Pending: the warm restore of the e2e cache saved by `ca587df`.
