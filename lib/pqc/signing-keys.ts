import type { IdentityRole, TrustPolicy } from "@/lib/pqc/policy"
import { algorithmLabel } from "@/lib/pqc/policy"

export type SigningKey = {
  readonly role: IdentityRole
  readonly algorithm: number
  readonly algorithmName: string
  readonly fingerprint: string
  readonly certificate: string
}

export function signingKeys(policy: TrustPolicy): ReadonlyArray<SigningKey> {
  return policy.identities.map((identity) => ({
    role: identity.role,
    algorithm: identity.algorithm,
    algorithmName: algorithmLabel(identity.algorithm),
    fingerprint: identity.fingerprint,
    certificate: identity.certificate,
  }))
}
