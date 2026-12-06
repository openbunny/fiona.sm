import type { IdentityRole, TrustPolicy } from "@/lib/pqc/policy"
import { algorithmNames } from "@/lib/pqc/policy"

export type SigningKey = {
  readonly role: IdentityRole
  readonly algorithm: number
  readonly algorithmName: string
  readonly fingerprint: string
  readonly certificate: string
}

export function algorithmLabel(algorithm: number): string {
  return (
    algorithmNames[algorithm] ?? `algorithm ${String(algorithm)}`
  ).toLowerCase()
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
