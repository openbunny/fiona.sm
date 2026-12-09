import { createHash } from "node:crypto"

import canonicalize from "canonicalize"
import { z } from "zod"

const policyType = "fiona.sm/crypto-policy"
const policyOrigin = "https://fiona.sm"
export const maxPolicyBytes = 64 * 1024
const maxPolicyDays = 400

const phases = ["legacy", "dual", "pq"] as const
export type Phase = (typeof phases)[number]

export const identityRoles = ["classical", "composite", "hash-based"] as const
export type IdentityRole = (typeof identityRoles)[number]

const allowedAlgorithms: Record<IdentityRole, readonly number[]> = {
  classical: [22, 27],
  composite: [30, 31],
  "hash-based": [32, 34],
}

export const algorithmNames: Record<number, string> = {
  19: "ECDSA",
  22: "EdDSALegacy (Ed25519)",
  27: "Ed25519",
  30: "ML-DSA-65+Ed25519",
  31: "ML-DSA-87+Ed448",
  32: "SLH-DSA-SHAKE-128s",
  34: "SLH-DSA-SHAKE-256s",
}

export function algorithmLabel(id: number): string {
  const name = algorithmNames[id]
  if (name === undefined) {
    throw new Error(
      `the policy names openpgp algorithm ${String(id)}, which has no known name`
    )
  }
  return name.toLowerCase()
}

const requiredSigners: Record<Phase, readonly IdentityRole[]> = {
  legacy: ["classical"],
  dual: ["classical", "composite", "hash-based"],
  pq: ["composite", "hash-based"],
}

const phasePolicySigners: Record<Phase, readonly IdentityRole[]> = {
  legacy: ["classical"],
  dual: ["classical", "composite", "hash-based"],
  pq: ["classical", "composite", "hash-based"],
}

export const hex64 = z.string().regex(/^[0-9a-f]{64}$/u)
const fingerprint = z.string().regex(/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/u)
const instant = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/u)
  .refine(
    (value) =>
      !Number.isNaN(Date.parse(value)) &&
      new Date(value).toISOString() === value.replace("Z", ".000Z"),
    "invalid instant"
  )
const sitePath = z
  .string()
  .max(200)
  .regex(/^\/[\w./-]+$/u)
  .refine(
    (value) =>
      !value.includes("//") &&
      value.split("/").every((segment) => segment !== "." && segment !== ".."),
    "path must be normalised"
  )
const role = z.enum(identityRoles)

const classicalProfile = z.strictObject({
  curve: z.enum(["nist-p521", "nist-p384"]),
  keyVersion: z.union([z.literal(4), z.literal(6)]),
  signingKeys: z.array(fingerprint).min(1).max(2),
})
export type ClassicalProfile = z.infer<typeof classicalProfile>

const mailCertificate = z.strictObject({
  fingerprint,
  encryptionKey: fingerprint,
  algorithm: z.literal(18),
  certificate: sitePath,
  certificateSha256: hex64,
})
export type MailCertificate = z.infer<typeof mailCertificate>

const identitySchema = z.strictObject({
  role,
  fingerprint,
  algorithm: z.number().int(),
  classicalProfile: classicalProfile.optional(),
  certificate: sitePath,
  certificateSha256: hex64.nullable(),
})

const artifactSchema = z.strictObject({
  path: sitePath,
  signers: z.array(role).min(1),
  signatures: z.partialRecord(role, sitePath),
})

