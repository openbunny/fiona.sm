import type { Metadata } from "next"
import type { ReactElement, ReactNode } from "react"

import { Cite, CiteGroup, type Reference } from "@openbunny/react"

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
    authors: "beullens",
    year: 2022,
    title: "breaking rainbow takes a weekend on a laptop",
    venue: "iacr eprint 2022/214",
    url: "https://eprint.iacr.org/2022/214",
  },
  {
    id: "sike",
    authors: "castryck, decru",
    year: 2022,
    title: "an efficient key recovery attack on sidh",
    venue: "iacr eprint 2022/975, eurocrypt 2023",
    url: "https://eprint.iacr.org/2022/975",
  },
  {
    id: "fips204",
    authors: "nist",
    year: 2024,
    title: "fips 204: module-lattice-based digital signature standard",
    venue: "csrc.nist.gov",
    url: "https://csrc.nist.gov/pubs/fips/204/final",
  },
  {
    id: "dilithium",
    authors:
      "bai, ducas, kiltz, lepoint, lyubashevsky, schwabe, seiler, stehlé",
    year: 2021,
    title:
      "crystals-dilithium: algorithm specifications and supporting documentation, version 3.1, section 3.4",
    venue: "pq-crystals.org",
    url: "https://pq-crystals.org/dilithium/data/dilithium-specification-round3-20210208.pdf",
  },
  {
    id: "fips205",
    authors: "nist",
    year: 2024,
    title: "fips 205: stateless hash-based digital signature standard",
    venue: "csrc.nist.gov",
    url: "https://csrc.nist.gov/pubs/fips/205/final",
  },
  {
    id: "mldsa-malleability",
    authors: "rustcrypto",
    year: 2026,
    title:
      "ghsa-5x2r-hc65-25f9: ml-dsa signature verification accepts signatures with repeated hint indices",
    venue: "osv.dev",
    url: "https://osv.dev/vulnerability/GHSA-5x2r-hc65-25f9",
  },
  {
    id: "mldsa-usehint",
    authors: "rustcrypto",
    year: 2026,
    title:
      "ghsa-h37v-hp6w-2pp8: ml-dsa's usehint function has off by two error when r0 equals zero",
    venue: "osv.dev",
    url: "https://osv.dev/vulnerability/GHSA-h37v-hp6w-2pp8",
  },
  {
    id: "cloudflare-safe",
    authors: "aumasson, galicer, westerbaan",
    year: 2026,
    title: "post-quantum cryptography is still safe",
    venue: "blog.cloudflare.com",
    url: "https://blog.cloudflare.com/pq-is-still-safe/",
  },
  {
    id: "lattices",
    authors: "anthropic",
    year: 2026,
    title: "four papers on lattices: a lean 4 formalization",
    venue: "github.com/anthropics/formal-math",
    url: "https://github.com/anthropics/formal-math/blob/main/lattices/README.md",
  },
  {
    id: "cirg",
    authors: "cryptography incident review group",
    year: 2026,
    title: "initial assessment of anthropic's findings on lattice cryptography",
    venue: "cirg.org",
    url: "https://cirg.org/statements/1/",
  },
  {
    id: "cisa",
    authors:
      "office of the national cyber director, national security agency, cybersecurity and infrastructure security agency",
    year: 2026,
    title:
      "joint statement on recent advances in cryptographic and cybersecurity capabilities",
    venue: "cisa.gov",
    url: "https://www.cisa.gov/news-events/news/joint-statement-recent-advances-cryptographic-and-cybersecurity-capabilities",
  },
  {
    id: "nist-categories",
    authors: "nist",
    year: 2016,
    title:
      "post-quantum cryptography standardization: security (evaluation criteria)",
    venue: "csrc.nist.gov",
    url: "https://csrc.nist.gov/projects/post-quantum-cryptography/post-quantum-cryptography-standardization/evaluation-criteria/security-(evaluation-criteria)",
  },
  {
    id: "rfc9980",
    authors: "kousidis, roth, strenzke, wussler",
    year: 2026,
    title: "rfc 9980: post-quantum cryptography in openpgp",
    venue: "rfc-editor.org",
    url: "https://www.rfc-editor.org/rfc/rfc9980.html",
  },
  {
    id: "rfc8032",
    authors: "josefsson, liusvaara",
    year: 2017,
    title: "rfc 8032: edwards-curve digital signature algorithm (eddsa)",
    venue: "rfc-editor.org",
    url: "https://www.rfc-editor.org/rfc/rfc8032.html",
  },
  {
    id: "rpgp",
    authors: "rpgp",
    year: 2026,
    title: "pgp 0.21.1: dependencies",
    venue: "crates.io",
    url: "https://crates.io/crates/pgp/0.21.1/dependencies",
  },
  {
    id: "sequoia",
    authors: "sequoia-pgp",
    year: 2026,
    title: "sequoia-openpgp news, changes in 2.4.0",
    venue: "gitlab.com/sequoia-pgp/sequoia",
    url: "https://gitlab.com/sequoia-pgp/sequoia/-/raw/openpgp/v2.5.1/openpgp/NEWS",
  },
  {
    id: "mldsa-advisory",
    authors: "rustsec",
    year: 2025,
    title: "rustsec-2025-0144: timing side-channel in ml-dsa decomposition",
    venue: "github.com/rustsec/advisory-db",
    url: "https://github.com/rustsec/advisory-db/blob/main/crates/ml-dsa/RUSTSEC-2025-0144.md",
  },
  {
    id: "yubico-pgp",
    authors: "yubico",
    year: 2026,
    title: "pgp",
    venue: "developers.yubico.com",
    url: "https://developers.yubico.com/PGP/",
  },
  {
    id: "rfc9580",
    authors: "wouters, huigens, winter, niibe",
    year: 2024,
    title: "rfc 9580: openpgp, section 3.7",
    venue: "rfc-editor.org",
    url: "https://www.rfc-editor.org/rfc/rfc9580.html#section-3.7.2",
  },
  {
    id: "rfc9106",
    authors: "biryukov, dinu, khovratovich, josefsson",
    year: 2021,
    title: "rfc 9106: argon2 memory-hard function, section 4",
    venue: "rfc-editor.org",
    url: "https://www.rfc-editor.org/rfc/rfc9106.html#section-4",
  },
  {
    id: "rfc8785",
    authors: "rundgren, jordan, erdtman",
    year: 2020,
    title: "rfc 8785: json canonicalization scheme (jcs)",
    venue: "rfc-editor.org",
    url: "https://www.rfc-editor.org/rfc/rfc8785.html",
  },
  {
    id: "commit-policy",
    authors: "fiona",
    year: 2026,
    title: "feat(pqc): add rfc 9980 trust policy, not activated (03b00bd)",
    venue: "github.com/openbunny/fiona.sm",
    url: "https://github.com/openbunny/fiona.sm/commit/03b00bd",
  },
  {
    id: "commit-ci",
    authors: "fiona",
    year: 2026,
    title: "ci: deploy production from ci after every gate passes (0653ef7)",
    venue: "github.com/openbunny/fiona.sm",
    url: "https://github.com/openbunny/fiona.sm/commit/0653ef7",
  },
  {
    id: "commit-activation",
    authors: "fiona",
    year: 2026,
    title:
      "feat(pqc): activate the post-quantum trust policy at epoch 1 (5828a6d)",
    venue: "github.com/openbunny/fiona.sm",
    url: "https://github.com/openbunny/fiona.sm/commit/5828a6d",
  },
  {
    id: "anyhow-advisory",
    authors: "rustsec",
    year: 2026,
    title: "rustsec-2026-0190: unsoundness in anyhow error::downcast_mut()",
    venue: "github.com/rustsec/advisory-db",
    url: "https://github.com/rustsec/advisory-db/blob/main/crates/anyhow/RUSTSEC-2026-0190.md",
  },
]

