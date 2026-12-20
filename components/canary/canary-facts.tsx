import type { ReactElement, ReactNode } from "react"

import { roleHeading } from "@/components/canary/role-heading"
import { CopyButton } from "@/components/copy-button"
import { targetLinkClass } from "@/components/prose"
import { formatShortDate, formatShortDateTime } from "@/lib/iso-date"
import { loadAnchor } from "@/lib/pqc/anchor"
import type { ParsedPolicy } from "@/lib/pqc/policy"
import { signingKeys } from "@/lib/pqc/signing-keys"
import { postQuantumSummary, securitySummary } from "@/lib/pqc/summary"

function Fact({
  label,
  children,
}: {
  readonly label: string
  readonly children: ReactNode
}): ReactElement {
  return (
    <>
      <dt className="label leading-[1.6]">{label}</dt>
      <dd className="min-w-0 font-mono text-[0.9375rem]">{children}</dd>
    </>
  )
}

function Instant({ value }: { readonly value: string }): ReactElement {
  return <time dateTime={value}>{formatShortDate(value.slice(0, 10))}</time>
}

function PolicyFacts({
  anchor,
}: {
  readonly anchor: ParsedPolicy
}): ReactElement {
  const summary = securitySummary(anchor)
  return (
    <>
      <Fact label="Trust policy">
        Epoch {String(summary.epoch)}, {summary.phase} phase, valid{" "}
        <Instant value={summary.issued} /> to{" "}
        <Instant value={summary.expires} />
      </Fact>
      <Fact label="Policy file">
        <a href={summary.policyHref} className={targetLinkClass}>
          {summary.policyHref}
        </a>
      </Fact>
      <Fact label="Policy SHA-256">
        <span className="flex flex-wrap items-baseline gap-x-3">
          <span>{summary.policySha256}</span>
          <CopyButton
            text={summary.policySha256}
            label="Copy policy SHA-256"
            failureHint="Select the digest and copy it by hand."
          />
        </span>
      </Fact>
      <Fact label="Signed files">
        <ul className="flex flex-col">
          {summary.artifacts.map((artifact) => (
            <li key={artifact.path}>
              <a href={artifact.path} className={targetLinkClass}>
                {artifact.path}
              </a>
            </li>
          ))}
        </ul>
      </Fact>
    </>
  )
}

function LegacyFacts({
  anchor: { policy, sha256 },
}: {
  readonly anchor: ParsedPolicy
}): ReactElement {
  return (
    <>
      {signingKeys(policy).map((key) => (
        <Fact key={key.role} label={`${roleHeading[key.role]} key`}>
          {`${key.algorithmName}, OpenPGP algorithm ${String(key.algorithm)}`}
        </Fact>
      ))}
      <Fact label="Post-quantum">
        {postQuantumSummary(policy, sha256).state}
      </Fact>
    </>
  )
}

export function CanaryFacts({
  signedAt,
  renewBy,
}: {
  readonly signedAt: string
  readonly renewBy: string
}): ReactElement {
  const anchor = loadAnchor()
  return (
    <dl className="mt-10 grid grid-cols-[auto_minmax(0,1fr)] gap-x-8 gap-y-3">
      <Fact label="Signed">
        <time dateTime={signedAt}>{formatShortDateTime(signedAt)}</time>
      </Fact>
      <Fact label="Renew by">
        <time dateTime={renewBy}>{formatShortDate(renewBy)}</time>
      </Fact>
      {anchor.policy.phase === "legacy" ? (
        <LegacyFacts anchor={anchor} />
      ) : (
        <PolicyFacts anchor={anchor} />
      )}
    </dl>
  )
}
