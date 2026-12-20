# Verify the signing transition and follow-up article

- ID: fiona-002
- Type: task
- Priority: high
- Status: paused
- Assignee: owner
- Updated: 2026-12-07

## Purpose

Prepare a local, verifiable successor to the December migration. The owner
selects the custody model, operates production keys, commits and publishes.

## Dependencies

None.

## Acceptance

- [x] Policy and rotation tests cover exact bytes, all roles and recovery.
- [x] Development and release commands resolve tools from the pinned Nix
      closure.
- [x] Monitoring, rendering and publication checks distinguish authentication,
      currency and history.
- [x] The follow-up cites the immutable migration text and historical bytes
      verify.
- [x] The follow-up uses mathematical notation and an accessible figure. The
      example citation post is absent from the export.
- [x] The follow-up is published and listed in the signed manifest.
- [x] The owner selects custody and curve for any successor classical key: an
      offline certification-only primary and two independently generated signing
      subkeys on separate tokens, P-384 with SHA-512 (7 December 2026). Token
      eligibility awaits the device inventory.
- [ ] A real mail-client trial preserves encryption and historical decryption.
- [ ] The owner restores a production backup or records why the custody model
      has none.
- [ ] A successor policy passes the release gates before the owner commits it.

## Current position

Paused by the owner on 7 December 2026. Reopen on either trigger; nothing
monitors them automatically:

- Published or officially attributed evidence of a practical attack on Ed25519
  or on 256-bit elliptic curves.
- Loss, failure or replacement of the YubiKey holding the current site key, or a
  vendor advisory affecting it.

On reopening, start with the device inventory: each intended token's model and
firmware, checked against the vendor advisory, before any key is generated.

The follow-up article is published. The 5 December manifest lists
`what-a-key-transition-preserves` at
`adf6f53b31dca26212827625096c6f461fe6ee46a6a2136210c2a4796294d707`; its
classical signature dates from 2026-12-05T21:17:30Z and both post-quantum
signatures from 21:22. Epoch 1 remains active and no successor policy exists.

The remaining work is the successor transition only, which on reopening needs
the token inventory, a mail-client trial, recovery validation and production
signatures. Begin with the public certificate inventory in the
[owner procedure](../../security/OWNER_TRANSITION.md). The private local
checkpoint from 5 December contains
`~/.fiona-transition-*/unsigned-manifest.txt` with SHA-256
`97b1738a98044b6e49d962d9b953ea39be2cd068f9613e588234668961e72284`; it predates
the published manifest and is not a release input.

## Evidence

The [transition journal](../../security/TRANSITION_REVIEW.md) records the
six-post export, the unchanged signed history and the epoch verification of 5
December. On 6 December, `bun run pqc verify --site public --require-current`
and the same check with `--remote https://fiona.sm` reported every signature on
`/canary.asc`, `/posts.asc` and `/.well-known/security.txt` verified, epoch 1 in
phase `dual`, policy
`dbfb7a75c394e71622225f0d650ebc261f621cd16e4d1904776be62ed576cc42`, and
identical artifact digests locally and live. Both runs used the repository pin
as the anchor; the report marks its independent acquisition unverified.

## Verification

On 5 December the merge gate passed, including 1,981 source tests and all 16
mobile layout checks; the browser suite passed all 352 tests; the Linux
development shell evaluated offline; on Darwin, `just test-pqc` passed the 16
native tests, the restored-signing-key fixtures and all 12 integration tests.
The successor's release gates have not run because no successor exists.
