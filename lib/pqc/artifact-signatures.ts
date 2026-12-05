import type { CommandStep } from "@openbunny/react"

import { httpsOriginBase } from "@/lib/canary/verify-commands"
import type { IdentityRole, TrustPolicy } from "@/lib/pqc/policy"
import { algorithmNames } from "@/lib/pqc/policy"

export type PostQuantumSigner = {
  readonly role: Exclude<IdentityRole, "classical">
  readonly algorithm: string
  readonly fingerprint: string
  readonly certificate: string
  readonly certificateSha256: string
  readonly signature: string
}

export function postQuantumSigners(
  policy: TrustPolicy,
  artifactPath: string
): ReadonlyArray<PostQuantumSigner> {
  const artifact = policy.artifacts.find((a) => a.path === artifactPath)
  if (artifact === undefined) {
    throw new Error(
      `policy epoch ${policy.epoch} lists no artifact ${artifactPath}`
    )
  }
  return artifact.signers.flatMap((role) => {
    if (role === "classical") return []
    const identity = policy.identities.find((i) => i.role === role)
    const signature = artifact.signatures[role]
    if (
      identity === undefined ||
      identity.certificateSha256 === null ||
      signature === undefined
    ) {
      throw new Error(
        `policy epoch ${policy.epoch} names ${role} on ${artifactPath} without its identity, certificate pin or signature path`
      )
    }
    return [
      {
        role,
        algorithm: (
          algorithmNames[identity.algorithm] ??
          `algorithm ${identity.algorithm}`
        ).toLowerCase(),
        fingerprint: identity.fingerprint,
        certificate: identity.certificate,
        certificateSha256: identity.certificateSha256,
        signature,
      },
    ]
  })
}

export function postQuantumVerifySteps(
  origin: string,
  classicalFingerprint: string,
  artifactPath: string,
  signers: ReadonlyArray<PostQuantumSigner>
): ReadonlyArray<CommandStep> {
  const base = httpsOriginBase(origin, classicalFingerprint)
  const artifact = artifactPath.slice(artifactPath.lastIndexOf("/") + 1)
  return signers.flatMap(
    ({
      role,
      algorithm,
      fingerprint,
      certificate,
      certificateSha256,
      signature,
    }) => [
      {
        command: `curl -fsS -o ${role}.sig ${base}${signature}`,
        comment: `fetch the ${algorithm} signature over ${artifact}.`,
      },
      {
        command: `curl -fsS -o ${role}.asc ${base}${certificate}`,
        comment: `fetch the ${algorithm} certificate.`,
      },
      {
        command: `echo "${certificateSha256}  ${role}.asc" | shasum -a 256 -c`,
        comment: `check the certificate against the sha-256 the policy pins. the line to look for is ${role}.asc: OK.`,
      },
      {
        command: `sqop verify ${role}.sig ${role}.asc < ${artifact}`,
        comment: `verify with sequoia-sop. the one line it prints must carry ${fingerprint} and mode:binary; sqop prints the fingerprint in capitals.`,
      },
      {
        command: `rsopv verify ${role}.sig ${role}.asc < ${artifact}`,
        comment: `verify again with rpgpie-sop, an independent implementation. it must print the same fingerprint and mode:binary.`,
      },
    ]
  )
}
