import type { ReactElement } from "react"

import { proseClass } from "@/components/prose"
import type { TrustPolicy } from "@/lib/pqc/policy"

export function postQuantumLimitations(
  policy: TrustPolicy
): ReadonlyArray<string> {
  const files = policy.artifacts
    .map((artifact) => artifact.path.split("/").at(-1) ?? artifact.path)
    .join(", ")
  return [
    "The policy, the certificates and the signatures all come from this site. They are independent of it only through a policy SHA-256 you authenticated over a channel you already trust independently of this site.",
    "pqc verify --state saves your first observation. On later checks, --require-existing-state requires that history and the verifier checks for rollback. A newer statement may exist elsewhere.",
    "Two verifiers check each post-quantum signature, but one implementation, Sequoia on OpenSSL, generated the post-quantum keys and made the signatures. Diverse verification does not cover a defect in key generation.",
    `Only the files the policy names are signed: ${files}. Nothing signs this page or the rest of the website.`,
    "No witness, transparency log or third party records which policies and signatures were published.",
  ]
}

export function PostQuantumLimitations({
  policy,
}: {
  readonly policy: TrustPolicy
}): ReactElement {
  return (
    <ul
      className={`flex list-disc flex-col gap-2 pl-5 ${proseClass} marker:text-ink-mid`}
    >
      {postQuantumLimitations(policy).map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  )
}
