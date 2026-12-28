import type { Metadata } from "next"
import type { ReactElement, ReactNode } from "react"

import type { Reference } from "@/lib/content-types"

import { MathFormula } from "@/components/blog/math-formula"
import { PolicyEpochChain } from "@/components/blog/policy-epoch-chain"
import { SignerVerifierMap } from "@/components/blog/signer-verifier-map"
import {
  ArticleSection,
  Derivation,
  Paragraph,
  PostArticle,
} from "@/components/blog/post-article"
import { postMetadata } from "@/lib/blog/post-metadata"
import { type TrustPolicy, algorithmNames } from "@/lib/pqc/policy"
import { readPolicyChain } from "@/lib/pqc/policy-chain"

const slug = "post-quantum-migration"

export const metadata: Metadata = postMetadata(slug)

const references: readonly Reference[] = [
  {
    id: "rainbow",
    authors: "Beullens",
    year: 2022,
    title: "Breaking Rainbow Takes a Weekend on a Laptop",
    venue: "IACR ePrint 2022/214",
    url: "https://eprint.iacr.org/2022/214",
  },
  {
    id: "sike",
    authors: "Castryck, Decru",
    year: 2022,
    title: "An efficient key recovery attack on SIDH",
    venue: "IACR ePrint 2022/975, Eurocrypt 2023",
    url: "https://eprint.iacr.org/2022/975",
  },
  {
    id: "fips204",
    authors: "NIST",
    year: 2024,
    title: "FIPS 204: Module-Lattice-Based Digital Signature Standard",
    venue: "csrc.nist.gov",
    url: "https://csrc.nist.gov/pubs/fips/204/final",
  },
  {
    id: "dilithium",
    authors:
      "Bai, Ducas, Kiltz, Lepoint, Lyubashevsky, Schwabe, Seiler, Stehlé",
    year: 2021,
    title:
      "CRYSTALS-Dilithium: Algorithm Specifications and Supporting Documentation, version 3.1, section 3.4",
    venue: "pq-crystals.org",
    url: "https://pq-crystals.org/dilithium/data/dilithium-specification-round3-20210208.pdf",
  },
  {
    id: "fips205",
    authors: "NIST",
    year: 2024,
    title: "FIPS 205: Stateless Hash-Based Digital Signature Standard",
    venue: "csrc.nist.gov",
    url: "https://csrc.nist.gov/pubs/fips/205/final",
  },
  {
    id: "mldsa-malleability",
    authors: "RustCrypto",
    year: 2026,
    title:
      "GHSA-5x2r-hc65-25f9: ML-DSA signature verification accepts signatures with repeated hint indices",
    venue: "osv.dev",
    url: "https://osv.dev/vulnerability/GHSA-5x2r-hc65-25f9",
  },
  {
    id: "mldsa-usehint",
    authors: "RustCrypto",
    year: 2026,
    title:
      "GHSA-h37v-hp6w-2pp8: ML-DSA's UseHint function has off by two error when r0 equals zero",
    venue: "osv.dev",
    url: "https://osv.dev/vulnerability/GHSA-h37v-hp6w-2pp8",
  },
  {
    id: "cloudflare-safe",
    authors: "Aumasson, Galicer, Westerbaan",
    year: 2026,
    title: "Post-quantum cryptography is still safe",
    venue: "blog.cloudflare.com",
    url: "https://blog.cloudflare.com/pq-is-still-safe/",
  },
  {
    id: "lattices",
    authors: "Anthropic",
    year: 2026,
    title: "Four papers on lattices: a Lean 4 formalization",
    venue: "github.com/anthropics/formal-math",
    url: "https://github.com/anthropics/formal-math/blob/main/lattices/README.md",
  },
  {
    id: "cirg",
    authors: "Cryptography Incident Review Group",
    year: 2026,
    title: "Initial assessment of Anthropic's findings on lattice cryptography",
    venue: "cirg.org",
    url: "https://cirg.org/statements/1/",
  },
  {
    id: "cisa",
    authors:
      "Office of the National Cyber Director, National Security Agency, Cybersecurity and Infrastructure Security Agency",
    year: 2026,
    title:
      "Joint statement on recent advances in cryptographic and cybersecurity capabilities",
    venue: "cisa.gov",
    url: "https://www.cisa.gov/news-events/news/joint-statement-recent-advances-cryptographic-and-cybersecurity-capabilities",
  },
  {
    id: "nist-categories",
    authors: "NIST",
    year: 2016,
    title:
      "Post-Quantum Cryptography Standardization: Security (Evaluation Criteria)",
    venue: "csrc.nist.gov",
    url: "https://csrc.nist.gov/projects/post-quantum-cryptography/post-quantum-cryptography-standardization/evaluation-criteria/security-(evaluation-criteria)",
  },
  {
    id: "rfc9980",
    authors: "Kousidis, Roth, Strenzke, Wussler",
    year: 2026,
    title: "RFC 9980: Post-Quantum Cryptography in OpenPGP",
    venue: "rfc-editor.org",
    url: "https://www.rfc-editor.org/rfc/rfc9980.html",
  },
  {
    id: "rfc8032",
    authors: "Josefsson, Liusvaara",
    year: 2017,
    title: "RFC 8032: Edwards-Curve Digital Signature Algorithm (EdDSA)",
    venue: "rfc-editor.org",
    url: "https://www.rfc-editor.org/rfc/rfc8032.html",
  },
  {
    id: "rpgp",
    authors: "rPGP",
    year: 2026,
    title: "pgp 0.21.1: dependencies",
    venue: "crates.io",
    url: "https://crates.io/crates/pgp/0.21.1/dependencies",
  },
  {
    id: "sequoia",
    authors: "sequoia-pgp",
    year: 2026,
    title: "sequoia-openpgp NEWS, changes in 2.4.0",
    venue: "gitlab.com/sequoia-pgp/sequoia",
    url: "https://gitlab.com/sequoia-pgp/sequoia/-/raw/openpgp/v2.5.1/openpgp/NEWS",
  },
  {
    id: "mldsa-advisory",
    authors: "RustSec",
    year: 2025,
    title: "RUSTSEC-2025-0144: Timing side-channel in ML-DSA decomposition",
    venue: "github.com/rustsec/advisory-db",
    url: "https://github.com/rustsec/advisory-db/blob/main/crates/ml-dsa/RUSTSEC-2025-0144.md",
  },
  {
    id: "yubico-pgp",
    authors: "Yubico",
    year: 2026,
    title: "PGP",
    venue: "developers.yubico.com",
    url: "https://developers.yubico.com/PGP/",
  },
  {
    id: "rfc9580",
    authors: "Wouters, Huigens, Winter, Niibe",
    year: 2024,
    title: "RFC 9580: OpenPGP, section 3.7",
    venue: "rfc-editor.org",
    url: "https://www.rfc-editor.org/rfc/rfc9580.html#section-3.7.2",
  },
  {
    id: "rfc9106",
    authors: "Biryukov, Dinu, Khovratovich, Josefsson",
    year: 2021,
    title: "RFC 9106: Argon2 Memory-Hard Function, section 4",
    venue: "rfc-editor.org",
    url: "https://www.rfc-editor.org/rfc/rfc9106.html#section-4",
  },
  {
    id: "rfc8785",
    authors: "Rundgren, Jordan, Erdtman",
    year: 2020,
    title: "RFC 8785: JSON Canonicalization Scheme (JCS)",
    venue: "rfc-editor.org",
    url: "https://www.rfc-editor.org/rfc/rfc8785.html",
  },
  {
    id: "commit-policy",
    authors: "Fiona",
    year: 2026,
    title: "feat(pqc): Add RFC 9980 trust policy, not activated (03b00bd)",
    venue: "github.com/openbunny/fiona.sm",
    url: "https://github.com/openbunny/fiona.sm/commit/03b00bd",
  },
  {
    id: "commit-ci",
    authors: "Fiona",
    year: 2026,
    title: "ci: Deploy production from CI after every gate passes (0653ef7)",
    venue: "github.com/openbunny/fiona.sm",
    url: "https://github.com/openbunny/fiona.sm/commit/0653ef7",
  },
  {
    id: "commit-activation",
    authors: "Fiona",
    year: 2026,
    title:
      "feat(pqc): Activate the post-quantum trust policy at epoch 1 (5828a6d)",
    venue: "github.com/openbunny/fiona.sm",
    url: "https://github.com/openbunny/fiona.sm/commit/5828a6d",
  },
  {
    id: "anyhow-advisory",
    authors: "RustSec",
    year: 2026,
    title: "RUSTSEC-2026-0190: Unsoundness in anyhow Error::downcast_mut()",
    venue: "github.com/rustsec/advisory-db",
    url: "https://github.com/rustsec/advisory-db/blob/main/crates/anyhow/RUSTSEC-2026-0190.md",
  },
]

