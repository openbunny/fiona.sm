// cspell:ignore ylonen lonvick sartori sshm sntrup hostkeys myproposal mathit patton sagstetter weisgerber russh asyncssh nistp minerva valsorda oncd cryptokit klaußner ounsworth pala fluhrer hashbreaker secureenclave filippo keytype djmdjm hostkey libcrypto libressl opensk cnsa defense xmss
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
    id: "verify-10.6p2",
    authors: "miller",
    year: 2026,
    title: "ssh-mldsa-eddsa.c in portable openssh 10.6p2",
    venue: "github.com/openssh/openssh-portable",
    url: "https://github.com/openssh/openssh-portable/blob/d449e662b6b8b8cb20e852d8084c269af1c5e8f1/ssh-mldsa-eddsa.c#L190-L219",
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
    id: "eddsa-a80500e",
    authors: "miller",
    year: 2026,
    title: "ssh-mldsa-eddsa.c at a80500e",
    venue: "github.com/openssh/openssh-portable",
    url: "https://github.com/openssh/openssh-portable/blob/a80500e14801cc61de66f2993285043c21a952f2/ssh-mldsa-eddsa.c#L194-L222",
  },
  {
    id: "ecdsa-a80500e",
    authors: "miller",
    year: 2026,
    title: "ssh-mldsa-ecdsa.c at a80500e",
    venue: "github.com/openssh/openssh-portable",
    url: "https://github.com/openssh/openssh-portable/blob/a80500e14801cc61de66f2993285043c21a952f2/ssh-mldsa-ecdsa.c#L419-L520",
  },
  {
    id: "myproposal-a80500e",
    authors: "miller",
    year: 2026,
    title: "myproposal.h at a80500e",
    venue: "github.com/openssh/openssh-portable",
    url: "https://github.com/openssh/openssh-portable/blob/a80500e14801cc61de66f2993285043c21a952f2/myproposal.h#L40-L101",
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
    id: "flake-lock",
    authors: "fiona",
    year: 2026,
    title: "flake.lock at 90efeda",
    venue: "github.com/openbunny/fiona.sm",
    url: "https://github.com/openbunny/fiona.sm/blob/90efeda8689a72e06c50d8ee762decaa9fc95649/flake.lock",
  },
  {
    id: "csp",
    authors: "west, sartori",
    year: 2026,
    title: "content security policy level 3",
    venue: "w3.org",
    url: "https://www.w3.org/TR/2026/WD-CSP3-20261027/",
  },
  {
    id: "security-headers",
    authors: "fiona",
    year: 2026,
    title: "lib/site/security-headers.ts at 90efeda",
    venue: "github.com/openbunny/fiona.sm",
    url: "https://github.com/openbunny/fiona.sm/blob/90efeda8689a72e06c50d8ee762decaa9fc95649/lib/site/security-headers.ts",
  },
  {
    id: "openssh-10.0",
    authors: "openssh",
    year: 2025,
    title: "release notes for openssh 10.0",
    venue: "openssh.org",
    url: "https://www.openssh.org/txt/release-10.0",
  },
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
    id: "nsa-advisory",
    authors: "nsa",
    year: 2026,
    title: "immediate actions to push toward post-quantum, pp-26-4956",
    venue: "media.defense.gov",
    url: "https://media.defense.gov/2026/Dec/01/2004039413/-1/-1/0/CSA_Immediate_Actions_Push_Toward_PQC.PDF",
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
    id: "ml-patton",
    authors: "patton, slater",
    year: 2026,
    title: "support for ssh-mldsa87-p384",
    venue: "openssh-unix-dev",
    url: "https://lists.mindrot.org/pipermail/openssh-unix-dev/2026-December/042924.html",
  },
  {
    id: "ml-miller",
    authors: "miller",
    year: 2026,
    title: "re: support for ssh-mldsa87-p384",
    venue: "openssh-unix-dev",
    url: "https://lists.mindrot.org/pipermail/openssh-unix-dev/2026-December/042929.html",
  },
  {
    id: "ml-russh",
    authors: "sagstetter",
    year: 2026,
    title: "re: support for ssh-mldsa87-p384",
    venue: "openssh-unix-dev",
    url: "https://lists.mindrot.org/pipermail/openssh-unix-dev/2026-December/042939.html",
  },
  {
    id: "ml-frederick",
    authors: "frederick",
    year: 2026,
    title: "re: support for ssh-mldsa87-p384",
    venue: "openssh-unix-dev",
    url: "https://lists.mindrot.org/pipermail/openssh-unix-dev/2026-December/042940.html",
  },
  {
    id: "commit-keytype",
    authors: "miller",
    year: 2026,
    title: "upstream: switch default key type generated to ecdsa nistp384",
    venue: "github.com/openssh/openssh-portable",
    url: "https://github.com/openssh/openssh-portable/commit/5b63da24d393ec5f08ec4371e09b692fc86587a8",
  },
  {
    id: "commit-order",
    authors: "miller",
    year: 2026,
    title: "upstream: change the default signature algorithm preference order",
    venue: "github.com/openssh/openssh-portable",
    url: "https://github.com/openssh/openssh-portable/commit/0b47a8f6137c5ac87f1c5b1df18870571770394c",
  },
  {
    id: "commit-es384",
    authors: "miller",
    year: 2026,
    title: "upstream: support for es384 fido keys",
    venue: "github.com/openssh/openssh-portable",
    url: "https://github.com/openssh/openssh-portable/commit/67e5abf85fb0c6cab8d963e029f97ea3c5417941",
  },
  {
    id: "rfc10073",
    authors: "ounsworth, gray, pala, klaußner, fluhrer",
    year: 2026,
    title:
      "rfc 10073: composite module-lattice-based digital signature algorithm (ml-dsa) for use in x.509 public key infrastructure",
    venue: "rfc-editor.org",
    url: "https://www.rfc-editor.org/rfc/rfc10073.html",
  },
  {
    id: "djb-post",
    authors: "bernstein",
    year: 2026,
    title: "p-384 has a bunch of implementation traps",
    venue: "x.com",
    url: "https://x.com/hashbreaker/status/2129401381605773553",
  },
  {
    id: "cve-2023-6135",
    authors: "mozilla",
    year: 2023,
    title: "cve-2023-6135",
    venue: "cve.org",
    url: "https://www.cve.org/CVERecord?id=CVE-2023-6135",
  },
  {
    id: "ecdsa-sign-a80500e",
    authors: "miller",
    year: 2026,
    title: "ssh-mldsa-ecdsa.c at a80500e, signing",
    venue: "github.com/openssh/openssh-portable",
    url: "https://github.com/openssh/openssh-portable/blob/a80500e14801cc61de66f2993285043c21a952f2/ssh-mldsa-ecdsa.c#L328-L416",
  },
  {
    id: "wip-pr15",
    authors: "miller",
    year: 2026,
    title:
      "add fido2 ml-dsa-44, ml-dsa-65, and ml-dsa-87 key and certificate support, pull request 15",
    venue: "github.com/djmdjm/openssh-portable-wip",
    url: "https://github.com/djmdjm/openssh-portable-wip/pull/15",
  },
  {
    id: "ml-hostkey",
    authors: "weisgerber",
    year: 2026,
    title: "hostkey transition",
    venue: "openssh-unix-dev",
    url: "https://marc.info/?l=openssh-unix-dev&m=179648908136412&w=2",
  },
  {
    id: "ml-hostkey-miller",
    authors: "miller",
    year: 2026,
    title: "re: hostkey transition",
    venue: "openssh-unix-dev",
    url: "https://marc.info/?l=openssh-unix-dev&m=179651926452297&w=2",
  },
  {
    id: "apple-se",
    authors: "apple",
    year: 2025,
    title: "secureenclave",
    venue: "developer.apple.com",
    url: "https://developer.apple.com/documentation/cryptokit/secureenclave",
  },
]

