# Post-quantum migration dependency decisions

Decisions taken for the post-quantum migration, with the evidence behind each.
The network requests that produced the evidence are in
[PQC_NETWORK_LEDGER.md](PQC_NETWORK_LEDGER.md).

## OpenPGP implementations

| Field            | Decision                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Functionality    | Generate, sign and verify RFC 9980 v6 signatures; check each signature with two independent implementations                                                                                                                                                                                                                                                                                                                          |
| Existing         | OpenPGP.js 6.3.3 (no PQC code, latest release); GnuPG 2.4.9 recorded at migration (no RFC 9980 signing)                                                                                                                                                                                                                                                                                                                              |
| Candidates       | rPGP 0.21 (`pqc` feature, RustCrypto `ml-dsa` and `slh-dsa` crates); Sequoia 2.4+ (OpenSSL or RustCrypto backend); GnuPG 2.5 (RFC 9980 encryption support in 2.5.24); OpenPGP.js (none)                                                                                                                                                                                                                                              |
| Selected         | `rsopv` (rpgpie-sop 0.12.0, rPGP 0.21.1, SOP verification subset) and `sqop` (sequoia-sop 0.38.0, Sequoia 2.5.1 on OpenSSL 3.5.9), both built by `tools/pqc-openpgp` from its `Cargo.lock`; `pqc-openpgp` on sequoia-openpgp 2.5.1 (OpenSSL) for key generation and inspection                                                                                                                                                       |
| License          | rpgpie-sop and rPGP: MIT OR Apache-2.0; sequoia-sop: GPL-2.0-or-later; sequoia-openpgp: LGPL-2.0-or-later; OpenSSL: Apache-2.0. Build and verification tooling only; nothing ships in the site. The `UNLICENSED` package statically links LGPL sequoia-openpgp, and its `sqop` binary links GPL sequoia-sop: fine for undistributed internal tools, but distributing a binary carries LGPL or GPL obligations (owner's legal review) |
| Security         | No published audit of either implementation's RFC 9980 code found. Side channels not assessed. Interop and negative tests: `tools/pqc-openpgp/tests/interop.rs`                                                                                                                                                                                                                                                                      |
| Interoperability | Both implementations sign and verify each other's signatures for algorithms 30 to 34; both decrypt the Argon2-protected keys `pqc-openpgp` writes                                                                                                                                                                                                                                                                                    |
| Independence     | Different parsers and different ML-DSA and SLH-DSA arithmetic: RustCrypto in rPGP, OpenSSL in this Sequoia build. Using Sequoia's RustCrypto backend instead would share primitives with rPGP and was rejected for that reason                                                                                                                                                                                                       |
| Nix              | `pqcOpenpgpFor` builds all three binaries from `tools/pqc-openpgp/Cargo.lock`, so the verifiers are the versions the interop suite tests. nixpkgs' `rsop` carried rPGP 0.21.0 and its `sqop` is built on Nettle, which has no ML-DSA and rejects valid signatures; neither is used                                                                                                                                                   |
| Remaining risk   | Both projects are young in their PQC code; a shared upstream mistake in the RFC reading would pass both. The RFC 9980 test vectors are not yet run as a separate check                                                                                                                                                                                                                                                               |

## `pqc-openpgp` (custom code)

No CLI generates an SLH-DSA certificate or a signing-only v6 certificate:
`sq` offers only the composite suites, and the SOP `generate-key` profiles add
an ML-KEM encryption subkey. The tool therefore calls Sequoia's key generation
and certificate APIs directly. It implements no cryptography, never signs a
message and never verifies one. It is about 350 lines, uses clap for argument
parsing, refuses unencrypted keys outside TEST-ONLY fixtures, never overwrites
a file, and writes keys with mode 0600. It protects secret keys with Argon2id
and AES-256-OCB: RFC 9580 section 3.7.2 recommends Argon2, and the parameters
are RFC 9106 section 4's first recommended option (1 pass, 4 lanes, 2 GiB),
the most both rPGP (a 2 GiB cap) and Sequoia's standard policy accept.
Sequoia's own default for v6 keys is iterated S2K with AES-128-OCB. It can be dropped once a maintained
CLI exposes the same options.

The package also builds the two verifiers as thin `main` functions over
`sop::cli::main`: `rsopv` with the SOP verification subset, so it has no
`sign` subcommand, and `sqop` on Sequoia's OpenSSL backend with the standard
policy.

| Crate             | Version | Purpose                                                              | Note                                                                    |
| ----------------- | ------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `sequoia-openpgp` | 2.5.1   | Key generation, packet handling                                      | `crypto-openssl`, `compression`; bindgen needs libclang (`bindgenHook`) |
| `clap`            | 4.6.10  | Argument parsing                                                     | Replaced a hand-written parser                                          |
| `anyhow`          | 1.0.105 | Errors                                                               | Raised from 1.0.100 for RUSTSEC-2026-0190                               |
| `serde_json`      | 1.0.145 | JSON output                                                          |                                                                         |
| `sop`             | 0.8.2   | The SOP interface and command line of `rsopv` and `sqop`             | MIT OR Apache-2.0; feature `cli`                                        |
| `rpgpie-sop`      | 0.12.0  | rPGP behind `sop`, feature `pqc`: `rsopv` and the interop suite      | MIT OR Apache-2.0                                                       |
| `sequoia-sop`     | 0.38.0  | Sequoia behind `sop`, feature `crypto-openssl`: `sqop` and the suite | GPL-2.0-or-later                                                        |
| `tempfile`        | 3.27.0  | Test-only: scratch directories removed on drop                       | Already in the lockfile through Sequoia                                 |

The interop suite (`tools/pqc-openpgp/tests/interop.rs`) calls both
implementations through the `sop` trait instead of their CLIs, and locates
composite components through Sequoia's typed signature fields instead of byte
offsets. It replaced a shell script that parsed exit codes.

RustSec, from the advisory database archive downloaded on 2026-12-04, matched
the 363 locked registry crate versions (341 names). The five hits all come
through rPGP 0.21, which pins the affected versions: RUSTSEC-2025-0144
(`ml-dsa` signing timing), RUSTSEC-2026-0387 (`crypto-bigint`),
RUSTSEC-2026-0620 (`curve25519-dalek`, AVX-512 backend only),
RUSTSEC-2023-0071 (`rsa`) and RUSTSEC-2026-0543 (`chrono`, unmaintained).
`just osv` later reported GHSA-5x2r-hc65-25f9 and GHSA-h37v-hp6w-2pp8 in the
same `ml-dsa` 0.0.4; both are verification defects whose effect the
two-verifier rule turns into a refusal. `osv-scanner.toml` records the evidence
for every entry; rPGP
therefore only verifies, and `rsopv` cannot sign. `cargo audit` is not used because it
clones the database from GitHub.

## Advisory recheck on 5 December 2026

The crates.io release API reports the locked production parents as their
latest stable releases: pgp 0.21.1, rpgpie 0.12.1, rpgpie-sop 0.12.0, sop
0.8.2, sequoia-sop 0.38.0 and sequoia-openpgp 2.5.1. None of those or the
five affected locked crate versions was yanked. pgp requires ml-dsa
`^0.0.4`, dalek `^4.1.3` and rsa `^0.9.10`. crypto-bigint 0.5.5 reaches
the verification stack through elliptic-curve and cx448. rpgpie and sop
require chrono 0.4. The following limits retain the exceptions only to the
existing review deadline. [pgp release dependencies](https://crates.io/api/v1/crates/pgp/0.21.1/dependencies).

| Advisory                                                                   | Locked                 | First patched | Disposition                                                                                                                                       |
| -------------------------------------------------------------------------- | ---------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| [RUSTSEC-2025-0144](https://rustsec.org/advisories/RUSTSEC-2025-0144.html) | ml-dsa 0.0.4           | 0.1.0-rc.3    | Timing of signing. Production uses Sequoia/OpenSSL for this operation.                                                                            |
| [RUSTSEC-2026-0387](https://rustsec.org/advisories/RUSTSEC-2026-0387.html) | crypto-bigint 0.5.5    | 0.7.6         | The rPGP verification process works on public inputs.                                                                                             |
| [RUSTSEC-2026-0620](https://rustsec.org/advisories/RUSTSEC-2026-0620.html) | curve25519-dalek 4.1.3 | 5.1.0         | This version requires nightly for its affected AVX-512 backend. Both flake targets use stable Rust.                                               |
| [RUSTSEC-2023-0071](https://rustsec.org/advisories/RUSTSEC-2023-0071.html) | rsa 0.9.10             | 0.10.0        | Private RSA operations are absent from the verification CLI.                                                                                      |
| [RUSTSEC-2026-0543](https://rustsec.org/advisories/RUSTSEC-2026-0543.html) | chrono 0.4.45          | none          | Maintenance notice. Removing it requires a parent change.                                                                                         |
| [GHSA-5x2r-hc65-25f9](https://github.com/advisories/GHSA-5x2r-hc65-25f9)   | ml-dsa 0.0.4           | 0.1.0-rc.4    | Both stacks must accept. The locked interop suite checks the pairing on a repeated hint index.                                                    |
| [GHSA-h37v-hp6w-2pp8](https://github.com/advisories/GHSA-h37v-hp6w-2pp8)   | ml-dsa 0.0.4           | 0.1.0-rc.5    | Upstream documents incorrect coefficient reconstruction at zero and possible rejection. One verifier's acceptance cannot authorize the signature. |

The two-verifier requirement contains unilateral acceptance. A common defect
in both stacks remains possible. An affected version still ships in the
verification process. The upstream advisories and release manifests establish
the version ranges; they do not establish exhaustive coverage of the
primitives' test vectors.

## Policy layer (TypeScript)

| Need               | Selected                                              | Why                                                                                                                                                                                                                                                                                                                                                        |
| ------------------ | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Schema validation  | zod 4.6.7                                             | MIT, no dependencies, no install scripts, SLSA provenance; strict objects reject unknown fields                                                                                                                                                                                                                                                            |
| Canonical JSON     | canonicalize 5.1.0 (RFC 8785)                         | Apache-2.0, no dependencies, SLSA provenance; avoids a custom serializer                                                                                                                                                                                                                                                                                   |
| Subprocesses       | execa (existing)                                      | Argument arrays, no shell, timeouts                                                                                                                                                                                                                                                                                                                        |
| Math typesetting   | @mathjax/src 4.1.3, @mathjax/mathjax-newcm-font 4.1.3 | Apache-2.0, npm provenance, no install scripts; build time only. TeX (base, ams) to inline SVG paths in New Computer Modern: no web font or MathML, so Safari Lockdown Mode renders it; `style` removed and asserted absent (CSP `style-src-attr 'none'`); invalid TeX and other packages refused. katex stays only as an `overrides` pin for markdownlint |
| HTML parsing (CSP) | jsdom (existing)                                      | Extracts inline scripts without running them; avoids regex HTML parsing                                                                                                                                                                                                                                                                                    |
| Classical OpenPGP  | OpenPGP.js (existing)                                 | Third independent implementation for the classical role                                                                                                                                                                                                                                                                                                    |

## Custom code that remains

- **`lib/pqc/evaluate.ts`: policy semantics.** No library implements this
  site's policy. It calls only the injected checker for cryptography.
  `tests/unit/pqc-scenarios.test.ts` covers it, and a mutation check confirmed
  that the suite kills disabled guards.
- **`lib/pqc/checker.ts`: running two SOP tools and comparing their results.**
  It parses only the SOP `VERIFICATIONS` format.
- **`lib/site/inline-script-hashes.ts`: hashing inline scripts.** Hashing uses
  `node:crypto` and parsing uses jsdom.
- **`tools/pqc-openpgp/tests/interop.rs`: corrupting a composite component.**
  It finds the component's bytes through Sequoia's parsed signature and flips
  one bit inside them; a mutation check confirmed that skipping the corruption
  or the truncation makes the suite fail.