const publishedCitationNumbering = [
  "rainbow",
  "sike",
  "fips204",
  "fips205",
  "mldsa-malleability",
  "mldsa-usehint",
  "cloudflare-safe",
  "lattices",
  "cirg",
  "cisa",
  "rpgp",
  "sequoia",
  "rfc8785",
  "commit-ci",
  "anyhow-advisory",
  "commit-policy",
  "commit-activation",
  "mldsa-advisory",
  "dilithium",
  "rfc9980",
  "rfc8032",
  "yubico-pgp",
  "rfc9580",
  "rfc9106",
  "nist-categories",
] as const

const ACTIVATION_EPOCH = 1

const headings = {
  changed: { id: "what-changed", title: "What changed, and why now" },
  signed: { id: "what-is-signed", title: "What is signed" },
  verification: {
    id: "how-verification-works",
    title: "How verification works",
  },
  algorithms: { id: "why-these-algorithms", title: "Why these algorithms" },
  implementations: {
    id: "implementations-and-keys",
    title: "Implementation diversity and key custody",
  },
  transitions: {
    id: "policy-transitions",
    title: "Policy transitions and rollback",
  },
  deployment: { id: "deployment-evidence", title: "Deployment evidence" },
  limits: { id: "limits", title: "Limits" },
} as const

const countWords = ["no", "one", "two", "three", "four", "five"] as const

function listed(items: readonly ReactNode[]): ReactNode[] {
  return items.flatMap((item, index) => [
    index === 0 ? "" : index === items.length - 1 ? " and " : ", ",
    item,
  ])
}

