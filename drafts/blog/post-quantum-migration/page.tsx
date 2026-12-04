import type { ReactElement } from "react"

import { Cite, type Reference } from "@openbunny/react"

import { MathFormula } from "@/components/blog/math-formula"
import { Paragraph, PostArticle } from "@/components/blog/post-article"

const slug = "post-quantum-migration"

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
    authors: "aumasson, galicer, patton, westerbaan",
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
    id: "rfc9980",
    authors: "kousidis, roth, strenzke, wussler",
    year: 2026,
    title: "rfc 9980: post-quantum cryptography in openpgp",
    venue: "rfc-editor.org",
    url: "https://www.rfc-editor.org/rfc/rfc9980.html",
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
    title: "rfc 9580: openpgp, section 3.7.2",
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
    id: "mldsa-advisory",
    authors: "rustsec",
    year: 2025,
    title: "rustsec-2025-0144: timing side-channel in ml-dsa decomposition",
    venue: "github.com/rustsec/advisory-db",
    url: "https://github.com/rustsec/advisory-db/blob/main/crates/ml-dsa/RUSTSEC-2025-0144.md",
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

export default async function PostQuantumMigrationPage(): Promise<ReactElement> {
  return PostArticle({
    slug,
    references,
    body: (citations) => (
      <>
        <Paragraph>
          a migration is only as sound as what it migrates to. two schemes that
          reached the late rounds of nist&apos;s post-quantum competition fell
          to classical attacks in 2022. rainbow, a signature finalist, gave up
          its secret key after 53 hours on a laptop{" "}
          <Cite id="rainbow" registry={citations} />. sike, which had just
          advanced to the fourth round, broke in about ten minutes on a single
          core <Cite id="sike" registry={citations} />. a key moved early to
          either would have been weaker than the classical key it replaced.
          popularity and novelty are not evidence of security. years of public
          cryptanalysis followed by standardisation are the closest thing to it,
          and even they bound the risk rather than remove it.
        </Paragraph>
        <Paragraph>
          this migration therefore uses only ml-dsa and slh-dsa, which nist
          standardised as fips 204 and fips 205{" "}
          <Cite id="fips204" registry={citations} />{" "}
          <Cite id="fips205" registry={citations} />, and keeps classical
          cryptography beside them: the composite key also signs with ed448, and
          the yubikey&apos;s ed25519 key keeps signing too, so breaking one
          family does not forge a signature. the implementation matters as much
          as the mathematics. the rust ml-dsa crate behind one of my two
          verifiers accepts a re-encoded signature{" "}
          <Cite id="mldsa-malleability" registry={citations} /> and can reject a
          valid one <Cite id="mldsa-usehint" registry={citations} />, and as of
          december 2026 no release of the openpgp library above it carries the
          fix. a migration that inherits such defects unchecked is no better
          than none: once the underlying mathematics or its implementation
          fails, it fails as completely. here every signature must verify in two
          independent implementations, so either defect ends in a refusal, never
          in an acceptance.
        </Paragraph>
        <Paragraph>
          on 30 november, anthropic published four papers about lattice
          cryptography <Cite id="cloudflare-safe" registry={citations} />. one
          gives a quantum program that solves search module-lwe, a problem under
          ml-kem and ml-dsa, in quasi-polynomial time. its own readme says the
          results are asymptotic and the algorithms are not practical for the
          parameter sets of ml-kem and ml-dsa{" "}
          <Cite id="lattices" registry={citations} />. an independent review
          called the scale of the attack galactic and still recommended
          continuing the transition, at the highest security level each
          application can support and with hybrids over different mathematical
          foundations <Cite id="cirg" registry={citations} />. cloudflare called
          the research purely theoretical. citing its own risk analysis and the
          nsa&apos;s joint statement, it then moved its target for being fully
          post-quantum from 2029 to 2027{" "}
          <Cite id="cloudflare-safe" registry={citations} />. that joint
          statement, from three american agencies, says companies have disclosed
          discoveries that impact some cryptography in use. it does not name
          which, and it says they do not present an immediate and widespread
          threat <Cite id="cisa" registry={citations} />. none of these sources
          reports a practical break of the ed25519 key behind this site&apos;s
          canary. still, a key that signs long-lived statements is the one to
          upgrade first.
        </Paragraph>
        <Paragraph>
          today the canary is a clearsigned statement from one ed25519 openpgp
          key held on a yubikey. a monero block hash bounds its signing time
          from below, each statement names the previous one&apos;s sha-256, and
          a second signed file lists the sha-256 of every post&apos;s text. the
          site does not build unless both verify.
        </Paragraph>
        <Paragraph>
          the standard for this is rfc 9980, which adds post-quantum keys to
          openpgp <Cite id="rfc9980" registry={citations} />. i chose two new
          identities rather than one. the first uses ml-dsa-87+ed448, a
          composite that the rfc counts as valid only if both halves verify:
        </Paragraph>
        <MathFormula
          display
          tex="\mathrm{valid}(\sigma) \iff \mathrm{valid}_{\text{ML-DSA-87}}(\sigma_1) \land \mathrm{valid}_{\text{Ed448}}(\sigma_2)"
        />
        <Paragraph>
          the second uses slh-dsa-shake-256s, whose security rests on hash
          functions alone. either family could fail without the other failing.
          the rfc requires every implementation to support the smaller
          ml-dsa-65+ed25519, and slh-dsa is optional. a verifier for this policy
          already needs slh-dsa, so the larger composite costs no compatibility.
          it adds about 2 kb per signature. measured on my macbook, signatures
          come to 6.6 kb and 40.5 kb, keys to 17 kb and 81 kb, and signing takes
          at most 1.5 seconds.
        </Paragraph>
        <Paragraph>
          the libraries this site already uses could not do it. openpgp.js 6.3.3
          contains no post-quantum code, and the installed gnupg 2.4.9 has none
          either. two independent implementations can. one is rpgp 0.21, whose
          post-quantum code depends on the ml-dsa and slh-dsa crates{" "}
          <Cite id="rpgp" registry={citations} />. the other is sequoia from
          2.4.0, on its openssl or rustcrypto backend{" "}
          <Cite id="sequoia" registry={citations} />, which i build against
          openssl 3.5.9. the packaged sequoia command was built against nettle,
          which has no ml-dsa, and rejected valid signatures as unacceptable.
          built on openssl from the same lockfile as the tests, each
          implementation verifies the other&apos;s signatures for all five rfc
          9980 signing algorithms. the tests drive both libraries through the
          same programming interface and check that both reject a changed
          message, a truncated signature, and a corrupted half of a composite
          signature. rpgp only ever verifies here: its ml-dsa signing code has a
          known timing side channel{" "}
          <Cite id="mldsa-advisory" registry={citations} />, so the rpgp tool i
          build has no signing command at all, and every signature is made with
          sequoia.
        </Paragraph>
        <Paragraph>
          the new private keys cannot move onto the yubikey: yubico documents
          its openpgp support as rsa and ecc keys{" "}
          <Cite id="yubico-pgp" registry={citations} />. they are files,
          encrypted under a password with argon2id, which rfc 9580 recommends
          for the job <Cite id="rfc9580" registry={citations} />, at the first
          parameter set rfc 9106 recommends{" "}
          <Cite id="rfc9106" registry={citations} />:{" "}
          <MathFormula tex="(t, p, m) = (1, 4, 2^{21}\,\mathrm{KiB})" />, that
          is one pass, four lanes and 2 gib of memory per guess. the yubikey
          keeps its role: it signs every new policy alongside the post-quantum
          keys, so the files alone cannot change who the site trusts.
        </Paragraph>
        <Paragraph>
          the signatures live under a trust policy: a small json file in
          canonical form that names each identity and its algorithm, and pins
          each certificate by its hash. it also says which files each identity
          must sign. write <MathFormula tex="P_n" /> for the policy of epoch{" "}
          <MathFormula tex="n" />, <MathFormula tex="S_n" /> for the keys that
          must sign its successor and <MathFormula tex="K_n" /> for its
          identities. the verifier accepts the next epoch only if it names the
          previous one&apos;s hash, the previous signers sign it, and every new
          key signs it too, proving it holds the private half:
        </Paragraph>
        <MathFormula
          display
          tex="\mathrm{accept}(P_{n+1}) \iff \mathrm{pred}(P_{n+1}) = \mathrm{SHA256}(P_n) \land \forall k \in S_n \cup (K_{n+1} \setminus K_n) : \mathrm{Vrfy}_k(P_{n+1})"
        />
        <Paragraph>
          it also refuses to go back a phase or drop a file or signer, and
          reports each failure under its own code. every signature must be a
          binary signature over the exact published bytes. for each signer{" "}
          <MathFormula tex="r" />, the verifier remembers the last signature
          time <MathFormula tex="\hat{t}_r" /> it accepted and requires
        </Paragraph>
        <MathFormula
          display
          tex="\hat{t}_r \le t_r \le t_{\mathrm{now}} + 5\,\mathrm{min}"
        />
        <Paragraph>
          so an old signature replayed next to a fresh one is caught. until
          activation, the build fails if anything exists under /crypto, where
          the post-quantum files live, so a half-done migration cannot reach the
          site.
        </Paragraph>
        <Paragraph>
          i reused libraries wherever one existed: zod for the policy schema, an
          rfc 8785 serializer for its canonical form{" "}
          <Cite id="rfc8785" registry={citations} />, and clap in place of an
          argument parser i had first written by hand. the new rust code
          generates and inspects certificates through sequoia and wraps each
          library&apos;s own command-line front end in a few lines; it
          implements no cryptography. an advisory scan found an unsound version
          of the anyhow crate <Cite id="anyhow-advisory" registry={citations} />
          , which i replaced, and the canonical-form check caught the formatter
          silently rewriting the pinned policy. separately, every page served
          from cloudflare now has a content security policy that lists the
          hashes of its own inline scripts, and a script injected at runtime is
          blocked.
        </Paragraph>
        <Paragraph>
          some limits remain. a signature authenticates a statement, not its
          truth, and the monero block proves only that the statement was not
          signed earlier. a first-time visitor cannot tell a current site from
          an older copy that is fully signed. only a verifier that remembers
          what it saw last, or one holding the current policy&apos;s sha-256
          from another channel, can. https to this site is a separate layer: its
          certificates are classical, and i have not tested which key exchange
          it negotiates.
        </Paragraph>
        <Paragraph>
          as of this draft, nothing is activated. no post-quantum key exists
          yet. generating the keys, signing with the yubikey and the new keys
          together, and publishing the result is a ceremony i will run myself,
          and this post will be updated with what that run shows before it goes
          out.
        </Paragraph>
      </>
    ),
  })
}
