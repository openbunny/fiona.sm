# Verify the signing transition and follow-up article

- ID: fiona-002
- Type: task
- Priority: high
- Status: blocked
- Assignee: owner
- Updated: 2026-12-05

## Purpose

Prepare a local, verifiable successor to the December migration. The owner selects the custody model, operates production keys, commits and publishes.

## Dependencies

None.

## Acceptance

- [x] Policy and rotation tests cover exact bytes, all roles and recovery.
- [x] Development and release commands resolve tools from the pinned Nix closure.
- [x] Monitoring, rendering and publication checks distinguish authentication, currency and history.
- [x] The follow-up cites the immutable migration text and historical bytes verify.
- [x] The follow-up uses mathematical notation and an accessible figure. The example citation post is absent from the export.
- [ ] The owner approves hardware, custody and mail interoperability, then signs frozen inputs.
- [ ] The assembled candidate passes the release gates before the owner commits.

## Current position

The coordinator integrated the policy, toolchain, article and independent review
in the main checkout. Blocked on the owner's hardware and custody selection,
mail-client trial and production signatures. Begin with the public certificate
inventory in the [owner procedure](../../security/OWNER_TRANSITION.md).
The private local checkpoint contains `~/.fiona-transition-*/unsigned-manifest.txt`
with SHA-256 `97b1738a98044b6e49d962d9b953ea39be2cd068f9613e588234668961e72284`.

## Evidence

The [transition journal](../../security/TRANSITION_REVIEW.md) records the
six-post export, the unchanged signed history and the current epoch verification.
The follow-up includes the Proton Mail rollout and the external delivery and
historical decryption checks. Its artwork matches all 18 source GIF frames.

## Verification

The merge gate passed, including 1,981 source tests and all 16 mobile layout
checks. The browser suite passed all 352 tests. The Linux development shell
evaluated offline. On Darwin, `just pqc` passed the 16 native tests, the
restored-signing-key fixtures and all 12 integration tests.
The deployment build stops at the unsigned follow-up. The final candidate
requires the owner's signatures before its release gate can pass.
