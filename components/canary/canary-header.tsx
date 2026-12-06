import type { ReactElement } from "react"

import { StateCursor } from "@/components/canary/state-cursor"
import { Plate } from "@openbunny/react"
import { SiteBar } from "@/components/site-bar"
import { canary } from "@/lib/canary/canary"
import { formatLongDate } from "@/lib/iso-date"
import { CANARY_PLATE } from "@/lib/images/plates"
import { loadAnchor } from "@/lib/pqc/anchor"
import type { IdentityRole } from "@/lib/pqc/policy"
import { signingKeys } from "@/lib/pqc/signing-keys"
import { siteLastChangedAt } from "@/lib/site/commit-date"

export function CanaryHeader(): ReactElement {
  const lastChangedAt = siteLastChangedAt()
  const { policy } = loadAnchor()
  const hasPostQuantum = policy.phase !== "legacy"
  const keys = signingKeys(policy)
  const algorithmFor = (role: IdentityRole): string =>
    keys.find((key) => key.role === role)?.algorithmName ?? role

  return (
    <>
      <SiteBar route="/canary" />
      <header className="mt-6">
        <div className="flex flex-wrap items-end justify-between gap-x-4 border-b border-line">
          <Plate asset={CANARY_PLATE} className="w-[250px] shrink-0" />
          <time
            dateTime={lastChangedAt}
            className="mb-1 font-mono text-[0.75rem] text-muted"
          >
            {`site last changed ${formatLongDate(lastChangedAt.slice(0, 10))}`}
          </time>
        </div>
        <div className="flex flex-col items-start gap-3 pt-6 pb-2">
          <h1 className="font-display text-[clamp(2rem,9vw,3.25rem)] leading-[1.05]">
            key canary
            <StateCursor signedOn={canary.signedOn} renewBy={canary.renewBy} />
          </h1>
          <p className="max-w-[58ch] font-display text-[0.95rem] leading-[1.7] text-pretty text-muted">
            a statement <strong className="text-foreground">clearsigned</strong>{" "}
            with the {canary.algorithm.toLowerCase()} key below
            {hasPostQuantum ? (
              <>
                {" "}
                and, under the pinned {policy.phase} policy, also signed with a{" "}
                <strong className="text-foreground">composite</strong>{" "}
                {algorithmFor("composite")} and a{" "}
                <strong className="text-foreground">hash-based</strong>{" "}
                {algorithmFor("hash-based")} post-quantum key
              </>
            ) : null}
            , replaced on a{" "}
            <strong className="text-foreground">30-day schedule</strong>, and
            dated against a{" "}
            <strong className="text-foreground">monero block</strong> that could
            not have been known before it was mined.{" "}
            {hasPostQuantum ? (
              <>
                <code className="font-mono text-[0.85em]">gpg</code> checks the
                classical signature only, which does not complete the policy;
                the post-quantum signatures also need{" "}
                <code className="font-mono text-[0.85em]">sqop</code> and{" "}
                <code className="font-mono text-[0.85em]">rsopv</code>. the
                commands are on this page.
              </>
            ) : (
              <>
                verify it with{" "}
                <code className="font-mono text-[0.85em]">gpg</code>; the
                commands are on this page.
              </>
            )}
          </p>
        </div>
      </header>
    </>
  )
}
