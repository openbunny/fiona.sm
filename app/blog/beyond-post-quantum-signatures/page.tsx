// cspell:ignore valsorda oncd cirg lrand mlkem secp sshcommand rustsec dearmors aumasson galicer westerbaan filippo
import type { Metadata } from "next"
import type { ReactElement } from "react"

import type { Reference } from "@openbunny/react"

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
    authors: "oncd, nsa, cisa",
    year: 2026,
    title:
      "joint statement on recent advances in cryptographic and cybersecurity capabilities",
    venue: "cisa.gov",
    url: "https://www.cisa.gov/news-events/news/joint-statement-recent-advances-cryptographic-and-cybersecurity-capabilities",
  },
  {
    id: "openai-anthropic",
    authors: "openai, anthropic",
    year: 2026,
    title:
      "joint statement from openai and anthropic on recent advances in cryptography",
    venue: "openai.com",
    url: "https://openai.com/index/joint-statement-recent-advances-cryptography/",
  },
  {
    id: "nist-statement",
    authors: "nist",
    year: 2026,
    title:
      "nist statement on implications of recent research on cryptographic security",
    venue: "nist.gov",
    url: "https://www.nist.gov/pqc/nist-statement-implications-recent-research-cryptographic-security",
  },
  {
    id: "lattice-papers",
    authors: "anthropic",
    year: 2026,
    title: "four papers on lattices: a lean 4 formalization",
    venue: "github.com/anthropics/formal-math",
    url: "https://github.com/anthropics/formal-math/blob/main/lattices/README.md",
  },
  {
    id: "pq-still-safe",
    authors: "aumasson, galicer, westerbaan",
    year: 2026,
    title: "post-quantum cryptography is still safe",
    venue: "blog.cloudflare.com",
    url: "https://blog.cloudflare.com/pq-is-still-safe/",
  },
  {
    id: "cirg",
    authors: "cirg",
    year: 2026,
    title: "initial assessment of anthropic's findings on lattice cryptography",
    venue: "cirg.org",
    url: "https://cirg.org/statements/1/",
  },
  {
    id: "curve-origins",
    authors: "anthropic",
    year: 2026,
    title: "claude reveals ecdsa curve origins",
    venue: "anthropic.com",
    url: "https://www.anthropic.com/research/ecdsa-curve-origins",
  },
  {
    id: "seeds-solved",
    authors: "valsorda",
    year: 2026,
    title: "the nist elliptic curves seeds bounty has been claimed",
    venue: "words.filippo.io",
    url: "https://words.filippo.io/seeds-solved/",
  },
  {
    id: "valsorda",
    authors: "valsorda",
    year: 2026,
    title: "what to make of the nsa advisory",
    venue: "words.filippo.io",
    url: "https://words.filippo.io/nsa-advisory/",
  },
  {
    id: "quantum-leap",
    authors: "aumasson, galicer, goldberg",
    year: 2026,
    title: "cloudflare will be fully post-quantum in 2027",
    venue: "blog.cloudflare.com",
    url: "https://blog.cloudflare.com/project-quantum-leap/",
  },
  {
    id: "cf-pqc-docs",
    authors: "cloudflare",
    year: 2026,
    title: "post-quantum cryptography",
    venue: "developers.cloudflare.com",
    url: "https://developers.cloudflare.com/ssl/post-quantum-cryptography/",
  },
  {
    id: "ir-8547",
    authors: "moody, perlner, regenscheid, robinson, cooper",
    year: 2026,
    title: "nist ir 8547: transition to post-quantum cryptography standards",
    venue: "csrc.nist.gov",
    url: "https://csrc.nist.gov/pubs/ir/8547/final",
  },
  {
    id: "rustsec-0610",
    authors: "rustsec",
    year: 2026,
    title:
      "rustsec-2026-0610: sequoia-openpgp buffers unbounded ascii-armor header lines",
    venue: "rustsec.org",
    url: "https://rustsec.org/advisories/RUSTSEC-2026-0610.html",
  },
  {
    id: "sequoia-news",
    authors: "sequoia-pgp",
    year: 2026,
    title: "sequoia openpgp 2.6.0 release notes",
    venue: "gitlab.com/sequoia-pgp",
    url: "https://gitlab.com/sequoia-pgp/sequoia/-/blob/openpgp/v2.6.0/openpgp/NEWS",
  },
] as const

const headings = [
  { id: "claims", title: "four claims, kept apart" },
  { id: "tls", title: "key agreement is not authentication" },
  { id: "timeline", title: "what nist's timeline says" },
  { id: "verifiers", title: "what two verifiers prove" },
  { id: "current", title: "valid, current, and not rolled back" },
  { id: "site", title: "what changed on this site" },
] as const

