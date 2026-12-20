// cspell:ignore ylonen lonvick sartori sshm sntrup hostkeys myproposal mathit patton sagstetter weisgerber russh asyncssh nistp minerva valsorda oncd cryptokit klaußner ounsworth pala fluhrer hashbreaker secureenclave filippo keytype djmdjm hostkey libcrypto libressl opensk cnsa defense xmss
import type { Metadata } from "next"
import type { ReactElement } from "react"

import type { Reference } from "@/lib/content-types"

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
    authors: "Ylonen, Lonvick",
    year: 2006,
    title: "RFC 4253: The Secure Shell (SSH) Transport Layer Protocol",
    venue: "rfc-editor.org",
    url: "https://www.rfc-editor.org/rfc/rfc4253.html",
  },
  {
    id: "rfc4252",
    authors: "Ylonen, Lonvick",
    year: 2006,
    title: "RFC 4252: The Secure Shell (SSH) Authentication Protocol",
    venue: "rfc-editor.org",
    url: "https://www.rfc-editor.org/rfc/rfc4252.html",
  },
  {
    id: "openssh-10.6p2",
    authors: "OpenSSH",
    year: 2026,
    title: "Release notes for portable OpenSSH 10.6p2",
    venue: "openssh.org",
    url: "https://www.openssh.org/txt/release-10.6p2",
  },
  {
    id: "openssh-10.6",
    authors: "OpenSSH",
    year: 2026,
    title: "Release notes for OpenSSH 10.6",
    venue: "openssh.org",
    url: "https://www.openssh.org/txt/release-10.6",
  },
  {
    id: "verify-10.6p2",
    authors: "Miller",
    year: 2026,
    title: "ssh-mldsa-eddsa.c in portable OpenSSH 10.6p2",
    venue: "github.com/openssh/openssh-portable",
    url: "https://github.com/openssh/openssh-portable/blob/d449e662b6b8b8cb20e852d8084c269af1c5e8f1/ssh-mldsa-eddsa.c#L190-L219",
  },
  {
    id: "draft",
    authors: "Miller",
    year: 2026,
    title:
      "Post-Quantum Composite Signatures in SSH, draft-ietf-sshm-composite-sigs-01",
    venue: "datatracker.ietf.org",
    url: "https://datatracker.ietf.org/doc/html/draft-ietf-sshm-composite-sigs-01",
  },
  {
    id: "commit-mldsa87",
    authors: "Miller",
    year: 2026,
    title: "upstream: Add support for composite ML-DSA 87 / ECDSA p384",
    venue: "github.com/openssh/openssh-portable",
    url: "https://github.com/openssh/openssh-portable/commit/fc6f265302adcbf88c5b4273e9cc9f4e5f81ab94",
  },
  {
    id: "commit-import",
    authors: "Miller, Frederick",
    year: 2026,
    title: "upstream: Fix rfc4716 import of large keys (e.g. ML-DSA 87/p384)",
    venue: "github.com/openssh/openssh-portable",
    url: "https://github.com/openssh/openssh-portable/commit/a80500e14801cc61de66f2993285043c21a952f2",
  },
  {
    id: "eddsa-a80500e",
    authors: "Miller",
    year: 2026,
    title: "ssh-mldsa-eddsa.c at a80500e",
    venue: "github.com/openssh/openssh-portable",
    url: "https://github.com/openssh/openssh-portable/blob/a80500e14801cc61de66f2993285043c21a952f2/ssh-mldsa-eddsa.c#L194-L222",
  },
  {
    id: "ecdsa-a80500e",
    authors: "Miller",
    year: 2026,
    title: "ssh-mldsa-ecdsa.c at a80500e",
    venue: "github.com/openssh/openssh-portable",
    url: "https://github.com/openssh/openssh-portable/blob/a80500e14801cc61de66f2993285043c21a952f2/ssh-mldsa-ecdsa.c#L419-L520",
  },
  {
    id: "myproposal-a80500e",
    authors: "Miller",
    year: 2026,
    title: "myproposal.h at a80500e",
    venue: "github.com/openssh/openssh-portable",
    url: "https://github.com/openssh/openssh-portable/blob/a80500e14801cc61de66f2993285043c21a952f2/myproposal.h#L40-L101",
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
    id: "github-changelog",
    authors: "GitHub",
    year: 2026,
    title: "Security improvements for SSH",
    venue: "GitHub changelog",
    url: "https://blog.github.com/changelog/2026-09-22-security-improvements-for-ssh/",
  },
  {
    id: "github-sntrup",
    authors: "Carlson, Blau",
    year: 2025,
    title: "Post-quantum security for SSH access on GitHub",
    venue: "The GitHub Blog",
    url: "https://blog.github.com/engineering/platform-security/post-quantum-security-for-ssh-access-on-github/",
  },
  {
    id: "github-hostkeys",
    authors: "GitHub",
    year: 2026,
    title: "GitHub’s SSH key fingerprints",
    venue: "docs.github.com",
    url: "https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/githubs-ssh-key-fingerprints",
  },
  {
    id: "github-keys",
    authors: "GitHub",
    year: 2026,
    title: "Generating a new SSH key and adding it to the ssh-agent",
    venue: "docs.github.com",
    url: "https://docs.github.com/en/authentication/connecting-to-github-with-ssh/generating-a-new-ssh-key-and-adding-it-to-the-ssh-agent",
  },
  {
    id: "flake",
    authors: "Fiona",
    year: 2026,
    title: "flake.nix at 90efeda",
    venue: "github.com/openbunny/fiona.sm",
    url: "https://github.com/openbunny/fiona.sm/blob/90efeda8689a72e06c50d8ee762decaa9fc95649/flake.nix",
  },
  {
    id: "flake-lock",
    authors: "Fiona",
    year: 2026,
    title: "flake.lock at 90efeda",
    venue: "github.com/openbunny/fiona.sm",
    url: "https://github.com/openbunny/fiona.sm/blob/90efeda8689a72e06c50d8ee762decaa9fc95649/flake.lock",
  },
  {
    id: "csp",
    authors: "West, Sartori",
    year: 2026,
    title: "Content Security Policy Level 3",
    venue: "w3.org",
    url: "https://www.w3.org/TR/2026/WD-CSP3-20261027/",
  },
  {
    id: "security-headers",
    authors: "Fiona",
    year: 2026,
    title: "lib/site/security-headers.ts at 90efeda",
    venue: "github.com/openbunny/fiona.sm",
    url: "https://github.com/openbunny/fiona.sm/blob/90efeda8689a72e06c50d8ee762decaa9fc95649/lib/site/security-headers.ts",
  },
  {
    id: "openssh-10.0",
    authors: "OpenSSH",
    year: 2025,
    title: "Release notes for OpenSSH 10.0",
    venue: "openssh.org",
    url: "https://www.openssh.org/txt/release-10.0",
  },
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
    id: "nsa-advisory",
    authors: "NSA",
    year: 2026,
    title: "Immediate Actions to Push Toward Post-Quantum, PP-26-4956",
    venue: "media.defense.gov",
    url: "https://media.defense.gov/2026/Dec/01/2004039413/-1/-1/0/CSA_Immediate_Actions_Push_Toward_PQC.PDF",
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
    id: "ml-patton",
    authors: "Patton, Slater",
    year: 2026,
    title: "Support for ssh-mldsa87-p384",
    venue: "openssh-unix-dev",
    url: "https://lists.mindrot.org/pipermail/openssh-unix-dev/2026-December/042924.html",
  },
  {
    id: "ml-miller",
    authors: "Miller",
    year: 2026,
    title: "Re: Support for ssh-mldsa87-p384",
    venue: "openssh-unix-dev",
    url: "https://lists.mindrot.org/pipermail/openssh-unix-dev/2026-December/042929.html",
  },
  {
    id: "ml-russh",
    authors: "Sagstetter",
    year: 2026,
    title: "Re: Support for ssh-mldsa87-p384",
    venue: "openssh-unix-dev",
    url: "https://lists.mindrot.org/pipermail/openssh-unix-dev/2026-December/042939.html",
  },
  {
    id: "ml-frederick",
    authors: "Frederick",
    year: 2026,
    title: "Re: Support for ssh-mldsa87-p384",
    venue: "openssh-unix-dev",
    url: "https://lists.mindrot.org/pipermail/openssh-unix-dev/2026-December/042940.html",
  },
  {
    id: "commit-keytype",
    authors: "Miller",
    year: 2026,
    title: "upstream: switch default key type generated to ECDSA NISTP384",
    venue: "github.com/openssh/openssh-portable",
    url: "https://github.com/openssh/openssh-portable/commit/5b63da24d393ec5f08ec4371e09b692fc86587a8",
  },
  {
    id: "commit-order",
    authors: "Miller",
    year: 2026,
    title: "upstream: change the default signature algorithm preference order",
    venue: "github.com/openssh/openssh-portable",
    url: "https://github.com/openssh/openssh-portable/commit/0b47a8f6137c5ac87f1c5b1df18870571770394c",
  },
  {
    id: "commit-es384",
    authors: "Miller",
    year: 2026,
    title: "upstream: Support for ES384 FIDO keys",
    venue: "github.com/openssh/openssh-portable",
    url: "https://github.com/openssh/openssh-portable/commit/67e5abf85fb0c6cab8d963e029f97ea3c5417941",
  },
  {
    id: "rfc10073",
    authors: "Ounsworth, Gray, Pala, Klaußner, Fluhrer",
    year: 2026,
    title:
      "RFC 10073: Composite Module-Lattice-Based Digital Signature Algorithm (ML-DSA) for Use in X.509 Public Key Infrastructure",
    venue: "rfc-editor.org",
    url: "https://www.rfc-editor.org/rfc/rfc10073.html",
  },
  {
    id: "djb-post",
    authors: "Bernstein",
    year: 2026,
    title: "P-384 has a bunch of implementation traps",
    venue: "x.com",
    url: "https://x.com/hashbreaker/status/2129401381605773553",
  },
  {
    id: "cve-2023-6135",
    authors: "Mozilla",
    year: 2023,
    title: "CVE-2023-6135",
    venue: "cve.org",
    url: "https://www.cve.org/CVERecord?id=CVE-2023-6135",
  },
  {
    id: "ecdsa-sign-a80500e",
    authors: "Miller",
    year: 2026,
    title: "ssh-mldsa-ecdsa.c at a80500e, signing",
    venue: "github.com/openssh/openssh-portable",
    url: "https://github.com/openssh/openssh-portable/blob/a80500e14801cc61de66f2993285043c21a952f2/ssh-mldsa-ecdsa.c#L328-L416",
  },
  {
    id: "wip-pr15",
    authors: "Miller",
    year: 2026,
    title:
      "Add FIDO2 ML-DSA-44, ML-DSA-65, and ML-DSA-87 key and certificate support, pull request 15",
    venue: "github.com/djmdjm/openssh-portable-wip",
    url: "https://github.com/djmdjm/openssh-portable-wip/pull/15",
  },
  {
    id: "ml-hostkey",
    authors: "Weisgerber",
    year: 2026,
    title: "Hostkey transition",
    venue: "openssh-unix-dev",
    url: "https://marc.info/?l=openssh-unix-dev&m=179648908136412&w=2",
  },
  {
    id: "ml-hostkey-miller",
    authors: "Miller",
    year: 2026,
    title: "Re: Hostkey transition",
    venue: "openssh-unix-dev",
    url: "https://marc.info/?l=openssh-unix-dev&m=179651926452297&w=2",
  },
  {
    id: "apple-se",
    authors: "Apple",
    year: 2025,
    title: "SecureEnclave",
    venue: "developer.apple.com",
    url: "https://developer.apple.com/documentation/cryptokit/secureenclave",
  },
]