function Orientation({
  policy,
}: {
  readonly policy: TrustPolicy
}): ReactElement {
  const [first] = policy.artifacts
  const count = countWords[first?.signers.length ?? 0]
  if (first === undefined || count === undefined) {
    throw new Error("the activation policy names no file or too many signers")
  }
  const sidecars = policy.identities
    .filter((identity) => identity.role in first.signatures)
    .map(
      (identity) =>
        `${algorithmNames[identity.algorithm] ?? ""} (algorithm ${String(identity.algorithm)})`
    )
  return (
    <Paragraph>
      This post describes epoch {String(policy.epoch)} of this site&apos;s trust
      policy, the epoch that activated post-quantum signatures. Under it,{" "}
      {listed(
        policy.artifacts.map((artifact) => (
          <code key={artifact.path}>{artifact.path}</code>
        ))
      )}{" "}
      each carry {count} signatures where they carried one: the YubiKey&apos;s
      Ed25519 clearsignature, as before, and detached post-quantum signatures,{" "}
      {listed(sidecars)}. A file counts only if all {count} verify, and a
      post-quantum signature only if two independent implementations both accept
      it: several signature families, so that breaking one forges nothing, and
      two implementations, so that one faulty verifier cannot accept a forgery
      on its own.
    </Paragraph>
  )
}

