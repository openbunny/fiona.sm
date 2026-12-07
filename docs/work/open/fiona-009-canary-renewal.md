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

- [ ] The owner restarts the GnuPG agents with `gpgconf --kill all` so
      `gpg-agent` and `scdaemon` match `gpg` 2.5.24 (owner decision,
      7 December 2026; the running agents were 2.4.9).
- [ ] The owner confirms `every-listed` custody at signing time.
- [ ] The owner renews with `bun run canary renew --days 30 --custody every-listed`
      and re-signs the post-quantum signatures by
      `docs/security/PQC_CEREMONY.md`.
- [ ] The release build passes and the deployed `/canary.asc` verifies.

## Current position

Not started. The owner chose a 30-day window and a renewal in the week of
7 December 2026. Renewal refuses on 4 December's own UTC day only; any day from
8 December onward is open. The renewed statement quotes the Monero block ten
below the chain tip, which the 4 December statement does not.

## Evidence

The custody decision came from fiona-005, closed on 7 December 2026.

## Verification

Pending: `bun run build:cloudflare` on the renewed tree and
`bun run pqc verify --remote https://fiona.sm --require-current` after deploy.
