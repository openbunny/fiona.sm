# Show the latest post on every page and correct the canary review findings

- ID: fiona-008
- Type: task
- Priority: normal
- Status: open
- Assignee: owner
- Updated: 2026-12-07

## Purpose

Show the latest post in a banner on every page that renders `SiteBar`, with
the hire-me banner's green ground and border; on the latest post's own page,
show the second latest post under that label. Rename "newest" to "latest"
for post ordering. Correct the defects a review of the canary found on
7 December 2026.

## Dependencies

None.

## Acceptance

- [x] `SiteBar` renders the banner from `bannerPostFor` (`lib/blog/posts.ts`);
      the status pages carry none (owner decision, 7 December 2026).
- [x] AGENTS.md §3 exempts the banner from the two-card limit (owner
      decision, 7 December 2026) and records its contrast ratios.
- [x] `bun run canary renew` refuses before the block fetch and the card
      when the published statement is dated today in UTC.
- [x] The rehearsal builds every output file, including security.txt, the
      security policy, the WKD policy and both email signatures.
- [x] The README quotes the statement's proof-of-date lines verbatim and
      states that statements before 7 December 2026 quote the chain tip.
- [x] The home page and `/canary` derive the renewal window from
      `canary.signedOn` and `canary.renewBy`.
- [x] The `/canary` proof-of-date step names the fields to compare and a
      second source, and `curl` fails visibly.
- [ ] The owner reviews and commits the staged change.

## Current position

Staged for owner review. Recorded but not changed: the late-minute guard
runs before the card read, rehearsal and formatting rather than immediately
before the statement is built, so a slow run can cross the minute and abort
after a touch; `commitWrites` replaces an existing `.prev` that appears
after the stranded-file check; `scripts/verify-asc.ts` checks the "as of"
and renew-by phrases by substring, so a statement naming a second date
passes; `verify-asc` ignores unrecognised files in `public/canary/`.

## Evidence

`lib/renew/canary-renew.test.ts` covers the same-day refusal;
`lib/blog/posts.test.ts` and `components/site-bar.test.tsx` cover the
banner. The published statement verifies with `gpg --verify` against
`public/fiona.asc` alone; its block 3820568 predates the ten-block depth,
which `lib/renew/monero.ts` gained on 6 December 2026.

## Verification

Passed in the Nix agent shell: `just bun` (187 test files, 2228 tests; its
one failure was an untracked scratch file, since deleted, and `format:check`
then passed) and `just mobile-layout` (17 pages at 320 px). Not run:
`just quality`, `just exhaustive`, `bun run build:cloudflare`.
