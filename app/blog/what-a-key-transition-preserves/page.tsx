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

const slug = "what-a-key-transition-preserves"

export const metadata: Metadata = postMetadata(slug)

const references: readonly Reference[] = [
  {
    id: "proton-rollout",
    authors: "Proton Mail",
    year: 2026,
    title: "4 December update on the post-quantum rollout",
    venue: "x.com",
    url: "https://x.com/ProtonMail/status/2128819530256220278",
  },
  {
    id: "proton-keys",
    authors: "Proton",
    year: 2026,
    title: "How to enable post-quantum protection in Proton Mail",
    venue: "proton.me",
    url: "https://proton.me/support/mail-post-quantum-protection",
  },
  {
    id: "statement",
    authors: "OpenAI and Anthropic",
    year: 2026,
    title: "Joint statement on recent advances in cryptography",
    venue: "openai.com",
    url: "https://openai.com/index/joint-statement-recent-advances-cryptography/",
  },
  {
    id: "nist",
    authors: "NIST",
    year: 2026,
    title:
      "Statement on Implications of Recent Research on Cryptographic Security",
    venue: "nist.gov",
    url: "https://www.nist.gov/pqc/nist-statement-implications-recent-research-cryptographic-security",
  },
  {
    id: "cirg",
    authors: "Cryptography Incident Review Group",
    year: 2026,
    title: "Initial assessment of Anthropic’s findings on lattice cryptography",
    venue: "cirg.org",
    url: "https://cirg.org/statements/1/",
  },
  {
    id: "cook",
    authors: "Cook",
    year: 2026,
    title: "Cryptography rumors are getting more specific",
    venue: "johndcook.com",
    url: "https://www.johndcook.com/blog/2026/12/05/dlp-attack/",
  },
  {
    id: "advice",
    authors: "Bernstein, Lange",
    year: 2012,
    title:
      "Non-Uniform Cracks in the Concrete: The Power of Free Precomputation",
    venue: "IACR ePrint 2012/318",
    url: "https://eprint.iacr.org/2012/318",
  },
  {
    id: "chen",
    authors: "Chen",
    year: 2026,
    title: "Statement on the alleged complexity result",
    venue: "x.com",
    url: "https://x.com/markchen90/status/2129032404861907422",
  },
  {
    id: "roberts",
    authors: "Roberts",
    year: 2026,
    title: "Reply on the alleged complexity result",
    venue: "x.com",
    url: "https://x.com/danintheory/status/2128996152158904401",
  },
  {
    id: "rfc",
    authors: "Kousidis, Roth, Strenzke, Wussler",
    year: 2026,
    title: "RFC 9980: Post-Quantum Cryptography in OpenPGP",
    venue: "rfc-editor.org",
    url: "https://www.rfc-editor.org/rfc/rfc9980.html",
  },
  {
    id: "rfc9580",
    authors: "Wouters, Huigens, Winter, Niibe",
    year: 2024,
    title:
      "RFC 9580, Section 5.2.3.2: Algorithm-Specific Fields for DSA or ECDSA Signatures",
    venue: "rfc-editor.org",
    url: "https://www.rfc-editor.org/rfc/rfc9580.html#section-5.2.3.2",
  },
  {
    id: "advisory",
    authors: "Yubico",
    year: 2024,
    title: "Security Advisory YSA-2024-03",
    venue: "yubico.com",
    url: "https://www.yubico.com/support/security-advisories/ysa-2024-03/",
  },
  {
    id: "implementation",
    authors: "Fiona",
    year: 2026,
    title: "Source of the verifier, ceremony and CI at 2d59588",
    venue: "github.com/openbunny/fiona.sm",
    url: "https://github.com/openbunny/fiona.sm/tree/2d5958893c957ca5f91d647f8dcbb9a79ff418b3",
  },
  {
    id: "chrome",
    authors: "Chrome Security Team",
    year: 2026,
    title: "Keeping HTTPS connections safe in Chrome",
    venue: "blog.google",
    url: "https://blog.google/security/keeping-https-connections-safe-in-chrome/",
  },
  {
    id: "edge",
    authors: "Microsoft Edge Team",
    year: 2026,
    title: "Post-quantum certificate changes coming to Microsoft Edge",
    venue: "blogs.windows.com",
    url: "https://blogs.windows.com/msedgedev/2026/12/04/post-quantum-certificate-changes-coming-to-microsoft-edge/",
  },
  {
    id: "mtc",
    authors: "Cloudflare",
    year: 2026,
    title: "Cloudflare will be fully post-quantum in 2027",
    venue: "blog.cloudflare.com",
    url: "https://blog.cloudflare.com/project-quantum-leap/",
  },
  {
    id: "appendix",
    authors: "Fiona",
    year: 2026,
    title: "5 December transition evidence and custody decisions",
    venue: "github.com/openbunny/fiona.sm",
    url: "https://github.com/openbunny/fiona.sm/blob/main/docs/security/DECEMBER_5_TRANSITION.md",
  },
]

