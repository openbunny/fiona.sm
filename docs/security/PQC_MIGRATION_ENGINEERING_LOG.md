# Post-quantum migration engineering log

The dated technical record behind the unpublished draft at
`drafts/blog/post-quantum-migration/page.tsx`. Base commit `6f0ed26`; every
change below is uncommitted. Network requests are in
[PQC_NETWORK_LEDGER.md](PQC_NETWORK_LEDGER.md), sources in
[DECEMBER_2026_CRYPTO_EVIDENCE.md](DECEMBER_2026_CRYPTO_EVIDENCE.md).

## 2026-12-03

- **Starting point.** Clean tree on `main`, in sync with `origin/main`. Canary
  signed 2026-09-30, renew by 2026-12-29, Ed25519 key `4820…A034` on a YubiKey.
- **Library survey.** OpenPGP.js 6.3.3 contains no ML-DSA, ML-KEM or SLH-DSA
  code; GnuPG 2.4.9 has none. rPGP 0.21 has a `pqc` feature. Sequoia NEWS
  dates RFC 9980 support to 2.4.0 on the OpenSSL and RustCrypto backends.
- **First interop attempt.** rsop (rPGP 0.21.0) generated and verified an
  RFC 9980 key. nixpkgs' sqop refused to generate one ("Asymmetric algorithm
  unsupported") and rejected rsop's valid signature (rc 3). Cause: it is built
  on Nettle 3.10, which has no ML-DSA.
- **Fix.** Rebuilt sequoia-sop 0.38.0 with `crypto-openssl` against OpenSSL
  3.5.9. The first override set `buildFeatures`, which the cargo hooks ignore,
  and the build still pulled in Nettle. Setting `cargoBuildFeatures` and
  `cargoBuildNoDefaultFeatures` fixed it. Afterwards each implementation
  verified the other's ID 30 signatures and rejected tampered input.

## 2026-12-04

- **Key tool.** `tools/pqc-openpgp` on sequoia-openpgp 2.5.1 (OpenSSL). The
  build needed OpenSSL headers outside Nix and `rustPlatform.bindgenHook`
  inside it, because the ossl bindings run bindgen.
- **Profile measurements.** Interop matrix over IDs 30, 31, 32 and 34 on
  Apple Silicon, signed by both tools and verified by both:

  | ID  | Signature | Certificate | Sign      |
  | --- | --------- | ----------- | --------- |
  | 30  | 4.7 KB    | 12 KB       | ~55 ms    |
  | 31  | 6.6 KB    | 17 KB       | ~57 ms    |
  | 32  | 10.8 KB   | 22 KB       | 0.6–1.0 s |
  | 34  | 40.5 KB   | 81 KB       | 0.9–1.5 s |

  Verification took about 50–57 ms for every ID.

- **Profile decision.** Composite ID 31 plus hash-based ID 34. The policy
  requires an SLH-DSA signature (a MAY algorithm), so restricting the composite
  to the MUST algorithm 30 gains no verifier coverage. CIRG recommends the
  highest level each application supports. ID 30 stays tested.
- **Library-first changes.** The hand-written argument parser was replaced
  with clap. The policy layer uses zod and canonicalize instead of custom
  validation and serialization.
- **Defects found and fixed during implementation:**
  - zod 4's `z.record(enum, …)` requires every key, so the anchor failed to
    parse. Switched to `z.partialRecord`.
  - `prettier --write lib/pqc` reformatted the anchor JSON. The canonical-bytes
    check rejected it, which is the intended behaviour.
    `lib/pqc/anchor/` is now in `.prettierignore`.
  - Policy signatures were keyed by role, so a key rotation could let one
    signature stand in for two. They are now keyed by fingerprint.
  - A `vi.mock("node:fs")` recursion in the CLI test.
  - RUSTSEC-2026-0190 (`anyhow` < 1.0.103, unsound `downcast_mut`). Bumped to
    1.0.105; the lockfile change was confined to `anyhow`.
