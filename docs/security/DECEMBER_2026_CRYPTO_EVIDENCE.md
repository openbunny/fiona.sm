# december 2026 cryptography evidence ledger

Reference date: 2026-12-03. The coding agent fetched every source below on 2026-12-03 between 23:13 and 23:14 UTC (2026-12-04 local) with read-only GET requests; each claim comes only from text retrieved in that run. Items it could not retrieve are marked "carried-forward handoff assertion (not retrieved)" and repeat the owner's handoff without verification.

## sources

### 1. anthropic formal-math lattices readme

- url: <https://github.com/anthropics/formal-math/blob/main/lattices/README.md> (text read from the raw.githubusercontent.com copy)
- title: "Four papers on lattices: a Lean 4 formalization"
- publication date: not stated in the retrieved text. Cloudflare (source 3) says Anthropic published the papers on 2026-11-30; CIRG (source 2) says Anthropic shared them with reviewers on 2026-11-16.
- retrieved: yes, 200 (both urls)
- claim: four papers; results "discovered by an internal research Claude model" and formalized in Lean 4 by AI models. One theorem gives a quantum program that solves search Module-LWE in quasi-polynomial time for fixed rank. The readme states: "The results are asymptotic, and the algorithms are not practical for the parameter sets of ML-KEM and ML-DSA."
- scope/assumptions: asymptotic complexity on a defined quantum word-RAM model. The readme says whether the Lean statements match the papers "is for the reader to judge".
- status: verified primary (the claimant's own artifact; the claims are not independently assessed here)
- relevance: ML-DSA-65+Ed25519 under RFC 9980 rests on Module-LWE and Module-SIS.
- consequence: none for parameter choice; the readme itself rules out practicality at standardized parameters.

### 2. CIRG statement 1

- url: <https://cirg.org/statements/1/>
- title: "Initial Assessment of Anthropic's Findings on Lattice Cryptography"
- publication date: 2026-11-30 (event: results shared 2026-11-16)
- retrieved: yes, 200
- claim: at present, the attack needs "vastly more computation than the best previously known attacks" on ML-KEM and ML-DSA; its scale is "galactic". Even 2^1000 quantum operations would be far below its cost for ML-KEM-512 and ML-DSA-44. The speedup grows with ring degree n, while ML-KEM and ML-DSA keep n=256 and raise the rank k. Anthropic reported no classical improvement on mainstream lattice systems. CIRG recommends continuing the PQC transition, choosing "the highest security level each application can support", using hybrids that combine different mathematical foundations, and designing for agility. CIRG expects the attack "will be improved in the near future".
- scope/assumptions: an initial assessment; the authors used AI models to estimate the attack's cost.
- status: independent assessment
- relevance: supports the hybrid design and favours the higher ML-DSA level.
- consequence: consider ML-DSA-87+Ed448 or an additional SLH-DSA signature alongside the MUST profile.

### 3. cloudflare, "pq-is-still-safe"

- url: <https://blog.cloudflare.com/pq-is-still-safe/>
- title: "Post-quantum cryptography is still safe" (JP Aumasson, Mari Galicer, Christopher Patton, Bas Westerbaan)
- publication date: 2026-12-01; modified 2026-12-03
- retrieved: yes, 200
- claim: the research "is purely theoretical, and does not impact the security of deployed cryptosystems". A straightforward implementation would need billions of logical qubits. The attack on ML-DSA would cost about 2^x with x > 1000. An update note dated 2026-12-03 says: "Based on our own risk analysis and the NSA's joint statement, we have accelerated our timeline to be fully post-quantum from 2029 to 2027."
- scope/assumptions: vendor analysis based on the papers' own estimates.
- status: secondary reported (vendor commentary on primary research); the 2027 target is verified primary for Cloudflare's own plan
- relevance: Cloudflare serves fiona.sm, so its timeline affects the site's TLS.
- consequence: none for the OpenPGP key; TLS PQ follows Cloudflare's defaults.

### 4. NCSC statement pdf

- url: <https://www.ncsc.gov.uk/sites/default/files/2026-12/NCSC-statement-on-recent-post-quantum-cryptography-research_0.pdf>
- title: not retrieved (the response was an HTML "Page not found" page)
- retrieved: no, 404
- claim: none; carried-forward handoff assertion (not retrieved)
- status: not retrieved
- relevance: unknown
- consequence: none

### 5. OpenAI, joint statement

- url: <https://openai.com/index/joint-statement-post-quantum-cryptography/>
- title: "Joint statement on transition to post-quantum cryptography"
- publication date: 2026-12-02
- retrieved: yes, 200
- claim: Amazon, Anthropic, Apple, Cloudflare, Google, Microsoft, OpenAI and Oracle "strongly support the guidance issued by the U.S. government" to move to the NIST PQC algorithms "as soon as possible".
- status: verified primary (policy statement; no technical content)
- relevance: indirect.
- consequence: none beyond confirming that NIST algorithms are the migration target.

### 6. Anthropic, joint statement

- url: <https://www.anthropic.com/news/joint-statement-post-quantum-cryptography>
- title: as in source 5
- publication date: 2026-12-02; modified 2026-12-03
- retrieved: yes, 200
- claim: same text and the same eight signatories as source 5. Its "guidance" link points to source 7.
- status: verified primary
- relevance and consequence: as in source 5.

### 7. CISA / ONCD / NSA joint statement

- url: <https://www.cisa.gov/news-events/news/joint-statement-recent-advances-cryptographic-and-cybersecurity-capabilities>
- title: "Joint Statement on Recent Advances in Cryptographic and Cybersecurity Capabilities"
- publication date: released 2026-12-02
- retrieved: yes, 200
- claim: "American SI companies have disclosed discoveries that impact the security of some cryptography currently in use." The agencies' "current assessment ... is that recent SI advances do not present an immediate and widespread threat to that cryptography". It cites Executive Order 14412 (June) as accelerating PQC readiness.
- scope/assumptions: the statement does not say which cryptography is affected.
- status: verified primary (government statement without technical detail)
- relevance: Ed25519 is neither named nor excluded.
- consequence: treat the gap as an unknown; it is not evidence of an Ed25519 break.

### 8. ASD/ACSC blog

- url: <https://www.cyber.gov.au/blog/ai-and-the-future-of-cryptography>
- retrieved: no (curl error 92, HTTP/2 stream INTERNAL_ERROR; no body)
- claim: none; carried-forward handoff assertion (not retrieved)
- status: not retrieved

### 9. NIST IR 8547

- url: <https://csrc.nist.gov/pubs/ir/8547/final>
- title: "Transition to Post-Quantum Cryptography Standards" (Moody, Perlner, Regenscheid, Robinson, Cooper)
- publication date: final 2026-10-27 (draft 2024-11-12)
- retrieved: yes, 200 (landing page only; the report pdf was not fetched)
- claim: the abstract describes NIST's transition approach and says the report supports EO 14412 and OMB M-26-15.
- status: verified primary (abstract only)
- relevance: NIST guidance sets the algorithm set RFC 9980 uses.
- consequence: none until the report body is read.

### 10. RFC 9980

- url: <https://www.rfc-editor.org/rfc/rfc9980.html>
- title: "Post-Quantum Cryptography in OpenPGP" (Kousidis, Roth, Strenzke, Wussler), Standards Track
- publication date: June 2026
- retrieved: yes, 200 (the range request was ignored and the full document returned; front matter and §§2.1, 3.5, 7, 8 read)
- claim: ML-DSA-65+Ed25519 (id 30) and ML-KEM-768+X25519 (id 35) are MUST; ML-DSA-87+Ed448 (31) and ML-KEM-1024+X448 (36) are SHOULD; SLH-DSA-SHAKE-128s/128f/256s (32–34) are MAY. PQ algorithms are v6-only, except id 35 in v4 encryption subkeys. §8.2: signing with both a PQ key and a traditional key is possible, while "signing with only PQ(/T) key material is not backwards compatible". §8.4 recommends fresh secrets.
- status: verified primary (standard)
- relevance: defines the migration target.
- consequence: add a v6 ML-DSA-65+Ed25519 key, keep the Ed25519 signature alongside it, and generate fresh key material.

### 11. cloudflare, "post-quantum-roadmap"

- url: <https://blog.cloudflare.com/post-quantum-roadmap/>
- title: "Cloudflare targets 2029 for full post-quantum security"
- publication date: 2026-04-07; modified 2026-07-15
- retrieved: yes, 200
- claim: target of 2029 including PQ authentication. Reports a Google announcement of an improved quantum algorithm for elliptic curves, shown via a zero-knowledge proof, and an Oratomic estimate of about 10,000 qubits for P-256. Long-lived keys should be upgraded first, and quantum-vulnerable crypto must eventually be disabled to prevent downgrade.
- status: secondary reported (for the Google and Oratomic results); verified primary (for Cloudflare's own plan, since superseded by source 3)
- relevance: a long-lived Ed25519 signing key is the class of key this post says to upgrade first.
- consequence: prioritise the PQ signing key over other site crypto work.

### 12. cloudflare, "workers-ml-kem-ml-dsa-support"

- url: <https://blog.cloudflare.com/workers-ml-kem-ml-dsa-support/>
- title: "Support for modern cryptographic algorithms in Workers"
- publication date: 2026-10-01
- retrieved: yes, 200
- claim: opt-in Web Crypto support for ML-KEM-768/1024 and ML-DSA-44/65/87 behind the `webcrypto_modern_algorithms` flag; "They do not provide a full migration path".
- status: verified primary
- relevance: a possible in-browser verification path; not needed for the build.
- consequence: none now.

### 13. cloudflare, "pq-ca-with-mtcs"

- url: <https://blog.cloudflare.com/pq-ca-with-mtcs/>
- title: "Building a post-quantum certificate authority with Merkle Tree Certificates"
- publication date: 2026-09-29
- retrieved: yes, 200
- claim: Cloudflare's CA will issue MTCs, targeting early 2027 for inclusion in Chrome's Quantum-resistant Root Store.
- status: verified primary
- relevance: affects TLS authentication of fiona.sm, not the OpenPGP key.
- consequence: none in this migration.

### 14. cloudflare, "ml-dsa-will-have-to-do"

- url: <https://blog.cloudflare.com/ml-dsa-will-have-to-do/>
- title: "Why we cannot wait for better post-quantum signature algorithms"
- publication date: 2026-07-09; modified 2026-08-06
- retrieved: yes, 200
- claim: better PQ signature schemes "will not be ready in time"; "ML-DSA is available today, and it will have to do".
- status: secondary reported (vendor opinion)
- relevance: supports ML-DSA over waiting.
- consequence: do not defer the migration for newer schemes.

### 15. cloudflare, "ai-driven-cryptography-discovery"

- url: <https://blog.cloudflare.com/ai-driven-cryptography-discovery/>
- title: "Using AI to chart a course for our post-quantum migration"
- publication date: 2026-09-29
- retrieved: yes, 200 (introduction read)
- claim: describes using AI to inventory Cloudflare's cryptography use, against a 2029 target.
- status: verified primary (internal process)
- relevance: low.
- consequence: none.

### 16–18. X posts

- 16: <https://x.com/sudo_overflow/status/2128369854063521822,> 2026-12-03T06:04:51Z, 200. Says macOS `/etc/ssh/crypto.conf` prefers classical ECDH; recommends `KexAlgorithms mlkem768x25519-sha256,...` in `~/.ssh/config`. The page also shows a reply attributed to @eastdakota (named Matthew Prince on the page): "Yes, we were briefed on something ... No, we can't give you all the details yet." It also shows a quoted @Cloudflare post that lists nine signatories, including SpaceX; sources 5 and 6 list eight.
- 17: <https://x.com/arberx_/status/2128314901563400219,> 2026-12-03T02:26:29Z, 200. Recommends `ssh-keygen -t mldsa44-ed25519` on macOS.
- 18: <https://x.com/petejkim/status/2128515128295579776,> 2026-12-03T15:42:07Z, 200. Says macOS ships OpenSSH 10.5 with experimental `mldsa44-ed25519`, that keys generated on 10.5 are "rejected by OpenSSH 10.6", and that Ed25519 and P-256 keys "are SECURE".
- status: social unverified (none of the version or briefing claims was checked)
- relevance: SSH only; illustrates the risk of pre-standard formats.
- consequence: use only RFC-assigned OpenPGP algorithm ids; adopt no experimental code points.

## unknowns

- X posts: text retrieved, but every factual claim in them (OpenSSH 10.5/10.6 behaviour, the briefing, the SpaceX signatory) is unverified.
- Which "cryptography currently in use" source 7 says is affected; any undisclosed government or AI-assisted cryptanalysis results.
- The "classical, slightly subexponential-time attacks on structured lattices using OpenAI's refutation of the Exponential Time Hypothesis" that CIRG mentions: no primary source was retrieved.
- Cloudflare "end-2027": source 3 states only "2027"; any month or quarter is unverified.
- NCSC and ASD positions (not retrieved).
- Live fiona.sm TLS key-exchange negotiation: measured 2026-12-08 by the
  December review (`X25519MLKEM768` negotiated by default offers from
  OpenSSL 3.5.9 and curl 8.23.0; classical-only offers also complete);
  continuing coverage is unmeasured.
- Hardware-token support for ML-DSA or SLH-DSA OpenPGP signing (no source).
- Audit status of the rPGP and Sequoia RFC 9980 implementations (no source).

## consequences for this migration

- No retrieved source reports a practical break of ML-KEM, ML-DSA or Ed25519 at standardized parameters. Sources 1–3 call the lattice result asymptotic or galactic, and source 7 assesses "no immediate and widespread threat".
- Proceed with RFC 9980 additively: fresh v6 keys (a composite ML-DSA+EdDSA identity and an SLH-DSA identity), with the Ed25519 signature retained alongside them for backward compatibility (§8.2, §8.4). The chosen profile and its rationale are in `CRYPTO_BOM.md` (Profile choice).
- Following CIRG, weigh ML-DSA-87+Ed448 or an extra SLH-DSA signature for algebraic diversity, against signature size and tool support.
- Keep crypto agility: the canary pipeline should accept more than one signature and allow a scheme to be replaced without a format change.
- Do not rotate or revoke the Ed25519 key on rumour; act on a primary disclosure or an independent assessment.
- Use only standardized algorithm ids; no experimental or pre-RFC formats.

## request log

| #   | url                                                                                                                     | utc                  | status         | bytes  | sha256                                                           | usable                        |
| --- | ----------------------------------------------------------------------------------------------------------------------- | -------------------- | -------------- | ------ | ---------------------------------------------------------------- | ----------------------------- |
| 1a  | <https://github.com/anthropics/formal-math/blob/main/lattices/README.md>                                                | 2026-12-03T23:13:18Z | 200            | 229467 | 8ebc8c9da29b0d6aa215455f63174eabd0439bab87810cb2482f08e2c8b4bb9b | yes (html; text read from 1b) |
| 1b  | <https://raw.githubusercontent.com/anthropics/formal-math/main/lattices/README.md>                                      | 2026-12-03T23:13:19Z | 200            | 7102   | 646a341e253ee4ec388eaa2ea25fc81d8c5284d1838b74d12b96c40da096f4bf | yes                           |
| 2   | <https://cirg.org/statements/1/>                                                                                        | 2026-12-03T23:13:19Z | 200            | 11053  | 778ea625971b4ceaa59a18072444ffb51cb2b8be9d392f3a7887330b84177246 | yes                           |
| 3   | <https://blog.cloudflare.com/pq-is-still-safe/>                                                                         | 2026-12-03T23:13:20Z | 200            | 296388 | 868f5b0e45b7fec31d2df1c46555a13c8bcaa20c3fc42c3ddb2f791f1cc8356f | yes                           |
| 4   | <https://www.ncsc.gov.uk/sites/default/files/2026-12/NCSC-statement-on-recent-post-quantum-cryptography-research_0.pdf> | 2026-12-03T23:13:20Z | 404            | 207030 | fe68cc1dc9c5acfb34d300f7634fe21687409fe81bb54450ea1a7b252a4e6679 | no (html not-found page)      |
| 5   | <https://openai.com/index/joint-statement-post-quantum-cryptography/>                                                   | 2026-12-03T23:13:21Z | 200            | 331757 | 53d46594670ae5596d7fcfd3ed3e5760277e193136fd94d5825f035f662de6ed | yes                           |
| 6   | <https://www.anthropic.com/news/joint-statement-post-quantum-cryptography>                                              | 2026-12-03T23:13:21Z | 200            | 132356 | 2ae19ff2e0338bdc59b1ae222932f0dd3d9df156aeb2233e9dffb4bbaa4eed91 | yes                           |
| 7   | <https://www.cisa.gov/news-events/news/joint-statement-recent-advances-cryptographic-and-cybersecurity-capabilities>    | 2026-12-03T23:13:22Z | 200            | 57960  | 77ae49d02f61b1145cddec0e7a9c5dd2594458007dc1ede709875c9e625dbbb8 | yes                           |
| 8   | <https://www.cyber.gov.au/blog/ai-and-the-future-of-cryptography>                                                       | 2026-12-03T23:13:22Z | none (curl 92) | 0      | none (no body)                                                   | no                            |
| 9   | <https://csrc.nist.gov/pubs/ir/8547/final>                                                                              | 2026-12-03T23:13:22Z | 200            | 44401  | 258385df61c441f1ee04fc8364efdc83714fa40ae3551b86a9932d3204557008 | yes                           |
| 10  | <https://www.rfc-editor.org/rfc/rfc9980.html> (range 0-20000 requested, ignored)                                        | 2026-12-03T23:13:50Z | 200            | 932941 | f58085a1887dcc8eeadbd9c00bd2322b76c93a6af92775cfac7047b75626c30f | yes                           |
| 11  | <https://blog.cloudflare.com/post-quantum-roadmap/>                                                                     | 2026-12-03T23:13:51Z | 200            | 296748 | 7d6089807fef7442bf6c46313853ad0e33036f74a7160b19d9a2a2d9ad8f708a | yes                           |
| 12  | <https://blog.cloudflare.com/workers-ml-kem-ml-dsa-support/>                                                            | 2026-12-03T23:13:51Z | 200            | 307531 | 8f3143e518fc5ada061fe3ed7731088eda497df409f726a9bb36eca19e8328ad | yes                           |
| 13  | <https://blog.cloudflare.com/pq-ca-with-mtcs/>                                                                          | 2026-12-03T23:13:52Z | 200            | 319627 | 9c01e55ff4436462450b6a948d6ea23d526c40e4e7907be4460b14f3ac703307 | yes                           |
| 14  | <https://blog.cloudflare.com/ml-dsa-will-have-to-do/>                                                                   | 2026-12-03T23:13:52Z | 200            | 347625 | bc6bbba3c76cbd34f032843e312808d8033d0b70dc89ac20e2a5d480447cb170 | yes                           |
| 15  | <https://blog.cloudflare.com/ai-driven-cryptography-discovery/>                                                         | 2026-12-03T23:13:53Z | 200            | 320903 | ab4f5baec68b05cb9594aab82fecc22f732b576095b8ed9c651924dc50d0c03d | yes                           |
| 16  | <https://x.com/sudo_overflow/status/2128369854063521822>                                                                | 2026-12-03T23:13:53Z | 200            | 219390 | fb5817d2f54a1ee13686ac64a18ca83fc02dcb9729c6e4610e65a18fc9569ba9 | yes                           |
| 17  | <https://x.com/arberx_/status/2128314901563400219>                                                                      | 2026-12-03T23:13:54Z | 200            | 114589 | 93160fc99a92718af2901570bf768ebb60460bee165bdda97e1a8db50e8fb604 | yes                           |
| 18  | <https://x.com/petejkim/status/2128515128295579776>                                                                     | 2026-12-03T23:13:54Z | 200            | 118688 | 3cb6b7a2dff531762ae16041d8abf0bf5acd87d44224cb1301e1fbecd2a48da0 | yes                           |

All requests: GET, `curl -sS -L --max-time 30`, user agent `fiona-sm-research (read-only)`, one attempt each; no request reached fiona.sm. Digests are SHA-256 of the response body as received.