const headings = [
  { id: "controls", title: "four separate controls" },
  { id: "openssh", title: "what openssh has released and changed" },
  { id: "composite", title: "what a composite signature buys" },
  { id: "github", title: "what github negotiates" },
  { id: "checked", title: "what i checked and decided" },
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
          . those posts leave out ssh, where openssh has released one hybrid
          post-quantum signature type and added a second in development. i read
          the sources below on 6 december 2026 between 12:32 and 15:34 utc.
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
          <Paragraph>
            on 2 december the nsa, cisa and the office of the national cyber
            director said that american companies building what the statement
            calls si (super intelligence) models had disclosed discoveries that
            &quot;impact the security of some cryptography currently in
            use&quot;, and assessed no immediate and widespread threat{" "}
            {cite("joint-statement")}. the statement names no algorithm. an nsa
            advisory of the same month lists ssh among the systems to inventory
            and tells readers to check for algorithms that cnsa 2.0 and cnsa 1.0
            do not approve, among them eddsa and elliptic curves other than
            p-384 or p-521 for ecdh or ecdsa {cite("nsa-advisory")}. it names no
            attack; valsorda reads it as a classical attack on 256-bit curves,
            ed25519 among them {cite("valsorda")}.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[1]}>
          <Paragraph>
            openssh 10.6, released on 6 october 2026, enabled
            ssh-mldsa44-ed25519 in all its programs. the name drops the
            @openssh.com suffix of the experimental implementation, whose keys
            must be regenerated {cite("openssh-10.6")}. portable 10.6p2,
            released on 5 november, added it to the ca signature algorithms ssh
            and sshd accept {cite("openssh-10.6p2")}. the scheme matches an ietf
            draft, now at -01, that can still change {cite("draft")}.
          </Paragraph>
          <Paragraph>
            on 5 december upstream added ssh-mldsa87-p384, ml-dsa-87 with ecdsa
            p-384, and its certificate type, not yet enabled by default{" "}
            {cite("commit-mldsa87")}. cloudflare had asked for it because some
            yubikey firmware signs with p-384 but not ed25519{" "}
            {cite("ml-patton")}. miller wrote that interop testing gives it a
            chance of being enabled by default in the next release; a tester
            using russh and the author of asyncssh reported working interop the
            same day in utc {cite("ml-miller", "ml-russh", "ml-frederick")}. the
            asyncssh test found ssh-keygen&apos;s fixed 8096-byte rfc 4716
            import buffer too small for such keys, and a 6 december commit
            replaced it {cite("ml-frederick", "commit-import")}: integration
            work, not a vulnerability.
          </Paragraph>
          <Paragraph>
            the development tree has moved further, none of it released. since 3
            december ssh-keygen generates ecdsa p-384 keys by default instead of
            ed25519 {cite("commit-keytype")}. the default host-key and
            public-key lists ssh and sshd share put ssh-mldsa44-ed25519 first,
            then ecdsa-sha2-nistp384, then ssh-ed25519, among certificate types
            and plain keys alike; accepted ca algorithms keep the hybrid last,
            and no list names ssh-mldsa87-p384{" "}
            {cite("commit-order", "myproposal-a80500e")}.
            sk-ecdsa-sha2-nistp384@openssh.com adds a p-384 security key, tested
            against a yubikey and a modified opensk {cite("commit-es384")}; it
            is classical. no commit gives a reason for the move to p-384.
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
            {cite("draft")}. the 10.6p2 verifier {cite("verify-10.6p2")} and
            both verifiers in the development tree at a80500e{" "}
            {cite("eddsa-a80500e", "ecdsa-a80500e")} reject when either check
            fails. breaking ed25519 alone therefore forges nothing: the forger
            still needs an ml-dsa-44 signature on{" "}
            <MathFormula tex="M'" after="." /> the reduction, as rfc 10073
            states it for its composites, assumes ml-dsa-44 is euf-cma and
            sha-512 is collision resistant {cite("rfc10073")}. the draft forbids
            using either component key outside its composite, states its own
            claim assuming every component scheme is euf-cma, and notes that the
            composite is not strongly unforgeable {cite("draft")}. either claim
            also needs an implementation that parses strictly. ml-dsa-44 targets
            nist category 2; ml-dsa-87, in ssh-mldsa87-p384 and in this
            site&apos;s openpgp composite, targets category 5 {cite("fips204")}.
            the advisory&apos;s cnsa 2.0 table names ml-dsa-87 as its only
            general-purpose signature, with lms and xmss for signing firmware
            and software, and its cnsa 1.0 table, unlike the inventory step,
            allows ecdsa only on p-384, so ssh-mldsa87-p384 pairs two components
            the advisory approves and ssh-mldsa44-ed25519 neither{" "}
            {cite("nsa-advisory")}.
          </Paragraph>
          <Paragraph>
            the lamps scheme the draft maps from is now rfc 10073, which also
            pairs ml-dsa-87 with ed448; the ssh draft takes p-384{" "}
            {cite("rfc10073")}. bernstein counts p-384&apos;s implementation
            traps against it, linking a minerva side channel in nss&apos;s nist
            curves {cite("djb-post", "cve-2023-6135")}; openssh signs the p-384
            half with libcrypto from openssl or libressl, not nss{" "}
            {cite("ecdsa-sign-a80500e")}.
          </Paragraph>
          <Paragraph>
            a larger classical key stays classical: shor&apos;s algorithm breaks
            rsa-4096 and ed25519 alike. the advisory offers cnsa 1.0, with p-384
            and rsa of at least 3072 bits, as an interim step for systems that
            cannot move yet {cite("nsa-advisory")}. github&apos;s 3072-bit
            minimum for rsa keys uploaded after 14 october 2026 is classical
            hygiene {cite("github-changelog")}. the nix-pinned 10.6p2 client
            lists no security-key form of the hybrid type under{" "}
            <code>ssh -Q key</code>, and neither does upstream. the security
            keys in development, sk-mldsa44@openssh.com to
            sk-mldsa87@openssh.com, are ml-dsa alone, minimally tested against a
            yubikey with alpha firmware {cite("wip-pr15")}. adopting a hybrid
            key today means keeping it in a file or an agent instead of on a
            token.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[3]}>
          <Paragraph>
            github announced sntrup761x25519-sha512 for 17 september 2025{" "}
            {cite("github-sntrup")} and mlkem768x25519-sha256 for 14 october
            2026, both on github.com and in its data-residency regions other
            than the us {cite("github-changelog", "github-sntrup")}; both are
            key exchanges. neither its host keys nor the key types its guide
            names include ml-dsa {cite("github-hostkeys", "github-keys")}. a
            connection to github can resist later decryption while its
            authentication stays classical.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[4]}>
          <Paragraph>
            the project&apos;s nix shell takes openssh from its locked nixpkgs,
            where <code>ssh -V</code> reports 10.6p2, and the development runner
            sets <code>GIT_SSH</code> to that binary{" "}
            {cite("flake", "flake-lock")}. without a configuration file,{" "}
            <code>ssh -F none -G</code> lists mlkem768x25519-sha256 first among
            key exchanges, openssh&apos;s default since 10.0{" "}
            {cite("openssh-10.0")}, and ssh-mldsa44-ed25519 last among host-key
            and public-key algorithms and among accepted ca algorithms.
          </Paragraph>
          <Paragraph>
            that is not a negotiation result: the server, configuration and
            known_hosts decide. a client that already knows a host&apos;s
            classical key keeps using it and adds the hybrid key to known_hosts.{" "}
            <code>HostKeyAlgorithms ^ssh-mldsa44-ed25519</code> puts the hybrid
            first regardless of known_hosts, so a client that knows only the
            classical key refuses to connect, reporting the host key as changed{" "}
            {cite("ml-hostkey", "ml-hostkey-miller")}. at 15:15 utc the
            nix-pinned client, offering no key, reached github.com: it
            negotiated mlkem768x25519-sha256 and an ssh-ed25519 host key. asked
            for ssh-mldsa44-ed25519 alone, it found no match among ssh-ed25519,
            ecdsa-sha2-nistp256, rsa-sha2-512, rsa-sha2-256 and ssh-rsa.
            github&apos;s banner names no sshd version.
          </Paragraph>
          <Paragraph>
            the one host of mine in scope, my macbook, runs no ssh server:
            remote login is off and nothing listens on port 22. macos 27.2.1
            ships openssh 10.5p1, whose ssh-keygen knows the hybrid type only
            under its experimental @openssh.com name, so a key it generates
            would need regenerating for 10.6. its secure enclave holds ml-dsa-87
            keys but ecdsa only on p-256, so it could not hold both halves of
            ssh-mldsa87-p384 {cite("apple-se")}.
          </Paragraph>
          <Paragraph>
            my ssh keys stay on the yubikey for now: a hybrid key would leave
            the token, and github&apos;s guide names no hybrid type{" "}
            {cite("github-keys")}. every security-key type in 10.6p2 uses an
            algorithm the advisory lists, eddsa or ecdsa on p-256{" "}
            {cite("nsa-advisory")}. if valsorda&apos;s reading of a classical
            attack on 256-bit curves holds, those are the keys it threatens; the
            statement, naming no algorithm, assesses no immediate and widespread
            threat. keeping them trades that risk against the exposure of a
            hybrid key held in a file. the security keys in development are
            ml-dsa alone; i would adopt a security-key type only if it keeps a
            classical half, once a release ships it and github accepts it.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[5]}>
          <Paragraph>
            none of this changes this site&apos;s signatures. under policy epoch
            1, phase dual, each signed file needs the classical ed25519
            signature, the ml-dsa-87+ed448 composite and slh-dsa-shake-256s, and
            both rpgp and sequoia must accept each post-quantum signature{" "}
            {cite(selfCiteId("post-quantum-migration"))}. an ssh key&apos;s
            algorithm decides who can push, not what a reader verifies.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[6]}>
          <Paragraph>
            three things in the migration post at sha-256{" "}
            <code>
              ce4839cb66961da1c0f4756340b40500ea2d27e9d04359fc06557923d4535cda
            </code>{" "}
            need correcting. that revision stays published unchanged.
          </Paragraph>
          <Paragraph>
            first, it says the signature block of every email from mail@fiona.sm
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
            so the manifest could not detect the gap. the site now lists every
            cited source under its signed number, and the build fails on a
            citation with no entry.
          </Paragraph>
        </ArticleSection>
        <Paragraph>-f</Paragraph>
      </>
    ),
  })
}