export default async function BeyondPostQuantumSignaturesPage(): Promise<ReactElement> {
  return PostArticle({
    slug,
    references,
    contents: headings,
    body: (cite) => (
      <>
        <Paragraph>
          in the first week of december 2026 the nsa, cisa and the office of the
          national cyber director issued a joint statement on cryptographic
          security {cite("joint-statement")}, openai and anthropic disclosed
          weaknesses their models had found {cite("openai-anthropic")}, nist
          responded {cite("nist-statement")}, and cloudflare committed to full
          post-quantum operation in 2027 {cite("quantum-leap")}. this post sorts
          those claims, measures this site&apos;s tls, and reports a security
          review of its verification machinery. the background is in the signing
          policy {cite(selfCiteId("post-quantum-migration"))} (revision{" "}
          <code>
            ce4839cb66961da1c0f4756340b40500ea2d27e9d04359fc06557923d4535cda
          </code>
          ), the transition plan{" "}
          {cite(selfCiteId("what-a-key-transition-preserves"))} (revision{" "}
          <code>
            adf6f53b31dca26212827625096c6f461fe6ee46a6a2136210c2a4796294d707
          </code>
          ) and the ssh post {cite(selfCiteId("post-quantum-ssh"))} (revision{" "}
          <code>
            531984fa9bb7972a8197926b5e8e7e6fe4e8c60d502018a82f1118d55638ef67
          </code>
          ). i read every source cited here on 8 december 2026.
        </Paragraph>
        <ArticleSection heading={headings[0]}>
          <Paragraph>
            the 2 december statement says companies building what it calls si
            models &quot;have disclosed discoveries that impact the security of
            some cryptography currently in use&quot;, assessed as not &quot;an
            immediate and widespread threat&quot;; it names no algorithm{" "}
            {cite("joint-statement")}. openai and anthropic, testing unreleased
            models, separately &quot;found weaknesses in some of the
            cryptography that protects the internet&quot;; the flaws are
            mathematical and &quot;have always existed&quot;, the methods stay
            unpublished, &quot;these findings do not affect nist&apos;s
            post-quantum standards&quot;, and both are moving their own systems
            to post-quantum cryptography in the first half of 2027{" "}
            {cite("openai-anthropic")}.
          </Paragraph>
          <Paragraph>
            the lattice papers are a separate result, and the disclosure says so{" "}
            {cite("openai-anthropic")}: a quantum algorithm for search
            module-lwe in quasi-polynomial time at fixed rank, formalized in
            lean 4, which its authors call asymptotic and &quot;not practical
            for the parameter sets of ml-kem and ml-dsa&quot;{" "}
            {cite("lattice-papers")}. cloudflare puts the implied cost against
            ml-dsa above <code>2^1000</code> where <code>2^128</code> would
            threaten the smallest instance {cite("pq-still-safe")}; cirg calls
            it &quot;galactic&quot;, notes the speedup grows with ring degree
            while the standards fix it at 256, and recommends hybrids across
            mathematical foundations {cite("cirg")}. nist &quot;remains
            confident&quot; and promises a revised deprecation timeline, which
            had not appeared when i wrote this {cite("nist-statement")}.
          </Paragraph>
          <Paragraph>
            curve provenance is a third class again: the nist curve seeds came
            from the c library&apos;s lrand48 seeded with 1997 and 1998 unix
            timestamps — &quot;not a cryptographic break&quot;, and the roughly
            30 bits of remaining seed freedom are too few to hide a backdoor{" "}
            {cite("curve-origins")}
            {cite("seeds-solved")}. the result raises confidence in the curves.
          </Paragraph>
          <Paragraph>
            that leaves four claims to keep apart: an undisclosed weakness
            somewhere in deployed classical cryptography; provenance research
            that strengthens the curves; asymptotic lattice results; and the
            post-quantum standards, which every primary source leaves standing.
            valsorda reads the government texts as a classical attack on 256-bit
            curves; by his own wording that is reading between the lines, and no
            primary source names a curve {cite("valsorda")}.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[1]}>
          <Paragraph>
            only the key exchange exposes a recorded session to a later quantum
            attacker {cite(selfCiteId("post-quantum-ssh"))}, so key agreement
            moves first. measured on 8 december 2026 at 19:52 utc: openssl 3.5.9
            and curl 8.23.0 each negotiated tls 1.3 with{" "}
            <code>X25519MLKEM768</code> on fiona.sm and www.fiona.sm, and offers
            restricted to classical groups also completed. the hybrid is
            available, not enforced — a client that cannot offer it silently
            gets classical key agreement — and no documented zone option refuses
            classical offers; cloudflare enables the hybrid for every zone on
            tls 1.3, with no setting of mine involved {cite("cf-pqc-docs")}. the
            certificate chain stays classical ecdsa p-256 under google trust
            services.
          </Paragraph>
          <Paragraph>
            authentication has not moved. cloudflare&apos;s ml-dsa support
            covers the edge-to-origin leg; visitor-facing post-quantum
            authentication is under development, with merkle tree certificates
            planned for early 2027 {cite("cf-pqc-docs")}
            {cite("quantum-leap")}. this site has no origin leg — the export is
            served from cloudflare&apos;s own asset storage — so nothing here
            needs configuring yet; refusing classical clients would block
            readers; the next real step is a post-quantum certificate once one
            can be issued.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[2]}>
          <Paragraph>
            nist ir 8547, final since 27 october 2026, deprecates ecdsa, eddsa
            and rsa after 2030 and disallows them under nist standards after
            2035 {cite("ir-8547")}; that includes ed25519, this site&apos;s
            classical signing algorithm. the same report accommodates dual
            signatures &quot;provided that at least one component digital
            signature algorithm is nist-approved&quot; {cite("ir-8547")}; with
            ml-dsa-87 and slh-dsa-shake-256s beside ed25519 on every artifact{" "}
            {cite(selfCiteId("post-quantum-migration"))}, the policy outlives
            its classical member. until the promised revision appears{" "}
            {cite("nist-statement")}, 2030 and 2035 stand.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[3]}>
          <Paragraph>
            a post-quantum signature counts here only when two implementations
            accept it {cite(selfCiteId("post-quantum-migration"))}. what that
            buys depends on what they share, so i walked the lock file: rpgp
            reaches ml-dsa, slh-dsa and its hashes through rustcrypto, sequoia
            reaches all of its cryptography through openssl, and the packet and
            armor parsers are disjoint. what they do share is the sop frontend,
            one lock file, one compiler, and any error the specification itself
            carries. dual verification covers primitive and parser defects and
            cannot see shared-surface ones.
          </Paragraph>
          <Paragraph>
            rustsec-2026-0610 landed in the covered class this week:
            sequoia&apos;s armor reader bounded each header line but not their
            combined size, and 2.6.0 caps them together {cite("rustsec-0610")}
            {cite("sequoia-news")}. the pin and the checker&apos;s version floor
            both moved to 2.6.0. the defect class is the point: a verifier that
            can be hung yields denial, never acceptance.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[4]}>
          <Paragraph>
            verification establishes that a signature is valid — not that the
            statement is the latest one, and not that nothing older has replaced
            the site since your last visit. a verifier with memory detects
            rollback; a first visit cannot distinguish an older, fully signed
            copy from the present one{" "}
            {cite(selfCiteId("what-a-key-transition-preserves"))}. an external
            witness would close that gap. none is integrated yet, and an
            established transparency mechanism beats inventing one here.
          </Paragraph>
          <Paragraph>
            the site now publishes <code>/canary/status.json</code>:
            build-generated, unsigned, derived entirely from committed state —
            the statement&apos;s hash, signing time and renew-by date, the
            policy epoch and digest, the key fingerprints, and every artifact
            and archive path. it deliberately carries no clock, no expired flag
            and a null verification field: a file that called itself current
            would claim exactly what it cannot know.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[5]}>
          <Paragraph>
            the review also changed the repository. the development runner now
            pins git&apos;s ssh client via <code>GIT_SSH_COMMAND</code>, which
            outranks a checkout&apos;s <code>core.sshCommand</code> where{" "}
            <code>GIT_SSH</code> does not, so a checkout&apos;s configuration
            can no longer swap out the pinned openssh. the canary gate refuses
            any file in the archive directory that is neither a dated statement
            nor its key, and requires the statement&apos;s as-of and renew-by
            phrases exactly once. the sha-1 floor on classical verification is
            now the repository&apos;s own pinned contract rather than an
            inherited library default.
          </Paragraph>
          <Paragraph>
            the signing policy itself is unchanged{" "}
            {cite(selfCiteId("post-quantum-migration"))}. what remains is not
            cryptographic: a freshness witness, and the 2030 ed25519 deprecation
            the transition plan already covers{" "}
            {cite(selfCiteId("what-a-key-transition-preserves"))}.
          </Paragraph>
          <Paragraph>-f</Paragraph>
        </ArticleSection>
      </>
    ),
  })
}
