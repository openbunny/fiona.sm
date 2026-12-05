import { classicalProfileProblem, legacyMailSubkey } from "@/lib/pqc/evaluate"
import type { Checker, SiteReader } from "@/lib/pqc/evaluate"
import { planActivation, requireClassicallySigned } from "@/lib/pqc/ceremony"
import { subjectProblem } from "@/lib/pqc/artifact-subject"
import { sha256Hex } from "@/lib/pqc/policy"
import type {
  ClassicalProfile,
  ParsedPolicy,
  PolicyIdentity,
} from "@/lib/pqc/policy"

export type RotationRequest = {
  readonly anchor: ParsedPolicy
  readonly reader: SiteReader
  readonly checker: Checker
  readonly classicalCertificate: Uint8Array
  readonly curve: ClassicalProfile["curve"]
  readonly signingKeys: string[]
  readonly issued: string
  readonly expires: string
  readonly candidate?: SiteReader
  readonly allowTestOnly?: boolean
}

async function pinnedBytes(
  reader: SiteReader,
  identity: Pick<PolicyIdentity, "certificate" | "certificateSha256">
) {
  const bytes = await reader.read(identity.certificate)
  if (!bytes || sha256Hex(bytes) !== identity.certificateSha256) {
    throw new Error(
      `${identity.certificate} differs from the predecessor's certificate pin`
    )
  }
  return bytes
}

export async function planClassicalRotation(input: RotationRequest) {
  const { policy } = input.anchor
  if (policy.phase !== "dual")
    throw new Error(
      "routine classical rotation requires an active three-role policy"
    )
  const old = policy.identities.find(
    (identity) => identity.role === "classical"
  )
  if (!old || !old.certificateSha256)
    throw new Error("the predecessor has no pinned classical certificate")
  const cert = input.classicalCertificate
  const facts = await input.checker.inspectCertificate("classical", cert)
  if (facts.version !== 4 && facts.version !== 6)
    throw new Error("unsupported classical OpenPGP key version")
  const profile: ClassicalProfile = {
    curve: input.curve,
    keyVersion: facts.version,
    signingKeys: input.signingKeys.map((key) => key.toLowerCase()),
  }
  const started = await input.checker.inspectCertificate(
    "classical",
    cert,
    new Date(input.issued)
  )
  const problem =
    classicalProfileProblem(started, profile, input.expires) ??
    classicalProfileProblem(facts, profile, input.expires)
  if (problem) throw new Error(problem)
  if (
    !facts.userIds?.some(
      (uid) =>
        uid === "fiona <mail@fiona.sm>" ||
        (input.allowTestOnly && uid.includes("TEST-ONLY"))
    )
  ) {
    throw new Error(
      "the classical certificate does not certify the site's signing identity"
    )
  }
  const mailIdentity = policy.correspondence ?? old
  const mail = await pinnedBytes(input.reader, mailIdentity)
  const mailFacts = await input.checker.inspectCertificate("classical", mail)
  const correspondence = {
    fingerprint: mailFacts.fingerprint,
    encryptionKey: legacyMailSubkey(mailFacts),
    algorithm: 18 as const,
    certificate: mailIdentity.certificate,
    certificateSha256: sha256Hex(mail),
  }
  if (
    mailFacts.fingerprint !== mailIdentity.fingerprint ||
    (policy.correspondence &&
      correspondence.encryptionKey !== policy.correspondence.encryptionKey)
  ) {
    throw new Error(
      "the retained correspondence identity differs from its predecessor"
    )
  }
  const identities = await Promise.all(
    policy.identities.flatMap((identity) => {
      const role = identity.role
      return role === "classical"
        ? []
        : [
            pinnedBytes(input.reader, identity).then((certificate) => ({
              role,
              certificate,
            })),
          ]
    })
  )
  const candidateFiles =
    input.candidate &&
    (await requireClassicallySigned(
      policy.artifacts.map((artifact) => artifact.path),
      input.candidate,
      cert,
      input.checker,
      profile
    ))
  if (candidateFiles) {
    for (const [path, wrapper] of candidateFiles) {
      const problem = subjectProblem(
        path,
        await input.checker.clearsignedText(wrapper),
        {
          origin: policy.origin,
          fingerprint: facts.fingerprint,
          userIds: facts.userIds ?? [],
          correspondence,
        }
      )
      if (problem) throw new Error(`${path}: ${problem}`)
    }
    candidateFiles.set("/fiona.asc", cert)
  }
  return planActivation({
    anchor: input.anchor,
    identities,
    ...(candidateFiles ? { reader: input.reader } : {}),
    classicalCertificate: cert,
    phase: "dual",
    issued: input.issued,
    expires: input.expires,
    checker: input.checker,
    rotation: { profile, correspondence, candidateFiles },
    ...(input.allowTestOnly ? { allowTestOnly: true } : {}),
  })
}