const headings = [
  { id: "controls", title: "Four separate controls" },
  { id: "openssh", title: "What OpenSSH has released and changed" },
  { id: "composite", title: "What a composite signature buys" },
  { id: "github", title: "What GitHub negotiates" },
  { id: "checked", title: "What I checked and decided" },
  { id: "policy", title: "Why the signing policy stays" },
  { id: "corrections", title: "Corrections" },
] as const

export default async function PostQuantumSshPage(): Promise<ReactElement> {
  return PostArticle({
    slug,
    references,
    contents: headings,
    body: (cite) => (
      <>
        <Paragraph>
          My two previous posts{" "}
          {cite(
            selfCiteId("post-quantum-migration"),
            selfCiteId("what-a-key-transition-preserves")
          )}{" "}
          concern this site&apos;s OpenPGP signatures, at revisions{" "}
          <code>
            ce4839cb66961da1c0f4756340b40500ea2d27e9d04359fc06557923d4535cda
          </code>{" "}
          and{" "}
          <code>
            adf6f53b31dca26212827625096c6f461fe6ee46a6a2136210c2a4796294d707
          </code>
          . Those posts leave out SSH, where OpenSSH has released one hybrid
          post-quantum signature type and added a second in development. I read
          the sources below on 6 December 2026 between 12:32 and 15:34 UTC.
        </Paragraph>
        <ArticleSection heading={headings[0]}>
          <Paragraph>
            A key exchange derives the session keys. The server signs the
            exchange hash with its host key, which the client checks against
            known_hosts {cite("rfc4253")}. The user signs the session identifier
            with a key the server accepts {cite("rfc4252")}. A certificate adds
            a third signature, a CA key over the host or user key, and each side
            chooses which CA algorithms it accepts {cite("openssh-10.6p2")}.
          </Paragraph>
          <Paragraph>
            A post-quantum key exchange protects recorded traffic against later
            decryption. A signature matters only during a live connection, but a
            quantum attacker could derive any published key&apos;s private half,
            so host and user keys must move before such a machine exists.
          </Paragraph>
          <Paragraph>
            On 2 December the NSA, CISA and the Office of the National Cyber
            Director said that American companies building what the statement
            calls SI (super intelligence) models had disclosed discoveries that
            &quot;impact the security of some cryptography currently in
            use&quot;, and assessed no immediate and widespread threat{" "}
            {cite("joint-statement")}. The statement names no algorithm. An NSA
            advisory of the same month lists SSH among the systems to inventory
            and tells readers to check for algorithms that CNSA 2.0 and CNSA 1.0
            do not approve, among them EdDSA and elliptic curves other than
            P-384 or P-521 for ECDH or ECDSA {cite("nsa-advisory")}. It names no
            attack; Valsorda reads it as a classical attack on 256-bit curves,
            Ed25519 among them {cite("valsorda")}.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[1]}>
          <Paragraph>
            OpenSSH 10.6, released on 6 October 2026, enabled
            ssh-mldsa44-ed25519 in all its programs. The name drops the
            @openssh.com suffix of the experimental implementation, whose keys
            must be regenerated {cite("openssh-10.6")}. Portable 10.6p2,
            released on 5 November, added it to the CA signature algorithms ssh
            and sshd accept {cite("openssh-10.6p2")}. The scheme matches an IETF
            draft, now at -01, that can still change {cite("draft")}.
          </Paragraph>
          <Paragraph>
            On 5 December upstream added ssh-mldsa87-p384, ML-DSA-87 with ECDSA
            P-384, and its certificate type, not yet enabled by default{" "}
            {cite("commit-mldsa87")}. Cloudflare had asked for it because some
            YubiKey firmware signs with P-384 but not Ed25519{" "}
            {cite("ml-patton")}. Miller wrote that interop testing gives it a
            chance of being enabled by default in the next release; a tester
            using russh and the author of AsyncSSH reported working interop the
            same day in UTC {cite("ml-miller", "ml-russh", "ml-frederick")}. The
            AsyncSSH test found ssh-keygen&apos;s fixed 8096-byte RFC 4716
            import buffer too small for such keys, and a 6 December commit
            replaced it {cite("ml-frederick", "commit-import")}: integration
            work, not a vulnerability.
          </Paragraph>
          <Paragraph>
            The development tree has moved further, none of it released. Since 3
            December ssh-keygen generates ECDSA P-384 keys by default instead of
            Ed25519 {cite("commit-keytype")}. The default host-key and
            public-key lists ssh and sshd share put ssh-mldsa44-ed25519 first,
            then ecdsa-sha2-nistp384, then ssh-ed25519, among certificate types
            and plain keys alike; accepted CA algorithms keep the hybrid last,
            and no list names ssh-mldsa87-p384{" "}
            {cite("commit-order", "myproposal-a80500e")}.
            sk-ecdsa-sha2-nistp384@openssh.com adds a P-384 security key, tested
            against a YubiKey and a modified OpenSK {cite("commit-es384")}; it
            is classical. No commit gives a reason for the move to P-384.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[2]}>
          <Paragraph>
            For a message <MathFormula tex="M" after="," /> both drafted types
            sign
          </Paragraph>
          <MathFormula
            display
            tex={String.raw`M' = \mathrm{prefix} \,\|\, \mathrm{label} \,\|\, \mathrm{len}(\mathit{ctx}) \,\|\, \mathit{ctx} \,\|\, \mathrm{SHA512}(M)`}
          />
          <Paragraph>
            with each component key, pass the label to ML-DSA as its context,
            and accept only when both component signatures verify{" "}
            {cite("draft")}. The 10.6p2 verifier {cite("verify-10.6p2")} and
            both verifiers in the development tree at a80500e{" "}
            {cite("eddsa-a80500e", "ecdsa-a80500e")} reject when either check
            fails. Breaking Ed25519 alone therefore forges nothing: the forger
            still needs an ML-DSA-44 signature on{" "}
            <MathFormula tex="M'" after="." /> The reduction, as RFC 10073
            states it for its composites, assumes ML-DSA-44 is EUF-CMA and
            SHA-512 is collision resistant {cite("rfc10073")}. The draft forbids
            using either component key outside its composite, states its own
            claim assuming every component scheme is EUF-CMA, and notes that the
            composite is not strongly unforgeable {cite("draft")}. Either claim
            also needs an implementation that parses strictly. ML-DSA-44 targets
            NIST category 2; ML-DSA-87, in ssh-mldsa87-p384 and in this
            site&apos;s OpenPGP composite, targets category 5 {cite("fips204")}.
            The advisory&apos;s CNSA 2.0 table names ML-DSA-87 as its only
            general-purpose signature, with LMS and XMSS for signing firmware
            and software, and its CNSA 1.0 table, unlike the inventory step,
            allows ECDSA only on P-384, so ssh-mldsa87-p384 pairs two components
            the advisory approves and ssh-mldsa44-ed25519 neither{" "}
            {cite("nsa-advisory")}.
          </Paragraph>
          <Paragraph>
            The LAMPS scheme the draft maps from is now RFC 10073, which also
            pairs ML-DSA-87 with Ed448; the SSH draft takes P-384{" "}
            {cite("rfc10073")}. Bernstein counts P-384&apos;s implementation
            traps against it, linking a Minerva side channel in NSS&apos;s NIST
            curves {cite("djb-post", "cve-2023-6135")}; OpenSSH signs the P-384
            half with libcrypto from OpenSSL or LibreSSL, not NSS{" "}
            {cite("ecdsa-sign-a80500e")}.
          </Paragraph>
          <Paragraph>
            A larger classical key stays classical: Shor&apos;s algorithm breaks
            RSA-4096 and Ed25519 alike. The advisory offers CNSA 1.0, with P-384
            and RSA of at least 3072 bits, as an interim step for systems that
            cannot move yet {cite("nsa-advisory")}. GitHub&apos;s 3072-bit
            minimum for RSA keys uploaded after 14 October 2026 is classical
            hygiene {cite("github-changelog")}. The Nix-pinned 10.6p2 client
            lists no security-key form of the hybrid type under{" "}
            <code>ssh -Q key</code>, and neither does upstream. The security
            keys in development, sk-mldsa44@openssh.com to
            sk-mldsa87@openssh.com, are ML-DSA alone, minimally tested against a
            YubiKey with alpha firmware {cite("wip-pr15")}. Adopting a hybrid
            key today means keeping it in a file or an agent instead of on a
            token.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[3]}>
          <Paragraph>
            GitHub announced sntrup761x25519-sha512 for 17 September 2025{" "}
            {cite("github-sntrup")} and mlkem768x25519-sha256 for 14 October
            2026, both on github.com and in its data-residency regions other
            than the US {cite("github-changelog", "github-sntrup")}; both are
            key exchanges. Neither its host keys nor the key types its guide
            names include ML-DSA {cite("github-hostkeys", "github-keys")}. A
            connection to GitHub can resist later decryption while its
            authentication stays classical.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[4]}>
          <Paragraph>
            The project&apos;s Nix shell takes OpenSSH from its locked nixpkgs,
            where <code>ssh -V</code> reports 10.6p2, and the development runner
            sets <code>GIT_SSH</code> to that binary{" "}
            {cite("flake", "flake-lock")}. Without a configuration file,{" "}
            <code>ssh -F none -G</code> lists mlkem768x25519-sha256 first among
            key exchanges, OpenSSH&apos;s default since 10.0{" "}
            {cite("openssh-10.0")}, and ssh-mldsa44-ed25519 last among host-key
            and public-key algorithms and among accepted CA algorithms.
          </Paragraph>
          <Paragraph>
            That is not a negotiation result: the server, configuration and
            known_hosts decide. A client that already knows a host&apos;s
            classical key keeps using it and adds the hybrid key to known_hosts.{" "}
            <code>HostKeyAlgorithms ^ssh-mldsa44-ed25519</code> puts the hybrid
            first regardless of known_hosts, so a client that knows only the
            classical key refuses to connect, reporting the host key as changed{" "}
            {cite("ml-hostkey", "ml-hostkey-miller")}. At 15:15 UTC the
            Nix-pinned client, offering no key, reached github.com: it
            negotiated mlkem768x25519-sha256 and an ssh-ed25519 host key. Asked
            for ssh-mldsa44-ed25519 alone, it found no match among ssh-ed25519,
            ecdsa-sha2-nistp256, rsa-sha2-512, rsa-sha2-256 and ssh-rsa.
            GitHub&apos;s banner names no sshd version.
          </Paragraph>
          <Paragraph>
            The one host of mine in scope, my MacBook, runs no SSH server:
            Remote Login is off and nothing listens on port 22. macOS 27.2.1
            ships OpenSSH 10.5p1, whose ssh-keygen knows the hybrid type only
            under its experimental @openssh.com name, so a key it generates
            would need regenerating for 10.6. Its Secure Enclave holds ML-DSA-87
            keys but ECDSA only on P-256, so it could not hold both halves of
            ssh-mldsa87-p384 {cite("apple-se")}.
          </Paragraph>
          <Paragraph>
            My SSH keys stay on the YubiKey for now: a hybrid key would leave
            the token, and GitHub&apos;s guide names no hybrid type{" "}
            {cite("github-keys")}. Every security-key type in 10.6p2 uses an
            algorithm the advisory lists, EdDSA or ECDSA on P-256{" "}
            {cite("nsa-advisory")}. If Valsorda&apos;s reading of a classical
            attack on 256-bit curves holds, those are the keys it threatens; the
            statement, naming no algorithm, assesses no immediate and widespread
            threat. Keeping them trades that risk against the exposure of a
            hybrid key held in a file. The security keys in development are
            ML-DSA alone; I would adopt a security-key type only if it keeps a
            classical half, once a release ships it and GitHub accepts it.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[5]}>
          <Paragraph>
            None of this changes this site&apos;s signatures. Under policy epoch
            1, phase dual, each signed file needs the classical Ed25519
            signature, the ML-DSA-87+Ed448 composite and SLH-DSA-SHAKE-256s, and
            both rPGP and Sequoia must accept each post-quantum signature{" "}
            {cite(selfCiteId("post-quantum-migration"))}. An SSH key&apos;s
            algorithm decides who can push, not what a reader verifies.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[6]}>
          <Paragraph>
            Three things in the migration post at SHA-256{" "}
            <code>
              ce4839cb66961da1c0f4756340b40500ea2d27e9d04359fc06557923d4535cda
            </code>{" "}
            need correcting. That revision stays published unchanged.
          </Paragraph>
          <Paragraph>
            First, it says the signature block of every email from mail@fiona.sm
            publishes the policy digest outside this site. A footer distributes
            a digest without authenticating it, as does a copy from this
            website, its repository or a keyserver. Obtain the full digest over
            a channel whose binding to Fiona you already trust independently,
            such as an established authenticated contact. A digest pinned
            earlier helps only while its original authentication and continuity
            still apply.
          </Paragraph>
          <Paragraph>
            Second, it says a script injected at runtime is blocked. That is too
            broad. Each page&apos;s meta policy lists the SHA-256 of its own
            inline scripts, so browsers that support hash sources refuse any
            other inline script and every inline event handler; scripts from
            this origin and from Cloudflare&apos;s analytics beacon path are
            still allowed {cite("csp", "security-headers")}.
          </Paragraph>
          <Paragraph>
            Third, its deployed page listed six of its 25 cited sources at 12:37
            UTC on 6 December. That list sits outside the signed article text,
            so the manifest could not detect the gap. The site now lists every
            cited source under its signed number, and the build fails on a
            citation with no entry.
          </Paragraph>
        </ArticleSection>
        <Paragraph>-f</Paragraph>
      </>
    ),
  })
}
