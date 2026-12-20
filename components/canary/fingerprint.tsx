import type { ReactElement } from "react"

import { roleHeading } from "@/components/canary/role-heading"
import { canary } from "@/lib/canary/canary"
import { fingerprintRows, fingerprintSpoken } from "@/lib/canary/fingerprint"
import { loadAnchor } from "@/lib/pqc/anchor"
import { type SigningKey, signingKeys } from "@/lib/pqc/signing-keys"

function FingerprintLine({
  fingerprint,
}: {
  readonly fingerprint: string
}): ReactElement {
  const rows = fingerprintRows(fingerprint)

  return (
    <p
      tabIndex={0}
      className="min-w-0 overflow-x-auto text-center font-mono text-[clamp(0.8125rem,3.6vw,1.125rem)] leading-[1.85]"
    >
      <span className="sr-only">
        {`OpenPGP fingerprint, ${fingerprintSpoken(fingerprint)}`}
      </span>
      <span aria-hidden="true" className="block">
        <span className="whitespace-nowrap">{rows.top}</span>{" "}
        <span className="whitespace-nowrap">{rows.bottom}</span>
      </span>
    </p>
  )
}

function certificateLink(key: SigningKey): ReactElement {
  const className = "link inline-flex min-h-6 items-center"
  if (key.role === "classical") {
    return (
      <a href={canary.publicKeyHref} className={className}>
        {canary.publicKeyHref.slice(1)}
      </a>
    )
  }
  return (
    <a href={key.certificate} className={className}>
      Certificate <span className="sr-only">of the {key.role} key</span>
    </a>
  )
}

export function Fingerprint(): ReactElement {
  const keys = signingKeys(loadAnchor().policy)

  return (
    <div className="flex flex-col gap-5">
      {keys.map((key) => (
        <div key={key.role} className="flex flex-col items-center gap-1">
          <p className="text-center font-mono text-[0.9375rem] text-ink-mid">
            {roleHeading[key.role]} · {key.algorithmName} ·{" "}
            {certificateLink(key)}
          </p>
          <FingerprintLine fingerprint={key.fingerprint} />
        </div>
      ))}
    </div>
  )
}
