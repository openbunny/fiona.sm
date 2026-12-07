# Renew the canary by 26 December 2026 with every-listed custody

- ID: fiona-009
- Type: task
- Priority: high
- Status: open
- Assignee: owner
- Updated: 2026-12-07

## Purpose

Replace the statement signed on 4 December 2026 before its renew-by date,
3 January 2027. `releaseAdmits` (`lib/canary/renewal-reminder.ts`) refuses a
release once 7 or fewer UTC days remain, so the last day a deploy passes
without renewal is 26 December 2026. The renewed statement uses the custody
wording the owner chose on 6 December 2026: every key the policy lists.

## Dependencies

The two renewal-safety fixes in
[fiona-010](fiona-010-canary-hardening.md) land first (owner decision,
7 December 2026).

## Acceptance

- [x] The owner restarts the GnuPG agents with `gpgconf --kill all` so
      `gpg-agent` and `scdaemon` match `gpg` 2.5.24 (owner decision,
      7 December 2026; the running agents were 2.4.9).
- [x] The owner confirms `every-listed` custody: on 7 December 2026 the
      owner confirmed sole control of all three listed private keys.
- [x] The owner renews with `bun run canary renew --days 30 --custody every-listed`
      and re-signs the post-quantum signatures by
      `docs/security/PQC_CEREMONY.md`.
- [ ] The release build passes and the deployed `/canary.asc` verifies.

## Current position

Renewed on 7 December 2026 at 05:44:37 UTC: renew-by 6 January 2027,
Monero block 3822499, previous statement `4ac09b0d…3651`, archived at
`public/canary/2026-12-04.asc`. `just pqc-resign` replaced both post-quantum
signatures on `canary.asc`, `security.txt` and `posts.asc` at 05:47 UTC.
Next action: the owner commits, pushes and confirms the deployed files. Renewal refuses on 4 December's own UTC day only; any day from
8 December onward is open. The renewed statement quotes the Monero block ten
below the chain tip, which the 4 December statement does not.

## Evidence

The custody decision came from fiona-005, closed on 7 December 2026.

On 7 December 2026 at 05:40 UTC the dry run
(`bun run canary renew --dry-run --days 30 --custody every-listed`) quoted
block 3822496, renew-by 6 January 2027 and previous statement
`4ac09b0d…3651`, which equals the SHA-256 of the published `canary.asc`.
The outgoing `canary.asc`, `posts.asc`, `security.txt`, their detached
signatures, the certificates, policy signatures and anchor chain are kept in
a private checkpoint, `~/.fiona-canary-checkpoint-2026-12-07`, with a
`SHA256SUMS` over its 19 files; the three signed files matched
`https://fiona.sm` byte for byte when it was taken.

## Verification

On 7 December 2026, on the renewed tree in the Nix runner:
`bun run build:cloudflare` passed (verify-asc, build, manifest verify, pqc
gate with both verifiers), `bun run pqc verify --site public` authenticated
epoch 1, and `vitest run` passed 2230 tests after three tests that pinned the
old unnamed wording were updated to the published every-listed wording.
Pending: `bun run pqc verify --remote https://fiona.sm --require-current`
after deploy.
