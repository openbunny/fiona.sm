// cspell:ignore ylonen lonvick sartori sshm sntrup hostkeys myproposal mathit
import type { Metadata } from "next"
import type { ReactElement } from "react"

import type { Reference } from "@openbunny/react"

import {
  ArticleSection,
  Paragraph,
  PostArticle,
} from "@/components/blog/post-article"
import { MathFormula } from "@/components/blog/math-formula"
import { postMetadata } from "@/lib/blog/post-metadata"
import { selfCiteId } from "@/lib/blog/self-cite"

const slug = "post-quantum-ssh"

export const metadata: Metadata = postMetadata(slug)

const references: readonly Reference[] = [
  {
    id: "rfc4253",
    authors: "ylonen, lonvick",
    year: 2006,
    title: "rfc 4253: the secure shell (ssh) transport layer protocol",
    venue: "rfc-editor.org",
    url: "https://www.rfc-editor.org/rfc/rfc4253.html",
  },
  {
    id: "rfc4252",
    authors: "ylonen, lonvick",
    year: 2006,
    title: "rfc 4252: the secure shell (ssh) authentication protocol",
    venue: "rfc-editor.org",
    url: "https://www.rfc-editor.org/rfc/rfc4252.html",
  },
  {
    id: "openssh-10.6p2",
    authors: "openssh",
    year: 2026,
    title: "release notes for portable openssh 10.6p2",
    venue: "openssh.org",
    url: "https://www.openssh.org/txt/release-10.6p2",
  },
  {
    id: "openssh-10.6",
    authors: "openssh",
    year: 2026,
    title: "release notes for openssh 10.6",
    venue: "openssh.org",
    url: "https://www.openssh.org/txt/release-10.6",
  },
  {
    id: "draft",
    authors: "miller",
    year: 2026,
    title:
      "post-quantum composite signatures in ssh, draft-ietf-sshm-composite-sigs-01",
    venue: "datatracker.ietf.org",
    url: "https://datatracker.ietf.org/doc/html/draft-ietf-sshm-composite-sigs-01",
  },
  {
    id: "commit-mldsa87",
    authors: "miller",
    year: 2026,
    title: "upstream: add support for composite ml-dsa 87 / ecdsa p384",
    venue: "github.com/openssh/openssh-portable",
    url: "https://github.com/openssh/openssh-portable/commit/fc6f265302adcbf88c5b4273e9cc9f4e5f81ab94",
  },
  {
    id: "commit-import",
    authors: "miller, frederick",
    year: 2026,
    title: "upstream: fix rfc4716 import of large keys (e.g. ml-dsa 87/p384)",
    venue: "github.com/openssh/openssh-portable",
    url: "https://github.com/openssh/openssh-portable/commit/a80500e14801cc61de66f2993285043c21a952f2",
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
    id: "github-changelog",
    authors: "github",
    year: 2026,
    title: "security improvements for ssh",
    venue: "github changelog",
    url: "https://blog.github.com/changelog/2026-09-22-security-improvements-for-ssh/",
  },
  {
    id: "github-sntrup",
    authors: "carlson, blau",
    year: 2025,
    title: "post-quantum security for ssh access on github",
    venue: "the github blog",
    url: "https://blog.github.com/engineering/platform-security/post-quantum-security-for-ssh-access-on-github/",
  },
  {
    id: "github-hostkeys",
    authors: "github",
    year: 2026,
    title: "github’s ssh key fingerprints",
    venue: "docs.github.com",
    url: "https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/githubs-ssh-key-fingerprints",
  },
  {
    id: "github-keys",
    authors: "github",
    year: 2026,
    title: "generating a new ssh key and adding it to the ssh-agent",
    venue: "docs.github.com",
    url: "https://docs.github.com/en/authentication/connecting-to-github-with-ssh/generating-a-new-ssh-key-and-adding-it-to-the-ssh-agent",
  },
  {
    id: "flake",
    authors: "fiona",
    year: 2026,
    title: "flake.nix at 90efeda",
    venue: "github.com/openbunny/fiona.sm",
    url: "https://github.com/openbunny/fiona.sm/blob/90efeda8689a72e06c50d8ee762decaa9fc95649/flake.nix",
  },
  {
    id: "csp",
    authors: "west, sartori",
    year: 2026,
    title: "content security policy level 3",
    venue: "w3.org",
    url: "https://www.w3.org/TR/CSP3/",
  },
  {
    id: "security-headers",
    authors: "fiona",
    year: 2026,
    title: "lib/site/security-headers.ts at 90efeda",
    venue: "github.com/openbunny/fiona.sm",
    url: "https://github.com/openbunny/fiona.sm/blob/90efeda8689a72e06c50d8ee762decaa9fc95649/lib/site/security-headers.ts",
  },
]

