import type {
  IdentityRole,
  ParsedPolicy,
  Phase,
  TrustPolicy,
} from "@/lib/pqc/policy"
import { algorithmNames, policyPath } from "@/lib/pqc/policy"

export type PostQuantumSummary = {
  readonly state: string
  readonly note: string
  readonly policyHref: string | undefined
  readonly policySha256: string | undefined
}

export const trustAnchorRequirement =
  "obtain the full policy sha-256 through a channel whose binding to fiona you already trust independently of this site, such as direct confirmation over an authenticated contact channel you established earlier. a digest copied from an unverified email, this website, its repository or a keyserver does not establish that trust by itself."

export const trustAnchorDistribution =
  "an email signature, a profile on another service or this page can each carry the digest. carrying it distributes the digest; it authenticates the digest only if you have already authenticated the sender. another origin controlled by the same accounts adds nothing once those accounts are compromised, and a signature that rests only on the algorithm in question cannot vouch for that algorithm. a policy you pinned earlier still helps while the way you first authenticated it holds and every later epoch chains to it."

export const sameOriginLimit =
  "the digest this page shows comes from the same origin as the policy, the certificates and the signatures, so a match against that copy shows only that this site agrees with itself."

function algorithmName(id: number): string {
  const name = algorithmNames[id]
  if (name === undefined) {
    throw new Error(
      `the policy names openpgp algorithm ${String(id)}, which has no known name`
    )
  }
  return name.toLowerCase()
}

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
    .map(
      (identity) => `${algorithmName(identity.algorithm)} (${identity.role})`
    )
    .join(" and ")
  return {
    state: `${policy.phase} policy, epoch ${String(policy.epoch)}`,
    note: `the published signing policy requires a classical signature and ${algorithms} signatures on this statement. the policy, its keys and the signatures are all served by this site and prove nothing on their own: compare the policy sha-256 above with a copy whose link to fiona you have authenticated independently of this site before trusting any of them.`,
    policyHref: policyPath(policy.epoch),
    policySha256: sha256,
  }
}

export type SignatureForm = "clearsignature" | "detached"

type RoleSummary = {
  readonly role: IdentityRole
  readonly algorithm: number
  readonly algorithmName: string
  readonly fingerprint: string
  readonly certificate: string
}

type ArtifactSummary = {
  readonly path: string
  readonly signatures: ReadonlyArray<{
    readonly role: IdentityRole
    readonly form: SignatureForm
    readonly path: string | undefined
  }>
}

export type SecuritySummary = {
  readonly epoch: number
  readonly phase: Phase
  readonly issued: string
  readonly expires: string
  readonly policyHref: string
  readonly policySha256: string
  readonly roles: ReadonlyArray<RoleSummary>
  readonly artifacts: ReadonlyArray<ArtifactSummary>
}

export function securitySummary({
  policy,
  sha256,
}: ParsedPolicy): SecuritySummary {
  if (policy.phase === "legacy") {
    throw new Error(
      "a legacy policy has no post-quantum requirement to summarise"
    )
  }
  const roles = policy.identities.map((identity) => ({
    role: identity.role,
    algorithm: identity.algorithm,
    algorithmName: algorithmName(identity.algorithm),
    fingerprint: identity.fingerprint,
    certificate: identity.certificate,
  }))
  const artifacts = policy.artifacts.map((artifact) => ({
    path: artifact.path,
    signatures: artifact.signers.map((role) => {
      if (!roles.some((identity) => identity.role === role)) {
        throw new Error(
          `${artifact.path} names ${role}, which the policy does not define`
        )
      }
      const path = artifact.signatures[role]
      if (path === undefined && role !== "classical") {
        throw new Error(
          `${artifact.path} has no detached ${role} signature path`
        )
      }
      return {
        role,
        form:
          path === undefined
            ? ("clearsignature" as const)
            : ("detached" as const),
        path,
      }
    }),
  }))
  return {
    epoch: policy.epoch,
    phase: policy.phase,
    issued: policy.issued,
    expires: policy.expires,
    policyHref: policyPath(policy.epoch),
    policySha256: sha256,
    roles,
    artifacts,
  }
}
