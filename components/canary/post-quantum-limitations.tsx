import type { ReactElement } from "react"

import type { TrustPolicy } from "@/lib/pqc/policy"
import { proseClass } from "@/components/prose"

export function postQuantumLimitations(
  policy: TrustPolicy
): ReadonlyArray<string> {
  const files = policy.artifacts
    .map((artifact) => artifact.path.split("/").at(-1) ?? artifact.path)
    .join(", ")
  return [
    "the policy, the certificates and the signatures all come from this site. they are independent of it only through a policy sha-256 you authenticated over a channel you already trust independently of this site.",
    "pqc verify --state saves your first observation. on later checks, --require-existing-state requires that history and the verifier checks for rollback. a newer statement may exist elsewhere.",
    "two verifiers check each post-quantum signature, but one implementation, sequoia on openssl, generated the post-quantum keys and made the signatures. diverse verification does not cover a defect in key generation.",
    `only the files the policy names are signed: ${files}. nothing signs this page or the rest of the website.`,
    "no witness, transparency log or third party records which policies and signatures were published.",
  ]
}

export function PostQuantumLimitations({
  policy,
}: {
  readonly policy: TrustPolicy
}): ReactElement {
  return (
    <ul
      className={`flex list-disc flex-col gap-2 pl-5 ${proseClass} marker:text-muted`}
    >
      {postQuantumLimitations(policy).map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  )
}
