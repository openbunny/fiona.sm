// cspell:ignore valsorda oncd cirg lrand mlkem secp sshcommand rustsec dearmors aumasson galicer westerbaan filippo
import type { Metadata } from "next"
import type { ReactElement } from "react"

import type { Reference } from "@/lib/content-types"

import {
  ArticleSection,
  Paragraph,
  PostArticle,
} from "@/components/blog/post-article"
import { postMetadata } from "@/lib/blog/post-metadata"
import { selfCiteId } from "@/lib/blog/self-cite"

const slug = "beyond-post-quantum-signatures"

export const metadata: Metadata = postMetadata(slug)

const references: readonly Reference[] = [
  {
    id: "joint-statement",
    authors: "ONCD, NSA, CISA",
    year: 2026,
    title:
      "Joint Statement on Recent Advances in Cryptographic and Cybersecurity Capabilities",
    venue: "cisa.gov",
    url: "https://www.cisa.gov/news-events/news/joint-statement-recent-advances-cryptographic-and-cybersecurity-capabilities",
  },
  {
    id: "openai-anthropic",
    authors: "OpenAI, Anthropic",
    year: 2026,
    title:
      "Joint statement from OpenAI and Anthropic on recent advances in cryptography",
    venue: "openai.com",
    url: "https://openai.com/index/joint-statement-recent-advances-cryptography/",
  },
  {
    id: "nist-statement",
    authors: "NIST",
    year: 2026,
    title:
      "NIST Statement on Implications of Recent Research on Cryptographic Security",
    venue: "nist.gov",
    url: "https://www.nist.gov/pqc/nist-statement-implications-recent-research-cryptographic-security",
  },
  {
    id: "lattice-papers",
    authors: "Anthropic",
    year: 2026,
    title: "Four papers on lattices: a Lean 4 formalization",
    venue: "github.com/anthropics/formal-math",
    url: "https://github.com/anthropics/formal-math/blob/main/lattices/README.md",
  },
  {
    id: "pq-still-safe",
    authors: "Aumasson, Galicer, Westerbaan",
    year: 2026,
    title: "Post-quantum cryptography is still safe",
    venue: "blog.cloudflare.com",
    url: "https://blog.cloudflare.com/pq-is-still-safe/",
  },
  {
    id: "cirg",
    authors: "CIRG",
    year: 2026,
    title: "Initial assessment of Anthropic's findings on lattice cryptography",
    venue: "cirg.org",
    url: "https://cirg.org/statements/1/",
  },
  {
    id: "curve-origins",
    authors: "Anthropic",
    year: 2026,
    title: "Claude reveals ECDSA curve origins",
    venue: "anthropic.com",
    url: "https://www.anthropic.com/research/ecdsa-curve-origins",
  },
  {
    id: "seeds-solved",
    authors: "Valsorda",
    year: 2026,
    title: "The NIST elliptic curves seeds bounty has been claimed",
    venue: "words.filippo.io",
    url: "https://words.filippo.io/seeds-solved/",
  },
  {
    id: "valsorda",
    authors: "Valsorda",
    year: 2026,
    title: "What to make of the NSA advisory",
    venue: "words.filippo.io",
    url: "https://words.filippo.io/nsa-advisory/",
  },
  {
    id: "quantum-leap",
    authors: "Aumasson, Galicer, Goldberg",
    year: 2026,
    title: "Cloudflare will be fully post-quantum in 2027",
    venue: "blog.cloudflare.com",
    url: "https://blog.cloudflare.com/project-quantum-leap/",
  },
  {
    id: "cf-pqc-docs",
    authors: "Cloudflare",
    year: 2026,
    title: "Post-quantum cryptography",
    venue: "developers.cloudflare.com",
    url: "https://developers.cloudflare.com/ssl/post-quantum-cryptography/",
  },
  {
    id: "ir-8547",
    authors: "Moody, Perlner, Regenscheid, Robinson, Cooper",
    year: 2026,
    title: "NIST IR 8547: Transition to Post-Quantum Cryptography Standards",
    venue: "csrc.nist.gov",
    url: "https://csrc.nist.gov/pubs/ir/8547/final",
  },
  {
    id: "rustsec-0610",
    authors: "RustSec",
    year: 2026,
    title:
      "RUSTSEC-2026-0610: sequoia-openpgp buffers unbounded ASCII-armor header lines",
    venue: "rustsec.org",
    url: "https://rustsec.org/advisories/RUSTSEC-2026-0610.html",
  },
  {
    id: "sequoia-news",
    authors: "sequoia-pgp",
    year: 2026,
    title: "Sequoia OpenPGP 2.6.0 release notes",
    venue: "gitlab.com/sequoia-pgp",
    url: "https://gitlab.com/sequoia-pgp/sequoia/-/blob/openpgp/v2.6.0/openpgp/NEWS",
  },
] as const

