import type { TrustPolicy } from "@/lib/pqc/policy"
import { algorithmNames, policyPath } from "@/lib/pqc/policy"

export type PostQuantumSummary = {
  readonly state: string
  readonly note: string
  readonly policyHref: string | undefined
  readonly policySha256: string | undefined
}

const lower = (id: number) =>
  (algorithmNames[id] ?? `algorithm ${id}`).toLowerCase()

export function postQuantumSummary(
  policy: TrustPolicy,
  sha256: string
): PostQuantumSummary {
  if (policy.phase === "legacy") {
    return {
      state: "not activated",
      note: "this statement carries one classical ed25519 signature and nothing else. post-quantum signatures (rfc 9980: ml-dsa-87+ed448 and slh-dsa-shake-256s) are planned, but no post-quantum key exists yet, so nothing on this page is post-quantum authenticated.",
      policyHref: undefined,
      policySha256: undefined,
    }
  }
  const algorithms = policy.identities
    .filter((identity) => identity.role !== "classical")
    .map((identity) => `${lower(identity.algorithm)} (${identity.role})`)
    .join(" and ")
  return {
    state: `${policy.phase} policy, epoch ${policy.epoch}`,
    note: `the published signing policy requires a classical signature and ${algorithms} signatures on this statement. the policy, its keys and the signatures are all served by this site and prove nothing on their own: compare the policy sha-256 above with the one fiona publishes outside this site, in the signature of every email from mail@fiona.sm, before trusting any of them.`,
    policyHref: policyPath(policy.epoch),
    policySha256: sha256,
  }
}
