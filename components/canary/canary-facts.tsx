import type { ReactElement } from "react"

import { canary } from "@/lib/canary/canary"
import { formatLongDate, formatLongDateTime } from "@/lib/iso-date"
import { loadAnchor } from "@/lib/pqc/anchor"
import { postQuantumSummary } from "@/lib/pqc/summary"

export function CanaryFacts({
  signedAt,
  renewBy,
}: {
  readonly signedAt: string
  readonly renewBy: string
}): ReactElement {
  const anchor = loadAnchor()
  const summary = postQuantumSummary(anchor.policy, anchor.sha256)
  return (
    <dl className="mt-10 grid grid-cols-[auto_minmax(0,1fr)] gap-x-8 gap-y-3">
      <Fact
        label="signed"
        value={formatLongDateTime(signedAt)}
        datetime={signedAt}
      />
      <Fact
        label="renew by"
        value={formatLongDate(renewBy)}
        datetime={renewBy}
      />
      <Fact label="key type" value={canary.algorithm} />
      <Fact label="post-quantum" value={summary.state} />
      {summary.policyHref === undefined ||
      summary.policySha256 === undefined ? null : (
        <>
          <Fact
            label="policy"
            value={summary.policyHref}
            href={summary.policyHref}
          />
          <Fact label="policy sha-256" value={summary.policySha256} />
        </>
      )}
    </dl>
  )
}

function Fact({
  label,
  value,
  datetime,
  href,
}: {
  readonly label: string
  readonly value: string
  readonly datetime?: string
  readonly href?: string
}): ReactElement {
  let content: ReactElement | string = value
  if (datetime) content = <time dateTime={datetime}>{value}</time>
  else if (href)
    content = (
      <a href={href} className="link">
        {value}
      </a>
    )
  return (
    <>
      <dt className="font-mono text-[0.72rem] text-muted">{label}</dt>
      <dd className="font-mono text-[0.8rem] [overflow-wrap:anywhere]">
        {content}
      </dd>
    </>
  )
}
