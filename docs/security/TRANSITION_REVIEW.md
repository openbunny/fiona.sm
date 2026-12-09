# Signing transition review, 5 December 2026

## Baseline

The local branch was `main` at `2d5958893c957ca5f91d647f8dcbb9a79ff418b3`, even with its local upstream reference. The initial index contained 19 staged citation-system paths. The working tree matched the index. The revision agent had left an empty open-item list. No addressable Claude session was exposed. Copies used for parallel work included the staged files.

The Nix Darwin verifier authenticated epoch 1 against the repository pin `dbfb7a75c394e71622225f0d650ebc261f621cd16e4d1904776be62ed576cc42`. The current artifacts had these SHA-256 digests.

| Path                      | SHA-256                                                          |
| ------------------------- | ---------------------------------------------------------------- |
| /canary.asc               | 4ac09b0debb01a7716a721ee1a889a657738ad5381cc0b105ece355a2c533651 |
| /posts.asc                | a45ff3b1a6599fdb4450a5de93a7fef4a3b6e68185568e3a85a74587b7264a4d |
| /.well-known/security.txt | b62d0799ffe36a84860a7dc94eeaafc1c19e35a59f762780c11c4d690ab584d5 |

All six pre-existing built article texts matched their public companions. Five were listed in the signed manifest. The staged citation article already lacked a manifest entry. The migration article matched revision `ce4839cb66961da1c0f4756340b40500ea2d27e9d04359fc06557923d4535cda`. The baseline state, site, rendering and policy-scenario suites passed 84 tests.

## Findings

| Priority and confidence | Path and check                                                                                   | Consequence and disposition                                                                                          |
| ----------------------- | ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| High, confirmed         | Inspect the planner's sidecar reuse condition against a re-clearsigned wrapper at the same path. | Reusing an old sidecar prevents valid release. Require signatures over the final bytes.                              |
| Medium, confirmed       | Compare ArmorBlock's preformatted text and copy control with the verified cleartext.             | Unsigned armor metadata shared the statement's reading surface. Bind the display and clipboard to the verified body. |
| Medium, confirmed       | Trace declaredPreviousHash in verify-asc.                                                        | Chain metadata came from raw wrapper text. Read the verified body and retain the predecessor's whole-file digest.    |
| Medium, confirmed       | Inspect verify JSON when no independent digest or retained state is supplied.                    | Anchor provenance was omitted. A local state file could cause a report to say witnessed.                             |
| Medium, confirmed       | Inspect the historical migration route with a successor pin.                                     | A shared component received current state inside the signed article. Bind the historical example to epoch 1.         |

## Edge and administration

On 5 December a hostname-verified IPv6 connection from the Mac to `fiona.sm` negotiated TLS 1.3, `TLS_AES_256_GCM_SHA384` and `X25519MLKEM768`. A separate SNI handshake supplied a P-256 leaf, a P-256 WE1 intermediate and a cross-signed P-384 GTS Root R4. OpenSSL 3.5.9 verified the leaf for server authentication against the Nix NSS bundle through WE1 to its trusted GTS Root R4. These observations cover the chosen endpoints and client. Alternate chains, edge locations, backup certificates and renewal remain unmeasured.

Recheck from the project shell with the public handshake diagnostic. It prints key and path information and discards TLS session output. Each connection can create normal server logs.

```bash
nix develop .#agent -c fiona-run bash scripts/check-edge-tls.sh
```