const ACTIVATION_EPOCH = 1

const headings = {
  changed: { id: "what-changed", title: "what changed, and why now" },
  signed: { id: "what-is-signed", title: "what is signed" },
  verification: {
    id: "how-verification-works",
    title: "how verification works",
  },
  algorithms: { id: "why-these-algorithms", title: "why these algorithms" },
  implementations: {
    id: "implementations-and-keys",
    title: "implementation diversity and key custody",
  },
  transitions: {
    id: "policy-transitions",
    title: "policy transitions and rollback",
  },
  deployment: { id: "deployment-evidence", title: "deployment evidence" },
  limits: { id: "limits", title: "limits" },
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
        `${(algorithmNames[identity.algorithm] ?? "").toLowerCase()} (algorithm ${String(identity.algorithm)})`
    )
  return (
    <Paragraph>
      this post describes epoch {String(policy.epoch)} of this site&apos;s trust
      policy, the epoch that activated post-quantum signatures. under it,{" "}
      {listed(
        policy.artifacts.map((artifact) => (
          <code key={artifact.path} className="font-mono text-[0.85em]">
            {artifact.path}
          </code>
        ))
      )}{" "}
      each carry {count} signatures where they carried one: the yubikey&apos;s
      ed25519 clearsignature, as before, and detached post-quantum signatures,{" "}
      {listed(sidecars)}. a file counts only if all {count} verify, and a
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
    body: (citations) => (
      <>
        <Orientation policy={activation.policy} />
        <Paragraph>
          a migration is only as sound as what it migrates to. two schemes that
          reached the late rounds of nist&apos;s post-quantum competition fell
          to classical attacks in 2022. rainbow, a signature finalist, gave up
          the secret key of its second-round level 1 parameters after 53 hours
          on average on a laptop <Cite id="rainbow" registry={citations} />.
          sike, which had just advanced to the fourth round, lost sikep434 in
          about ten minutes on a single core{" "}
          <Cite id="sike" registry={citations} />. a key moved early to either
          would have been weaker than the classical key it replaced. popularity
          and novelty are not evidence of security. years of public
          cryptanalysis followed by standardisation are the closest thing to it,
          and even they bound the risk rather than remove it.
        </Paragraph>
        <Paragraph>
          this migration therefore uses only ml-dsa and slh-dsa, which nist
          standardised as fips 204 and fips 205{" "}
          <CiteGroup ids={["fips204", "fips205"]} registry={citations} />, and
          keeps classical cryptography beside them: the composite key also signs
          with ed448, and the yubikey&apos;s ed25519 key keeps signing too, so
          breaking one family does not forge a signature. the rust ml-dsa crate
          behind one of my two verifiers accepts a re-encoded signature{" "}
          <Cite id="mldsa-malleability" registry={citations} /> and can reject a
          valid one <Cite id="mldsa-usehint" registry={citations} />, and as of
          december 2026 no release of the openpgp library above it carries the
          fix. here every post-quantum signature must verify in two independent
          implementations, so either defect ends in a refusal, never in an
          acceptance.
        </Paragraph>
        <ArticleSection heading={headings.changed}>
          <Paragraph>
            before this migration the canary was a clearsigned statement from
            one v4 ed25519 openpgp key held on a yubikey, and it still is one. a
            monero block hash, once checked against monero, bounds its signing
            time from below, each statement names the previous one&apos;s
            sha-256, and a second signed file lists the sha-256 of every
            post&apos;s text. the site does not build unless both verify.
          </Paragraph>
          <Paragraph>
            on 30 november, anthropic published four papers about lattice
            cryptography <Cite id="cloudflare-safe" registry={citations} />. one
            gives a quantum program that solves search module-lwe, a problem
            under ml-kem and ml-dsa, in quasi-polynomial time. its own readme
            says the results are asymptotic and the algorithms are not practical
            for the parameter sets of ml-kem and ml-dsa{" "}
            <Cite id="lattices" registry={citations} />. an independent review
            called the scale of the attack galactic and still recommended
            continuing the transition, at the highest security level each
            application can support and with hybrids over different mathematical
            foundations <Cite id="cirg" registry={citations} />. cloudflare
            called the research purely theoretical. citing its own risk analysis
            and the nsa&apos;s joint statement, it then moved its target for
            being fully post-quantum from 2029 to 2027{" "}
            <Cite id="cloudflare-safe" registry={citations} />. that joint
            statement, from three american agencies, says companies have
            disclosed discoveries that impact some cryptography in use. it does
            not name which, and it says they do not present an immediate and
            widespread threat <Cite id="cisa" registry={citations} />. none of
            these sources reports a practical break of the ed25519 key behind
            this site&apos;s canary. still, a key that signs long-lived
            statements is the one to upgrade first.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings.signed}>
          <Paragraph>
            with epoch 1 pinned, three files carry three signatures each: the
            canary, the post manifest and security.txt. in the dual phase such a
            file counts only if all three verify, the ed25519 clearsignature
            with openpgp.js and each post-quantum signature with both sop tools:
          </Paragraph>
          <MathFormula
            display
            tex="\begin{aligned} \mathrm{accept}_{\text{dual}}(a) \iff{} & \mathrm{Vrfy}_{\text{Ed25519}}(a) \\ & {} \land \mathrm{Vrfy}_{31}(a) \land \mathrm{Vrfy}_{34}(a) \end{aligned}"
          />
          <Paragraph>
            a forgery therefore needs valid signatures under four schemes from
            three families: elliptic curves, module lattices and hash functions.
            a quantum computer that breaks both curves still leaves ml-dsa-87
            and slh-dsa, and a break of module lattices still leaves slh-dsa.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings.verification}>
          <Paragraph>
            neither openpgp.js 6.3.3 nor gnupg 2.4.9 implements a post-quantum
            algorithm. two independent implementations of rfc 9980 do. one is
            rpgp 0.21.1, whose post-quantum code depends on the rustcrypto
            ml-dsa and slh-dsa crates <Cite id="rpgp" registry={citations} />.
            the other is sequoia, which supports rfc 9980 from 2.4.0 on its
            openssl or rustcrypto backend{" "}
            <Cite id="sequoia" registry={citations} />; i build 2.5.1 against
            openssl 3.5.9, so the two share neither parser nor lattice
            arithmetic. the packaged sequoia command was built against nettle,
            which has no ml-dsa, and rejected valid signatures as unacceptable.
            built from one lockfile and driven through the same programming
            interface, each implementation verifies the other&apos;s signatures
            for all five rfc 9980 signing algorithms, and both reject a changed
            message, a signature truncated by 16 bytes, a signature checked
            against another key, and a single flipped bit inside either half of
            a composite. the site&apos;s checker counts a post-quantum signature
            only when both tools accept exactly one binary signature, from the
            same key, made at the same time:
          </Paragraph>
          <MathFormula
            display
            tex="\begin{aligned} & \mathrm{Vrfy}_k(m, \sigma) \iff \mathrm{V}^{\text{rpgp}}_k(m, \sigma) \\ & \quad {} \land \mathrm{V}^{\text{sequoia}}_k(m, \sigma) \\ & \quad {} \land (\mathrm{fpr}, t)^{\text{rpgp}} = (\mathrm{fpr}, t)^{\text{sequoia}} \end{aligned}"
          />
          <Paragraph>
            a missing tool, a version below rpgp 0.21.1 or sequoia 2.5.1, or a
            sequoia backend other than openssl 3.5 or later fails closed. rpgp
            only ever verifies here: its ml-dsa signing code has a known timing
            side channel <Cite id="mldsa-advisory" registry={citations} />, so
            the rpgp tool i build has no signing command at all, and every
            post-quantum signature is made with sequoia.
          </Paragraph>
          <SignerVerifierMap policy={activation.policy} />
        </ArticleSection>
        <ArticleSection heading={headings.algorithms}>
          <Derivation question="how does ml-dsa-87 sign, and what do its parameters fix?">
            <Paragraph>
              ml-dsa is a fiat–shamir with aborts signature over the polynomial
              ring{" "}
              <MathFormula tex="R_q = \mathbb{Z}_q[X]/(X^{256}+1)" after="." />{" "}
              fips 204 bases its security on module-lwe and selftargetmsis, a
              non-standard variant of module-sis, and designs it to be strongly
              unforgeable under chosen-message attack (suf-cma){" "}
              <Cite id="fips204" registry={citations} />. the public key hides
              short secrets behind a module-lwe sample:
            </Paragraph>
            <MathFormula
              display
              tex="\begin{gathered} R_q = \mathbb{Z}_q[X]/(X^{256}+1), \quad \mathbf{A} \in R_q^{k \times \ell}, \\ \mathbf{t} = \mathbf{A}\mathbf{s}_1 + \mathbf{s}_2, \quad \lVert \mathbf{s}_1 \rVert_\infty, \lVert \mathbf{s}_2 \rVert_\infty \le \eta \end{gathered}"
            />
            <Paragraph>
              the key carries the high part <MathFormula tex="\mathbf{t}_1" />{" "}
              of <MathFormula tex="\mathbf{t}" /> and drops its{" "}
              <MathFormula tex="d" /> low bits{" "}
              <MathFormula tex="\mathbf{t}_0" after="." /> ml-dsa-87,
              nist&apos;s category 5 parameter set, fixes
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
              <MathFormula tex="\mathbf{h}" after="." /> each coefficient of{" "}
              <MathFormula tex="c\mathbf{s}_i" /> sums{" "}
              <MathFormula tex="\tau" /> terms of absolute value at most{" "}
              <MathFormula tex="\eta" />{" "}
              <Cite id="fips204" registry={citations} />, so
            </Paragraph>
            <MathFormula
              display
              tex="\begin{gathered} \lvert B_{60} \rvert = 2^{60}\tbinom{256}{60}, \quad \log_2 \lvert B_{60} \rvert \approx 257, \\ \lVert c\mathbf{s}_i \rVert_\infty \le \lVert c \rVert_1 \lVert \mathbf{s}_i \rVert_\infty = \tau\eta = \beta \end{gathered}"
            />
            <Paragraph>
              the signer samples a mask{" "}
              <MathFormula tex="\mathbf{y}" after="," /> commits to the high
              bits of{" "}
              <MathFormula tex="\mathbf{w} = \mathbf{A}\mathbf{y}" after="," />{" "}
              derives <MathFormula tex="c" /> from a hash of that commitment and
              the message, and answers{" "}
              <MathFormula
                tex="\mathbf{z} = \mathbf{y} + c\mathbf{s}_1"
                after="."
              />{" "}
              it aborts and starts again unless
            </Paragraph>
            <MathFormula
              display
              tex="\begin{gathered} \lVert \mathbf{z} \rVert_\infty < \gamma_1 - \beta, \quad \lVert \mathbf{r}_0 \rVert_\infty < \gamma_2 - \beta, \\ \lVert c\mathbf{t}_0 \rVert_\infty < \gamma_2, \quad \lvert \{ j : h_j = 1 \} \rvert \le \omega \end{gathered}"
            />
            <Paragraph>
              with <MathFormula tex="\mathbf{r}_0" /> the low bits of{" "}
              <MathFormula tex="\mathbf{w} - c\mathbf{s}_2" after=";" /> the
              first two conditions keep <MathFormula tex="\mathbf{z}" /> and the
              rounding from leaking the secret. each of the{" "}
              <MathFormula tex="n\ell" /> coefficients of{" "}
              <MathFormula tex="\mathbf{z}" /> passes with probability{" "}
              <MathFormula tex="\bigl(2(\gamma_1 - \beta) - 1\bigr)/(2\gamma_1 - 1)" />{" "}
              and each of the <MathFormula tex="nk" /> coefficients of{" "}
              <MathFormula tex="\mathbf{r}_0" /> with about{" "}
              <MathFormula tex="1 - \beta/\gamma_2" after="," /> so an attempt
              passes both with probability <MathFormula tex="p" />{" "}
              <Cite id="dilithium" registry={citations} />, and the expected
              number of attempts is
            </Paragraph>
            <MathFormula
              display
              tex="\begin{aligned} p &\approx e^{-n\beta(\ell/\gamma_1 + k/\gamma_2)}, \\ 1/p &\approx e^{256 \cdot 120\,(7/2^{19} + 8/261888)} = e^{1.349} \approx 3.85 \end{aligned}"
            />
            <Paragraph>
              the figure fips 204 lists for ml-dsa-87; the last two checks
              reject a further 1 to 2 percent of attempts, set heuristically{" "}
              <CiteGroup ids={["fips204", "dilithium"]} registry={citations} />.
              the repetition count depends only on the parameters, not on the
              secret. the sizes follow from the parameters, in bytes{" "}
              <Cite id="fips204" registry={citations} />:
            </Paragraph>
            <MathFormula
              display
              tex="\begin{aligned} \lvert pk \rvert &= 32 + 32k\bigl(\operatorname{bitlen}(q-1) - d\bigr) \\ &= 2592, \\ \lvert \sigma \rvert &= \tfrac{\lambda}{4} + 32\ell\bigl(1 + \operatorname{bitlen}(\gamma_1 - 1)\bigr) \\ &\quad + \omega + k = 4627 \end{aligned}"
            />
          </Derivation>
          <Derivation question="what makes an slh-dsa-shake-256s signature 29792 bytes?">
            <Paragraph>
              slh-dsa needs no algebraic structure. fips 205 rests its security
              on the difficulty of finding preimages for hash functions and
              related properties of the same functions{" "}
              <Cite id="fips205" registry={citations} />. a signature is a
              random value, a fors few-time signature on the message digest, and
              a path through a hypertree of <MathFormula tex="d" /> layers of
              xmss trees, each layer a wots+ one-time signature and an
              authentication path. slh-dsa-shake-256s uses shake256 throughout,
              with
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
              with <MathFormula tex="w = 2^{\lg w} = 16" after="," /> a wots+
              key is <MathFormula tex="\mathrm{len}" /> hash chains of length{" "}
              <MathFormula tex="w" after="," /> enough for the{" "}
              <MathFormula tex="8n" />
              -bit message in base <MathFormula tex="w" /> plus its checksum,
              and the <MathFormula tex="m" />
              -byte message digest splits into the fors digest, the tree index
              and the leaf index <Cite id="fips205" registry={citations} />:
            </Paragraph>
            <MathFormula
              display
              tex="\begin{aligned} \mathrm{len}_1 &= \lceil 8n/\lg w \rceil = 64, \\ \mathrm{len}_2 &= \bigl\lfloor \log_2\bigl(\mathrm{len}_1 (w-1)\bigr)/\lg w \bigr\rfloor + 1 = 3, \\ m &= \lceil ka/8 \rceil + \lceil (h - h')/8 \rceil + \lceil h'/8 \rceil \\ &= 39 + 7 + 1 = 47 \end{aligned}"
            />
          </Derivation>
          <Paragraph>
            the slh-dsa-shake-256s public key is 64 bytes. nist places it in
            category 5 for existential unforgeability under chosen-message
            attack, as long as each key signs at most{" "}
            <MathFormula tex="2^{64}" /> messages{" "}
            <Cite id="fips205" registry={citations} />. category 5 means that
            any attack needs resources comparable to or greater than key search
            on a block cipher with a 256-bit key; nist&apos;s estimate for
            aes-256 is <MathFormula tex="2^{298}/\mathrm{MAXDEPTH}" /> quantum
            gates, where maxdepth bounds the depth of the quantum circuit, or{" "}
            <MathFormula tex="2^{272}" /> classical gates{" "}
            <Cite id="nist-categories" registry={citations} />. fips 204 and
            fips 205 state these categories as claims, not proofs.
          </Paragraph>
          <Paragraph>
            rfc 9980 adds both families to openpgp{" "}
            <Cite id="rfc9980" registry={citations} />. it pairs ml-dsa with a
            classical eddsa key so that security is retained even if all schemes
            but one in the combination are broken. ml-dsa-87 is paired with
            ed448, which runs on the edwards curve{" "}
            <MathFormula tex="x^2 + y^2 = 1 - 39081\,x^2 y^2" /> over{" "}
            <MathFormula tex="\mathbb{F}_p" after="," />{" "}
            <MathFormula tex="p = 2^{448} - 2^{224} - 1" after="," /> at about
            the 224-bit classical security level{" "}
            <Cite id="rfc8032" registry={citations} />. a composite signature is
            one openpgp signature that carries two component signatures, and the
            rfc counts it as valid only if both verify:
          </Paragraph>
          <MathFormula
            display
            tex="\begin{aligned} \mathrm{Vrfy}_{31}(m, \sigma) \iff{} & \mathrm{Vrfy}_{\text{ML-DSA-87}}(m, \sigma_1) \\ & {} \land \mathrm{Vrfy}_{\text{Ed448}}(m, \sigma_2) \end{aligned}"
          />
          <Paragraph>
            a valid composite carries a valid signature under each component key
            on the same message, so an adversary that forges a composite forges
            both components. this reduction is mine, not the rfc&apos;s:
          </Paragraph>
          <MathFormula
            display
            tex="\begin{aligned} & \mathrm{Adv}^{\text{euf-cma}}_{31}(\mathcal{A}) \\ & \quad \le \min\bigl(\mathrm{Adv}^{\text{euf-cma}}_{\text{ML-DSA-87}}(\mathcal{B}_1), \\ & \qquad\quad \mathrm{Adv}^{\text{euf-cma}}_{\text{Ed448}}(\mathcal{B}_2)\bigr) \end{aligned}"
          />
          <Paragraph>
            a component taken out of its composite is not a valid openpgp
            signature on its own, so the rfc rules out stripping one half{" "}
            <Cite id="rfc9980" registry={citations} />. i chose two new
            identities rather than one: ml-dsa-87+ed448, algorithm 31, and
            slh-dsa-shake-256s, algorithm 34. the rfc requires every
            implementation to support the smaller ml-dsa-65+ed25519, algorithm
            30; algorithm 31 is a should and slh-dsa a may. a verifier for this
            policy already needs slh-dsa, so the larger composite costs no
            compatibility. its raw signature is 114 + 4627 = 4741 bytes against
            64 + 3309 = 3373 for algorithm 30{" "}
            <CiteGroup
              ids={["fips204", "rfc8032", "rfc9980"]}
              registry={citations}
            />
            . measured on apple silicon, the signature files come to 6.6 and
            40.5 kilobytes and the certificates to 17 and 81 kilobytes; signing
            takes about 57 ms with algorithm 31 and 0.9 to 1.5 s with algorithm
            34, and verifying 50 to 57 ms with either.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings.implementations}>
          <Derivation question="where in the signature do the two ml-dsa defects sit?">
            <Paragraph>
              the two ml-dsa defects sit in the hint. the verifier recomputes
              the commitment from public values, and the hint restores the high
              bits the dropped <MathFormula tex="\mathbf{t}_0" /> would
              otherwise blur <Cite id="fips204" registry={citations} />:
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
              the signature encodes <MathFormula tex="\mathbf{h}" /> in{" "}
              <MathFormula tex="\omega + k = 83" /> bytes: the indices of its
              ones, then a running count per polynomial. fips 204 decodes a hint
              only if the indices within each polynomial strictly increase,
              which makes the encoding unique. ml-dsa 0.0.4 checks the
              inequality non-strictly{" "}
              <Cite id="mldsa-malleability" registry={citations} />:
            </Paragraph>
            <MathFormula
              display
              tex="\begin{aligned} \text{fips 204:} \quad & y[i-1] < y[i], \\ \text{ml-dsa 0.0.4:} \quad & y[i-1] \le y[i] \end{aligned}"
            />
            <Paragraph>
              so a repeated index decodes to the same{" "}
              <MathFormula tex="\mathbf{h}" after="," /> and one signature gains
              a second byte string. the advisory classes this as signature
              malleability.
            </Paragraph>
          </Derivation>
          <Paragraph>
            my interop suite takes a real ml-dsa-87+ed448 signature, writes the
            last hint index into a spare slot, raises the count, and requires
            rpgp to accept the result and sequoia to reject it, so the pair
            refuses it; the test also fails once rpgp stops accepting, which
            marks the advisory fixed. the second defect makes usehint add one
            where fips 204 subtracts one when the low bits{" "}
            <MathFormula tex="r_0" /> of <MathFormula tex="w'_j" /> are zero and{" "}
            <MathFormula tex="h_j = 1" after="." /> the advisory says this can
            reject real signatures{" "}
            <Cite id="mldsa-usehint" registry={citations} />.
          </Paragraph>
          <Derivation question="why can a fips 204 signer never trigger the second defect?">
            <Paragraph>
              for a signer that runs fips 204&apos;s signing algorithm, the case
              cannot arise: the signer rejects any attempt with{" "}
              <MathFormula
                tex="\lVert c\mathbf{t}_0 \rVert_\infty \ge \gamma_2"
                after=","
              />{" "}
              and decompose then keeps both values in one rounding interval of
              width <MathFormula tex="2\gamma_2" />
            </Paragraph>
            <MathFormula
              display
              tex="\begin{aligned} & \mathrm{LowBits}(w'_j) = 0 \land \lvert (c\mathbf{t}_0)_j \rvert < \gamma_2 \\ \implies{} & \mathrm{HighBits}(w'_j - (c\mathbf{t}_0)_j) = \mathrm{HighBits}(w'_j) \\ \implies{} & h_j = 0 \end{aligned}"
            />
          </Derivation>
          <Paragraph>
            that derivation is mine, from algorithms 7, 36, 39 and 40 of fips
            204 <Cite id="fips204" registry={citations} />, not the
            advisory&apos;s. either way the defect can only turn an acceptance
            into a rejection, and the checker reports a rejection by one tool as
            a disagreement, which fails the build. rpgp 0.21.1, the newest
            release, still requires ml-dsa 0.0.4; the fixes are in 0.1.0-rc.4
            and 0.1.0-rc.5{" "}
            <CiteGroup
              ids={["mldsa-malleability", "mldsa-usehint"]}
              registry={citations}
            />
            .
          </Paragraph>
          <Paragraph>
            the new private keys cannot move onto the yubikey: yubico documents
            its openpgp support as rsa and ecc operations{" "}
            <Cite id="yubico-pgp" registry={citations} />. the yubikey keeps its
            role instead: its ed25519 key authorises the first post-quantum
            policy and co-signs every later one, so the key files alone cannot
            change who the site trusts. the files store the ml-dsa secret as the
            32-byte seed rfc 9980 specifies{" "}
            <Cite id="rfc9980" registry={citations} />, encrypted under a
            password with argon2id, which rfc 9580 recommends for the job and
            permits only with authenticated encryption{" "}
            <Cite id="rfc9580" registry={citations} />, here aes-256-ocb, at the
            first parameter set rfc 9106 recommends{" "}
            <Cite id="rfc9106" registry={citations} />:{" "}
            <MathFormula
              tex="(t, p, m) = (1, 4, 2^{21}\,\mathrm{KiB})"
              after=","
            />{" "}
            one pass, four lanes and 2 gib of memory per guess. it is also the
            most both implementations accept, and both decrypt the keys. the
            password must be at least 16 bytes.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings.transitions}>
          <Paragraph>
            the signatures live under a trust policy: a json file that names
            each identity and its algorithm, pins each certificate by its
            sha-256, and says which files each identity must sign. its bytes
            must be exactly the rfc 8785 serialisation plus a newline{" "}
            <Cite id="rfc8785" registry={citations} />, at most 64 kib, and
            valid for at most 400 days:
          </Paragraph>
          <MathFormula
            display
            tex="\begin{gathered} \mathrm{bytes}(P_n) = \mathrm{JCS}(P_n) \,\|\, \mathtt{0x0A}, \\ \lvert \mathrm{bytes}(P_n) \rvert \le 2^{16}\,\mathrm{B}, \\ 0 < t_{\mathrm{exp}} - t_{\mathrm{iss}} \le 400\,\mathrm{d} \end{gathered}"
          />
          <Paragraph>
            write <MathFormula tex="P_n" /> for the policy of epoch{" "}
            <MathFormula tex="n" after="," /> <MathFormula tex="S_n" /> for the
            keys that must sign its successor and <MathFormula tex="K_n" /> for
            its identities, and <MathFormula tex="P_n \preceq P_{n+1}" /> for a
            successor that weakens nothing: its phase does not go back, no
            role&apos;s algorithm drops to a weaker one, and no file, artifact
            signer or policy signer disappears, except the classical signature
            on files when the phase moves from dual to pq. the verifier accepts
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
            epoch 0 names only the yubikey, so epoch 1 needs all three keys. the
            classical key stays in <MathFormula tex="S_n" /> in every phase.
            each failure has its own code. every detached signature must be a
            binary signature over the exact published bytes. a verifier that
            keeps state remembers, for each file and signer{" "}
            <MathFormula tex="r" after="," /> the last signature time{" "}
            <MathFormula tex="\hat{t}_r" /> it accepted, and requires
          </Paragraph>
          <MathFormula
            display
            tex="\hat{t}_r \le t_r \le t_{\mathrm{now}} + 5\,\mathrm{min}"
          />
          <Paragraph>
            so an old signature replayed next to a fresh one is caught. the
            signer sets <MathFormula tex="t_r" after="," /> so a stolen key can
            still backdate. while a legacy policy is pinned, the build fails if
            anything exists under /crypto, where the post-quantum files live, so
            a half-done migration cannot reach the site.
          </Paragraph>
          <Paragraph>
            the policy digest is published outside this site, in the signature
            of every email from mail@fiona.sm, and the reader commands on
            /canary take every certificate digest and the classical fingerprint
            from policy.json itself, so that one comparison covers them.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings.deployment}>
          <Paragraph>
            with a policy pinned, every build that deploys the site needs both
            verifiers. github ci builds them and the key tool from the
            repository&apos;s nix flake, at the versions the interop suite
            tests, and its deploy job publishes main only after the check and
            end-to-end jobs pass <Cite id="commit-ci" registry={citations} />.
            before the upload it refuses a commit that main has moved past, so
            rerunning an old run cannot republish it, and it refuses any release
            once 7 or fewer days remain before the canary&apos;s renew-by date.
            cloudflare&apos;s own build service deployed every push to main
            within minutes, whether or not ci passed, and its image cannot run
            the post-quantum gate; i disconnected it after the first deploy from
            ci, and the repository no longer carries the former vercel build
            path. the interop suite and the real-cryptography integration tests
            still run only locally, through just pqc and nix flake check, not in
            github ci.
          </Paragraph>
          <Paragraph>
            the policy schema is zod, its canonical form an rfc 8785 serializer,
            and the key tool&apos;s argument parsing clap. the new rust code
            generates and inspects certificates through sequoia and wraps each
            library&apos;s own command-line front end in a few lines; it
            implements no cryptography. an advisory scan found an unsound
            version of the anyhow crate{" "}
            <Cite id="anyhow-advisory" registry={citations} />, which i
            replaced, and the canonical-form check caught the formatter silently
            rewriting the pinned policy. separately, every page served from
            cloudflare now has a content security policy that lists the hashes
            of its own inline scripts, and a script injected at runtime is
            blocked.
          </Paragraph>
          <Paragraph>
            epoch 0, sha-256
            b085a92d24722850e6481300e608012a11717d75e26edb0670bc74223bcbb138,
            names the yubikey&apos;s key alone and landed, not activated, with
            the code in commit 03b00bd{" "}
            <Cite id="commit-policy" registry={citations} />. the ceremony ran
            on 4 december 2026. epoch 1, sha-256
            dbfb7a75c394e71622225f0d650ebc261f621cd16e4d1904776be62ed576cc42,
            signed by all three keys and verified with both sop tools, is pinned
            on main in commit 5828a6d{" "}
            <Cite id="commit-activation" registry={citations} />. github ci
            deployed it on 5 december 2026, and pqc verify, started from that
            digest rather than from anything the site served, authenticated
            https://fiona.sm with both sop tools.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings.limits}>
          <Paragraph>
            some limits remain. a signature authenticates a statement, not its
            truth. the offline checks do not authenticate the monero chain: a
            block reference verified against monero gives a lower bound, showing
            the statement was not signed before that block existed, and nothing
            more. a first-time visitor cannot tell a current site from an older
            copy that is fully signed. a policy sha-256 held from another
            channel identifies a trusted policy, but a statement replaced by an
            older one signed under that same policy still verifies; only a
            verifier that remembers the signature times it accepted per file
            rejects that rollback. no external witness or transparency log
            exists, and nothing attests the export as a whole: the signatures
            cover three named files, not the pages around them. whoever controls
            the repository and ci controls the pinned policy and the verifier
            code together. key generation and signing both run on sequoia and
            openssl, so two verifiers would not catch weak key generation. the
            policy logic, the certificate inspector and the classical verifier
            each have one implementation. i found no published audit of the rfc
            9980 code in rpgp or sequoia, and have not assessed its side
            channels. https to this site is a separate layer: its certificates
            are classical, and i have not tested which key exchange it
            negotiates.
          </Paragraph>
        </ArticleSection>
        <Paragraph>-f</Paragraph>
      </>
    ),
  })
}
