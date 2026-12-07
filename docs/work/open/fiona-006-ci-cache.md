# Run CI on Blacksmith with a shared Nix cache

- ID: fiona-006
- Type: task
- Priority: medium
- Status: blocked
- Assignee: owner
- Updated: 2026-12-07

## Purpose

Shorten the pipeline from push to deploy. Every job runs on Blacksmith; `e2e`,
`release` and `verify` restore one Nix store cache keyed by the flake, the
lockfile and the post-quantum tool sources; `release` builds the export once
and `deploy` and `verify` unpack it by its SHA-256. The design and its owner
decisions are in [deployment](../../deployment.md).

## Acceptance

- [x] `ci.yml` runs `check`, `e2e` and `release` in parallel, `release` after `signature`, with `admit` needing all three.
- [x] `deploy` and `verify` unpack the export only when its SHA-256 matches `release`'s output.
- [x] The offline workflow gates pass: actionlint, pinact, zizmor and semgrep.
- [ ] The owner enables Blacksmith's branch-protected caches for the repository.
- [ ] A hosted run on `main` saves the cache, and a second run restores it.
- [ ] A partial rerun of a failed `deploy` downloads the artifact from the same attempt or fails.

## Current position

Commit `9409abdcf407` carries the change. Deferred by the owner on 7 December 2026
until the branch-protected cache setting is enabled. `just
actions-events` needs Docker, which the owner's Mac lacks, so the event
simulation has not run; the hosted run is the first execution on Blacksmith.
