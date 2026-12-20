# Cover the CV with the post-quantum policy

- ID: fiona-014
- Type: task
- Priority: low
- Status: blocked
- Assignee: owner
- Updated: 2026-12-20

## Purpose

`public/cv.pdf` carries only the classical detached signature
`public/cv.pdf.asc` ([CV PDF publication](../../deployment.md#cv-pdf-publication)).
The owner decided on 9 December 2026 that a post-quantum signature for it
waits for the next policy epoch.

## Dependencies

None.

## Acceptance

- [ ] The policy names a CV artifact, and `bun run pqc gate` verifies its
      post-quantum signature with both `rsopv` and `sqop`.
- [ ] `bun run cv sign` or `just resign-pqc` produces that signature, and
      the CV PDF publication procedure names the step.

## Current position

Blocked on the next post-quantum policy epoch and its ceremony
([PQC ceremony](../../security/PQC_CEREMONY.md)). Nothing is implemented.

## Evidence

None collected.

## Verification

Pending: `bun run pqc gate` on a `bun run build:cloudflare` export whose
policy names the CV artifact.
