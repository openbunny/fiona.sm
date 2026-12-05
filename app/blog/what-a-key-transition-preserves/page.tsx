import type { Metadata } from "next"
import type { ReactElement } from "react"

import {
  Cite,
  CiteGroup,
  createCitationRegistry,
  type Reference,
} from "@openbunny/react"

import {
  ArticleSection,
  Paragraph,
  PostArticle,
} from "@/components/blog/post-article"
import { MathFormula } from "@/components/blog/math-formula"
import { postMetadata } from "@/lib/blog/post-metadata"
import { selfCiteId } from "@/lib/blog/self-cite"

const slug = "what-a-key-transition-preserves"

export const metadata: Metadata = postMetadata(slug)

const references: readonly Reference[] = [
  {
    id: "proton-rollout",
    authors: "proton mail",
    year: 2026,
    title: "4 december update on the post-quantum rollout",
    venue: "x.com",
    url: "https://x.com/ProtonMail/status/2128819530256220278",
  },
  {
    id: "proton-keys",
    authors: "proton",
    year: 2026,
    title: "how to enable post-quantum protection in proton mail",
    venue: "proton.me",
    url: "https://proton.me/support/mail-post-quantum-protection",
  },
  {
    id: "statement",
    authors: "openai and anthropic",
    year: 2026,
    title: "joint statement on recent advances in cryptography",
    venue: "openai.com",
    url: "https://openai.com/index/joint-statement-recent-advances-cryptography/",
  },
  {
    id: "nist",
    authors: "nist",
    year: 2026,
    title:
      "statement on implications of recent research on cryptographic security",
    venue: "nist.gov",
    url: "https://www.nist.gov/pqc/nist-statement-implications-recent-research-cryptographic-security",
  },
  {
    id: "cirg",
    authors: "cryptography incident review group",
    year: 2026,
    title: "initial assessment of anthropic’s findings on lattice cryptography",
    venue: "cirg.org",
    url: "https://cirg.org/statements/1/",
  },
  {
    id: "cook",
    authors: "cook",
    year: 2026,
    title: "cryptography rumors are getting more specific",
    venue: "johndcook.com",
    url: "https://www.johndcook.com/blog/2026/12/05/dlp-attack/",
  },
  {
    id: "advice",
    authors: "bernstein, lange",
    year: 2012,
    title:
      "non-uniform cracks in the concrete: the power of free precomputation",
    venue: "iacr eprint 2012/318",
    url: "https://eprint.iacr.org/2012/318",
  },
  {
    id: "chen",
    authors: "chen",
    year: 2026,
    title: "statement on the alleged complexity result",
    venue: "x.com",
    url: "https://x.com/markchen90/status/2129032404861907422",
  },
  {
    id: "roberts",
    authors: "roberts",
    year: 2026,
    title: "reply on the alleged complexity result",
    venue: "x.com",
    url: "https://x.com/danintheory/status/2128996152158904401",
  },
  {
    id: "rfc",
    authors: "kousidis, roth, strenzke, wussler",
    year: 2026,
    title: "rfc 9980: post-quantum cryptography in openpgp",
    venue: "rfc-editor.org",
    url: "https://www.rfc-editor.org/rfc/rfc9980.html",
  },
  {
    id: "rfc9580",
    authors: "wouters, huigens, winter, niibe",
    year: 2024,
    title:
      "rfc 9580, section 5.2.3.2: algorithm-specific fields for dsa or ecdsa signatures",
    venue: "rfc-editor.org",
    url: "https://www.rfc-editor.org/rfc/rfc9580.html#section-5.2.3.2",
  },
  {
    id: "advisory",
    authors: "yubico",
    year: 2024,
    title: "security advisory ysa-2024-03",
    venue: "yubico.com",
    url: "https://www.yubico.com/support/security-advisories/ysa-2024-03/",
  },
  {
    id: "implementation",
    authors: "fiona",
    year: 2026,
    title: "source of the verifier, ceremony and ci at 2d59588",
    venue: "github.com/openbunny/fiona.sm",
    url: "https://github.com/openbunny/fiona.sm/tree/2d5958893c957ca5f91d647f8dcbb9a79ff418b3",
  },
  {
    id: "chrome",
    authors: "chrome security team",
    year: 2026,
    title: "keeping https connections safe in chrome",
    venue: "blog.google",
    url: "https://blog.google/security/keeping-https-connections-safe-in-chrome/",
  },
  {
    id: "edge",
    authors: "microsoft edge team",
    year: 2026,
    title: "post-quantum certificate changes coming to microsoft edge",
    venue: "blogs.windows.com",
    url: "https://blogs.windows.com/msedgedev/2026/12/04/post-quantum-certificate-changes-coming-to-microsoft-edge/",
  },
  {
    id: "mtc",
    authors: "cloudflare",
    year: 2026,
    title: "cloudflare will be fully post-quantum in 2027",
    venue: "blog.cloudflare.com",
    url: "https://blog.cloudflare.com/project-quantum-leap/",
  },
  {
    id: "appendix",
    authors: "fiona",
    year: 2026,
    title: "5 december transition evidence and custody decisions",
    venue: "github.com/openbunny/fiona.sm",
    url: "https://github.com/openbunny/fiona.sm/blob/main/docs/security/DECEMBER_5_TRANSITION.md",
  },
]