- **Review of the threat model against the code.** It found four gaps, now
  fixed:
  - Artifact replay went undetected in phase `pq`. Rollback detection now uses
    the newest verified signature time, which both PQ tools must report
    identically.
  - Nothing ratcheted the algorithm within a role. A step down from 31 to 30
    or from 34 to 32 is now a `POLICY_DOWNGRADE`.
  - Vercel and Docker builds lacked the gate. Both now run it.
  - Four finding codes had no test. All four now do.

  Changing `checkDetached` to return an object briefly made policy signature
  checks always pass, because an object is truthy. The rotation test failed
  on it, and it was fixed before any further step.

- **Mutation check.** Disabling the downgrade guard, the proof-of-possession
  requirement or artifact-rollback detection each made the scenario suite fail
  (2, 3 and 1 tests respectively).
- **CSP.** On that build: 13 exported pages, 36 unique inline scripts. Each page now carries
  its own `'sha256-…'` hashes in `_headers`: 72 rules, longest line 889
  characters. The first e2e run failed for two reasons:
  - An assertion pinned the old `script-src` string. It now checks the new
    contract.
  - The `/cv` canvas was not "visible" to Playwright. A probe found no CSP
    violation and one rendered canvas, so the test now waits for the canvas to
    be attached.

  The probe also logged a harmless, pre-existing Permissions-Policy warning
  for `interest-cohort`. 304 e2e tests passed.

- **Ceremony mechanics, first pass.** A TEST-ONLY encrypted key showed:

  - the key file is mode 0600;
  - `@FD:3` password passing works with sqop and the rsop of that time;
  - a wrong or missing password exits 67;
  - short passwords are refused.

  That check passed the password with `3< <(printf …)`, not the
  `read -rs` form the ceremony prints, so it did not cover the printed
  commands. See the correction below.

- **Citations** in the draft were checked against re-fetched primary text.
  Three corrections:
  - The 30 November date comes from Cloudflare, not from Anthropic's readme.
  - The CISA statement's authors are ONCD, NSA and CISA.
  - The rPGP claim was narrowed to its listed `ml-dsa` and `slh-dsa`
    dependencies.
- **Independent review** (a separate agent, read-only) found no way to reach
  `authenticated` without the required signatures, and these defects, all
  fixed with tests:
  - The schema let a `dual` or `pq` policy name the classical key as its only
    policy signer.
  - The ceremony's printed signing commands failed because staging lacked the
    signature directories. The integration test's helper had hidden this by
    creating directories itself.
  - The canary note said post-quantum signatures were "prepared offline".
  - Replay detection skipped artifacts with no parseable signature time.
  - Loose time validation.
  - The gate checked only the pinned epoch.
  - `finalize` ordering and symlink handling.
  - TEST-ONLY certificates were accepted by `plan`.
  - A leading `//` path.
  - Multiple verifications in one signature file were accepted.
  - All-whitespace passwords were accepted.

  The classical certificate stays pinned by fingerprint only; that is
  documented in the threat model.

- **Correction: printed signing commands.** Running the printed commands
  exposed a real bug. In `sqop sign … < file … 3< <(read -rs …)`, bash applies
  `< file` before starting the process substitution. `read` therefore took the
  first line of the file being signed as the password, and sqop signed the
  rest:

  - with an encrypted key, it failed (exit 67);
  - with an unencrypted key, it silently signed empty input, producing
    signatures that neither implementation accepts.

  The commands, and the recovery drill in `PQC_CEREMONY.md`, now read the
  password from `/dev/tty`. Two tests now cover this:

  - The integration test generates encrypted fixture keys and runs every
    printed command verbatim under `expect` at a pseudo-terminal. All six
    signatures verify under both implementations.
  - The runbook's generate and drill commands were executed verbatim through a
    pseudo-terminal, and all succeeded.