const headings = [
  { id: "controls", title: "four separate controls" },
  { id: "openssh", title: "what openssh has released" },
  { id: "composite", title: "what a composite signature buys" },
  { id: "github", title: "what github negotiates" },
  { id: "checked", title: "what i checked" },
  { id: "policy", title: "why the signing policy stays" },
  { id: "corrections", title: "corrections" },
] as const

export default async function PostQuantumSshPage(): Promise<ReactElement> {
  return PostArticle({
    slug,
    references,
    contents: headings,
    body: (cite) => (
      <>
        <Paragraph>
          my two previous posts{" "}
          {cite(
            selfCiteId("post-quantum-migration"),
            selfCiteId("what-a-key-transition-preserves")
          )}{" "}
          concern this site&apos;s openpgp signatures, at revisions{" "}
          <code>
            ce4839cb66961da1c0f4756340b40500ea2d27e9d04359fc06557923d4535cda
          </code>{" "}
          and{" "}
          <code>
            adf6f53b31dca26212827625096c6f461fe6ee46a6a2136210c2a4796294d707
          </code>
          . openssh has since released one hybrid post-quantum signature type
          and added a second in development. i read the sources below on 6
          december 2026 between 12:32 and 12:40 utc.
        </Paragraph>
        <ArticleSection heading={headings[0]}>
          <Paragraph>
            a key exchange derives the session keys. the server signs the
            exchange hash with its host key, which the client checks against
            known_hosts {cite("rfc4253")}. the user signs the session identifier
            with a key the server accepts {cite("rfc4252")}. a certificate adds
            a third signature, a ca key over the host or user key, and each side
            chooses which ca algorithms it accepts {cite("openssh-10.6p2")}.
          </Paragraph>
          <Paragraph>
            a post-quantum key exchange protects recorded traffic against later
            decryption. a signature matters only during a live connection, but a
            quantum attacker could derive any published key&apos;s private half,
            so host and user keys must move before such a machine exists.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[1]}>
          <Paragraph>
            openssh 10.6, released on 6 october 2026, enabled
            ssh-mldsa44-ed25519 in all its programs. the name drops the
            @openssh.com suffix of the experimental implementation, whose keys
            must be regenerated {cite("openssh-10.6")}. portable 10.6p2,
            released on 5 november, added it to the ca signature algorithms ssh
            and sshd accept {cite("openssh-10.6p2")}. the scheme follows an ietf
            draft, still at -01, that can change {cite("draft")}.
          </Paragraph>
          <Paragraph>
            on 5 december upstream added ssh-mldsa87-p384, ml-dsa-87 with ecdsa
            p-384, and its certificate type, not yet enabled by default{" "}
            {cite("commit-mldsa87")}. a 6 december commit replaced
            ssh-keygen&apos;s fixed 8096-byte rfc 4716 import buffer, which keys
            of the new size no longer fit; the default lists in myproposal.h
            still omit the type {cite("commit-import")}. no release contains it
            yet; the fix is integration work, not a vulnerability.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[2]}>
          <Paragraph>
            for a message <MathFormula tex="M" after="," /> both drafted types
            sign
          </Paragraph>
          <MathFormula
            display
            tex={String.raw`M' = \mathrm{prefix} \,\|\, \mathrm{label} \,\|\, \mathrm{len}(\mathit{ctx}) \,\|\, \mathit{ctx} \,\|\, \mathrm{SHA512}(M)`}
          />
          <Paragraph>
            with each component key, pass the label to ml-dsa as its context,
            and accept only when both component signatures verify{" "}
            {cite("draft")}. the development-tree verifiers at a80500e reject
            when either check fails {cite("commit-import")}; i did not check the
            10.6p2 release. breaking ed25519 alone therefore forges nothing: the
            forger still needs an ml-dsa-44 signature on{" "}
            <MathFormula tex="M'" after="." /> that reduction assumes ml-dsa-44
            is euf-cma, sha-512 is collision resistant, neither component key is
            used outside its composite, and the implementation parses strictly.
            the draft notes that the composite is not strongly unforgeable.
            ml-dsa-44 targets nist category 2; the ml-dsa-87 in this site&apos;s
            openpgp composite targets category 5 {cite("draft", "fips204")}.
          </Paragraph>
          <Paragraph>
            a larger classical key stays classical: shor&apos;s algorithm breaks
            rsa-4096 and ed25519 alike. github&apos;s 3072-bit minimum for rsa
            keys added from 14 october 2026 is classical hygiene{" "}
            {cite("github-changelog")}. the pinned client lists no security-key
            form of the hybrid type under <code>ssh -Q key</code>, so adopting
            it today moves a key off its token into a file or an agent.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[3]}>
          <Paragraph>
            github added sntrup761x25519-sha512 on 17 september 2025{" "}
            {cite("github-sntrup")} and scheduled mlkem768x25519-sha256 for 14
            october 2026, both outside its us data-residency region{" "}
            {cite("github-changelog")}; both are key exchanges. neither its host
            keys nor the key types its guide names include ml-dsa{" "}
            {cite("github-hostkeys", "github-keys")}. a connection to github can
            resist later decryption while its authentication stays classical.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[4]}>
          <Paragraph>
            the project&apos;s nix shell resolves openssh 10.6p2 from its locked
            nixpkgs, and the runner sets <code>GIT_SSH</code> to that binary{" "}
            {cite("flake")}. without a configuration file,{" "}
            <code>ssh -F none -G</code> lists mlkem768x25519-sha256 first among
            key exchanges, and ssh-mldsa44-ed25519 last among host-key and
            public-key algorithms and among accepted ca algorithms.
          </Paragraph>
          <Paragraph>
            that is not a negotiation result: the server, configuration and
            known_hosts decide. i connected to no server; checking my
            hosts&apos; sshd versions and choosing where any hybrid key lives
            remain to do.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[5]}>
          <Paragraph>
            none of this changes this site&apos;s signatures. under policy epoch
            1, phase dual, each signed file needs the classical ed25519
            signature, the ml-dsa-87 and ed448 composite and slh-dsa-shake-256s,
            and both rpgp and sequoia must accept each post-quantum signature{" "}
            {cite(selfCiteId("post-quantum-migration"))}. an ssh key&apos;s
            algorithm decides who can push, not what a reader verifies.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[6]}>
          <Paragraph>
            three statements in the migration post at sha-256{" "}
            <code>
              ce4839cb66961da1c0f4756340b40500ea2d27e9d04359fc06557923d4535cda
            </code>{" "}
            need correcting. that revision stays published unchanged.
          </Paragraph>
          <Paragraph>
            first, it says the signature of every email from mail@fiona.sm
            publishes the policy digest outside this site. a footer distributes
            a digest without authenticating it, as does a copy from this
            website, its repository or a keyserver. obtain the full digest over
            a channel whose binding to fiona you already trust independently,
            such as an established authenticated contact. a digest pinned
            earlier helps only while its original authentication and continuity
            still apply.
          </Paragraph>
          <Paragraph>
            second, it says a script injected at runtime is blocked. that is too
            broad. each page&apos;s meta policy lists the sha-256 of its own
            inline scripts, so browsers that support hash sources refuse any
            other inline script and every inline event handler; scripts from
            this origin and from cloudflare&apos;s analytics beacon path are
            still allowed {cite("csp", "security-headers")}.
          </Paragraph>
          <Paragraph>
            third, its deployed page listed six of its 25 cited sources at 12:37
            utc on 6 december. that list sits outside the signed article text,
            so the manifest could not detect the gap. this release lists every
            cited source under the signed numbers, and the build fails on a
            citation with no entry.
          </Paragraph>
        </ArticleSection>
        <Paragraph>-f</Paragraph>
      </>
    ),
  })
}