| Surface                   | Evidence and scope                                                                                                                                                                                                                                                                                                      | Owner action, acceptance and reversal                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Browser authentication    | The selected path uses a P-256 CA key in WE1.                                                                                                                                                                                                                                                                           | Confirm managed primary and backup packs and March browser compatibility with the provider. Retain the working pack while testing renewals and alternative client paths. A repeat handshake must validate with each supported client. A failed trial should return to a still-valid supported pack.                                                                                                                                                                                                                        |
| Certificate control       | The advanced order schema offers CA, hostnames, DCV and validity. A selectable P-384 leaf was not established. Custom certificates on Business or Enterprise transfer issuance and renewal responsibility to the owner. Plan, cost, custody and entitlements are unknown.                                               | Keep managed issuance pending a demonstrated chain requirement that it cannot meet. Obtain a quote, renewal design, backup-chain inventory and owner approval before any order or CT-visible action. [Order schema](https://developers.cloudflare.com/api/resources/ssl/subresources/certificate_packs/methods/create/), [custom certificates](https://developers.cloudflare.com/ssl/edge-certificates/custom-certificates/).                                                                                              |
| Worker egress             | The deployed-source topology is static assets plus a miss handler that reads the local ASSETS binding. There is no configured SSH origin, Tunnel or third-party Worker fetch destination in that handler. Storage encryption and edge administration are unknown.                                                       | Record the current zone-wide Automatic key exchange and Compliance requirements before changing anything. Inventory every outbound destination first. Retain automatic negotiation unless compatible destinations and a requirement justify restriction. Revert to the recorded preference if a destination fails. The old origin PQ API is deprecated. [Provider scope](https://developers.cloudflare.com/ssl/origin-configuration/automatic-key-exchange/).                                                              |
| Public reads              | Anonymous GET with both `*/*` and `text/markdown` produced identical expected bytes for the canary, epoch-1 policy and security.txt. The canary page returned HTML for both. Robots returned plain text. One access path cannot establish account settings or all crawler outcomes.                                     | Check managed robots, AI Crawl Control, Markdown conversion and WAF separately. Where an actual challenge blocks public evidence, restrict an exception to GET/HEAD and the affected paths. Keep controls elsewhere. Compare decoded bytes and MIME types under both Accept values. If HTML negotiates Markdown, verify cache variation and content signals separately. Revert a failing rule to its saved version. [Markdown negotiation](https://developers.cloudflare.com/fundamentals/reference/markdown-for-agents/). |
| DNS and mail              | The local recursive resolver returned Proton MX and CAA records admitting multiple issuers. Its DS lookup returned no answer record. That lookup alone does not validate the delegation.                                                                                                                                | At the registrar, confirm domain lock, recovery contacts and DS against the authoritative DNSKEY. Before restricting CAA, inventory managed issuance, fallback CAs, wildcard renewal and DCV. Preserve existing DNS and decryption through a mail-client trial. Use a staged DNSSEC rollover with validated overlap. [DNSSEC](https://developers.cloudflare.com/dns/dnssec/).                                                                                                                                              |
| Repository administration | The configured SSH remote is GitHub. Git uses OpenPGP commit signing. Neither identifies the negotiated SSH group, host key, user key or CA signature algorithm. The user SSH config contains a canonicalization directive and system config includes other files. No authentication or config execution was necessary. | Retain working hardware authentication and independent recovery access. Evaluate released SSH ML-DSA-44/Ed25519 only after service, hardware and agent compatibility is documented. The ML-DSA-87/P-384 change is a development commit. Use a reviewed pinned client and independently verified host key when the owner next connects. [OpenSSH releases](https://www.openssh.org/releasenotes.html), [development change](https://github.com/openssh/openssh-portable/commit/fc6f265302adcbf88c5b4273e9cc9f4e5f81ab94).   |
| Accounts                  | Registrar, Cloudflare, GitHub and email account policy, active sessions, recovery custody and deploy-token scope require owner access.                                                                                                                                                                                  | Inventory existing passkeys/security keys and independent recovery methods per account, check exact hardware advisories, restrict the deployment credential to the required account/Worker scope, review alerts and preserve a working administrator during any migration. Verify recovery inventory without consuming a code. [GitHub account authentication](https://docs.github.com/en/authentication/securing-your-account-with-two-factor-authentication-2fa/configuring-two-factor-authentication).                  |

## Verification and release

The independent SOP implementations now compare the primary and signing-key
fields in their reported order and agree on the signature time. Monitoring
records the logical policy origin, epoch, digest, signing times and local
observation time. First observation has no earlier evidence. Use
`--require-current --require-existing-state` for subsequent monitoring.
Retain older state when explicitly migrating, importing or resetting a file.
A local clock or retained file cannot establish an external observation.

The software fixtures exercised v4 and v6 P-521 and P-384 transitions and
daily and spare signing subkeys. A separate disposable GnuPG fixture restored
encrypted software keys and verified signatures from both restored subkeys.
Hardened card custody and production backup restoration still need owner
evidence. The staged [owner procedure](OWNER_TRANSITION.md) begins with a
public certificate and a hardware/custody decision. No production key or
signature was used to generate a replacement artifact during development.

## Candidate checks

The six-post export includes the transition follow-up. Its [archived
text](../../public/posts/what-a-key-transition-preserves/adf6f53b31dca26212827625096c6f461fe6ee46a6a2136210c2a4796294d707.txt)
contains the signature figure's caption, the verification formula and the
4 December Proton Mail migration remark. All 18 cited references resolve
within the rendered follow-up. Each of the five previously signed articles
retains its manifest digest. All 14 article companions and revisions present
at the baseline commit matched their original bytes. The earlier migration article retains
a bibliography defect outside its signed text: its links name 25 distinct
reference targets, of which six appear in the rendered bibliography.

The source GIF and the lossless WebP decode to the same 18 frames. Each
frame lasts 70 ms. The animation loops indefinitely, and the reduced-motion
PNG matches the first frame.

The classical and both post-quantum signatures on the three epoch-1 artifacts
verified against the repository pin. The six-post manifest dry run writes
only the reviewed plaintext to stdout. The release build reports one missing
entry for the follow-up and exits with status 2. Publishing requires the
owner's signed manifest and both detached signatures over its final bytes;
`f788d20` published the follow-up with both.