export default async function PostQuantumMigrationPage(): Promise<ReactElement> {
  const chain = readPolicyChain(ACTIVATION_EPOCH)
  const activation = chain[ACTIVATION_EPOCH]
  if (activation === undefined) {
    throw new Error(`no policy epoch ${String(ACTIVATION_EPOCH)} to draw`)
  }
  return PostArticle({
    slug,
    references,
    contents: Object.values(headings),
    citationNumbering: publishedCitationNumbering,
    body: (cite) => (
      <>
        <Orientation policy={activation.policy} />
        <Paragraph>
          A migration is only as sound as what it migrates to. Two schemes that
          reached the late rounds of NIST&apos;s post-quantum competition fell
          to classical attacks in 2022. Rainbow, a signature finalist, gave up
          the secret key of its second-round level 1 parameters after 53 hours
          on average on a laptop {cite("rainbow")}. SIKE, which had just
          advanced to the fourth round, lost SIKEp434 in about ten minutes on a
          single core {cite("sike")}. A key moved early to either would have
          been weaker than the classical key it replaced. Popularity and novelty
          are not evidence of security. Years of public cryptanalysis followed
          by standardisation are the closest thing to it, and even they bound
          the risk rather than remove it.
        </Paragraph>
        <Paragraph>
          This migration therefore uses only ML-DSA and SLH-DSA, which NIST
          standardised as FIPS 204 and FIPS 205 {cite("fips204", "fips205")},
          and keeps classical cryptography beside them: the composite key also
          signs with Ed448, and the YubiKey&apos;s Ed25519 key keeps signing
          too, so breaking one family does not forge a signature. The Rust
          ml-dsa crate behind one of my two verifiers accepts a re-encoded
          signature {cite("mldsa-malleability")} and can reject a valid one{" "}
          {cite("mldsa-usehint")}. On 22 December 2026 I adopted rpgpie-sop
          0.14.0 for the first defect&apos;s fix; the lockfile now holds
          rpgpie-sop 0.14.1 and pgp 0.23.1, which require ml-dsa 0.1. Here every
          post-quantum signature must verify in two independent implementations,
          so either defect ends in a refusal, never in an acceptance, and the
          advisory exception that covered the older lockfile has been removed.
        </Paragraph>
        <ArticleSection heading={headings.changed}>
          <Paragraph>
            Before this migration the canary was a clearsigned statement from
            one v4 Ed25519 OpenPGP key held on a YubiKey, and it still is one. A
            Monero block hash, once checked against Monero, bounds its signing
            time from below, each statement names the previous one&apos;s
            SHA-256, and a second signed file lists the SHA-256 of every
            post&apos;s text. The site does not build unless both verify.
          </Paragraph>
          <Paragraph>
            On 30 November, Anthropic published four papers about lattice
            cryptography {cite("cloudflare-safe")}. One gives a quantum program
            that solves search Module-LWE, a problem under ML-KEM and ML-DSA, in
            quasi-polynomial time. Its own README says the results are
            asymptotic and the algorithms are not practical for the parameter
            sets of ML-KEM and ML-DSA {cite("lattices")}. An independent review
            called the scale of the attack galactic and still recommended
            continuing the transition, at the highest security level each
            application can support and with hybrids over different mathematical
            foundations {cite("cirg")}. Cloudflare called the research purely
            theoretical. Citing its own risk analysis and the NSA&apos;s joint
            statement, it then moved its target for being fully post-quantum
            from 2029 to 2027 {cite("cloudflare-safe")}. That joint statement,
            from three american agencies, says companies have disclosed
            discoveries that impact some cryptography in use. It does not name
            which, and it says they do not present an immediate and widespread
            threat {cite("cisa")}. None of these sources reports a practical
            break of the Ed25519 key behind this site&apos;s canary. Still, a
            key that signs long-lived statements is the one to upgrade first.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings.signed}>
          <Paragraph>
            With epoch 1 pinned, three files carry three signatures each: the
            canary, the post manifest and security.txt. In the dual phase such a
            file counts only if all three verify, the Ed25519 clearsignature
            with OpenPGP.js and each post-quantum signature with both SOP tools:
          </Paragraph>
          <MathFormula
            display
            tex="\begin{aligned} \mathrm{accept}_{\text{dual}}(a) \iff{} & \mathrm{Vrfy}_{\text{Ed25519}}(a) \\ & {} \land \mathrm{Vrfy}_{31}(a) \land \mathrm{Vrfy}_{34}(a) \end{aligned}"
          />
          <Paragraph>
            A forgery therefore needs valid signatures under four schemes from
            three families: elliptic curves, module lattices and hash functions.
            A quantum computer that breaks both curves still leaves ML-DSA-87
            and SLH-DSA, and a break of module lattices still leaves SLH-DSA.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings.verification}>
          <Paragraph>
            Neither OpenPGP.js 6.3.3 nor GnuPG 2.4.9 implements a post-quantum
            algorithm. Two independent implementations of RFC 9980 do. One is
            rPGP, reached through pgp 0.23.1 in the lockfile I build from, whose
            post-quantum code depends on the RustCrypto ml-dsa and slh-dsa
            crates {cite("rpgp")}. The other is Sequoia, which supports RFC 9980
            from 2.4.0 on its OpenSSL or RustCrypto backend {cite("sequoia")}; I
            build 2.6.0 against OpenSSL 3.5.9, so the two share neither parser
            nor lattice arithmetic. The packaged Sequoia command was built
            against Nettle, which has no ML-DSA, and rejected valid signatures
            as unacceptable. Built from one lockfile and driven through the same
            programming interface, each implementation verifies the other&apos;s
            signatures for all five RFC 9980 signing algorithms, and both reject
            a changed message, a signature truncated by 16 bytes, a signature
            checked against another key, and a single flipped bit inside either
            half of a composite. The site&apos;s checker counts a post-quantum
            signature only when both tools accept exactly one binary signature,
            from the same key, made at the same time:
          </Paragraph>
          <MathFormula
            display
            tex="\begin{aligned} & \mathrm{Vrfy}_k(m, \sigma) \iff \mathrm{V}^{\text{rpgp}}_k(m, \sigma) \\ & \quad {} \land \mathrm{V}^{\text{sequoia}}_k(m, \sigma) \\ & \quad {} \land (\mathrm{fpr}, t)^{\text{rpgp}} = (\mathrm{fpr}, t)^{\text{sequoia}} \end{aligned}"
          />
          <Paragraph>
            A missing tool, a version below rPGP 0.23.0 or Sequoia 2.6.0, or a
            Sequoia backend other than OpenSSL 3.5 or later fails closed. rPGP
            only ever verifies here: its ML-DSA signing code has a known timing
            side channel {cite("mldsa-advisory")}, so the rPGP tool I build has
            no signing command at all, and every post-quantum signature is made
            with Sequoia.
          </Paragraph>
          <SignerVerifierMap policy={activation.policy} />
        </ArticleSection>
        <ArticleSection heading={headings.algorithms}>
          <Derivation question="How does ML-DSA-87 sign, and what do its parameters fix?">
            <Paragraph>
              ML-DSA is a Fiat–Shamir with aborts signature over the polynomial
              ring{" "}
              <MathFormula tex="R_q = \mathbb{Z}_q[X]/(X^{256}+1)" after="." />{" "}
              FIPS 204 bases its security on Module-LWE and SelfTargetMSIS, a
              non-standard variant of Module-SIS, and designs it to be strongly
              unforgeable under chosen-message attack (SUF-CMA){" "}
              {cite("fips204")}. The public key hides short secrets behind a
              Module-LWE sample:
            </Paragraph>
            <MathFormula
              display
              tex="\begin{gathered} R_q = \mathbb{Z}_q[X]/(X^{256}+1), \quad \mathbf{A} \in R_q^{k \times \ell}, \\ \mathbf{t} = \mathbf{A}\mathbf{s}_1 + \mathbf{s}_2, \quad \lVert \mathbf{s}_1 \rVert_\infty, \lVert \mathbf{s}_2 \rVert_\infty \le \eta \end{gathered}"
            />
            <Paragraph>
              The key carries the high part <MathFormula tex="\mathbf{t}_1" />{" "}
              of <MathFormula tex="\mathbf{t}" /> and drops its{" "}
              <MathFormula tex="d" /> low bits{" "}
              <MathFormula tex="\mathbf{t}_0" after="." /> ML-DSA-87,
              NIST&apos;s category 5 parameter set, fixes
            </Paragraph>
            <MathFormula
              display
              tex="\begin{gathered} q = 2^{23} - 2^{13} + 1 = 8380417, \\ (k, \ell) = (8, 7), \quad d = 13, \quad \eta = 2, \\ \tau = 60, \quad \beta = \tau\eta = 120, \quad \omega = 75, \\ \gamma_1 = 2^{19}, \quad \gamma_2 = \tfrac{q-1}{32} = 261888 \end{gathered}"
            />
            <Paragraph>
              where the challenge <MathFormula tex="c" /> lies in{" "}
              <MathFormula tex="B_\tau" after="," /> the polynomials with
              exactly <MathFormula tex="\tau" /> coefficients in{" "}
              <MathFormula tex="\{\pm 1\}" /> and the rest zero, and{" "}
              <MathFormula tex="\omega" /> bounds the weight of the hint{" "}
              <MathFormula tex="\mathbf{h}" after="." /> Each coefficient of{" "}
              <MathFormula tex="c\mathbf{s}_i" /> sums{" "}
              <MathFormula tex="\tau" /> terms of absolute value at most{" "}
              <MathFormula tex="\eta" /> {cite("fips204")}, so
            </Paragraph>
            <MathFormula
              display
              tex="\begin{gathered} \lvert B_{60} \rvert = 2^{60}\tbinom{256}{60}, \quad \log_2 \lvert B_{60} \rvert \approx 257, \\ \lVert c\mathbf{s}_i \rVert_\infty \le \lVert c \rVert_1 \lVert \mathbf{s}_i \rVert_\infty = \tau\eta = \beta \end{gathered}"
            />
            <Paragraph>
              The signer samples a mask{" "}
              <MathFormula tex="\mathbf{y}" after="," /> commits to the high
              bits of{" "}
              <MathFormula tex="\mathbf{w} = \mathbf{A}\mathbf{y}" after="," />{" "}
              derives <MathFormula tex="c" /> from a hash of that commitment and
              the message, and answers{" "}
              <MathFormula
                tex="\mathbf{z} = \mathbf{y} + c\mathbf{s}_1"
                after="."
              />{" "}
              It aborts and starts again unless
            </Paragraph>
            <MathFormula
              display
              tex="\begin{gathered} \lVert \mathbf{z} \rVert_\infty < \gamma_1 - \beta, \quad \lVert \mathbf{r}_0 \rVert_\infty < \gamma_2 - \beta, \\ \lVert c\mathbf{t}_0 \rVert_\infty < \gamma_2, \quad \lvert \{ j : h_j = 1 \} \rvert \le \omega \end{gathered}"
            />
            <Paragraph>
              with <MathFormula tex="\mathbf{r}_0" /> the low bits of{" "}
              <MathFormula tex="\mathbf{w} - c\mathbf{s}_2" after=";" /> the
              first two conditions keep <MathFormula tex="\mathbf{z}" /> and the
              rounding from leaking the secret. Each of the{" "}
              <MathFormula tex="n\ell" /> coefficients of{" "}
              <MathFormula tex="\mathbf{z}" /> passes with probability{" "}
              <MathFormula tex="\bigl(2(\gamma_1 - \beta) - 1\bigr)/(2\gamma_1 - 1)" />{" "}
              and each of the <MathFormula tex="nk" /> coefficients of{" "}
              <MathFormula tex="\mathbf{r}_0" /> with about{" "}
              <MathFormula tex="1 - \beta/\gamma_2" after="," /> so an attempt
              passes both with probability <MathFormula tex="p" />{" "}
              {cite("dilithium")}, and the expected number of attempts is
            </Paragraph>
            <MathFormula
              display
              tex="\begin{aligned} p &\approx e^{-n\beta(\ell/\gamma_1 + k/\gamma_2)}, \\ 1/p &\approx e^{256 \cdot 120\,(7/2^{19} + 8/261888)} = e^{1.349} \approx 3.85 \end{aligned}"
            />
            <Paragraph>
              the figure FIPS 204 lists for ML-DSA-87; the last two checks
              reject a further 1 to 2 percent of attempts, set heuristically{" "}
              {cite("fips204", "dilithium")}. The repetition count depends only
              on the parameters, not on the secret. The sizes follow from the
              parameters, in bytes {cite("fips204")}:
            </Paragraph>
            <MathFormula
              display
              tex="\begin{aligned} \lvert pk \rvert &= 32 + 32k\bigl(\operatorname{bitlen}(q-1) - d\bigr) \\ &= 2592, \\ \lvert \sigma \rvert &= \tfrac{\lambda}{4} + 32\ell\bigl(1 + \operatorname{bitlen}(\gamma_1 - 1)\bigr) \\ &\quad + \omega + k = 4627 \end{aligned}"
            />
          </Derivation>
          <Derivation question="What makes an SLH-DSA-SHAKE-256s signature 29792 bytes?">
            <Paragraph>
              SLH-DSA needs no algebraic structure. FIPS 205 rests its security
              on the difficulty of finding preimages for hash functions and
              related properties of the same functions {cite("fips205")}. A
              signature is a random value, a FORS few-time signature on the
              message digest, and a path through a hypertree of{" "}
              <MathFormula tex="d" /> layers of XMSS trees, each layer a WOTS+
              one-time signature and an authentication path. SLH-DSA-SHAKE-256s
              uses SHAKE256 throughout, with
            </Paragraph>
            <MathFormula
              display
              tex="\begin{gathered} n = 32, \quad h = 64, \quad d = 8, \quad h' = h/d = 8, \\ a = 14, \quad k = 22, \quad \lg w = 4, \quad m = 47 \end{gathered}"
            />
            <Paragraph>
              and its signature length is the sum of those parts:
            </Paragraph>
            <MathFormula
              display
              tex="\begin{aligned} \lvert \sigma \rvert &= n\bigl(1 + k(a+1) + d(\mathrm{len} + h')\bigr) \\ &= 32\,(1 + 330 + 600) = 29792, \\ \mathrm{len} &= 2n + 3 = 67 \end{aligned}"
            />
            <Paragraph>
              with <MathFormula tex="w = 2^{\lg w} = 16" after="," /> a WOTS+
              key is <MathFormula tex="\mathrm{len}" /> hash chains of length{" "}
              <MathFormula tex="w" after="," /> enough for the{" "}
              <MathFormula tex="8n" />
              -bit message in base <MathFormula tex="w" /> plus its checksum,
              and the <MathFormula tex="m" />
              -byte message digest splits into the FORS digest, the tree index
              and the leaf index {cite("fips205")}:
            </Paragraph>
            <MathFormula
              display
              tex="\begin{aligned} \mathrm{len}_1 &= \lceil 8n/\lg w \rceil = 64, \\ \mathrm{len}_2 &= \bigl\lfloor \log_2\bigl(\mathrm{len}_1 (w-1)\bigr)/\lg w \bigr\rfloor + 1 = 3, \\ m &= \lceil ka/8 \rceil + \lceil (h - h')/8 \rceil + \lceil h'/8 \rceil \\ &= 39 + 7 + 1 = 47 \end{aligned}"
            />
          </Derivation>
          <Paragraph>
            The SLH-DSA-SHAKE-256s public key is 64 bytes. NIST places it in
            category 5 for existential unforgeability under chosen-message
            attack, as long as each key signs at most{" "}
            <MathFormula tex="2^{64}" /> messages {cite("fips205")}. Category 5
            means that any attack needs resources comparable to or greater than
            key search on a block cipher with a 256-bit key; NIST&apos;s
            estimate for AES-256 is{" "}
            <MathFormula tex="2^{298}/\mathrm{MAXDEPTH}" /> quantum gates, where
            MAXDEPTH bounds the depth of the quantum circuit, or{" "}
            <MathFormula tex="2^{272}" /> classical gates{" "}
            {cite("nist-categories")}. FIPS 204 and FIPS 205 state these
            categories as claims, not proofs.
          </Paragraph>
          <Paragraph>
            RFC 9980 adds both families to OpenPGP {cite("rfc9980")}. It pairs
            ML-DSA with a classical EdDSA key so that security is retained even
            if all schemes but one in the combination are broken. ML-DSA-87 is
            paired with Ed448, which runs on the Edwards curve{" "}
            <MathFormula tex="x^2 + y^2 = 1 - 39081\,x^2 y^2" /> over{" "}
            <MathFormula tex="\mathbb{F}_p" after="," />{" "}
            <MathFormula tex="p = 2^{448} - 2^{224} - 1" after="," /> at about
            the 224-bit classical security level {cite("rfc8032")}. A composite
            signature is one OpenPGP signature that carries two component
            signatures, and the RFC counts it as valid only if both verify:
          </Paragraph>
          <MathFormula
            display
            tex="\begin{aligned} \mathrm{Vrfy}_{31}(m, \sigma) \iff{} & \mathrm{Vrfy}_{\text{ML-DSA-87}}(m, \sigma_1) \\ & {} \land \mathrm{Vrfy}_{\text{Ed448}}(m, \sigma_2) \end{aligned}"
          />
          <Paragraph>
            A valid composite carries a valid signature under each component key
            on the same message, so an adversary that forges a composite forges
            both components. This reduction is mine, not the RFC&apos;s:
          </Paragraph>
          <MathFormula
            display
            tex="\begin{aligned} & \mathrm{Adv}^{\text{euf-cma}}_{31}(\mathcal{A}) \\ & \quad \le \min\bigl(\mathrm{Adv}^{\text{euf-cma}}_{\text{ML-DSA-87}}(\mathcal{B}_1), \\ & \qquad\quad \mathrm{Adv}^{\text{euf-cma}}_{\text{Ed448}}(\mathcal{B}_2)\bigr) \end{aligned}"
          />
          <Paragraph>
            A component taken out of its composite is not a valid OpenPGP
            signature on its own, so the RFC rules out stripping one half{" "}
            {cite("rfc9980")}. I chose two new identities rather than one:
            ML-DSA-87+Ed448, algorithm 31, and SLH-DSA-SHAKE-256s, algorithm 34.
            The RFC requires every implementation to support the smaller
            ML-DSA-65+Ed25519, algorithm 30; algorithm 31 is a SHOULD and
            SLH-DSA a MAY. A verifier for this policy already needs SLH-DSA, so
            the larger composite costs no compatibility. Its raw signature is
            114 + 4627 = 4741 bytes against 64 + 3309 = 3373 for algorithm 30{" "}
            {cite("fips204", "rfc8032", "rfc9980")}. Measured on Apple silicon,
            the signature files come to 6.6 and 40.5 kilobytes and the
            certificates to 17 and 81 kilobytes; signing takes about 57 ms with
            algorithm 31 and 0.9 to 1.5 s with algorithm 34, and verifying 50 to
            57 ms with either.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings.implementations}>
          <Derivation question="Where in the signature do the two ML-DSA defects sit?">
            <Paragraph>
              The two ML-DSA defects sit in the hint. The verifier recomputes
              the commitment from public values, and the hint restores the high
              bits the dropped <MathFormula tex="\mathbf{t}_0" /> would
              otherwise blur {cite("fips204")}:
            </Paragraph>
            <MathFormula
              display
              tex="\begin{gathered} \mathbf{w}' = \mathbf{A}\mathbf{z} - c\,\mathbf{t}_1 2^d = \mathbf{w} - c\mathbf{s}_2 + c\mathbf{t}_0, \\ \tilde{c} \overset{?}{=} H\bigl(\mu \,\|\, \mathrm{w1Encode}(\mathrm{UseHint}(\mathbf{h}, \mathbf{w}'))\bigr) \end{gathered}"
            />
            <MathFormula
              display
              tex="h_j = \bigl[\mathrm{HighBits}(w'_j) \ne \mathrm{HighBits}(w'_j - (c\mathbf{t}_0)_j)\bigr]"
            />
            <Paragraph>
              The signature encodes <MathFormula tex="\mathbf{h}" /> in{" "}
              <MathFormula tex="\omega + k = 83" /> bytes: the indices of its
              ones, then a running count per polynomial. FIPS 204 decodes a hint
              only if the indices within each polynomial strictly increase,
              which makes the encoding unique. ml-dsa 0.0.4 checks the
              inequality non-strictly {cite("mldsa-malleability")}:
            </Paragraph>
            <MathFormula
              display
              tex="\begin{aligned} \text{fips 204:} \quad & y[i-1] < y[i], \\ \text{ml-dsa 0.0.4:} \quad & y[i-1] \le y[i] \end{aligned}"
            />
            <Paragraph>
              so a repeated index decodes to the same{" "}
              <MathFormula tex="\mathbf{h}" after="," /> and one signature gains
              a second byte string. The advisory classes this as signature
              malleability.
            </Paragraph>
          </Derivation>
          <Paragraph>
            My interop suite now takes a real ML-DSA-87+Ed448 signature from
            each implementation, repeats its last hint index in a spare slot,
            raises the count, checks that only the hint field changed and that
            it still decodes to the same hint positions under the non-decreasing
            rule, and requires both verifiers to accept the original and reject
            the re-encoding. The second defect makes UseHint add one where FIPS
            204 subtracts one when the low bits <MathFormula tex="r_0" /> of{" "}
            <MathFormula tex="w'_j" /> are zero and{" "}
            <MathFormula tex="h_j = 1" after="." /> The advisory says this can
            reject real signatures {cite("mldsa-usehint")}.
          </Paragraph>
          <Derivation question="Why can a FIPS 204 signer never trigger the second defect?">
            <Paragraph>
              For a signer that runs FIPS 204&apos;s signing algorithm, the case
              cannot arise: the signer rejects any attempt with{" "}
              <MathFormula
                tex="\lVert c\mathbf{t}_0 \rVert_\infty \ge \gamma_2"
                after=","
              />{" "}
              and Decompose then keeps both values in one rounding interval of
              width <MathFormula tex="2\gamma_2" />
            </Paragraph>
            <MathFormula
              display
              tex="\begin{aligned} & \mathrm{LowBits}(w'_j) = 0 \land \lvert (c\mathbf{t}_0)_j \rvert < \gamma_2 \\ \implies{} & \mathrm{HighBits}(w'_j - (c\mathbf{t}_0)_j) = \mathrm{HighBits}(w'_j) \\ \implies{} & h_j = 0 \end{aligned}"
            />
          </Derivation>
          <Paragraph>
            That derivation is mine, from algorithms 7, 36, 39 and 40 of FIPS
            204 {cite("fips204")}, not the advisory&apos;s. Either way the
            defect can only turn an acceptance into a rejection, and the checker
            reports a rejection by one tool as a disagreement, which fails the
            build. The lockfile now holds rpgpie-sop 0.14.1, pgp 0.23.1 and
            ml-dsa 0.1.3, past the fixes in 0.1.0-rc.4 and 0.1.0-rc.5{" "}
            {cite("mldsa-malleability", "mldsa-usehint")}.
          </Paragraph>
          <Paragraph>
            The new private keys cannot move onto the YubiKey: Yubico documents
            its OpenPGP support as RSA and ECC operations {cite("yubico-pgp")}.
            The YubiKey keeps its role instead: its Ed25519 key authorises the
            first post-quantum policy and co-signs every later one, so the key
            files alone cannot change who the site trusts. The files store the
            ML-DSA secret as the 32-byte seed RFC 9980 specifies{" "}
            {cite("rfc9980")}, encrypted under a password with Argon2id, which
            RFC 9580 recommends for the job and permits only with authenticated
            encryption {cite("rfc9580")}, here AES-256-OCB, at the first
            parameter set RFC 9106 recommends {cite("rfc9106")}:{" "}
            <MathFormula
              tex="(t, p, m) = (1, 4, 2^{21}\,\mathrm{KiB})"
              after=","
            />{" "}
            one pass, four lanes and 2 GiB of memory per guess. It is also the
            most both implementations accept, and both decrypt the keys. The
            password must be at least 16 bytes.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings.transitions}>
          <Paragraph>
            The signatures live under a trust policy: a JSON file that names
            each identity and its algorithm, pins each certificate by its
            SHA-256, and says which files each identity must sign. Its bytes
            must be exactly the RFC 8785 serialisation plus a newline{" "}
            {cite("rfc8785")}, at most 64 KiB, and valid for at most 400 days:
          </Paragraph>
          <MathFormula
            display
            tex="\begin{gathered} \mathrm{bytes}(P_n) = \mathrm{JCS}(P_n) \,\|\, \mathtt{0x0A}, \\ \lvert \mathrm{bytes}(P_n) \rvert \le 2^{16}\,\mathrm{B}, \\ 0 < t_{\mathrm{exp}} - t_{\mathrm{iss}} \le 400\,\mathrm{d} \end{gathered}"
          />
          <Paragraph>
            Write <MathFormula tex="P_n" /> for the policy of epoch{" "}
            <MathFormula tex="n" after="," /> <MathFormula tex="S_n" /> for the
            keys that must sign its successor and <MathFormula tex="K_n" /> for
            its identities, and <MathFormula tex="P_n \preceq P_{n+1}" /> for a
            successor that weakens nothing: its phase does not go back, no
            role&apos;s algorithm drops to a weaker one, and no file, artifact
            signer or policy signer disappears, except the classical signature
            on files when the phase moves from dual to pq. The verifier accepts
            the next epoch only if it names the previous one&apos;s hash,
            weakens nothing, is signed by the previous signers, and is signed by
            every new key too, which proves that its holder has the private
            half:
          </Paragraph>
          <MathFormula
            display
            tex="\begin{aligned} & \mathrm{accept}(P_{n+1}) \\ \iff{} & \mathrm{pred}(P_{n+1}) = \bigl(n, \mathrm{SHA256}(P_n)\bigr) \\ & {} \land P_n \preceq P_{n+1} \\ & {} \land \forall k \in S_n \cup (K_{n+1} \setminus K_n) : \mathrm{Vrfy}_k(P_{n+1}) \end{aligned}"
          />
          <PolicyEpochChain
            chain={chain}
            pin={{ epoch: ACTIVATION_EPOCH, sha256: activation.sha256 }}
          />
          <Paragraph>
            Epoch 0 names only the YubiKey, so epoch 1 needs all three keys. The
            classical key stays in <MathFormula tex="S_n" /> in every phase.
            Each failure has its own code. Every detached signature must be a
            binary signature over the exact published bytes. A verifier that
            keeps state remembers, for each file and signer{" "}
            <MathFormula tex="r" after="," /> the last signature time{" "}
            <MathFormula tex="\hat{t}_r" /> it accepted, and requires
          </Paragraph>
          <MathFormula
            display
            tex="\hat{t}_r \le t_r \le t_{\mathrm{now}} + 5\,\mathrm{min}"
          />
          <Paragraph>
            so an old signature replayed next to a fresh one is caught. The
            signer sets <MathFormula tex="t_r" after="," /> so a stolen key can
            still backdate. While a legacy policy is pinned, the build fails if
            anything exists under /crypto, where the post-quantum files live, so
            a half-done migration cannot reach the site.
          </Paragraph>
          <Paragraph>
            The policy digest is published outside this site, in the signature
            of every email from mail@fiona.sm, and the reader commands on
            /canary take every certificate digest and the classical fingerprint
            from policy.json itself, so that one comparison covers them.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings.deployment}>
          <Paragraph>
            With a policy pinned, every build that deploys the site needs both
            verifiers. GitHub CI builds them and the key tool from the
            repository&apos;s Nix flake, at the versions the interop suite
            tests, and its deploy job publishes main only after the check and
            end-to-end jobs pass {cite("commit-ci")}. Before the upload it
            refuses a commit that main has moved past, so rerunning an old run
            cannot republish it, and it refuses any release once 7 or fewer days
            remain before the canary&apos;s renew-by date. Cloudflare&apos;s own
            build service deployed every push to main within minutes, whether or
            not CI passed, and its image cannot run the post-quantum gate; I
            disconnected it after the first deploy from CI, and the repository
            no longer carries the former Vercel build path. The interop suite
            and the real-cryptography integration tests still run only locally,
            through just pqc and nix flake check, not in GitHub CI.
          </Paragraph>
          <Paragraph>
            The policy schema is Zod, its canonical form an RFC 8785 serializer,
            and the key tool&apos;s argument parsing clap. The new Rust code
            generates and inspects certificates through Sequoia and wraps each
            library&apos;s own command-line front end in a few lines; it
            implements no cryptography. An advisory scan found an unsound
            version of the anyhow crate {cite("anyhow-advisory")}, which I
            replaced, and the canonical-form check caught the formatter silently
            rewriting the pinned policy. Separately, every page served from
            Cloudflare now has a content security policy that lists the hashes
            of its own inline scripts, and a script injected at runtime is
            blocked.
          </Paragraph>
          <Paragraph>
            Epoch 0, SHA-256
            b085a92d24722850e6481300e608012a11717d75e26edb0670bc74223bcbb138,
            names the YubiKey&apos;s key alone and landed, not activated, with
            the code in commit 03b00bd {cite("commit-policy")}. The ceremony ran
            on 4 December 2026. Epoch 1, SHA-256
            dbfb7a75c394e71622225f0d650ebc261f621cd16e4d1904776be62ed576cc42,
            signed by all three keys and verified with both SOP tools, is pinned
            on main in commit 5828a6d {cite("commit-activation")}. GitHub CI
            deployed it on 5 December 2026, and pqc verify, started from that
            digest rather than from anything the site served, authenticated
            https://fiona.sm with both SOP tools.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings.limits}>
          <Paragraph>
            Some limits remain. A signature authenticates a statement, not its
            truth. The offline checks do not authenticate the Monero chain: a
            block reference verified against Monero gives a lower bound, showing
            the statement was not signed before that block existed, and nothing
            more. A first-time visitor cannot tell a current site from an older
            copy that is fully signed. A policy SHA-256 held from another
            channel identifies a trusted policy, but a statement replaced by an
            older one signed under that same policy still verifies; only a
            verifier that remembers the signature times it accepted per file
            rejects that rollback. No external witness or transparency log
            exists, and nothing attests the export as a whole: the signatures
            cover three named files, not the pages around them. Whoever controls
            the repository and CI controls the pinned policy and the verifier
            code together. Key generation and signing both run on Sequoia and
            OpenSSL, so two verifiers would not catch weak key generation. The
            policy logic, the certificate inspector and the classical verifier
            each have one implementation. I found no published audit of the RFC
            9980 code in rPGP or Sequoia, and have not assessed its side
            channels. HTTPS to this site is a separate layer: its certificates
            are classical, and I have not tested which key exchange it
            negotiates.
          </Paragraph>
        </ArticleSection>
        <Paragraph>-f</Paragraph>
      </>
    ),
  })
}
