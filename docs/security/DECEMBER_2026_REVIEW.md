# December 2026 security review

An evidence-driven review of the signing and trust-transition architecture,
verifier independence, trust-policy canonicalization and rollback protection,
TLS and deployment topology, SSH and Git transport, dependencies, CI supply
chain, testing and documentation consistency, executed on 8 December 2026 at
commit `dbbf130` plus this review's own changes. The review exists because the
first week of December 2026 produced official statements about deployed
cryptography and because the trust model's correctness rests on checks that only
a periodic adversarial read re-establishes.

## Scope and methodology

Eight parallel read-only audits covered: the signing and verification path;
trust policy, canonicalization and rollback; verifier independence and
dependency advisories; external developments against primary sources; TLS and
deployment topology with live probes; SSH and Git transport with a reproduction;
CI and supply chain; documentation, canary presentation and threat-model
coverage. Each audit's full evidence (commands, outputs, file-and-line
citations, URLs with publication and access dates) is preserved outside source
in the workspace's `.context/review/` directory; this document records the
findings, dispositions and verification. Implementation followed test-first
where a behavior changed. Live probes contacted only `fiona.sm` (authorized for
this review), `github.com` (one key-exchange observation, no key offered), and
public documentation and advisory hosts.

Prior reviews own their findings: the 6 December review and its dispositions
stay in [the site security review](SITE_SECURITY_REVIEW.md), and this review
re-reports none of them. Work was tracked as fiona-011 (closed on landing); the
two `verify-asc` findings fixed here were recorded by fiona-010.

## Architecture confirmed

The audits re-verified, against source and live runs, the properties the
documentation claims. All three signature roles (Ed25519 classical,
ML-DSA-87+Ed448 composite, SLH-DSA-SHAKE-256s) are mandatory on every pinned
artifact under epoch 1, phase `dual`; each post-quantum signature must be
accepted by both `rsopv` and `sqop` with identical signer and time; one verifier
missing, below the floor, crashing or disagreeing fails closed; no path falls
back to classical-only acceptance (`lib/pqc/checker.ts`, `lib/pqc/evaluate.ts`).
The policy chain from epoch 0 re-derives to the pinned digest `dbfb7a75…cc42`;
canonical-form, duplicate-key, rollback, fork, downgrade and signer-removal
cases are rejected with distinct codes, and a first-time verification is
reported as `first-observation` rather than as rollback protection it does not
have. The sixteen policy test cases the assignment required all exist; the
per-case table is in the trust-policy audit's evidence file.

Verifier independence is real where it matters and bounded where it cannot help:
rPGP reaches ML-DSA, SLH-DSA and hashing through RustCrypto crates, Sequoia
through OpenSSL; packet and armor parsers are disjoint; the shared surface is
the `sop` CLI frontend, one `Cargo.lock`, one rustc and specification-level
errors. The threat model now carries that row.

## Findings register

Severity reflects demonstrated effect, not theoretical ceiling. Status is as of
this review's changes, which landed in `3ee1f2c`.