const policySchema = z
  .strictObject({
    type: z.literal(policyType),
    version: z.union([z.literal(1), z.literal(2)]),
    correspondence: mailCertificate.optional(),
    origin: z.literal(policyOrigin),
    epoch: z.number().int().min(0).max(1_000_000),
    phase: z.enum(phases),
    predecessor: z
      .strictObject({ epoch: z.number().int().min(0), sha256: hex64 })
      .nullable(),
    issued: instant,
    expires: instant,
    identities: z.array(identitySchema).min(1),
    artifacts: z.array(artifactSchema).min(1),
    policySigners: z.array(role).min(1),
  })
  .superRefine((policy, context) => {
    const issue = (message: string) =>
      context.addIssue({ code: "custom", message })
    if (policy.version === 2) {
      if (policy.phase !== "dual" || !policy.correspondence)
        issue(
          "version 2 requires dual phase and a pinned correspondence certificate"
        )
      const mail = policy.correspondence
      if (
        mail &&
        mail.certificate !==
          certificatePath(mail.fingerprint, mail.certificateSha256)
      )
        issue(
          "correspondence certificate path must name its primary fingerprint and digest"
        )
    } else if (policy.correspondence) {
      issue("version 1 does not define a correspondence certificate")
    }
    const roles = policy.identities.map((identity) => identity.role)
    if (new Set(roles).size !== roles.length) issue("duplicate identity role")
    const prints = policy.identities.map((identity) => identity.fingerprint)
    if (new Set(prints).size !== prints.length) {
      issue("duplicate identity fingerprint")
    }
    for (const identity of policy.identities) {
      const profile = identity.classicalProfile
      const explicit = policy.version === 2 && identity.role === "classical"
      if (explicit !== Boolean(profile))
        issue(
          "a classical profile is required only on a version 2 classical identity"
        )
      if (explicit && profile) {
        const length = profile.keyVersion === 4 ? 40 : 64
        if (
          identity.algorithm !== 19 ||
          identity.fingerprint.length !== length ||
          new Set(profile.signingKeys).size !== profile.signingKeys.length ||
          profile.signingKeys.some(
            (key) => key.length !== length || key === identity.fingerprint
          )
        ) {
          issue("invalid classical profile, primary or signing subkey")
        }
      } else if (
        !allowedAlgorithms[identity.role].includes(identity.algorithm)
      ) {
        issue(
          `algorithm ${identity.algorithm} not allowed for ${identity.role}`
        )
      }
      const v6 = identity.fingerprint.length === 64
      if (!explicit && (identity.role === "classical") === v6) {
        issue(`${identity.role} identity has the wrong key version`)
      }
      if (
        identity.certificateSha256 === null &&
        (identity.role !== "classical" || policy.phase !== "legacy")
      ) {
        issue(`${identity.role} identity certificate pin is missing`)
      }
      if (
        identity.certificateSha256 !== null &&
        identity.certificate !==
          certificatePath(identity.fingerprint, identity.certificateSha256)
      ) {
        issue(
          `${identity.role} identity certificate path must name its primary fingerprint and digest`
        )
      }
    }
    const paths = policy.artifacts.map((artifact) => artifact.path)
    if (new Set(paths).size !== paths.length) issue("duplicate artifact path")
    for (const artifact of policy.artifacts) {
      if (new Set(artifact.signers).size !== artifact.signers.length) {
        issue(`${artifact.path} lists a signer twice`)
      }
      for (const signer of artifact.signers) {
        if (!roles.includes(signer)) {
          issue(`${artifact.path} names unknown signer ${signer}`)
        }
        if (signer !== "classical" && !artifact.signatures[signer]) {
          issue(`${artifact.path} has no signature path for ${signer}`)
        }
        const identity = policy.identities.find((i) => i.role === signer)
        const path = artifact.signatures[signer]
        if (
          identity &&
          path !== undefined &&
          path !== artifactSignaturePath(artifact.path, identity.fingerprint)
        ) {
          issue(
            `${artifact.path} signature path for ${signer} must name its fingerprint`
          )
        }
      }
      for (const signer of Object.keys(artifact.signatures)) {
        if (!artifact.signers.includes(signer as IdentityRole)) {
          issue(
            `${artifact.path} has a signature path for non-signer ${signer}`
          )
        }
      }
      if (policy.version === 2 && artifact.signatures.classical)
        issue("classical signature must be the artifact's clearsignature")
      for (const required of requiredSigners[policy.phase]) {
        if (!artifact.signers.includes(required)) {
          issue(
            `${policy.phase} phase requires ${required} on ${artifact.path}`
          )
        }
      }
    }
    for (const signer of policy.policySigners) {
      if (!roles.includes(signer)) issue(`unknown policy signer ${signer}`)
    }
    for (const required of phasePolicySigners[policy.phase]) {
      if (!policy.policySigners.includes(required)) {
        issue(`${policy.phase} phase requires ${required} to sign the policy`)
      }
    }
    if (policy.phase === "legacy" && roles.some((r) => r !== "classical")) {
      issue("legacy phase admits only the classical identity")
    }
    if ((policy.epoch === 0) !== (policy.predecessor === null)) {
      issue("only epoch 0 has no predecessor")
    }
    if (policy.predecessor && policy.predecessor.epoch !== policy.epoch - 1) {
      issue("predecessor must be the previous epoch")
    }
    const span = Date.parse(policy.expires) - Date.parse(policy.issued)
    if (span <= 0 || span > maxPolicyDays * 86_400_000) {
      issue(`validity must be positive and at most ${maxPolicyDays} days`)
    }
  })

export type TrustPolicy = z.infer<typeof policySchema>
export type PolicyIdentity = TrustPolicy["identities"][number]

export type ParsedPolicy = {
  readonly policy: TrustPolicy
  readonly sha256: string
  readonly bytes: Uint8Array
}

export class PolicyFormatError extends Error {
  override name = "PolicyFormatError"
}

export function sha256Hex(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex")
}

export function serializePolicy(policy: TrustPolicy): string {
  const canonical = canonicalize(policy)
  if (canonical === undefined) throw new PolicyFormatError("unserializable")
  return `${canonical}\n`
}

export function parsePolicy(bytes: Uint8Array): ParsedPolicy {
  if (bytes.byteLength > maxPolicyBytes) {
    throw new PolicyFormatError(`policy exceeds ${maxPolicyBytes} bytes`)
  }
  let text: string
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes)
  } catch {
    throw new PolicyFormatError("policy is not valid UTF-8")
  }
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    throw new PolicyFormatError("policy is not JSON")
  }
  const result = policySchema.safeParse(json)
  if (!result.success) {
    throw new PolicyFormatError(
      result.error.issues.map((issue) => issue.message).join("; ")
    )
  }
  if (Buffer.compare(Buffer.from(serializePolicy(result.data)), bytes) !== 0) {
    throw new PolicyFormatError("policy bytes are not in canonical form")
  }
  return { policy: result.data, sha256: sha256Hex(bytes), bytes }
}

export const phaseRank: Record<Phase, number> = { legacy: 0, dual: 1, pq: 2 }

export function policySignaturePath(epoch: number, fingerprint: string) {
  return `/crypto/policy/${epoch}.json.${fingerprint}.sig`
}

export function artifactSignaturePath(artifact: string, fingerprint: string) {
  return `/crypto/signatures${artifact}.${fingerprint}.sig`
}

export function certificatePath(fingerprint: string, sha256: string) {
  return `/crypto/keys/${fingerprint}/${sha256}.asc`
}

export function policyPath(epoch: number) {
  return `/crypto/policy/${epoch}.json`
}

export function succeeds(next: ParsedPolicy, previous: ParsedPolicy): boolean {
  return (
    next.policy.predecessor?.epoch === previous.policy.epoch &&
    next.policy.predecessor.sha256 === previous.sha256
  )
}
