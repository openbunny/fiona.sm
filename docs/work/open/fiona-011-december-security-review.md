# Comprehensive security review and assurance improvements

- ID: fiona-011
- Type: task
- Priority: high
- Status: in_progress
- Assignee: agent (conductor workspace yamoussoukro, branch OA/k4bx8)
- Updated: 2026-12-08

## Purpose

Execute the owner's 8 December 2026 security-review assignment: audit the
signing and trust-transition architecture, verifier independence, trust-policy
canonicalization and rollback protection, TLS and deployment topology, SSH and
Git transport, dependencies and Nix reproducibility, CI supply chain, testing
and documentation consistency; implement the safe, justified improvements; and
deliver a review report, findings register, article draft, runbook and
pending-authorization list. No key operations, signing, publication, push or
external configuration change.

## Dependencies

- fiona-010 (closed by this item) held two open `verify-asc` findings
  inside this scope; the fixes landed here and closed it.
- [fiona-007](fiona-007-security-review-fixes.md) records the 6 December
  review dispositions; this review must not duplicate or contradict them.
- [fiona-002](fiona-002-key-transition.md) is owner-paused; nothing here
  resumes it.

## Acceptance

- [x] Initial inventory of the checked-out state recorded before changes.
- [x] Audit findings reconciled across audit streams with evidence.
- [x] Safe improvements implemented with tests; gates pass locally.
- [x] Review report and findings register under `docs/security/`.
- [x] Article draft prepared without publication or manifest signing.
- [x] Runbook commands verified from the declared Nix environment.
- [x] Pending external actions listed with rationale and verification plans.
- [x] No trust anchor, key, signature, deployment or remote change.

## Current position

All eight audits completed and reconciled; implementation and deliverables
are in the working tree, uncommitted. The report and findings register are
[the December 2026 review](../../security/DECEMBER_2026_REVIEW.md). The
article draft `beyond-post-quantum-signatures` is registered with its
companion text and archive; manifest signing is the owner's step. The final
gate run surfaced three serde_json advisories, fixed as DEC26-015.
Everything is staged for owner integration; manifest signing and the
pending external actions remain the owner's.

## Evidence

[DECEMBER_2026_REVIEW.md](../../security/DECEMBER_2026_REVIEW.md) carries
the findings register (DEC26-001 to DEC26-015), verification commands and
pending actions; full audit evidence is preserved in the workspace's
`.context/review/` directory. `just pqc` passed on the sequoia 2.6.0
rebuild; `verify-asc` passes with the hardened checks; the new unit and
integration tests passed in their targeted runs.

## Verification

`just quality` passed on the final tree (all gates: bun, spelling,
renovate, semgrep, osv, secrets-history, mobile-layout). `just pqc` passes
except the four reader-step fixtures that require the owner-signed manifest
to cover the draft post, the designed pre-signing state. The completion
criteria are reconciled in the final report and the review document.
