import type { ReactElement } from "react"

import { StateCursor } from "@/components/canary/state-cursor"
import { PageHead } from "@/components/page-head"
import { canary } from "@/lib/canary/canary"
import { formatShortDate } from "@/lib/iso-date"
import { loadAnchor } from "@/lib/pqc/anchor"
import { siteLastChangedAt } from "@/lib/site/commit-date"

export function CanaryHeader(): ReactElement {
  const lastChangedAt = siteLastChangedAt()
  const { policy } = loadAnchor()

  return (
    <PageHead
      eyebrow={
        <time dateTime={lastChangedAt}>
          {`Site last changed ${formatShortDate(lastChangedAt.slice(0, 10))}`}
        </time>
      }
      title={
        <>
          Key canary
          <StateCursor signedOn={canary.signedOn} renewBy={canary.renewBy} />
        </>
      }
      lead={
        policy.phase === "legacy"
          ? "A clearsigned statement, renewed on a fixed window and dated against a Monero block."
          : "A clearsigned statement, also signed with post-quantum keys, renewed on a fixed window and dated against a Monero block."
      }
    />
  )
}