- **Second review round** (five reviewers, each verified by a skeptic; 41
  confirmed findings, all addressed). The two highs:
  - Historical epochs re-read certificates from mutable paths, so a
    same-fingerprint renewal or a classical key rotation would have broken the
    chain walk for good. Certificates are now content-addressed, the classical
    key is pinned from epoch 1, and each epoch's authorization is checked
    against the next epoch's pinned copy.
  - The default test run included the real-crypto project and would have
    broken CI. That project is now opt-in through `PQC_INTEGRATION=1`.

  Mediums:
  - A same-key policy renewal could not be finalized.
  - The re-signing procedure wrote into staging. `pqc resign` now prints site
    paths.
  - The runbook never recorded the policy digest, which
    `--trust-anchor-sha256` now checks.
  - Policy and key expiry were undocumented.
  - AGENTS.md misstated the CSP and fixture rules.
  - The article said "four" algorithms.

  The lows covered BOM handling, URL schemes, the classical signature time,
  finalize ordering, the stray-file allowlist, path quoting, the validity
  window, orphaned key files, ID 33, build reproducibility and stale numbers.

- **Interop through library interfaces.** At the owner's request the shell
  interop script became Rust tests that drive `rpgpie-sop` and `sequoia-sop`
  through the shared `sop` trait for algorithms 30 to 34, plus encrypted keys.
  A mutation check showed they fail when corruption or truncation is skipped.
  The new dev-dependencies put rPGP's tree into the scanned lockfile and
  exposed five RustSec advisories that rPGP 0.21 pins. On the evidence in
  `osv-scanner.toml`, none is reachable in verify-only use. The decision that
  follows: rPGP never signs. AGENTS.md §9 gained the matching case.
