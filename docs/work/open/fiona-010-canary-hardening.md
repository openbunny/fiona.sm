# Harden canary renewal and verify-asc

- ID: fiona-010
- Type: task
- Priority: normal
- Status: open
- Assignee: unassigned
- Updated: 2026-12-07

## Purpose

Close four findings of the 7 December 2026 canary review that fiona-008
recorded without changing. None lets an unverified or stale statement render
as valid; two can waste a card touch and two loosen `verify-asc`.

## Dependencies

None. Fixing the first two before [fiona-009](fiona-009-canary-renewal.md)
reduces that renewal's risk of an aborted touch.

## Acceptance

- [x] `waitOutLateMinute` (`lib/renew/canary-renew.ts`) runs immediately
      before the statement is built, after the card read, rehearsal and
      formatting, so a slow run cannot cross the minute after the guard.
- [x] `commitWrites` refuses rather than replaces a `.prev` file that
      appeared after `assertNoStrandedFiles`.
- [ ] `scripts/verify-asc.ts` requires the "as of" and renew-by phrases
      exactly once, as `statementRenewBy` does.
- [ ] `verify-asc` fails on a file in `public/canary/` that is neither a
      dated statement nor its key archive.

## Current position

The two renewal-safety findings are fixed and tested in
`lib/renew/canary-renew.test.ts`. The two `verify-asc` findings are open.

## Evidence

The findings come from the review recorded in fiona-008, closed with
`e7d3150`; each was found by reading the code, not reproduced.

## Verification

The first two each failed a new test before the fix and pass after it. Pending
for the last two: a failing test per finding, then `just bun`.
