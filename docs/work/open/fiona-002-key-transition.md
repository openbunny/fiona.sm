# Verify the signing transition and follow-up article

- ID: fiona-002
- Type: task
- Priority: high
- Status: blocked
- Assignee: owner
- Updated: 2026-12-06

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
- [x] The follow-up is published and listed in the signed manifest.
- [ ] The owner selects hardware and custody for any successor classical key.
- [ ] A real mail-client trial preserves encryption and historical decryption.
- [ ] The owner restores a production backup or records why the custody model has none.
- [ ] A successor policy passes the release gates before the owner commits it.

## Current position

The follow-up article is published. The 5 December manifest lists
`what-a-key-transition-preserves` at
`adf6f53b31dca26212827625096c6f461fe6ee46a6a2136210c2a4796294d707`; its
classical signature dates from 2026-12-05T21:17:30Z and both post-quantum
signatures from 21:22. Epoch 1 remains active and no successor policy exists.

The remaining work is the successor transition only, blocked on the owner's
hardware and custody selection, a mail-client trial, recovery validation and
production signatures. Begin with the public certificate inventory in the
[owner procedure](../../security/OWNER_TRANSITION.md). The private local
checkpoint from 5 December contains `~/.fiona-transition-*/unsigned-manifest.txt`
with SHA-256 `97b1738a98044b6e49d962d9b953ea39be2cd068f9613e588234668961e72284`;
it predates the published manifest and is not a release input.

## Evidence

The [transition journal](../../security/TRANSITION_REVIEW.md) records the
six-post export, the unchanged signed history and the epoch verification of
5 December. On 6 December, `bun run pqc verify --site public --require-current`
and the same check with `--remote https://fiona.sm` reported every
signature on `/canary.asc`, `/posts.asc` and `/.well-known/security.txt`
verified, epoch 1 in phase `dual`, policy
`dbfb7a75c394e71622225f0d650ebc261f621cd16e4d1904776be62ed576cc42`, and
identical artifact digests locally and live. Both runs used the repository
pin as the anchor; the report marks its independent acquisition unverified.

## Verification

On 5 December the merge gate passed, including 1,981 source tests and all
16 mobile layout checks; the browser suite passed all 352 tests; the Linux
development shell evaluated offline; on Darwin, `just pqc` passed the 16
native tests, the restored-signing-key fixtures and all 12 integration tests.
The successor's release gates have not run because no successor exists.