- **Final review round** (independent reviewers, findings verified before
  fixing; all confirmed findings addressed). The cryptographic ones:
  - Artifact freshness kept only the newest signature time per file, so a
    replayed older post-quantum signature next to a fresh classical one
    passed. State now records each signer's time, any regression is an
    `ARTIFACT_ROLLBACK`, and a signature dated more than five minutes ahead
    is refused.
  - A policy epoch was authorized against the next epoch's copy of a
    signer's certificate whenever one existed, which let a successor
    choose the certificate its own authorization was checked against. Each
    step now uses the predecessor's pin, and falls back to the successor's
    copy only for epoch 0's unpinned classical key.
  - A verifier whose remembered epoch was older than the anchor jumped to the
    anchor unchecked; the chain between them is now verified.
  - `ceremony plan` did not run the downgrade rules, so `--phase pq` from
    `legacy` was accepted; it now refuses any weakening. The `pq` phase also
    let the policy drop the YubiKey as a co-signer; the schema now keeps it.
  - Text-mode (type 0x01) signatures were accepted. Both the post-quantum and
    the classical paths now require binary signatures over the exact bytes,
    and `plan` and `resign` refuse to print commands for an artifact that
    does not verify classically.
  - The verifiers came from nixpkgs at versions the interop suite never
    tested (rPGP 0.21.0). `tools/pqc-openpgp` now builds `rsopv` (the SOP
    verification subset, without `sign`) and `sqop` from its own
    `Cargo.lock`, and the checker refuses rPGP below 0.21.1, Sequoia below
    2.5.1 or a backend other than OpenSSL 3.5.
  - Secret keys used Sequoia's default iterated S2K with AES-128; they now use
    Argon2id (t=1, p=4, 2 GiB, RFC 9106's first recommended option) with AES-256-OCB, and both implementations
    still decrypt them.
  - A key could expire inside a policy's validity; `plan` refuses that and
    `status` warns.

  The operational ones: `just osv` now reads `osv-scanner.toml`; a page with
  no inline script gets no `'unsafe-inline'`, and the header build fails
  without `404.html`; artifact signature paths name the signer's fingerprint,
  so a rotation never overwrites the previous key's signatures; rotations
  take `--outgoing-*-key` paths and each prompt names its fingerprint; every
  printed signing command writes `.partial` and renames on success;
  `finalize` refuses leftovers and recognizes a finished run; `plan` logs to
  stderr so stdout carries only commands; the canary page links the policy
  file. Documentation and the draft were corrected where they had drifted.

- **Re-review of that round** (three reviewers, each finding checked by a
  skeptic; seven confirmed). One medium: remembered state at a later epoch
  than `--trust-anchor` was used without checking that it descends from the
  anchor, so an independent anchor had no effect; the chain from anchor to
  state is now verified. The lows: the version check in `evaluate.ts` had no
  test that reached it; the `rsopv` and printed-command tests could not tell
  a signing build from a verify-only one; the anchor file was written in
  place; `--phase` defaulted to `dual` even under a pinned `pq` policy and the
  runbook hard-coded `staging-1`; and `osv-scanner.toml` did not name each
  entry's case.
- **Go-live procedure.** `PQC_CEREMONY.md` became one ordered procedure from
  the current tree to a verified production epoch: landing the changeset,
  deploy paths that can run the gate (Workers Builds, Vercel, Docker and
  GitHub CI's `e2e` job), zone settings, a YubiKey check that forbids a
  reset, a fresh canary, the ceremony, publication and the production check.
  A rehearsal build with placeholder `/crypto/` files showed that Prettier
  would reformat the published policy, so `public/crypto/` joined
  `.prettierignore`; an audit found three tests bound to the legacy anchor,
  now tied to the epoch 0 root instead. The printed `gpg` command passes
  `--no-textmode`.
- **Key protection raised** to RFC 9106's first recommended Argon2id option
  (t=1, p=4, 2 GiB), the largest both rPGP and Sequoia accept; both still
  decrypt the keys.
- **Formulas.** `components/blog/math-formula.tsx` renders TeX to MathML at
  build time with KaTeX, without inline styles, so the CSP stays unchanged.
- **Two more `ml-dsa` advisories.** The owner's `just quality` run reported
  GHSA-5x2r-hc65-25f9 (repeated hint indices accepted) and
  GHSA-h37v-hp6w-2pp8 (`use_hint` off by two), absent from the RustSec
  archive used earlier. Both are in the vendored `ml-dsa` 0.0.4, and rPGP
  0.21.1, the newest release, requires that version. A new interop test
  re-encodes a real ML-DSA-87 signature with a repeated hint: rPGP accepts it,
  Sequoia on OpenSSL rejects it, so the pair refuses it. AGENTS.md §9 gained
  the contained-verifier case for both entries.
- **Deploy paths after landing.** The changeset landed as `03b00bd` with CI
  green. The owner retired the standalone `Dockerfile`, which nothing built,
  rather than add the verifiers to its image; `next.config.ts` lost its
  standalone output. GitHub CI's `e2e` job now builds `.#pqc-openpgp` with
  Nix and puts the three binaries on its `PATH`.
- **Deploys move to GitHub CI.** Deployment timestamps showed Workers Builds
  deploying each push to `main` within minutes, whether or not CI passed.
  A `deploy` job in `ci.yml` now runs after `check` and `e2e`, builds the
  verifiers with Nix, deploys with `bun run deploy` and checks the published
  CV; the separate CV smoke workflow folded into it. The owner creates a
  token limited to Workers Scripts and Workers Routes, then disconnects
  Workers Builds.
- **Release admission (review findings 001 and 009).** A rerun keeps its
  original commit, so rerunning an older successful push could redeploy it
  (from the workflow and GitHub's rerun documentation; not observed), and
  a manual dispatch on `main` shared the push's cancelling concurrency group.
  An `admit` job now refuses a commit that is not `main`'s head before the
  run joins `deploy-production`, and `deploy` checks again between the
  token-free `build:cloudflare` and `wrangler deploy`, the only step holding
  the token. Each push to `main` has a concurrency group of its own commit.
  The check requires exactly one line, the run's commit and
  `refs/heads/main`, and `deploy` runs only on the same attempt's admission,
  so a deploy-only rerun cannot reuse an earlier admission. The check's
  shell was exercised with stubbed `git` output for a current, stale, empty,
  wrong-ref, multi-line and failed lookup; the workflow itself has not run. Ceremony step 21
  no longer deploys locally before the push, which would have published the
  commit twice and skipped `just quality` and the end-to-end suite;
  `docs/deployment.md` keeps `bun run deploy` as an owner-only fallback.
- **Verifier state, artifact subject and inspector diagnosis (review
  findings 002, 016 and 023).** `pqc verify --state` read the state, verified
  and replaced it without a transaction, so the slower of two runs could
  install the older result, and it printed `authenticated` before the write.
  `lockState` in `lib/pqc/state.ts` now holds an exclusive `<state>.lock` for
  the whole run, refuses to write if the file changed or the result is behind
  it, and the CLI reports only after the write. The same signer time with
  different artifact bytes is `AMBIGUOUS_REVISION`. After both verifiers
  accept an artifact, `lib/pqc/artifact-subject.ts` checks that its signed
  text is what its path names: the canary and manifest name a user id the
  classical certificate certifies, the manifest declares the classical
  fingerprint, and `security.txt` has Contact, one Expires, a Canonical at
  the policy origin and the classical `openpgp4fpr`. Expiry is not judged
  there. A failure is `WRONG_SUBJECT`; a policy path without a check is
  `UNSUPPORTED_ARTIFACT`, since the policy format gives an artifact no type.
  A missing or non-executable certificate inspector is now
  `VERIFIER_UNAVAILABLE` rather than `MALFORMED_CERTIFICATE`.
- **Signing transactions (review findings 003, 007, 008, 013, 014, 017 and
  018).** `ceremony finalize` became one locked transaction that reads the
  staged files once, verifies those bytes, promotes the same bytes and
  succeeds only when the site verifies from epoch 0 to the new pin; a retry
  re-verifies the published site instead of trusting the pin. Generated
  signing scripts end every line in `|| exit 1`, write signatures to a
  private run directory beside the output and move them into place, sign
  copies of the bytes the preflight verified, and refuse when the live
  artifact changed since. `pqc resign` checks the pinned classical
  certificate's digest and fingerprint first. `just pqc-plan` saves a plan
  only when the planner succeeds with output and never overwrites one;
  `just pqc-sign` and `pqc-resign` refuse a missing or empty script. The
  local reader refuses linked directories below its root, opens without
  following links and bounds the read on the open file. `canary renew
--rotate` refuses before any key use, with the lock already taken, while a
  policy is pinned. `canary renew`
  and `manifest sign` share `.signing.lock`, refuse when the statement,
  module or manifest changed while signing, format `lib/canary/canary.ts`
  during rehearsal, and stage the manifest under a unique name.
- **Reader commands, export and accuracy (review batch 03).** The public
  verification commands start in a fresh directory with a keyring of their
  own, stop at the first failed download and use
  `gpg --assert-signer <fingerprint>`, so a good signature by another key in
  a larger keyring no longer passes. The article-text archive only grows. The
  canary page says "not compared yet" until the browser compares dates, and
  `pqc verify` reports an ended statement as a `STATEMENT_ENDED` notice. The
  CV preview appears only after hydration, `no-referrer` is set in the
  document as well as the header, the footer hash keeps full contrast,
  `/crypto/*` and `security.txt` allow credential-free cross-origin reads
  through one header rule, plain-HTTP security contacts are refused, an
  export guard refuses common private files and markers, CI installs without
  lifecycle scripts, and the release minimum of 14 days before renew-by is
  named and tested with fixed dates. Status text across the security
  documents now separates committed `main` (epoch 0) from the local working
  copy (epoch 1, unpublished).
- **Release window (owner decision, 2026-12-04).** The release minimum
  moved from 14 to 7 days before renew-by, the day the renewal reminder starts
  failing, so both happen on one day and releases stay open on 23 of every 30
  days.
- **Not done.** No production key, ceremony or signature exists. The
  real-crypto suite is not in GitHub CI. No external witness exists. No
  whole-site release inventory exists. Live TLS and header checks were not
  authorized.
