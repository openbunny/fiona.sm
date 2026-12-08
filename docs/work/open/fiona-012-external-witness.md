# Design the external witness for canary currency

- ID: fiona-012
- Type: task
- Priority: normal
- Status: open
- Assignee: unassigned
- Updated: 2026-12-08

## Purpose

Close DEC26-013 of
[the December 2026 review](../../security/DECEMBER_2026_REVIEW.md): a
first-time visitor cannot distinguish the current site from an older,
correctly signed copy. The canary's Monero block proves no-earlier-than;
an external witness adds a public no-later-than bound. The owner decided
on 8 December 2026 to design first and review the external dependency
before any implementation.

## Design

OpenTimestamps is the primary witness. At each renewal, after the owner
signs, `bun run canary renew` submits the sha-256 of the new
`public/canary.asc` to public calendar servers and later commits the
upgraded `.ots` proof beside the archived statement. Verification is
offline against Bitcoin block headers; there is no account and no trust
anchor beyond the timestamped chain. The failure mode is attestation lag
(hours) and the cost is near zero. A Rekor (Sigstore) entry per policy
digest and manifest hash is optional on top: an established append-only
log with independent witnesses, at the cost of its root-of-trust and
availability assumptions, with entries public and permanent.

Constraints the design must keep:

- A witness result is reported by `pqc verify` and `/canary/status.json`
  as a separate notice, never as authentication; verification semantics
  do not change and no gate weakens when a witness is late or absent.
- No bespoke protocol. The client dependency enters through the software
  review runbook before any code lands.
- The stamping step attaches to the renewal command's owner-run path and
  must not add a third YubiKey touch or block the existing two-touch
  rehearsal flow.
- The proof file format and location must survive the §10 content-name
  and §6 header rules for whatever the export serves.

## Acceptance

- [ ] Dependency candidates compared (OpenTimestamps clients; optionally a
      Rekor client) with a software-review verdict for the selected one.
- [ ] Written design: stamping point in `canary renew`, proof storage and
      upgrade lifecycle, offline verification commands, and how
      `status.json` and `pqc verify` report the witness as a notice.
- [ ] Failure modes stated: calendar unreachable, proof pending, proof
      invalid - each with the reported state and no gate change.
- [ ] Owner sign-off on the design and the external dependency before any
      implementation item is opened.

## Verification

Design-stage only: the review runbook's checks for the chosen dependency,
plus a rehearsal of the proof lifecycle against a throwaway hash, none of
it wired into the renewal path yet.
