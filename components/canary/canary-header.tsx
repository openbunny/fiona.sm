import type { ReactElement } from "react"

import { StateCursor } from "@/components/canary/state-cursor"
import { PageHead } from "@/components/page-head"
import { canary } from "@/lib/canary/canary"
import { renewalWindowDays } from "@/lib/canary/renewal-progress"
import { formatLongDate } from "@/lib/iso-date"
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
    <PageHead
      eyebrow={
        <time dateTime={lastChangedAt}>
          {`Site last changed ${formatLongDate(lastChangedAt.slice(0, 10))}`}
        </time>
      }
      title={
        <>
          Key canary
          <StateCursor signedOn={canary.signedOn} renewBy={canary.renewBy} />
        </>
      }
      lead={
        <>
          A statement{" "}
          <strong className="font-normal text-ink-deep">clearsigned</strong>{" "}
          with the {canary.algorithm} key below
          {hasPostQuantum ? (
            <>
              {" "}
              and, under the pinned {policy.phase} policy, also signed with a{" "}
              <strong className="font-normal text-ink-deep">composite</strong>{" "}
              {algorithmFor("composite")} and a{" "}
              <strong className="font-normal text-ink-deep">hash-based</strong>{" "}
              {algorithmFor("hash-based")} post-quantum key
            </>
          ) : null}
          , replaced before its{" "}
          <strong className="font-normal text-ink-deep">
            {renewalWindowDays(canary.signedOn, canary.renewBy)}-day window
          </strong>{" "}
          closes, and dated against a{" "}
          <strong className="font-normal text-ink-deep">Monero block</strong>{" "}
          that could not have been known before it was mined.{" "}
          {hasPostQuantum ? (
            <>
              <code>gpg</code> checks the classical signature only, which does
              not complete the policy; the post-quantum signatures also need{" "}
              <code>sqop</code> and <code>rsopv</code>. The commands are on this
              page.
            </>
          ) : (
            <>
              Verify it with <code>gpg</code>; the commands are on this page.
            </>
          )}
        </>
      }
    />
  )
}