const headings = [
  { id: "evidence", title: "what the disclosures establish" },
  { id: "bytes", title: "which bytes a successor inherits" },
  { id: "custody", title: "what a spare can recover" },
  { id: "transport", title: "where the signatures stop" },
] as const

export default async function KeyTransitionPage(): Promise<ReactElement> {
  return PostArticle({
    slug,
    references,
    contents: headings,
    body: (citations) => {
      const marks = createCitationRegistry()
      function cite(id: string, ...group: string[]): ReactElement {
        const ids = [id, ...group]
        for (const source of ids) {
          citations.numberOf(source)
          citations.recordOccurrence(source)
          marks.numberOf(source)
        }
        return group.length === 0 ? (
          <Cite id={id} registry={marks} />
        ) : (
          <CiteGroup ids={ids} registry={marks} />
        )
      }

      return (
        <>
          <Paragraph>
            an old signing key has one last job. the reader who trusted it
            yesterday needs a reason to trust its successor tomorrow. posting a
            new fingerprint on the same website gives the person who controls
            the website the same power as the person who holds the key. my
            account of epoch 1 {cite(selfCiteId("post-quantum-migration"))}{" "}
            describes the three signatures that close that gap here. the cited
            revision has sha-256{" "}
            <code>
              ce4839cb66961da1c0f4756340b40500ea2d27e9d04359fc06557923d4535cda
            </code>
            . this follow-up concerns the harder case in which two of the keys
            stay exactly where they are.
          </Paragraph>
          <ArticleSection heading={headings[0]}>
            <Paragraph>
              on 5 december openai and anthropic reported mathematical
              weaknesses found independently while testing unreleased models.
              they withheld the methods, excluded the nist post-quantum
              standards from these findings and distinguished them from
              anthropic’s published lattice work {cite("statement")}. nist had
              urged a careful, accelerated migration two days earlier. the
              incident review group’s assessment of the lattice work gives a
              useful comparison: a better asymptotic quantum attack on certain
              module-lattice problems still costs more at the standard
              parameters than the previously known attacks{" "}
              {cite("nist", "cirg")}.
            </Paragraph>
            <Paragraph>
              a cost per key has a denominator. how many targets share the
              group, who paid for preprocessing, how much advice fits in memory,
              and with what probability does the online computation recover one
              key? bernstein and lange explicitly study what an algorithm can do
              with free precomputation. cook’s december estimate assumes a
              rumoured exponent. the reported 25 million dollar figure supplies
              neither a reproducible method nor those inputs for this
              certificate {cite("advice", "cook", "appendix")}. assigning that
              price to my key would require an experiment nobody in these
              sources describes.
            </Paragraph>
            <Paragraph>
              the separate allegation about <var>P = BQP</var> drew specific
              denials from dan roberts and mark chen {cite("roberts", "chen")}.
              the equality concerns decision problems. applying it to recovering
              a particular secret or sampling a distribution needs an argument
              about that task, its input distribution and the resources at the
              parameters in use. the hypothetical equality alone establishes
              neither a practical lattice or hash attack nor a security
              guarantee. it gives me no reason to replace either post-quantum
              key.
            </Paragraph>
          </ArticleSection>
          <ArticleSection heading={headings[1]}>
            <Paragraph>
              epoch 1 requires the classical clearsignature, the standard
              ml-dsa-87 and ed448 composite, and a separate slh-dsa-shake-256s
              signature. each detached signature goes through rpgp and sequoia.
              both must accept it and agree on the signer and time. algorithm 31
              already defines how its two component signatures fit together.
              replacing either component independently would change the protocol{" "}
              {cite("rfc")}.
            </Paragraph>
            <Paragraph>
              consider the post manifest. two clearsignatures over the same list
              of article hashes can have different creation times. the readable
              list is identical, the signature packet is different, and each
              post-quantum key signed the complete previous file. a sidecar
              named for the right fingerprint can therefore be the wrong
              signature. review the normalised article text and manifest first,
              freeze the final clearsigned bytes next, and only then ask both
              post-quantum keys to sign them. the hash of an output becomes
              evidence after that output exists. recheck all three signatures
              against the bytes intended for release.
            </Paragraph>
            <figure
              className="my-4 flex flex-col gap-3"
              aria-labelledby="manifest-signatures"
            >
              <figcaption
                id="manifest-signatures"
                className="font-display text-[0.85rem] leading-[1.6]"
              >
                which bytes each signer receives when the post manifest changes
              </figcaption>
              <ol className="flex flex-col gap-2 text-center font-display text-[0.85rem] leading-[1.6]">
                <li className="border border-line p-2">
                  <strong>classical signer</strong>
                  <p>clearsigns the reviewed list of post digests.</p>
                </li>
                <li className="flex flex-col gap-2">
                  <span aria-hidden="true">↓</span>
                  <p>the same frozen clearsigned bytes go to both signers.</p>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="border border-line p-2">
                      <strong>composite signer</strong>
                      <p>ml-dsa-87 + ed448</p>
                    </div>
                    <div className="border border-line p-2">
                      <strong>hash-based signer</strong>
                      <p>slh-dsa-shake-256s</p>
                    </div>
                  </div>
                </li>
                <li className="flex flex-col gap-2">
                  <span aria-hidden="true">↓</span>
                  <div className="border border-line p-2">
                    <strong>reader</strong>
                    <p>
                      verifies the clearsignature and both detached signatures
                      against the downloaded file.
                    </p>
                  </div>
                </li>
              </ol>
            </figure>
            <Paragraph>
              let <MathFormula tex="w" /> be the downloaded clearsigned file.{" "}
              <MathFormula tex="c(w)" /> holds when the embedded signature
              verifies under the authorised classical key. for algorithm{" "}
              <MathFormula tex="k" />, write{" "}
              <MathFormula tex={String.raw`v_k(w,\sigma_k)`} /> when both
              verifiers accept the detached signature on those bytes and agree
              on the authorised signer and signing time. this file requires
            </Paragraph>
            <MathFormula
              display
              tex={String.raw`c(w)\;\land\!\bigwedge_{k\in\{31,34\}}v_k(w,\sigma_k).`}
            />
            <Paragraph>
              an accepted policy chain supplies the keys in this expression.
              currency also depends on the applicable dates.
            </Paragraph>
            <Paragraph>
              the old ci already built the rust interoperability tests and
              verified production signatures before deployment. the typescript
              test that drives a disposable activation ceremony was a separate,
              opt-in project. verifying a signed deployment exercises a
              different path from introducing a new key {cite("implementation")}
              . a reproducible verifier needs the certificate inspector
              alongside both signature verifiers. a successful historical check
              also needs a date: an expired canary can establish what i signed
              then. deciding whether it is current uses the local clock.
              detecting a replay needs a previous observation, and losing that
              record loses the comparison. in the local revision the readable
              canary now comes from the successfully verified message. armor
              headers may accompany the download, but a reader copying the
              statement should get the same text the verifier returned.
            </Paragraph>
          </ArticleSection>
          <ArticleSection heading={headings[2]}>
            <Paragraph>
              p-521 with sha-512 is the first classical candidate. p-384 is a
              fallback if the complete signing and verification path supports it
              and rules out the first choice. both still depend on
              elliptic-curve cryptography. generic ecdsa algorithm 19 cannot
              identify the curve. the verifier must inspect the key, check the
              hash and distinguish the certifying primary from the bound subkey
              that signed the document {cite("rfc9580")}. in software,
              disposable version 4 and 6 certificates for each curve separated
              certification from document signing. p-521 used sha-512. the p-384
              checks admitted sha-384 and sha-512. the token matters too.
              yubico’s advisory includes ecdsa on yubikey 5 firmware before 5.7.
              model and firmware eligibility precede any production decision{" "}
              {cite("advisory")}.
            </Paragraph>
            <Paragraph>
              an offline primary can certify a replacement signing subkey. doing
              so changes the public certificate bytes, and those bytes have a
              digest in the old policy. if a token is already lost, the old
              policy may require a signature i can no longer make. a separately
              generated spare helps precisely when the pinned certificate
              already binds it and the verifier already authorises it. either
              authorised subkey then supplies the one classical signature. both
              post-quantum roles remain mandatory. an encrypted copy of a key
              provides another route to that same secret and requires a tested
              restoration. i have no production restoration result to report.
            </Paragraph>
            <Paragraph>
              mail has a different lifetime. an old ciphertext still needs the
              cv25519 secret even after the website stops using its classical
              signer. senders discover the public encryption certificate through
              wkd or the encryption field in security.txt. a signing-only
              replacement published there could leave them with no recipient.
              rfc 9980 defines ml-kem-1024 with x448 for version 6 or later.
              sender and recipient must agree on the entire message format and
              authenticate the encryption subkey. wrapping the same session key
              for a classical-only recipient gives anyone who defeats that
              wrapping the same plaintext {cite("rfc")}. in disposable version 6
              fixtures, sequoia and rpgp each decrypted what the other encrypted
              to a single hybrid recipient, for algorithm 36 and for algorithm
              35, ml-kem-768 with x25519. the existing mail path stays available
              while actual mail clients and recovery are assessed.
            </Paragraph>
            <Paragraph>
              on 4 december, proton mail said it expected every account,
              including free accounts, to have the option by the end of the
              month. opting in generates new openpgp v6 keys for new encrypted
              mail. proton is still working on re-encrypting existing messages{" "}
              {cite("proton-rollout", "proton-keys")}. before changing the key
              this site advertises, i would have an external sender discover the
              new key and send a test message. i would also open a message
              encrypted to the old key to check that i can still read it.
            </Paragraph>
          </ArticleSection>
          <ArticleSection heading={headings[3]}>
            <Paragraph>
              the three signed files are the canary, the post manifest and
              security.txt. serving them still depends on dns, a browser trust
              store, the edge and the accounts that control deployment. a hybrid
              tls key exchange protects traffic against later decryption. the
              certificate path answers who participated in that exchange. chrome
              and edge plan to reject paths through a p-256 certification
              authority on 15 march 2027. the server’s own public key is a
              separate question. cloudflare’s revised target is readiness to
              issue merkle tree certificates by the end of the first quarter of
              2027 {cite("chrome", "edge", "mtc")}. on 5 december one ipv6
              connection here negotiated tls 1.3 with x25519mlkem768. openssl
              validated the hostname through a p-256 leaf and a p-256
              intermediate, we1, to the p-384 gts root r4. the intermediate is
              the dependency the march policy reaches. other clients can obtain
              other paths {cite("appendix")}.
            </Paragraph>
            <Paragraph>
              the evidence and custody appendix records what was inspected and
              which decisions still need my review {cite("appendix")}. this
              review starts at epoch 1. a production transition needs the
              predecessor authorities, the incoming key’s authorisation, and a
              verified candidate before the pin advances. observing a release is
              one step later still: download its exact public bytes and run the
              full verifier against the intended digest after deployment. no
              signature collected before the commit can report the outcome of
              that observation.
            </Paragraph>
          </ArticleSection>
          <Paragraph>-f</Paragraph>
        </>
      )
    },
  })
}