const headings = [
  { id: "evidence", title: "What the disclosures establish" },
  { id: "bytes", title: "Which bytes a successor inherits" },
  { id: "custody", title: "What a spare can recover" },
  { id: "transport", title: "Where the signatures stop" },
] as const

export default async function KeyTransitionPage(): Promise<ReactElement> {
  return PostArticle({
    slug,
    references,
    contents: headings,
    body: (cite) => (
      <>
        <Paragraph>
          An old signing key has one last job. The reader who trusted it
          yesterday needs a reason to trust its successor tomorrow. Posting a
          new fingerprint on the same website gives the person who controls the
          website the same power as the person who holds the key. My account of
          epoch 1 {cite(selfCiteId("post-quantum-migration"))} describes the
          three signatures that close that gap here. The cited revision has
          SHA-256{" "}
          <code>
            ce4839cb66961da1c0f4756340b40500ea2d27e9d04359fc06557923d4535cda
          </code>
          . This follow-up concerns the harder case in which two of the keys
          stay exactly where they are.
        </Paragraph>
        <ArticleSection heading={headings[0]}>
          <Paragraph>
            On 5 December OpenAI and Anthropic reported mathematical weaknesses
            found independently while testing unreleased models. They withheld
            the methods, excluded the NIST post-quantum standards from these
            findings and distinguished them from Anthropic’s published lattice
            work {cite("statement")}. NIST had urged a careful, accelerated
            migration two days earlier. The incident review group’s assessment
            of the lattice work gives a useful comparison: a better asymptotic
            quantum attack on certain module-lattice problems still costs more
            at the standard parameters than the previously known attacks{" "}
            {cite("nist", "cirg")}.
          </Paragraph>
          <Paragraph>
            A cost per key has a denominator. How many targets share the group,
            who paid for preprocessing, how much advice fits in memory, and with
            what probability does the online computation recover one key?
            Bernstein and Lange explicitly study what an algorithm can do with
            free precomputation. Cook’s December estimate assumes a rumoured
            exponent. The reported 25 million dollar figure supplies neither a
            reproducible method nor those inputs for this certificate{" "}
            {cite("advice", "cook", "appendix")}. Assigning that price to my key
            would require an experiment nobody in these sources describes.
          </Paragraph>
          <Paragraph>
            The separate allegation about <var>P = BQP</var> drew specific
            denials from Dan Roberts and Mark Chen {cite("roberts", "chen")}.
            The equality concerns decision problems. Applying it to recovering a
            particular secret or sampling a distribution needs an argument about
            that task, its input distribution and the resources at the
            parameters in use. The hypothetical equality alone establishes
            neither a practical lattice or hash attack nor a security guarantee.
            It gives me no reason to replace either post-quantum key.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[1]}>
          <Paragraph>
            Epoch 1 requires the classical clearsignature, the standard
            ML-DSA-87 and Ed448 composite, and a separate SLH-DSA-SHAKE-256s
            signature. Each detached signature goes through rPGP and Sequoia.
            Both must accept it and agree on the signer and time. Algorithm 31
            already defines how its two component signatures fit together.
            Replacing either component independently would change the protocol{" "}
            {cite("rfc")}.
          </Paragraph>
          <Paragraph>
            Consider the post manifest. Two clearsignatures over the same list
            of article hashes can have different creation times. The readable
            list is identical, the signature packet is different, and each
            post-quantum key signed the complete previous file. A sidecar named
            for the right fingerprint can therefore be the wrong signature.
            Review the normalised article text and manifest first, freeze the
            final clearsigned bytes next, and only then ask both post-quantum
            keys to sign them. The hash of an output becomes evidence after that
            output exists. Recheck all three signatures against the bytes
            intended for release.
          </Paragraph>
          <figure
            className="my-4 flex flex-col gap-3"
            aria-labelledby="manifest-signatures"
          >
            <figcaption
              id="manifest-signatures"
              className="font-display text-[0.85rem] leading-[1.6]"
            >
              Which bytes each signer receives when the post manifest changes
            </figcaption>
            <ol className="flex flex-col gap-2 text-center font-display text-[0.85rem] leading-[1.6]">
              <li className="border border-line p-2">
                <strong>Classical signer</strong>
                <p>Clearsigns the reviewed list of post digests.</p>
              </li>
              <li className="flex flex-col gap-2">
                <span aria-hidden="true">↓</span>
                <p>The same frozen clearsigned bytes go to both signers.</p>
                <div className="grid grid-cols-2 gap-2">
                  <div className="border border-line p-2">
                    <strong>Composite signer</strong>
                    <p>ML-DSA-87 + Ed448</p>
                  </div>
                  <div className="border border-line p-2">
                    <strong>Hash-based signer</strong>
                    <p>SLH-DSA-SHAKE-256s</p>
                  </div>
                </div>
              </li>
              <li className="flex flex-col gap-2">
                <span aria-hidden="true">↓</span>
                <div className="border border-line p-2">
                  <strong>Reader</strong>
                  <p>
                    Verifies the clearsignature and both detached signatures
                    against the downloaded file.
                  </p>
                </div>
              </li>
            </ol>
          </figure>
          <Paragraph>
            Let <MathFormula tex="w" /> be the downloaded clearsigned file.{" "}
            <MathFormula tex="c(w)" /> holds when the embedded signature
            verifies under the authorised classical key. For algorithm{" "}
            <MathFormula tex="k" />, write{" "}
            <MathFormula tex={String.raw`v_k(w,\sigma_k)`} /> when both
            verifiers accept the detached signature on those bytes and agree on
            the authorised signer and signing time. This file requires
          </Paragraph>
          <MathFormula
            display
            tex={String.raw`c(w)\;\land\!\bigwedge_{k\in\{31,34\}}v_k(w,\sigma_k).`}
          />
          <Paragraph>
            An accepted policy chain supplies the keys in this expression.
            Currency also depends on the applicable dates.
          </Paragraph>
          <Paragraph>
            The old CI already built the Rust interoperability tests and
            verified production signatures before deployment. The TypeScript
            test that drives a disposable activation ceremony was a separate,
            opt-in project. Verifying a signed deployment exercises a different
            path from introducing a new key {cite("implementation")}. A
            reproducible verifier needs the certificate inspector alongside both
            signature verifiers. A successful historical check also needs a
            date: an expired canary can establish what I signed then. Deciding
            whether it is current uses the local clock. Detecting a replay needs
            a previous observation, and losing that record loses the comparison.
            In the local revision the readable canary now comes from the
            successfully verified message. Armor headers may accompany the
            download, but a reader copying the statement should get the same
            text the verifier returned.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[2]}>
          <Paragraph>
            P-521 with SHA-512 is the first classical candidate. P-384 is a
            fallback if the complete signing and verification path supports it
            and rules out the first choice. Both still depend on elliptic-curve
            cryptography. Generic ECDSA algorithm 19 cannot identify the curve.
            The verifier must inspect the key, check the hash and distinguish
            the certifying primary from the bound subkey that signed the
            document {cite("rfc9580")}. In software, disposable version 4 and 6
            certificates for each curve separated certification from document
            signing. P-521 used SHA-512. The P-384 checks admitted SHA-384 and
            SHA-512. The token matters too. Yubico’s advisory includes ECDSA on
            YubiKey 5 firmware before 5.7. Model and firmware eligibility
            precede any production decision {cite("advisory")}.
          </Paragraph>
          <Paragraph>
            An offline primary can certify a replacement signing subkey. Doing
            so changes the public certificate bytes, and those bytes have a
            digest in the old policy. If a token is already lost, the old policy
            may require a signature I can no longer make. A separately generated
            spare helps precisely when the pinned certificate already binds it
            and the verifier already authorises it. Either authorised subkey
            then supplies the one classical signature. Both post-quantum roles
            remain mandatory. An encrypted copy of a key provides another route
            to that same secret and requires a tested restoration. I have no
            production restoration result to report.
          </Paragraph>
          <Paragraph>
            Mail has a different lifetime. An old ciphertext still needs the
            cv25519 secret even after the website stops using its classical
            signer. Senders discover the public encryption certificate through
            WKD or the encryption field in security.txt. A signing-only
            replacement published there could leave them with no recipient. RFC
            9980 defines ML-KEM-1024 with X448 for version 6 or later. Sender
            and recipient must agree on the entire message format and
            authenticate the encryption subkey. Wrapping the same session key
            for a classical-only recipient gives anyone who defeats that
            wrapping the same plaintext {cite("rfc")}. In disposable version 6
            fixtures, Sequoia and rPGP each decrypted what the other encrypted
            to a single hybrid recipient, for algorithm 36 and for algorithm 35,
            ML-KEM-768 with X25519. The existing mail path stays available while
            actual mail clients and recovery are assessed.
          </Paragraph>
          <Paragraph>
            On 4 December, Proton Mail said it expected every account, including
            free accounts, to have the option by the end of the month. Opting in
            generates new OpenPGP v6 keys for new encrypted mail. Proton is
            still working on re-encrypting existing messages{" "}
            {cite("proton-rollout", "proton-keys")}. Before changing the key
            this site advertises, I would have an external sender discover the
            new key and send a test message. I would also open a message
            encrypted to the old key to check that I can still read it.
          </Paragraph>
        </ArticleSection>
        <ArticleSection heading={headings[3]}>
          <Paragraph>
            The three signed files are the canary, the post manifest and
            security.txt. Serving them still depends on DNS, a browser trust
            store, the edge and the accounts that control deployment. A hybrid
            TLS key exchange protects traffic against later decryption. The
            certificate path answers who participated in that exchange. Chrome
            and Edge plan to reject paths through a P-256 certification
            authority on 15 March 2027. The server’s own public key is a
            separate question. Cloudflare’s revised target is readiness to issue
            Merkle tree certificates by the end of the first quarter of 2027{" "}
            {cite("chrome", "edge", "mtc")}. On 5 December one IPv6 connection
            here negotiated TLS 1.3 with X25519MLKEM768. OpenSSL validated the
            hostname through a P-256 leaf and a P-256 intermediate, WE1, to the
            P-384 GTS Root R4. The intermediate is the dependency the March
            policy reaches. Other clients can obtain other paths{" "}
            {cite("appendix")}.
          </Paragraph>
          <Paragraph>
            The evidence and custody appendix records what was inspected and
            which decisions still need my review {cite("appendix")}. This review
            starts at epoch 1. A production transition needs the predecessor
            authorities, the incoming key’s authorisation, and a verified
            candidate before the pin advances. Observing a release is one step
            later still: download its exact public bytes and run the full
            verifier against the intended digest after deployment. No signature
            collected before the commit can report the outcome of that
            observation.
          </Paragraph>
        </ArticleSection>
        <Paragraph>-f</Paragraph>
      </>
    ),
  })
}
