import { enums } from "openpgp"

import type { ClassicalProfile } from "@/lib/pqc/policy"
import type {
  CertificateFacts,
  SignatureOutcome,
} from "@/lib/pqc/verifier-types"

export const classicalSignatureHash = enums.hash.sha512
export const gpgClassicalDigest = enums
  .read(enums.hash, classicalSignatureHash)
  .toUpperCase()

export function classicalDigestProblem(
  subject: string,
  algorithm: number | undefined
): string | undefined {
  return algorithm === classicalSignatureHash
    ? undefined
    : `${subject} uses hash algorithm ${String(algorithm)} where the policy requires SHA-512 (hash algorithm ${String(classicalSignatureHash)})`
}

export function classicalBindingDigestProblem(
  facts: CertificateFacts
): string | undefined {
  const bindings = [
    ...(facts.uidBindingHashes ?? [undefined]).map(
      (algorithm) => ["a user id binding", algorithm] as const
    ),
    ...facts.keys.flatMap((key) => [
      [`the binding of key ${key.fingerprint}`, key.bindingHash] as const,
      ...(key.backSignatureHashes ?? [undefined]).map(
        (algorithm) =>
          [
            `the cross-certification of key ${key.fingerprint}`,
            algorithm,
          ] as const
      ),
    ]),
  ]
  return bindings
    .map(([subject, algorithm]) => classicalDigestProblem(subject, algorithm))
    .find(Boolean)
}

export function classicalSignatureAllowed(
  profile: ClassicalProfile,
  {
    signingFingerprint,
    hashAlgorithm,
  }: Pick<
    SignatureOutcome & { readonly kind: "valid" },
    "signingFingerprint" | "hashAlgorithm"
  >
) {
  return (
    Boolean(
      signingFingerprint && profile.signingKeys.includes(signingFingerprint)
    ) && hashAlgorithm === classicalSignatureHash
  )
}

export function classicalProfileProblem(
  facts: CertificateFacts,
  profile: ClassicalProfile,
  expires: string
): string | undefined {
  const digest = classicalBindingDigestProblem(facts)
  if (digest) return digest
  if (
    facts.version !== profile.keyVersion ||
    facts.packetKeyCount !== facts.keys.length ||
    facts.unknownComponentCount !== 0 ||
    !facts.uidBindingHashes?.length
  ) {
    return "key version or bound key count differs from the profile"
  }
  const expected = new Set([facts.fingerprint, ...profile.signingKeys])
  if (
    expected.size !== facts.keys.length ||
    new Set(facts.keys.map((key) => key.fingerprint)).size !== expected.size ||
    !facts.keys.every((key) => expected.has(key.fingerprint))
  ) {
    return "certificate keys differ from the primary and authorized signing subkeys"
  }
  const oid = profile.curve === "nist-p521" ? "2B81040023" : "2B81040022"
  for (const key of facts.keys) {
    const primary = key.fingerprint === facts.fingerprint
    if (
      key.primary !== primary ||
      key.algorithmId !== 19 ||
      key.version !== profile.keyVersion ||
      key.curveOid !== oid ||
      key.signing !== !primary ||
      key.certification !== primary ||
      key.encryption ||
      key.alive !== true ||
      key.revocation !== "none" ||
      (key.expires !== null &&
        (!key.expires || !(Date.parse(key.expires) >= Date.parse(expires))))
    ) {
      return `key ${key.fingerprint} fails the curve, usage, binding or validity requirements`
    }
    if (!primary && key.backSignatureHashes?.length !== 1) {
      return `signing subkey ${key.fingerprint} needs exactly one valid cross-certification`
    }
  }
  return undefined
}

export function legacyMailSubkey(facts: CertificateFacts) {
  const keys = facts.keys.filter((key) => key.encryption)
  const key = keys[0]
  if (
    facts.version !== 4 ||
    keys.length !== 1 ||
    key?.algorithmId !== 18 ||
    key.curveOid !== "2B060104019755010501" ||
    key.primary !== false ||
    key.signing ||
    key.certification ||
    key.alive !== true ||
    key.revocation !== "none" ||
    !facts.userIds?.some((uid) => uid.endsWith("<mail@fiona.sm>"))
  ) {
    throw new Error(
      "expected the bound Cv25519 correspondence subkey and mail identity"
    )
  }
  return key.fingerprint
}
