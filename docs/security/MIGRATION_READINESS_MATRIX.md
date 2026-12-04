# Post-quantum migration readiness

Status on 2026-12-04: **engineering complete for Tier A, production activation
pending the owner's ceremony.** The pinned trust policy is epoch 0, `legacy`.
No post-quantum key exists, nothing post-quantum is published, and the site's
signatures are the classical Ed25519 ones.
[PQC_CEREMONY.md](PQC_CEREMONY.md) is the activation procedure.

## Tier A: implemented and enforced locally

| Item                                                                       | Evidence                                                                                                                                             |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| RFC 9980 interoperability across two independent stacks (30 to 34)         | `tools/pqc-openpgp/tests/interop.rs` via the `sop` library interface, including encrypted keys; `nix flake check` runs it in the sandbox             |
| Versioned, canonical, chained trust policy with role algorithm allow-lists | `lib/pqc/policy.ts`; `lib/pqc/policy.test.ts`                                                                                                        |
| Fail-closed evaluation with stable reason codes                            | `lib/pqc/evaluate.ts`; `tests/unit/pqc-scenarios.test.ts` (mutation-checked)                                                                         |
| Two-implementation signature agreement, binary signatures only             | `lib/pqc/checker.ts`; `lib/pqc/checker.test.ts`                                                                                                      |
| Verifiers built from the repository's lockfile, with version floors        | `tools/pqc-openpgp/src/bin/`; `flake.nix` `pqcOpenpgpFor`; `unmetBackend` in `lib/pqc/checker.ts`                                                    |
| Argon2 and AES-256-OCB protection of PQ secret keys                        | `tools/pqc-openpgp/src/lib.rs`; `encrypted_keys_use_argon2_and_aes256_ocb` in `tests/interop.rs`                                                     |
| Per-signer replay detection, future-dated signature rejection              | `lib/pqc/evaluate.ts`; `tests/unit/pqc-scenarios.test.ts`                                                                                            |
| Real-crypto activation, stripping, tampering and rogue-signer rejection    | `lib/pqc/pqc.integration.test.ts` (`just pqc`)                                                                                                       |
| Pre-activation publication gate in every deploy path                       | `lib/pqc/gate.ts`; `package.json`, `vercel.json`                                                                                                     |
| Offline verifier CLI (local and remote, trust anchor, state)               | `cli/pqc.ts`; `cli/pqc.test.ts`; remote reader tested against loopback only                                                                          |
| Ceremony tooling that never signs                                          | `lib/pqc/ceremony.ts`; `lib/pqc/ceremony.test.ts`; printed signing commands run verbatim at a pseudo-terminal (`expect`) with encrypted fixture keys |
| Honest canary status                                                       | `lib/pqc/summary.ts`; canary facts and intro tests                                                                                                   |
| Per-page hashed CSP                                                        | `lib/site/inline-script-hashes.ts`; e2e CSP tests                                                                                                    |
| Nix environment with both verifiers, the key tool and checks               | `flake.nix`; [NIX_DEVELOPMENT_ENVIRONMENT.md](NIX_DEVELOPMENT_ENVIRONMENT.md)                                                                        |
| Evidence, network, dependency and threat records                           | `docs/security/`                                                                                                                                     |

## Tier B: prepared, activated only through the owner

| Item                                                 | Gate before activation                                                                                                              | State                                                                           |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Production PQ keys and custody                       | Encrypted storage, second copy, recovery drill (ceremony steps 7 to 11)                                                             | Not started                                                                     |
| Epoch 1 policy authorized by the YubiKey key         | Signed by all three identities, `ceremony verify` authenticated                                                                     | Not started                                                                     |
| PQ signatures on canary, manifest and `security.txt` | Verified by rsopv and sqop                                                                                                          | Not started                                                                     |
| Deploy path with verifiers                           | GitHub CI `deploy` job builds rsopv, sqop and pqc-openpgp with Nix and deploys after `check` and `e2e`; Workers Builds disconnected | Code ready; owner creates the token and secret, then disconnects Workers Builds |
| GitHub CI `e2e` job after activation                 | Runs the gate through `build:cloudflare`; needs Nix and the verifiers (ceremony step 2)                                             | Not started                                                                     |
| Bun version in the deploy path                       | `oven-sh/setup-bun` pins 1.4.5 in the `deploy` job                                                                                  | Done in code                                                                    |
| Real-crypto suite in CI                              | CI installs Nix, or the suite runs on a reviewed self-hosted runner                                                                 | Not started                                                                     |
| Blog post publication                                | Draft refreshed after the ceremony, moved into `app/blog/`, registered, manifest re-signed (`docs/adding-a-post.md`)                | Draft only                                                                      |
| External witness for the policy digest               | An independently operated copy of each epoch's digest                                                                               | Interface is the `--state` file only                                            |

## Tier C: monitored, not implemented

| Item                                 | Reason                                                                  | Re-evaluate when                                      |
| ------------------------------------ | ----------------------------------------------------------------------- | ----------------------------------------------------- |
| ML-KEM encryption identity (35, 36)  | No encryption need; mail keys stay with Proton and GnuPG                | A use for encrypted mail to the site identity         |
| Browser-side PQ verification         | OpenPGP.js has no RFC 9980 code; same-origin verification proves little | OpenPGP.js ships RFC 9980                             |
| Workers Web Crypto ML-DSA            | No signing or verification belongs at the edge                          | Never for signing; reconsider for public verification |
| PQ WebPKI (Merkle Tree Certificates) | Cloudflare and browser programme, not site code                         | Cloudflare offers it for this zone                    |
| Hardware-backed PQ keys              | No YubiKey support for ML-DSA or SLH-DSA OpenPGP keys                   | Vendor support ships                                  |
| Signed whole-site release inventory  | Needs the activated policy and a signing step per deploy                | After epoch 1                                         |
| Automated secret scan of `out/`      | Outside this change                                                     | Next supply-chain review                              |
