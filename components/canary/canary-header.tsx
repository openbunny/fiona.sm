import type { ReactElement } from "react"

import { StateCursor } from "@/components/canary/state-cursor"
import { PageTitle } from "@/components/page-title"
import { canary } from "@/lib/canary/canary"
import { loadAnchor } from "@/lib/pqc/anchor"
import { siteLastChangedAt } from "@/lib/site/commit-date"

export function CanaryHeader(): ReactElement {
  return (
    <PageTitle
      lastChangedAt={siteLastChangedAt()}
      title={
        <>
          Key canary
          <StateCursor signedOn={canary.signedOn} renewBy={canary.renewBy} />
        </>
      }
      lead={
        loadAnchor().policy.phase === "legacy"
          ? "A clearsigned statement, renewed on a fixed window and dated against a Monero block."
          : "A clearsigned statement, also signed with post-quantum keys, renewed on a fixed window and dated against a Monero block."
      }
    />
  )
}
