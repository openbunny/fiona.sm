# Dependency decisions

Decisions on the post-quantum migration's OpenPGP stack and libraries, the
advisory exceptions in `osv-scanner.toml`, the npm overrides and the ESLint
plugins run outside their declared peer range, with the evidence behind each.
[AGENTS.md §9](../../AGENTS.md#9-dependency-hygiene) states the rules these
decisions apply.

## OpenPGP implementations

| Field            | Decision                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Functionality    | Generate, sign and verify RFC 9980 v6 signatures; check each signature with two independent implementations                                                                                                                                                                                                                                                                                                                          |
| Existing         | At migration, OpenPGP.js 6.3.3 (no PQC code) and GnuPG 2.4.9 (no RFC 9980 signing)                                                                                                                                                                                                                                                                                                                                                   |
| Candidates       | rPGP 0.21 at selection (`pqc` feature, RustCrypto `ml-dsa` and `slh-dsa` crates); Sequoia 2.4+ (OpenSSL or RustCrypto backend); GnuPG 2.5 (RFC 9980 encryption support in 2.5.24); OpenPGP.js (none)                                                                                                                                                                                                                                 |
| Selected         | `rsopv` (rpgpie-sop over rPGP, SOP verification subset) and `sqop` (sequoia-sop over Sequoia on OpenSSL), both built by `tools/pqc-openpgp` from its `Cargo.lock`; `pqc-openpgp` on sequoia-openpgp (OpenSSL) for key generation and inspection. `Cargo.lock` holds the versions and `verifierFloors` in `lib/pqc/verifier-floors.ts` the lowest the gate accepts                                                                    |
| License          | rpgpie-sop and rPGP: MIT OR Apache-2.0; sequoia-sop: GPL-2.0-or-later; sequoia-openpgp: LGPL-2.0-or-later; OpenSSL: Apache-2.0. Build and verification tooling only; nothing ships in the site. The `UNLICENSED` package statically links LGPL sequoia-openpgp, and its `sqop` binary links GPL sequoia-sop: fine for undistributed internal tools, but distributing a binary carries LGPL or GPL obligations (owner's legal review) |
| Security         | No published audit of either implementation's RFC 9980 code found. Side channels not assessed. Interop and negative tests: `tools/pqc-openpgp/tests/interop.rs`                                                                                                                                                                                                                                                                      |
| Interoperability | Both implementations sign and verify each other's signatures for algorithms 30 to 34; both decrypt the Argon2-protected keys `pqc-openpgp` writes                                                                                                                                                                                                                                                                                    |
| Independence     | Different parsers and different ML-DSA and SLH-DSA arithmetic: RustCrypto in rPGP, OpenSSL in this Sequoia build. Using Sequoia's RustCrypto backend instead would share primitives with rPGP and was rejected for that reason                                                                                                                                                                                                       |
| Nix              | `pqcOpenpgpFor` builds all three binaries from `tools/pqc-openpgp/Cargo.lock`, so the verifiers are the versions the interop suite tests. nixpkgs' `rsop` carried rPGP 0.21.0 when this was decided, and its `sqop` is built on Nettle, which has no ML-DSA and rejects valid signatures; neither is used                                                                                                                            |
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

`tools/pqc-openpgp/Cargo.toml` and `Cargo.lock` hold each crate's version.

| Crate             | Purpose                                                              | Note                                                                    |
| ----------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `sequoia-openpgp` | Key generation, packet handling                                      | `crypto-openssl`, `compression`; bindgen needs libclang (`bindgenHook`) |
| `clap`            | Argument parsing                                                     | Replaced a hand-written parser                                          |
| `anyhow`          | Errors                                                               | Raised from 1.0.100 for RUSTSEC-2026-0190                               |
| `serde_json`      | JSON output                                                          |                                                                         |
| `sop`             | The SOP interface and command line of `rsopv` and `sqop`             | MIT OR Apache-2.0; feature `cli`                                        |
| `rpgpie-sop`      | rPGP behind `sop`, feature `pqc`: `rsopv` and the interop suite      | MIT OR Apache-2.0                                                       |
| `sequoia-sop`     | Sequoia behind `sop`, feature `crypto-openssl`: `sqop` and the suite | GPL-2.0-or-later                                                        |
| `tempfile`        | Test-only: scratch directories removed on drop                       | Already in the lockfile through Sequoia                                 |

The interop suite (`tools/pqc-openpgp/tests/interop.rs`) calls both
implementations through the `sop` trait instead of their CLIs, and locates
composite components through Sequoia's typed signature fields instead of byte
offsets. It replaced a shell script that parsed exit codes.

RustSec, from the advisory database archive downloaded on 2026-12-04, matched
five advisories in the locked registry crates: RUSTSEC-2025-0144 (`ml-dsa`
signing timing), RUSTSEC-2026-0387 (`crypto-bigint`), RUSTSEC-2026-0620
(`curve25519-dalek`, AVX-512 backend only), RUSTSEC-2023-0071 (`rsa`) and
RUSTSEC-2026-0543 (`chrono`, unmaintained). `just osv` later reported
GHSA-5x2r-hc65-25f9 and GHSA-h37v-hp6w-2pp8 in the same `ml-dsa` 0.0.4; both
are verification defects whose effect the two-verifier rule turns into a
refusal. `osv-scanner.toml` records the evidence for every entry; rPGP
therefore only verifies, and `rsopv` cannot sign. `cargo audit` is not used
because it clones the database from GitHub.

## Advisory exceptions

On 9 December 2026 the crates.io release API reported the locked production
parents as their latest stable releases: pgp 0.22.0, rpgpie 0.13.0,
rpgpie-sop 0.13.0, sop 0.8.2, sequoia-sop 0.38.0 and sequoia-openpgp 2.6.0.
None of those or the five affected locked crate versions was yanked. pgp
0.22.0 requires ml-dsa `^0.0.4`, curve25519-dalek `^4.1.3` and rsa
`^0.9.10`, and rpgpie 0.13.0 requires rsa `^0.9.7`. crypto-bigint 0.5.5
reaches the verification stack through elliptic-curve and cx448. chrono
arrives only through sop 0.8.2, which requires `^0.4.10`. The exceptions
hold only to the review deadline in `osv-scanner.toml`.
[pgp release dependencies](https://crates.io/api/v1/crates/pgp/0.22.0/dependencies).

| Advisory                                                                   | Locked                 | First patched | Disposition                                                                                                                         |
| -------------------------------------------------------------------------- | ---------------------- | ------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| [RUSTSEC-2025-0144](https://rustsec.org/advisories/RUSTSEC-2025-0144.html) | ml-dsa 0.0.4           | 0.1.0-rc.3    | Timing of signing. Production uses Sequoia/OpenSSL for this operation.                                                              |
| [RUSTSEC-2026-0387](https://rustsec.org/advisories/RUSTSEC-2026-0387.html) | crypto-bigint 0.5.5    | 0.7.6         | The rPGP verification process works on public inputs.                                                                               |
| [RUSTSEC-2026-0620](https://rustsec.org/advisories/RUSTSEC-2026-0620.html) | curve25519-dalek 4.1.3 | 5.1.0         | This version requires nightly for its affected AVX-512 backend. Both flake targets use stable Rust.                                 |
| [RUSTSEC-2023-0071](https://rustsec.org/advisories/RUSTSEC-2023-0071.html) | rsa 0.9.10             | 0.10.0        | Private RSA operations are absent from the verification CLI.                                                                        |
| [RUSTSEC-2026-0543](https://rustsec.org/advisories/RUSTSEC-2026-0543.html) | chrono 0.4.45          | none          | Maintenance notice. Removing it requires a sop release without chrono.                                                              |
| [GHSA-5x2r-hc65-25f9](https://github.com/advisories/GHSA-5x2r-hc65-25f9)   | ml-dsa 0.0.4           | 0.1.0-rc.4    | Both stacks must accept. The locked interop suite checks the pairing on a repeated hint index.                                      |
| [GHSA-h37v-hp6w-2pp8](https://github.com/advisories/GHSA-h37v-hp6w-2pp8)   | ml-dsa 0.0.4           | 0.1.0-rc.5    | Incorrect coefficient reconstruction at zero makes rPGP reject a valid signature; a rejection by either verifier ends in a refusal. |

The two-verifier requirement contains unilateral acceptance. A common defect
in both stacks remains possible. An affected version still ships in the
verification process. The upstream advisories and release manifests establish
the version ranges; they do not establish exhaustive coverage of the
primitives' test vectors.

## Policy layer (TypeScript)

| Need               | Selected                                              | Why                                                                                                                                                                                                                                                                                               |
| ------------------ | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Schema validation  | zod 4.6.7                                             | MIT, no dependencies, no install scripts, SLSA provenance; strict objects reject unknown fields                                                                                                                                                                                                   |
| Canonical JSON     | canonicalize 5.1.0 (RFC 8785)                         | Apache-2.0, no dependencies, SLSA provenance; avoids a custom serializer                                                                                                                                                                                                                          |
| Subprocesses       | execa (existing)                                      | Argument arrays, no shell, timeouts                                                                                                                                                                                                                                                               |
| Math typesetting   | @mathjax/src 4.1.3, @mathjax/mathjax-newcm-font 4.1.3 | Apache-2.0, npm provenance, no install scripts; build time only. TeX (base, ams) to inline SVG paths in New Computer Modern: no web font or MathML, so Safari Lockdown Mode renders it; `style` removed and asserted absent (CSP `style-src-attr 'none'`); invalid TeX and other packages refused |
| HTML parsing (CSP) | jsdom (existing)                                      | Extracts inline scripts without running them; avoids regex HTML parsing                                                                                                                                                                                                                           |
| Classical OpenPGP  | OpenPGP.js (existing)                                 | Third independent implementation for the classical role                                                                                                                                                                                                                                           |

## Site, font and CLI dependencies

<!-- cspell:ignore libvips napi -->

| Need                 | Selected                                                          | Why                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| -------------------- | ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CV PDF viewer        | pdfjs-dist 6.5.438                                                | Apache-2.0, no install scripts, optional `@napi-rs/canvas` for Node rendering. Mozilla's PDF.js is the reference PDF reader and the only maintained browser PDF renderer; the alternative is the browser's built-in viewer, which the site cannot frame under `frame-src 'none'`. Shipped to `/cv` only, as a lazy dynamic import (`components/cv-viewer.tsx`), with its worker copied from the same package to `/vendor/pdf.worker.min.mjs` (`scripts/copy-pdf-worker.ts`), same-origin, under `worker-src 'self'` on `/cv` alone. The build also reads the compiled CV's annotations with the same package (`lib/publish/pdf-links.ts`). `tests/unit/pdfjs-no-eval.test.ts` asserts both shipped builds contain no `eval`, `Function(` or `isEvalSupported`, except one unreachable core-js `Function("return this")()` fallback; the CSP forbids `unsafe-eval` in production. The only PDF it parses is the owner-signed `cv.pdf`, built from `cv/` and gate-checked for active content (`lib/publish/pdf-active-content.ts`), so a crafted PDF is not a visitor-reachable input |
| Image encoding       | sharp 0.35.6                                                      | Apache-2.0, development only, no install script (platform binaries arrive as optional `@img/sharp-*` and `@img/sharp-libvips-*` packages). Decodes the site's own SVG mark and encodes the PNG icons (`bun run icons`, `lib/images/svg-png.ts`) and checks committed icon bytes in tests (`tests/unit/committed-icons.test.ts`). It never sees visitor or untrusted input; libvips' history of decoder flaws is in parsing formats this build does not accept. `bun install --ignore-scripts` means its build script never runs                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| CLI argument parsing | commander 15.1.0                                                  | MIT, no dependencies, no install scripts. Parses the owner-facing commands in `cli/cv.ts` and `cli/pqc.ts` and the signing options `cli/shared/signing.ts` adds; a hand-written parser in the signing path is the alternative and has no reason to exist. Runs on the owner's machine and in CI, not in the exported site                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| CLI logging          | consola 3.4.2                                                     | MIT, no dependencies, no install scripts. Writes the signing commands' log lines to stderr (`cli/shared/signing.ts`) so stdout carries only the requested output, such as `canary renew --dry-run`'s plaintext. Tests set its level to silence it (`cli/manifest.test.ts`). Not shipped to the site                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Web fonts            | @fontsource/marcellus 5.3.1, @fontsource/cormorant-garamond 5.3.1 | SIL Open Font License 1.1, no dependencies, no install scripts. `next/font/local` self-hosts the packages' woff2 files (`app/fonts.ts`) and the share cards read their woff files (`lib/images/font-files.ts`), because the CSP permits no remote font host (AGENTS.md §5). The packages are the upstream font projects' release channel; `knip` lists them as ignored dependencies because they are read by file path, not imported. `lib/images/og-fonts.test.ts` keeps the app and card fonts on the same packages                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

## npm overrides

`katex` is the one entry in `package.json` `overrides`. On 9 December 2026,
removing it made `just osv` and `bun audit` report its advisory through the
parents below. `bun pm why <package>` shows the current path.

<!-- cspell:ignore pmpm -->

| Override | Pin    | Advisory (first fixed)       | Held by                                                                                                                                   |
| -------- | ------ | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `katex`  | 0.19.1 | GHSA-238p-pmpm-9mq7 (0.18.2) | micromark-extension-math 3.1.0 requires `^0.16.0` and resolves 0.16.47; reached through markdownlint 0.42.2 from markdownlint-cli2 0.24.2 |

## ESLint 10 peer ranges

`eslint-config-next` 16.5.1 brings in `eslint-plugin-react` 7.37.5,
`eslint-plugin-jsx-a11y` 6.10.2 and `eslint-plugin-import` 2.32.0, whose
`peerDependencies` declare eslint 9 at most, while `package.json` pins eslint
10.16.0. ESLint 9 reached end of life on 2026-08-06
([version support](https://eslint.org/version-support/)). On 9 December 2026,
after the bump to `eslint-config-next` 16.5.1, a planted `react/jsx-key` and a
planted `jsx-a11y/alt-text` violation were both reported on ESLint 10. ESLint
aborts the run when a rule throws: a rule calling `context.getScope()`, which
ESLint 10 removed, failed `lintText` with a `TypeError`. A rule broken by the
upgrade therefore fails the lint rather than passing a file unchecked. The gap
closes when
[eslint-plugin-react#4022](https://github.com/jsx-eslint/eslint-plugin-react/issues/4022)
ships.

## Custom code that remains

- **`lib/pqc/evaluate.ts`, `lib/pqc/policy-transition.ts` and
  `lib/pqc/classical-profile.ts`: policy semantics, successor rules and the
  classical profile.** No library implements this site's policy. None of
  them performs cryptography; `evaluate.ts` calls the injected checker for
  it.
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
