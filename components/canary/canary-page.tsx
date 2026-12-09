import type { ReactElement } from "react"

import { ArmorBlock } from "@/components/canary/armor-block"
import { CanaryFacts } from "@/components/canary/canary-facts"
import { CanaryHeader } from "@/components/canary/canary-header"
import { CanaryIntro } from "@/components/canary/canary-intro"
import { CanaryHistory } from "@/components/canary/canary-history"
import { CanaryStatus } from "@/components/canary/canary-status"
import { CustodyScope } from "@/components/canary/custody-scope"
import { Fingerprint } from "@/components/canary/fingerprint"
import { PostQuantumSection } from "@/components/canary/post-quantum-section"
import { ProofOfDateChain } from "@/components/canary/proof-of-date-chain"
import { RenewalWindow } from "@/components/canary/renewal-window"
import { SignatureRequirements } from "@/components/canary/signature-requirements"
import { TrustSummary } from "@/components/canary/trust-summary"
import { CommandBlock } from "@/components/command-block"
import { PageShell } from "@openbunny/react"
import { SiteFooter } from "@/components/site-footer"
import { canary } from "@/lib/canary/canary"
import { listCanaryArchives } from "@/lib/canary/canary-history"
import { loadAnchor } from "@/lib/pqc/anchor"
import { proofOfDateSteps } from "@/lib/canary/proof-of-date"
import { verifyNote, verifySteps } from "@/lib/canary/verify-commands"
import { isRelativeAssetPath } from "@/lib/site/site"
import { proseClass } from "@/components/prose"

const STATEMENT_TITLE = "statement"
const PUBLIC_KEY_TITLE = "public key"
const CLASSICAL_KEY_TITLE = "classical public key"
const VERIFY_TITLE = "verify"
const POST_QUANTUM_TITLE = "post-quantum"
const PROOF_OF_DATE_TITLE = "proof of date"
const STATUS_HEADING = "canary status"
const ABOUT_HEADING = "about this canary"

function CanaryStatusSection(): ReactElement {
  return (
    <section>
      <h2 className="sr-only">{STATUS_HEADING}</h2>
      <CanaryStatus
        signedOn={canary.signedOn}
        renewBy={canary.renewBy}
        fingerprint={<Fingerprint />}
      />
    </section>
  )
}

function ClassicalOnlyLead(): ReactElement {
  return (
    <p className={proseClass}>
      these commands check the classical signature only. that is one of the
      three signatures the signing policy requires, so passing them does not
      complete the policy; the post-quantum section checks the rest.
    </p>
  )
}

function outline(
  hasPostQuantum: boolean,
  hasHistory: boolean
): ReadonlyArray<string> {
  return [
    "statement",
    "public-key",
    "verify",
    ...(hasPostQuantum ? ["post-quantum"] : []),
    "proof-of-date",
    ...(hasHistory ? ["history"] : []),
  ]
}

export function CanaryPage(): ReactElement {
  const archives = listCanaryArchives().filter((archive) =>
    isRelativeAssetPath(archive.href)
  )
  const hasHistory = archives.length > 0
  const anchor = loadAnchor()
  const { policy } = anchor
  const hasPostQuantum = policy.phase !== "legacy"
  const ids = outline(hasPostQuantum, hasHistory)
  const number = (id: string): string => String(ids.indexOf(id) + 1)

  return (
    <PageShell>
      <CanaryHeader />
      <main id="main" className="mt-10">
        <CanaryStatusSection />
        <section>
          <h2 className="sr-only">{ABOUT_HEADING}</h2>
          <CanaryFacts signedAt={canary.signedAt} renewBy={canary.renewBy} />
          <RenewalWindow signedOn={canary.signedOn} renewBy={canary.renewBy} />
          <CanaryIntro />
          {hasPostQuantum ? (
            <>
              <SignatureRequirements
                policy={anchor}
                statementHref={canary.statementHref}
              />
              <CustodyScope parsed={anchor} />
              <TrustSummary parsed={anchor} email={canary.email} />
            </>
          ) : null}
        </section>
        <ArmorBlock
          id="statement"
          number={number("statement")}
          title={STATEMENT_TITLE}
          armor="clearsigned"
          text={canary.signedStatement}
          downloadHref={canary.statementHref}
        />
        <ArmorBlock
          id="public-key"
          number={number("public-key")}
          title={hasPostQuantum ? CLASSICAL_KEY_TITLE : PUBLIC_KEY_TITLE}
          armor="public-key"
          text={canary.publicKey}
          downloadHref={canary.publicKeyHref}
        />
        <CommandBlock
          id="verify"
          number={number("verify")}
          title={VERIFY_TITLE}
          steps={verifySteps(canary.siteOrigin, canary.fingerprint)}
          note={verifyNote}
          lead={hasPostQuantum ? <ClassicalOnlyLead /> : undefined}
          copyAll
        />
        {hasPostQuantum ? (
          <PostQuantumSection
            number={number("post-quantum")}
            title={POST_QUANTUM_TITLE}
            policy={policy}
          />
        ) : null}
        <CommandBlock
          id="proof-of-date"
          number={number("proof-of-date")}
          title={PROOF_OF_DATE_TITLE}
          steps={proofOfDateSteps(canary.moneroBlockHeight)}
          lead={
            <ProofOfDateChain
              blockHeight={canary.moneroBlockHeight}
              blockHash={canary.moneroBlockHash}
              signedAt={canary.signedAt}
            />
          }
        />
        {hasHistory ? (
          <CanaryHistory number={number("history")} archives={archives} />
        ) : null}
      </main>
      <SiteFooter />
    </PageShell>
  )
}