const headings = [
  { id: "claims", title: "Four claims, kept apart" },
  { id: "tls", title: "Key agreement is not authentication" },
  { id: "timeline", title: "What NIST's timeline says" },
  { id: "verifiers", title: "What two verifiers prove" },
  { id: "current", title: "Valid, current, and not rolled back" },
  { id: "site", title: "What changed on this site" },
] as const

export default async function BeyondPostQuantumSignaturesPage(): Promise<ReactElement> {
  return PostArticle({
    slug,
    references,
    contents: headings,
    body: (cite) => (
      <>
        <Paragraph>
          In the first week of December 2026 the NSA, CISA and the Office of the
          National Cyber Director issued a joint statement on cryptographic
          security {cite("joint-statement")}, OpenAI and Anthropic disclosed
          weaknesses their models had found {cite("openai-anthropic")}, NIST
          responded {cite("nist-statement")}, and Cloudflare committed to full
          post-quantum operation in 2027 {cite("quantum-leap")}. This post sorts
          those claims, measures this site&apos;s TLS, and reports a security
          review of its verification machinery. The background is in the signing
          policy {cite(selfCiteId("post-quantum-migration"))} (revision{" "}
          <code>
            ce4839cb66961da1c0f4756340b40500ea2d27e9d04359fc06557923d4535cda
          </code>
          ), the transition plan{" "}
          {cite(selfCiteId("what-a-key-transition-preserves"))} (revision{" "}
          <code>
            adf6f53b31dca26212827625096c6f461fe6ee46a6a2136210c2a4796294d707
          </code>
          ) and the SSH post {cite(selfCiteId("post-quantum-ssh"))} (revision{" "}
          <code>
            531984fa9bb7972a8197926b5e8e7e6fe4e8c60d502018a82f1118d55638ef67
          </code>
          ). I read every source cited here on 8 December 2026.
        </Paragraph>
        <ArticleSection heading={headings[0]}>
          <Paragraph>
            The 2 December statement says companies building what it calls SI
            models &quot;have disclosed discoveries that impact the security of
            some cryptography currently in use&quot;, assessed as not &quot;an
            immediate and widespread threat&quot;; it names no algorithm{" "}
            {cite("joint-statement")}. OpenAI and Anthropic, testing unreleased
            models, separately &quot;found weaknesses in some of the
            cryptography that protects the internet&quot;; the flaws are
            mathematical and &quot;have always existed&quot;, the methods stay
            unpublished, &quot;these findings do not affect NIST&apos;s
            post-quantum standards&quot;, and both are moving their own systems
            to post-quantum cryptography in the first half of 2027{" "}
            {cite("openai-anthropic")}.
          </Paragraph>
          <Paragraph>
            The lattice papers are a separate result, and the disclosure says so{" "}
            {cite("openai-anthropic")}: a quantum algorithm for search
            Module-LWE in quasi-polynomial time at fixed rank, formalized in
            Lean 4, which its authors call asymptotic and &quot;not practical
            for the parameter sets of ML-KEM and ML-DSA&quot;{" "}
            {cite("lattice-papers")}. Cloudflare puts the implied cost against
            ML-DSA above <code>2^1000</code> where <code>2^128</code> would
            threaten the smallest instance {cite("pq-still-safe")}; CIRG calls
            it &quot;galactic&quot;, notes the speedup grows with ring degree
            while the standards fix it at 256, and recommends hybrids across
            mathematical foundations {cite("cirg")}. NIST &quot;remains
            confident&quot; and promises a revised deprecation timeline, which
            had not appeared when I wrote this {cite("nist-statement")}.
          </Paragraph>
          <Paragraph>
            Curve provenance is a third class again: the NIST curve seeds came
            from the C library&apos;s lrand48 seeded with 1997 and 1998 Unix
            timestamps — &quot;not a cryptographic break&quot;, and the roughly
            30 bits of remaining seed freedom are too few to hide a backdoor{" "}
            {cite("curve-origins")}
            {cite("seeds-solved")}. The result raises confidence in the curves.
          </Paragraph>
          <Paragraph>
            That leaves four claims to keep apart: an undisclosed weakness
            somewhere in deployed classical cryptography; provenance research
            that strengthens the curves; asymptotic lattice results; and the
            post-quantum standards, which every primary source leaves standing.
            Valsorda reads the government texts as a classical attack on 256-bit
            curves; by his own wording that is reading between the lines, and no
            primary source names a curve {cite("valsorda")}.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[1]}>
          <Paragraph>
            Only the key exchange exposes a recorded session to a later quantum
            attacker {cite(selfCiteId("post-quantum-ssh"))}, so key agreement
            moves first. Measured on 8 December 2026 at 19:52 UTC: OpenSSL 3.5.9
            and curl 8.23.0 each negotiated TLS 1.3 with{" "}
            <code>X25519MLKEM768</code> on fiona.sm and www.fiona.sm, and offers
            restricted to classical groups also completed. The hybrid is
            available, not enforced — a client that cannot offer it silently
            gets classical key agreement — and no documented zone option refuses
            classical offers; Cloudflare enables the hybrid for every zone on
            TLS 1.3, with no setting of mine involved {cite("cf-pqc-docs")}. The
            certificate chain stays classical ECDSA P-256 under Google Trust
            Services.
          </Paragraph>
          <Paragraph>
            Authentication has not moved. Cloudflare&apos;s ML-DSA support
            covers the edge-to-origin leg; visitor-facing post-quantum
            authentication is under development, with Merkle tree certificates
            planned for early 2027 {cite("cf-pqc-docs")}
            {cite("quantum-leap")}. This site has no origin leg — the export is
            served from Cloudflare&apos;s own asset storage — so nothing here
            needs configuring yet; refusing classical clients would block
            readers; the next real step is a post-quantum certificate once one
            can be issued.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[2]}>
          <Paragraph>
            NIST IR 8547, final since 27 October 2026, deprecates ECDSA, EdDSA
            and RSA after 2030 and disallows them under NIST standards after
            2035 {cite("ir-8547")}; that includes Ed25519, this site&apos;s
            classical signing algorithm. The same report accommodates dual
            signatures &quot;provided that at least one component digital
            signature algorithm is NIST-approved&quot; {cite("ir-8547")}; with
            ML-DSA-87 and SLH-DSA-SHAKE-256s beside Ed25519 on every artifact{" "}
            {cite(selfCiteId("post-quantum-migration"))}, the policy outlives
            its classical member. Until the promised revision appears{" "}
            {cite("nist-statement")}, 2030 and 2035 stand.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[3]}>
          <Paragraph>
            A post-quantum signature counts here only when two implementations
            accept it {cite(selfCiteId("post-quantum-migration"))}. What that
            buys depends on what they share, so I walked the lock file: rPGP
            reaches ML-DSA, SLH-DSA and its hashes through RustCrypto, Sequoia
            reaches all of its cryptography through OpenSSL, and the packet and
            armor parsers are disjoint. What they do share is the SOP frontend,
            one lock file, one compiler, and any error the specification itself
            carries. Dual verification covers primitive and parser defects and
            cannot see shared-surface ones.
          </Paragraph>
          <Paragraph>
            RUSTSEC-2026-0610 landed in the covered class this week:
            Sequoia&apos;s armor reader bounded each header line but not their
            combined size, and 2.6.0 caps them together {cite("rustsec-0610")}
            {cite("sequoia-news")}. The pin and the checker&apos;s version floor
            both moved to 2.6.0. The defect class is the point: a verifier that
            can be hung yields denial, never acceptance.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[4]}>
          <Paragraph>
            Verification establishes that a signature is valid — not that the
            statement is the latest one, and not that nothing older has replaced
            the site since your last visit. A verifier with memory detects
            rollback; a first visit cannot distinguish an older, fully signed
            copy from the present one{" "}
            {cite(selfCiteId("what-a-key-transition-preserves"))}. An external
            witness would close that gap. None is integrated yet, and an
            established transparency mechanism beats inventing one here.
          </Paragraph>
          <Paragraph>
            The site now publishes <code>/canary/status.json</code>:
            build-generated, unsigned, derived entirely from committed state —
            the statement&apos;s hash, signing time and renew-by date, the
            policy epoch and digest, the key fingerprints, and every artifact
            and archive path. It deliberately carries no clock, no expired flag
            and a null verification field: a file that called itself current
            would claim exactly what it cannot know.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[5]}>
          <Paragraph>
            The review also changed the repository. The development runner now
            pins Git&apos;s SSH client via <code>GIT_SSH_COMMAND</code>, which
            outranks a checkout&apos;s <code>core.sshCommand</code> where{" "}
            <code>GIT_SSH</code> does not, so a checkout&apos;s configuration
            can no longer swap out the pinned OpenSSH. The canary gate refuses
            any file in the archive directory that is neither a dated statement
            nor its key, and requires the statement&apos;s as-of and renew-by
            phrases exactly once. The SHA-1 floor on classical verification is
            now the repository&apos;s own pinned contract rather than an
            inherited library default.
          </Paragraph>
          <Paragraph>
            The signing policy itself is unchanged{" "}
            {cite(selfCiteId("post-quantum-migration"))}. What remains is not
            cryptographic: a freshness witness, and the 2030 Ed25519 deprecation
            the transition plan already covers{" "}
            {cite(selfCiteId("what-a-key-transition-preserves"))}.
          </Paragraph>
          <Paragraph>-f</Paragraph>
        </ArticleSection>
      </>
    ),
  })
}
