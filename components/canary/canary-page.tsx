import type { ReactElement } from "react"

import { sectionNumbers } from "@/components/band-section"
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
import { proseClass, wideColumnClass } from "@/components/prose"
import { SiteFrame } from "@/components/site-frame"
import { canary } from "@/lib/canary/canary"
import { listCanaryArchives } from "@/lib/canary/canary-history"
import { proofOfDateSteps } from "@/lib/canary/proof-of-date"
import { verifyNote, verifySteps } from "@/lib/canary/verify-commands"
import { loadAnchor } from "@/lib/pqc/anchor"
import { isRelativeAssetPath } from "@/lib/site/site"

function CanaryStatusSection(): ReactElement {
  return (
    <section>
      <h2 className="sr-only">Canary status</h2>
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
      These commands check the classical signature only. That is one of the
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
  const number = sectionNumbers(outline(hasPostQuantum, hasHistory))

  return (
    <SiteFrame route="/canary">
      <CanaryHeader />
      <div className={`${wideColumnClass} flex flex-col px-6 pb-[7vh] sm:px-8`}>
        <CanaryStatusSection />
        <section>
          <h2 className="sr-only">About this canary</h2>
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
      </div>
      <ArmorBlock
        id="statement"
        number={number("statement")}
        title="Statement"
        armor="clearsigned"
        text={canary.signedStatement}
        downloadHref={canary.statementHref}
      />
      <ArmorBlock
        id="public-key"
        number={number("public-key")}
        title={hasPostQuantum ? "Classical public key" : "Public key"}
        armor="public-key"
        text={canary.publicKey}
        downloadHref={canary.publicKeyHref}
      />
      <CommandBlock
        wide
        id="verify"
        number={number("verify")}
        title="Verify"
        steps={verifySteps(canary.siteOrigin, canary.fingerprint)}
        note={verifyNote}
        lead={hasPostQuantum ? <ClassicalOnlyLead /> : undefined}
      />
      {hasPostQuantum ? (
        <PostQuantumSection
          number={number("post-quantum")}
          title="Post-quantum"
          policy={policy}
        />
      ) : null}
      <CommandBlock
        wide
        id="proof-of-date"
        number={number("proof-of-date")}
        title="Proof of date"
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
    </SiteFrame>
  )
}