| ID        | Severity | Finding                                                                                                                                                                                                                                                                                                                                                        | Disposition                                                                                                                                                                                                                                                       |
| --------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| DEC26-001 | low      | A repository-local `core.sshCommand` overrides `GIT_SSH`, so the development runner's pinned OpenSSH 10.6p2 was bypassed: the shared checkout's config set `/usr/bin/ssh` (Apple 10.5p1). Host-key checking and hybrid key exchange were unaffected.                                                                                                           | Fixed: the runner exports `GIT_SSH_COMMAND` (which outranks `core.sshCommand`), strips it from callers in every mode, and allowlists it in `scripts/project-environment.sh`. Reproduced before and after with marker scripts; the marker never ran after the fix. |
| DEC26-002 | low      | `sequoia-openpgp` 2.5.1 is affected by RUSTSEC-2026-0610 (unbounded combined armor-header buffering, DoS, CVSS 6.5; fixed only in 2.6.0, re-marked 2026-12-08). Dearmoring runs on every `sqop verify`; `just scan-osv` scans this lockfile and would go red.                                                                                                  | Fixed: pin moved to 2.6.0 in `tools/pqc-openpgp/Cargo.toml` and `Cargo.lock` (one-package delta). `just test-pqc` passes on the rebuilt verifiers. A hung verifier is a denial, never an acceptance, which bounds the defect's effect.                            |
| DEC26-003 | low      | `verify-asc` ignored a file in `public/canary/` that is neither a dated statement nor its key archive, so a stray or orphaned file could sit beside the signed history unnoticed (fiona-010).                                                                                                                                                                  | Fixed: `unexpectedCanaryEntries` in `lib/canary/canary-history.ts` fails the gate on stray entries, orphan key archives and non-regular files. Tested at both the function and the script level.                                                                  |
| DEC26-004 | low      | `verify-asc` checked the statement's as-of and renew-by phrases with substring inclusion, so a statement carrying a second, conflicting phrase would still pass (fiona-010).                                                                                                                                                                                   | Fixed: the as-of line and the renew-by phrase are each required exactly once, the latter through `statementRenewBy` and compared to `canary.renewBy`. Tested with duplicated and mismatched phrases.                                                              |
| DEC26-005 | low      | The manifest gate took the first `key fingerprint:` line while the PQC subject check requires exactly one — a strictness divergence between two verify paths.                                                                                                                                                                                                  | Fixed: `evaluateManifestGate` requires exactly one such line and fails as `signatureInvalid` otherwise, with a test that was red before the fix.                                                                                                                  |
| DEC26-006 | low      | The policy-signature creation-time window applies only to version-2 policies; a version-1 successor's authorization signatures carry no window check. Bounded by the 400-day validity cap; matters only after a key compromise.                                                                                                                                | Documented by a pinning test; the behavior is unchanged. Closes when a future epoch moves to version 2.                                                                                                                                                           |
| DEC26-007 | info     | An audit hypothesis that a SHA-1 classical signature would verify was refuted: OpenPGP.js 6.3.3 rejects SHA-1 message signatures by default (probed with a real gpg-made SHA-1 fixture).                                                                                                                                                                       | Hardened anyway: the reject sets are now stated explicitly in `lib/openpgp-armor.ts` as this repository's own contract, pinned by fixture tests under `test/fixtures/` so an upstream default loosening is noticed.                                               |
| DEC26-008 | info     | Security documents had gone stale against the tree: claims that CI does not run the real-crypto suites (it does, via `just test-pqc-fixtures` and the `pqc-interop` flake check), "no canary archive exists", TLS "NOT TESTED" cells, two CRYPTO_BOM rows, the ceremony's custody-wording description, and the README's unqualified digest-distribution claim. | Fixed in the unsigned documents. Signed article text is immutable; the one outgrown claim in a signed post (the migration post's CI sentence) is future-post material, noted in the new draft's review trail.                                                     |
| DEC26-009 | info     | Both verifiers accept a detached `.sig` sidecar with trailing garbage after the valid packet. No forgery results (the pinned certificate must still verify) and freshness state hashes the artifact, not the sidecar.                                                                                                                                          | Pinned by an integration test so an upstream tolerance change is noticed. Sidecar bytes must never be treated as content-addressed.                                                                                                                               |
| DEC26-010 | info     | One verifier's operational crash (nonzero exit) is classified `invalid`, surfacing as `IMPLEMENTATION_DISAGREEMENT` rather than `VERIFIER_UNAVAILABLE`. Fail-closed either way; the label misnames the cause.                                                                                                                                                  | Pinned by a test that names the behavior. A relabel is possible later without weakening anything.                                                                                                                                                                 |
| DEC26-011 | info     | Dual verification cannot cover defects in the shared surface: the `sop` frontend both binaries present, one `Cargo.lock`, one rustc, and errors mirrored from the specification.                                                                                                                                                                               | Recorded as a threat-model row. A third implementation is not recommended: none exists that is independently maintained and compatible enough to reduce correlated risk rather than add surface.                                                                  |
| DEC26-012 | —        | No machine-readable security status existed: no stable JSON with the statement hash, deadline, policy epoch and digest, fingerprints, artifact paths and caveats.                                                                                                                                                                                              | Added `/canary/status.json`: build-generated from committed state only, byte-stable per commit, carrying `verification: null`, no clock and no expired flag, with caveats naming the first-visit and currency limitations. Headers and tests added.               |
| DEC26-013 | —        | A first-time visitor cannot detect an older but correctly signed site; `externalWitness` is deliberately `null`.                                                                                                                                                                                                                                               | Accepted (owner, 2026-12-08): the renewal cadence bounds the rollback window to one renewal interval for a reader who checks the renew-by date, and an external witness is not worth the dependency in the renewal path. Reopen if the calculus changes.          |
| DEC26-014 | info     | Inside the runner, ssh reads the user's `~/.ssh/config` (HOME stays allowlisted), so user options apply to pinned-client connections.                                                                                                                                                                                                                          | Recorded only. The runner is an isolation tool, not a sandbox; the owner's own ssh options applying to the owner's connections is accepted.                                                                                                                       |
| DEC26-015 | low      | The final gate run surfaced three fresh `serde_json` advisories against 1.0.154 in the verifier tools' lockfile (RUSTSEC-2026-0649, RUSTSEC-2026-0650, RUSTSEC-2026-0659; all fixed by 1.0.157). `serde_json` renders the SOP tools' JSON output, not signature verification itself.                                                                           | Fixed: pin moved to 1.0.157 in `tools/pqc-openpgp/Cargo.toml` and `Cargo.lock` (one-package delta). The interop matrix and the dual-verifier integration project pass on the rebuilt verifiers; see the gate note below on the reader fixtures.                   |

## External developments, verified

Primary-source verification (full dossier with quotations in the review
evidence): the 2 December ONCD/NSA/CISA statement and the 5 December
OpenAI-Anthropic disclosure concern undisclosed weaknesses in unnamed classical
cryptography, explicitly sparing NIST's post-quantum standards; the October
curve-seed provenance result is not a break and makes seed-based backdoors less
plausible; Anthropic's lattice results are asymptotic and impractical for
ML-KEM/ML-DSA parameters per Anthropic, Cloudflare, CIRG and NIST's 3 December
statement; NIST IR 8547 (final 2026-10-27) deprecates Ed25519 after 2030 and
disallows it after 2035 while accommodating dual signatures with one approved
component — verified against the report PDF, not summaries. No primary source
reports a break of any algorithm this site uses. The promised more-aggressive
NIST timeline was unpublished as of 2026-12-08.

## TLS, measured

On 2026-12-08 19:52 UTC, OpenSSL 3.5.9 and curl 8.23.0 (project Nix shell) each
negotiated TLS 1.3 with `X25519MLKEM768` on `fiona.sm` and `www.fiona.sm`;
classical-only offers also completed; an `mldsa65`-only signature-algorithm
offer failed (no post-quantum certificate exists); the chain is ECDSA P-256
under Google Trust Services; TLS 1.2 is accepted, 1.1 and 1.0 refused. The site
is a static export on Cloudflare Workers assets: there is no origin leg, so
edge-to-origin post-quantum work does not apply. Recommendation: change nothing
now. Strict post-quantum enforcement is not a documented zone option and would
refuse classical readers against the discoverability policy; the next real step
is a post-quantum certificate when Cloudflare's Merkle Tree Certificates issue
(announced Q1 2027). Dashboard settings remain unverified from here (no account
access, by design).

## Witness and transparency recommendation (DEC26-013)

The gap: a valid, fully signed site tells a first-time visitor nothing about
whether a newer one exists. The canary's Monero block proves no-earlier-than;
nothing public proves no-later-than or currency.

Recommendation, in order: (1) OpenTimestamps attestation of each canary
statement at renewal — an existence proof anchored in Bitcoin, no account, no
service trust anchor beyond the timestamped chain, verification offline against
public headers; failure mode is attestation lag (hours), cost near zero; it
gives every archived statement an independent no-later-than bound, which turns
the published chain into evidence a first-time visitor can order in time. (2)
Optionally, a Rekor (Sigstore) transparency-log entry for each policy digest and
manifest hash — an established append-only log with independent witnesses and
consistency proofs; its trust assumptions (Sigstore root, log operator) and its
availability dependence are the cost, and entries are public and permanent. Both
attach to `bun run canary renew` as a post-signing step and change no
verification semantics: `pqc verify` would report a witness result as a separate
notice, never as authentication. Do not build a bespoke protocol. Neither is
implemented here; both need the owner's decision on the external dependency.

## Changes made

- `flake.nix`, `scripts/project-environment.sh` — `GIT_SSH_COMMAND` pin
  (DEC26-001).
- `tools/pqc-openpgp/Cargo.toml`, `Cargo.lock` — sequoia-openpgp 2.6.0
  (DEC26-002) and serde_json 1.0.157 (DEC26-015). The checker floor
  (`lib/pqc/checker.ts`) was raised to 2.6.0 on the owner's 8 December decision,
  with AGENTS.md §11 and the unsigned security documents; the signed migration
  post's article names the earlier floor and stays untouched, future-post
  material like its CI sentence. Status, 9 December 2026: the floors are set by
  `verifierFloors` in `lib/pqc/verifier-floors.ts`
  ([AGENTS.md §11](../../AGENTS.md#11-the-post-quantum-trust-policy)).
- `scripts/verify-asc.ts`, `lib/canary/canary-history.ts` and tests — DEC26-003,
  DEC26-004.
- `lib/manifest/manifest-gate.ts` and test — DEC26-005.
- `lib/openpgp-armor.ts`, `lib/openpgp-armor.test.ts`, `test/fixtures/` —
  DEC26-007 pinning.
- `lib/pqc/checker.test.ts`, `lib/pqc/pqc.integration.test.ts` — DEC26-009,
  DEC26-010, composite-corruption and mixed-result cases.
- Trust-policy tests — DEC26-006 pin, `weakenings` branches, hop limits,
  rollback-behind-anchor, state-drift pinning.
- `app/canary/status.json/` route, `lib/site/route-headers.ts`, tests —
  DEC26-012.
- Documentation corrections — DEC26-008; threat-model rows for correlated
  verifiers, SSH downgrade and coding agents.
- Article draft `beyond-post-quantum-signatures` with companion text and
  archive, unsigned at review time; `2fb531a` signed the manifest that publishes
  it.

## Runbook

Every command runs from the checkout inside the project runner:

```bash
nix --extra-experimental-features "nix-command flakes" develop .#agent -c fiona-run <command>
```

[The Nix environment document](NIX_DEVELOPMENT_ENVIRONMENT.md) owns the
environment; the `justfile` owns the gates (`just check`, `just check-merge`,
`just check-all`, `just test-pqc`); `AGENTS.md` §6 owns their meaning. Commands
specific to this review's subjects:

- Build and source checks: `fiona-run just check-bun`.
- Differential dual-verifier suite: `fiona-run just test-pqc` (Rust interop
  matrix plus the integration project); fixtures alone:
  `fiona-run just test-pqc-fixtures`. While the draft post was registered but
  the manifest unsigned, the four reader-step fixtures in
  `tests/unit/reader-gpg-steps.integration.test.ts` that compare the latest
  published post against the signed `public/posts.asc` failed by design,
  mirroring `manifest verify`'s missing-entry failure; everything else in
  `just test-pqc` passed. The manifest signed in `2fb531a` resolves them.
- Signed-artifact gates, as the deploy build runs them:
  `fiona-run bun run verify-asc`, then after a build
  `fiona-run bun run manifest verify` and
  `fiona-run bun run pqc gate --site out`.
- Policy state: `fiona-run bun run pqc verify --site public` prints the
  evaluation, findings and freshness notices; `/canary/status.json` in the
  export is the machine-readable snapshot.
- TLS inspection:
  `fiona-run openssl s_client -connect fiona.sm:443 -brief < /dev/null` (the
  negotiated group line) and
  `fiona-run curl -sv --tlsv1.3 -o /dev/null https://fiona.sm/` (the TLSv1.3
  handshake line names the group).
- SSH client resolution: `fiona-run ssh -V` and
  `fiona-run bash -c 'echo $GIT_SSH_COMMAND'`; effective config:
  `fiona-run ssh -F none -G github.com`.
- Reproducing DEC26-001: point a scratch repository's `core.sshCommand` at a
  marker script, fetch an ssh remote through `fiona-run git`, and confirm the
  marker never runs while `GIT_SSH_COMMAND` names the Nix OpenSSH.

## Remaining risks and unverified assumptions

- Correlated-verifier surface (DEC26-011) is documented, not eliminated.
- First-visit rollback (DEC26-013) stands until a witness is integrated.
- Cloudflare dashboard state, GitHub repository settings and the Blacksmith
  cache scoping are owner-visible only; the
  [GitHub settings](GITHUB_SETTINGS.md#read-only-checks) read-only checks remain
  the way to re-audit them.
- The TLS measurement is one day's observation from one network; nothing
  monitors continuing hybrid negotiation.
- PQ signing-key custody properties (file-based keys on an encrypted volume) are
  as the threat model records them; this review did not touch key material.
- The Rust interop suite re-executes in CI only when its derivation inputs
  change; a cached pass is vouched by the Nix store (owner-accepted, F2).

## External actions

Each needed the owner.

1. Resolved: `3ee1f2c` landed this review's changes.
2. Resolved: `2fb531a` signed the manifest that publishes
   `beyond-post-quantum-signatures`, through
   [the manifest procedure](../post-manifest.md#regenerating-and-signing) and
   `just resign-pqc`.
3. DEC26-013, decided 2026-12-08 (superseding the design-first decision of the
   same day): accepted risk. The renewal cadence bounds the rollback window to
   one renewal interval; no witness is integrated and fiona-012 was closed. The
   [recommendation above](#witness-and-transparency-recommendation-dec26-013)
   stays as the design of record if the decision is ever revisited.
4. Decided 2026-12-08: the Sequoia verifier floor was raised to 2.6.0
   (`lib/pqc/checker.ts`, AGENTS.md §11, the unsigned security documents).
   Status, 9 December 2026: `verifierFloors` in `lib/pqc/verifier-floors.ts`
   holds the floors.
5. Decided 2026-12-08: the shared checkout's `core.sshCommand` stays for
   interactive use; the runner's `GIT_SSH_COMMAND` pin makes agent work immune
   to it.
6. Resolved 2026-12-08: the owner applied the protection ruleset and the
   production branch policy, hosted CI passes end to end, the Blacksmith cache
   setting is enabled, and the resume repository's publication flow now opens a
   pull request under the Actions bot identity (fiona-006 and fiona-007 closed).
   The first live publication pull request arrives with the next CV release.
