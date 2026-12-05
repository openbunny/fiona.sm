import { binaryFromPublicKey } from "@/lib/openpgp-armor"
import { wkdKeyHref } from "@/lib/publish/wkd"
import {
  hasEnded,
  hasSubjectCheck,
  statedEnd,
  subjectProblem,
} from "@/lib/pqc/artifact-subject"
import {
  type ClassicalProfile,
  type IdentityRole,
  type MailCertificate,
  type ParsedPolicy,
  type PolicyIdentity,
  type TrustPolicy,
  PolicyFormatError,
  parsePolicy,
  phaseRank,
  policyPath,
  policySignaturePath,
  sha256Hex,
} from "@/lib/pqc/policy"

export type FindingCode =
  | "MALFORMED_POLICY"
  | "POLICY_CHAIN_BROKEN"
  | "POLICY_DOWNGRADE"
  | "POLICY_ROLLBACK"
  | "POLICY_FORK"
  | "NOT_YET_VALID"
  | "EXPIRED"
  | "NOT_YET_ACTIVE"
  | "ARTIFACT_MISSING"
  | "ARTIFACT_ROLLBACK"
  | "AMBIGUOUS_REVISION"
  | "WRONG_SUBJECT"
  | "STATEMENT_ENDED"
  | "UNSUPPORTED_ARTIFACT"
  | "MISSING_SIGNATURE"
  | "INVALID_SIGNATURE"
  | "UNKNOWN_KEY"
  | "CERTIFICATE_MISSING"
  | "CERTIFICATE_MISMATCH"
  | "MALFORMED_CERTIFICATE"
  | "UNSUPPORTED_ALGORITHM"
  | "VERIFIER_UNAVAILABLE"
  | "IMPLEMENTATION_DISAGREEMENT"
  | "CLOCK_REGRESSION"
  | "STATE_ORIGIN"
  | "NO_LOCAL_HISTORY"

export class VerifierUnavailableError extends Error {
  override name = "VerifierUnavailableError"
}

export function requiredPolicySigners(
  current: TrustPolicy,
  next: TrustPolicy
): Map<string, PolicyIdentity> {
  const known = new Set(current.identities.map((i) => i.fingerprint))
  const required = new Map<string, PolicyIdentity>()
  for (const role of current.policySigners) {
    const identity = current.identities.find((i) => i.role === role)
    if (identity) required.set(identity.fingerprint, identity)
  }
  for (const identity of next.identities) {
    if (!known.has(identity.fingerprint)) {
      required.set(identity.fingerprint, identity)
    }
  }
  return required
}

export type Finding = {
  readonly code: FindingCode
  readonly severity: "error" | "notice"
  readonly subject: string
  readonly detail: string
}

type CertificateKey = {
  readonly fingerprint: string
  readonly algorithmId: number
  readonly version?: number | undefined
  readonly primary?: boolean | undefined
  readonly curveOid?: string | null | undefined
  readonly bindingHash?: number | undefined
  readonly backSignatureHashes?: readonly number[] | undefined
  readonly revocation?: string | undefined
  readonly alive?: boolean | undefined
  readonly signing: boolean
  readonly certification: boolean
  readonly encryption: boolean
  readonly expires?: string | null | undefined
}

export type CertificateFacts = {
  readonly fingerprint: string
  readonly version: number
  readonly packetKeyCount?: number | undefined
  readonly unknownComponentCount?: number | undefined
  readonly uidBindingHashes?: readonly number[] | undefined
  readonly keys: readonly CertificateKey[]
  readonly userIds?: readonly string[] | undefined
}

export type SignatureOutcome =
  | {
      readonly kind: "valid"
      readonly signers: readonly string[]
      readonly signingFingerprint?: string | undefined
      readonly hashAlgorithm?: number | undefined
      readonly createdAt?: string | undefined
    }
  | { readonly kind: "invalid"; readonly detail: string }
  | { readonly kind: "unavailable"; readonly detail: string }
  | { readonly kind: "disagreement"; readonly detail: string }

export type ClearsignedOutcome =
  | (SignatureOutcome & { readonly kind: "valid" } & {
      readonly createdAt: string
    })
  | Exclude<SignatureOutcome, { readonly kind: "valid" }>

export type Checker = {
  inspectCertificate(
    role: IdentityRole,
    certificate: Uint8Array,
    at?: Date
  ): Promise<CertificateFacts>
  verifyDetached(
    role: IdentityRole,
    certificate: Uint8Array,
    data: Uint8Array,
    signature: Uint8Array
  ): Promise<SignatureOutcome>
  verifyClearsigned(
    certificate: Uint8Array,
    artifact: Uint8Array
  ): Promise<ClearsignedOutcome>
  clearsignedText(artifact: Uint8Array): Promise<string>
}

export type SiteReader = {
  read(path: string): Promise<Uint8Array | undefined>
}

type ArtifactRecord = {
  readonly sha256: string
  readonly signedAt: Readonly<Partial<Record<IdentityRole, string>>>
}

export type VerifierState = {
  readonly epoch: number
  readonly policySha256: string
  readonly artifacts: Readonly<Record<string, ArtifactRecord>>
} & (
  | { readonly version: 1 }
  | {
      readonly version: 2
      readonly origin: string
      readonly observedAt: string
    }
)

export const clockSkewMs = 5 * 60_000

type ArtifactCheck = {
  signatures: "verified" | "unverified"
  statement: "valid" | "invalid" | "unchecked"
  ends: string | null
}

export type Evaluation = {
  readonly status: "authenticated" | "not-activated" | "failed"
  readonly epoch: number
  readonly phase: TrustPolicy["phase"]
  readonly policySha256: string
  readonly localHistory: "retained" | "first-observation"
  readonly externalWitness: null
  readonly policyValidity: "valid" | "expired" | "future" | "undetermined"
  readonly artifactChecks: Readonly<Record<string, ArtifactCheck>>
  readonly findings: readonly Finding[]
  readonly nextState: VerifierState | undefined
}

export type EvaluationInput = {
  readonly anchor: ParsedPolicy
  readonly reader: SiteReader
  readonly checker: Checker
  readonly now: Date
  readonly state?: VerifierState | undefined
}

class Collector {
  readonly findings: Finding[] = []
  error(code: FindingCode, subject: string, detail: string) {
    this.findings.push({ code, severity: "error", subject, detail })
  }
  notice(code: FindingCode, subject: string, detail: string) {
    this.findings.push({ code, severity: "notice", subject, detail })
  }
  get errorCount() {
    return this.findings.filter((finding) => finding.severity === "error")
      .length
  }
  get failed() {
    return this.errorCount > 0
  }
}

async function readPolicy(
  reader: SiteReader,
  epoch: number,
  out: Collector
): Promise<ParsedPolicy | undefined | "absent"> {
  const bytes = await reader.read(policyPath(epoch))
  if (!bytes) return "absent"
  try {
    return parsePolicy(bytes)
  } catch (error) {
    const detail =
      error instanceof PolicyFormatError ? error.message : String(error)
    out.error("MALFORMED_POLICY", policyPath(epoch), detail)
    return undefined
  }
}

type CertifiedIdentity = {
  readonly bytes: Uint8Array
  readonly facts: CertificateFacts
}

export function allowedClassicalHash(
  profile: ClassicalProfile,
  hash: number | undefined
) {
  return hash === 10 || (profile.curve === "nist-p384" && hash === 9)
}

export function classicalProfileProblem(
  facts: CertificateFacts,
  profile: ClassicalProfile,
  expires: string
): string | undefined {
  if (
    facts.version !== profile.keyVersion ||
    facts.packetKeyCount !== facts.keys.length ||
    facts.unknownComponentCount !== 0 ||
    !facts.uidBindingHashes?.length ||
    facts.uidBindingHashes.some((hash) => !allowedClassicalHash(profile, hash))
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
        (!key.expires || !(Date.parse(key.expires) >= Date.parse(expires)))) ||
      !allowedClassicalHash(profile, key.bindingHash)
    ) {
      return `key ${key.fingerprint} fails the curve, usage, binding or validity requirements`
    }
    if (
      !primary &&
      (key.backSignatureHashes?.length !== 1 ||
        !allowedClassicalHash(profile, key.backSignatureHashes[0]))
    ) {
      return `signing subkey ${key.fingerprint} needs exactly one valid cross-certification with the profile hash`
    }
  }
  return undefined
}

async function certifiedIdentity(
  identity: PolicyIdentity,
  input: EvaluationInput,
  out: Collector,
  expires: string,
  at: Date = input.now
): Promise<CertifiedIdentity | undefined> {
  const bytes = await input.reader.read(identity.certificate)
  if (!bytes) {
    out.error("CERTIFICATE_MISSING", identity.certificate, identity.role)
    return undefined
  }
  if (
    identity.certificateSha256 !== null &&
    sha256Hex(bytes) !== identity.certificateSha256
  ) {
    out.error(
      "CERTIFICATE_MISMATCH",
      identity.certificate,
      "certificate bytes do not match the pinned SHA-256"
    )
    return undefined
  }
  let facts: CertificateFacts
  try {
    facts = await input.checker.inspectCertificate(
      identity.role,
      bytes,
      identity.classicalProfile ? at : undefined
    )
  } catch (error) {
    out.error(
      error instanceof VerifierUnavailableError
        ? "VERIFIER_UNAVAILABLE"
        : "MALFORMED_CERTIFICATE",
      identity.certificate,
      String(error)
    )
    return undefined
  }
  if (facts.fingerprint.toLowerCase() !== identity.fingerprint) {
    out.error(
      "CERTIFICATE_MISMATCH",
      identity.certificate,
      `fingerprint ${facts.fingerprint} is not ${identity.fingerprint}`
    )
    return undefined
  }
  const expectedVersion =
    identity.classicalProfile?.keyVersion ??
    (identity.role === "classical" ? 4 : 6)
  if (facts.version !== expectedVersion) {
    out.error(
      "UNSUPPORTED_ALGORITHM",
      identity.certificate,
      `v${facts.version} key where v${expectedVersion} is required`
    )
    return undefined
  }
  if (identity.classicalProfile) {
    const problem = classicalProfileProblem(
      facts,
      identity.classicalProfile,
      expires
    )
    if (problem) {
      out.error("CERTIFICATE_MISMATCH", identity.certificate, problem)
      return undefined
    }
  }
  for (const key of facts.keys) {
    if (
      (key.signing || key.certification) &&
      key.algorithmId !== identity.algorithm
    ) {
      out.error(
        "UNSUPPORTED_ALGORITHM",
        identity.certificate,
        `signing-capable key ${key.fingerprint} uses algorithm ${key.algorithmId}, policy allows ${identity.algorithm}`
      )
      return undefined
    }
    if (identity.role !== "classical" && key.encryption) {
      out.error(
        "UNSUPPORTED_ALGORITHM",
        identity.certificate,
        `PQ signing identity carries encryption key ${key.fingerprint}`
      )
      return undefined
    }
  }
  return { bytes, facts }
}

function signerMatches(
  identity: PolicyIdentity,
  signers: readonly string[]
): boolean {
  return signers.some((signer) => signer.toLowerCase() === identity.fingerprint)
}

async function checkDetached(
  identity: PolicyIdentity,
  certificate: Uint8Array,
  data: Uint8Array,
  signaturePath: string,
  input: EvaluationInput,
  out: Collector
): Promise<{ ok: boolean; createdAt?: string | undefined }> {
  const signature = await input.reader.read(signaturePath)
  if (!signature) {
    out.error("MISSING_SIGNATURE", signaturePath, identity.role)
    return { ok: false }
  }
  const outcome = await input.checker.verifyDetached(
    identity.role,
    certificate,
    data,
    signature
  )
  const ok = recordOutcome(identity, outcome, signaturePath, out)
  return {
    ok,
    createdAt: ok && outcome.kind === "valid" ? outcome.createdAt : undefined,
  }
}

function recordOutcome(
  identity: PolicyIdentity,
  outcome: SignatureOutcome,
  subject: string,
  out: Collector
): boolean {
  switch (outcome.kind) {
    case "valid":
      if (
        identity.classicalProfile &&
        (!outcome.signingFingerprint ||
          !identity.classicalProfile.signingKeys.includes(
            outcome.signingFingerprint
          ) ||
          !allowedClassicalHash(
            identity.classicalProfile,
            outcome.hashAlgorithm
          ))
      ) {
        out.error(
          "INVALID_SIGNATURE",
          subject,
          "classical signing subkey or signature digest falls outside the policy profile"
        )
        return false
      }
      if (!signerMatches(identity, outcome.signers)) {
        out.error(
          "UNKNOWN_KEY",
          subject,
          `signed by ${outcome.signers.join(", ")}, expected ${identity.fingerprint}`
        )
        return false
      }
      return true
    case "invalid":
      out.error("INVALID_SIGNATURE", subject, outcome.detail)
      return false
    case "unavailable":
      out.error("VERIFIER_UNAVAILABLE", subject, outcome.detail)
      return false
    case "disagreement":
      out.error("IMPLEMENTATION_DISAGREEMENT", subject, outcome.detail)
      return false
  }
}

const algorithmStrength: Readonly<Record<number, number>> = {
  30: 1,
  31: 2,
  32: 1,
  34: 2,
}

export function weakenings(current: TrustPolicy, next: TrustPolicy): string[] {
  const problems: string[] = []
  if (
    next.version === 2 &&
    Date.parse(next.issued) < Date.parse(current.issued)
  )
    problems.push("policy issue time moves backwards")
  if (next.version < current.version) problems.push("policy version downgrade")
  if (phaseRank[next.phase] < phaseRank[current.phase]) {
    problems.push(`phase ${current.phase} -> ${next.phase}`)
  }
  const outgoingClassical = current.identities.find(
    (identity) => identity.role === "classical"
  )
  const incomingClassical = next.identities.find(
    (identity) => identity.role === "classical"
  )
  const changingClassical =
    outgoingClassical?.fingerprint !== incomingClassical?.fingerprint ||
    (current.phase !== "legacy" &&
      outgoingClassical?.certificateSha256 !==
        incomingClassical?.certificateSha256)
  if (
    current.phase !== "legacy" &&
    outgoingClassical?.fingerprint === incomingClassical?.fingerprint &&
    outgoingClassical?.certificateSha256 !==
      incomingClassical?.certificateSha256 &&
    next.version === 2
  ) {
    problems.push(
      "same-primary certificate replacement requires distinct outgoing and incoming authorizations"
    )
  }
  if (changingClassical && !incomingClassical?.classicalProfile) {
    problems.push("classical rotation requires a version 2 profile")
  }
  for (const identity of current.identities) {
    const successor = next.identities.find((i) => i.role === identity.role)
    if (
      changingClassical &&
      identity.role !== "classical" &&
      (identity.fingerprint !== successor?.fingerprint ||
        identity.certificateSha256 !== successor?.certificateSha256)
    ) {
      problems.push(
        "classical rotation must retain both PQ identities and certificates"
      )
    }
    if (
      identity.classicalProfile?.curve === "nist-p521" &&
      successor?.classicalProfile?.curve !== "nist-p521"
    ) {
      problems.push("classical curve downgrade")
    }
    if (
      successor &&
      (algorithmStrength[successor.algorithm] ?? 0) <
        (algorithmStrength[identity.algorithm] ?? 0)
    ) {
      problems.push(
        `${identity.role} algorithm ${identity.algorithm} -> ${successor.algorithm}`
      )
    }
  }
  for (const artifact of current.artifacts) {
    const successor = next.artifacts.find((a) => a.path === artifact.path)
    if (!successor) {
      problems.push(`artifact ${artifact.path} dropped`)
      continue
    }
    for (const signer of artifact.signers) {
      if (!successor.signers.includes(signer)) {
        problems.push(`${artifact.path} drops signer ${signer}`)
      }
    }
  }
  for (const signer of current.policySigners) {
    if (!next.policySigners.includes(signer)) {
      problems.push(`policy signer ${signer} dropped`)
    }
  }
  return problems
}

async function advance(
  current: ParsedPolicy,
  next: ParsedPolicy,
  input: EvaluationInput,
  out: Collector
): Promise<boolean> {
  const subject = policyPath(next.policy.epoch)
  if (
    next.policy.predecessor?.epoch !== current.policy.epoch ||
    next.policy.predecessor.sha256 !== current.sha256
  ) {
    out.error("POLICY_CHAIN_BROKEN", subject, "predecessor does not match")
    return false
  }
  const problems = weakenings(current.policy, next.policy)
  if (problems.length > 0) {
    out.error("POLICY_DOWNGRADE", subject, problems.join("; "))
    return false
  }
  const required = requiredPolicySigners(current.policy, next.policy)
  let ok = true
  for (const [fingerprint, signer] of required) {
    const identity = authorizingIdentity(fingerprint, current, next) ?? signer
    const certificate = await certifiedIdentity(
      identity,
      input,
      out,
      next.policy.identities.some(
        (candidate) => candidate.fingerprint === fingerprint
      )
        ? next.policy.expires
        : current.policy.expires,
      new Date(next.policy.issued)
    )
    if (!certificate) {
      ok = false
      continue
    }
    const signed = await checkDetached(
      identity,
      certificate.bytes,
      next.bytes,
      policySignaturePath(next.policy.epoch, fingerprint),
      input,
      out
    )
    if (signed.ok && next.policy.version === 2) {
      const t = Date.parse(signed.createdAt ?? "")
      if (
        !Number.isFinite(t) ||
        t < Date.parse(next.policy.issued) - clockSkewMs ||
        t < Date.parse(current.policy.issued) ||
        t >= Date.parse(current.policy.expires) ||
        t >= Date.parse(next.policy.expires) ||
        t > input.now.getTime() + clockSkewMs
      ) {
        out.error(
          "NOT_YET_VALID",
          subject,
          "policy authorization time falls outside its predecessor, successor or local clock window"
        )
        ok = false
      }
    }
    ok &&= signed.ok
  }
  return ok
}

function authorizingIdentity(
  fingerprint: string,
  current: ParsedPolicy,
  next: ParsedPolicy
): PolicyIdentity | undefined {
  const pinned = (policy: ParsedPolicy) =>
    policy.policy.identities.find(
      (identity) =>
        identity.fingerprint === fingerprint &&
        identity.certificateSha256 !== null
    )
  return pinned(current) ?? pinned(next)
}

async function chainBetween(
  from: ParsedPolicy,
  to: ParsedPolicy,
  input: EvaluationInput,
  out: Collector
): Promise<ParsedPolicy | undefined> {
  if (to.policy.epoch - from.policy.epoch > 16)
    throw new Error("policy hop limit exceeded")
  let cursor = from
  while (cursor.policy.epoch < to.policy.epoch) {
    const next = await readPolicy(input.reader, cursor.policy.epoch + 1, out)
    if (next === "absent") {
      out.error(
        "POLICY_CHAIN_BROKEN",
        policyPath(cursor.policy.epoch + 1),
        `the chain from epoch ${from.policy.epoch} to epoch ${to.policy.epoch} is incomplete`
      )
      return undefined
    }
    if (!next || !(await advance(cursor, next, input, out))) return undefined
    cursor = next
  }
  if (cursor.sha256 !== to.sha256) {
    out.error(
      "POLICY_FORK",
      policyPath(to.policy.epoch),
      `the chain from epoch ${from.policy.epoch} does not reach the policy remembered or pinned at epoch ${to.policy.epoch}`
    )
    return undefined
  }
  return to
}

async function startingPolicy(
  input: EvaluationInput,
  out: Collector
): Promise<ParsedPolicy | undefined> {
  const { anchor, state } = input
  if (!state) return anchor
  if (state.epoch === anchor.policy.epoch) {
    if (state.policySha256 !== anchor.sha256) {
      out.error(
        "POLICY_FORK",
        policyPath(state.epoch),
        "state and anchor differ"
      )
      return undefined
    }
    return anchor
  }
  const remembered = await readPolicy(input.reader, state.epoch, out)
  if (remembered === "absent") {
    out.error(
      "POLICY_ROLLBACK",
      policyPath(state.epoch),
      `a policy at epoch ${state.epoch} was verified before and is now absent`
    )
    return undefined
  }
  if (!remembered) return undefined
  if (remembered.sha256 !== state.policySha256) {
    out.error("POLICY_FORK", policyPath(state.epoch), "differs from remembered")
    return undefined
  }
  return state.epoch < anchor.policy.epoch
    ? chainBetween(remembered, anchor, input, out)
    : chainBetween(anchor, remembered, input, out)
}

function signatureTime(
  createdAt: string | undefined,
  subject: string,
  input: EvaluationInput,
  out: Collector
): string | undefined {
  if (!createdAt) return undefined
  if (Date.parse(createdAt) > input.now.getTime() + clockSkewMs) {
    out.error(
      "NOT_YET_VALID",
      subject,
      `signature created ${createdAt}, after the verification time`
    )
    return undefined
  }
  return createdAt
}

function checkFreshness(
  path: string,
  signers: readonly IdentityRole[],
  entry: ArtifactRecord,
  input: EvaluationInput,
  out: Collector
) {
  const before = input.state?.artifacts[path]
  for (const role of signers) {
    const remembered = before?.signedAt[role]
    if (!remembered) continue
    const now = entry.signedAt[role]
    if (!now) {
      out.error(
        "ARTIFACT_ROLLBACK",
        path,
        `no verified ${role} signature time to compare with the remembered ${remembered}`
      )
    } else if (now < remembered) {
      out.error(
        "ARTIFACT_ROLLBACK",
        path,
        `${role} signed ${now}, a statement it signed ${remembered} was verified before`
      )
    } else if (now === remembered && entry.sha256 !== before.sha256) {
      out.error(
        "AMBIGUOUS_REVISION",
        path,
        `${role} signed different bytes at the remembered time ${remembered}; their order cannot be established`
      )
    }
  }
}

async function checkSubject(
  path: string,
  data: Uint8Array,
  classical: CertifiedIdentity,
  policy: TrustPolicy,
  input: EvaluationInput,
  out: Collector
) {
  if (!hasSubjectCheck(path)) {
    out.error(
      "UNSUPPORTED_ARTIFACT",
      path,
      "this verifier has no check for what the artifact at this path states"
    )
    return
  }
  let cleartext: string
  try {
    cleartext = await input.checker.clearsignedText(data)
  } catch (error) {
    out.error(
      "WRONG_SUBJECT",
      path,
      `not a clearsigned statement: ${String(error)}`
    )
    return
  }
  const problem = subjectProblem(path, cleartext, {
    origin: policy.origin,
    fingerprint: classical.facts.fingerprint.toLowerCase(),
    userIds: classical.facts.userIds ?? [],
    correspondence: policy.correspondence,
  })
  if (problem) {
    out.error("WRONG_SUBJECT", path, problem)
    return
  }
  const end = statedEnd(path, cleartext)
  if (end && hasEnded(end, input.now)) {
    out.notice(
      "STATEMENT_ENDED",
      path,
      `the signed statement names ${end} as the end of its validity; its signatures still authenticate it, but it no longer speaks for ${input.now.toISOString().slice(0, 10)}`
    )
  }
  return end
}

export function legacyMailSubkey(facts: CertificateFacts) {
  const keys = facts.keys.filter((key) => key.encryption)
  const key = keys[0]
  if (
    facts.version !== 4 ||
    keys.length !== 1 ||
    !key ||
    key.algorithmId !== 18 ||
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

async function verifyCorrespondence(
  mail: MailCertificate,
  input: EvaluationInput,
  out: Collector
) {
  const bytes = await input.reader.read(mail.certificate)
  if (!bytes || sha256Hex(bytes) !== mail.certificateSha256) {
    out.error(
      "CERTIFICATE_MISMATCH",
      mail.certificate,
      "correspondence certificate bytes differ from the policy"
    )
    return
  }
  let key: Uint8Array
  try {
    const facts = await input.checker.inspectCertificate("classical", bytes)
    if (
      facts.fingerprint !== mail.fingerprint ||
      legacyMailSubkey(facts) !== mail.encryptionKey
    ) {
      throw new Error("correspondence identity differs from the policy")
    }
    key = await binaryFromPublicKey(
      new TextDecoder("utf-8", { fatal: true }).decode(bytes)
    )
  } catch (error) {
    out.error(
      error instanceof VerifierUnavailableError
        ? "VERIFIER_UNAVAILABLE"
        : "CERTIFICATE_MISMATCH",
      mail.certificate,
      String(error)
    )
    return
  }
  const path = wkdKeyHref("mail@fiona.sm")
  const wkd = await input.reader.read(path)
  if (!wkd || Buffer.compare(key, wkd) !== 0) {
    out.error(
      "CERTIFICATE_MISMATCH",
      path,
      "WKD differs from the authenticated correspondence certificate"
    )
  }
}

async function verifyArtifacts(
  policy: TrustPolicy,
  input: EvaluationInput,
  out: Collector
) {
  const checks: Record<string, ArtifactCheck> = {}
  if (policy.correspondence)
    await verifyCorrespondence(policy.correspondence, input, out)
  const remembered: Record<string, ArtifactRecord> = {}
  const certificates = new Map<IdentityRole, CertifiedIdentity | undefined>()
  for (const identity of policy.identities) {
    certificates.set(
      identity.role,
      await certifiedIdentity(identity, input, out, policy.expires)
    )
  }
  if (policy.version === 2) {
    const classical = certificates.get("classical")
    const publicCertificate = await input.reader.read("/fiona.asc")
    if (
      !classical ||
      !publicCertificate ||
      Buffer.compare(classical.bytes, publicCertificate) !== 0
    ) {
      out.error(
        "CERTIFICATE_MISMATCH",
        "/fiona.asc",
        "the published signing certificate differs from its immutable policy pin"
      )
    }
  }
  for (const artifact of policy.artifacts) {
    const check: ArtifactCheck = {
      signatures: "unverified",
      statement: "unchecked",
      ends: null,
    }
    checks[artifact.path] = check
    const data = await input.reader.read(artifact.path)
    if (!data) {
      out.error("ARTIFACT_MISSING", artifact.path, "listed by the policy")
      continue
    }
    const errorsBefore = out.errorCount
    const signedAt: Partial<Record<IdentityRole, string>> = {}
    for (const role of artifact.signers) {
      const identity = policy.identities.find((i) => i.role === role)
      const certificate = certificates.get(role)?.bytes
      if (!identity || !certificate) continue
      const signaturePath = artifact.signatures[role]
      let createdAt: string | undefined
      if (signaturePath) {
        const result = await checkDetached(
          identity,
          certificate,
          data,
          signaturePath,
          input,
          out
        )
        createdAt = result.createdAt
      } else {
        const outcome = await input.checker.verifyClearsigned(certificate, data)
        if (recordOutcome(identity, outcome, artifact.path, out)) {
          createdAt = outcome.kind === "valid" ? outcome.createdAt : undefined
        }
      }
      const time = signatureTime(
        createdAt,
        signaturePath ?? artifact.path,
        input,
        out
      )
      if (time) signedAt[role] = time
    }
    const classical = certificates.get("classical")
    const authenticated =
      out.errorCount === errorsBefore &&
      artifact.signers.every((role) => certificates.get(role))
    if (authenticated && classical) {
      check.signatures = "verified"
      check.ends =
        (await checkSubject(
          artifact.path,
          data,
          classical,
          policy,
          input,
          out
        )) ?? null
      check.statement = out.errorCount === errorsBefore ? "valid" : "invalid"
    }
    const entry = { sha256: sha256Hex(data), signedAt }
    checkFreshness(artifact.path, artifact.signers, entry, input, out)
    remembered[artifact.path] = entry
  }
  return { artifacts: remembered, checks }
}

export async function evaluate(source: EvaluationInput): Promise<Evaluation> {
  const started = performance.now()
  let reads = 0
  let bytes = 0
  const input: EvaluationInput = {
    ...source,
    reader: {
      async read(path) {
        if (++reads > 192 || performance.now() - started > 120_000) {
          throw new Error("verification request or time limit exceeded")
        }
        const data = await source.reader.read(path)
        bytes += data?.byteLength ?? 0
        if (bytes > 16 * 1024 * 1024)
          throw new Error("verification byte limit exceeded")
        return data
      },
    },
  }
  const out = new Collector()
  if (input.state?.version === 2) {
    if (input.state.origin !== input.anchor.policy.origin) {
      out.error(
        "STATE_ORIGIN",
        "state",
        "remembered policy origin differs from the trust anchor"
      )
    }
    if (
      Date.parse(input.state.observedAt) >
      input.now.getTime() + clockSkewMs
    ) {
      out.error(
        "CLOCK_REGRESSION",
        "clock",
        "local time is behind the retained observation"
      )
    }
  }
  let current = out.failed ? undefined : await startingPolicy(input, out)
  if (current) {
    const firstEpoch = current.policy.epoch
    for (;;) {
      const next = await readPolicy(input.reader, current.policy.epoch + 1, out)
      if (next === "absent") break
      if (current.policy.epoch - firstEpoch >= 16)
        throw new Error("policy hop limit exceeded")
      if (!next || !(await advance(current, next, input, out))) {
        current = undefined
        break
      }
      current = next
    }
  }
  if (!current) {
    return {
      status: "failed",
      epoch: input.anchor.policy.epoch,
      phase: input.anchor.policy.phase,
      artifactChecks: {},
      policyValidity: "undetermined",
      policySha256: input.anchor.sha256,
      localHistory: input.state ? "retained" : "first-observation",
      externalWitness: null,
      findings: out.findings,
      nextState: undefined,
    }
  }
  const { policy } = current
  const now = input.now.getTime()
  const policyValidity =
    now < Date.parse(policy.issued)
      ? "future"
      : now >= Date.parse(policy.expires)
        ? "expired"
        : "valid"
  if (now < Date.parse(policy.issued)) {
    out.error("NOT_YET_VALID", policyPath(policy.epoch), policy.issued)
  }
  if (now >= Date.parse(policy.expires)) {
    out.error("EXPIRED", policyPath(policy.epoch), policy.expires)
  }
  if (!input.state) {
    out.notice(
      "NO_LOCAL_HISTORY",
      policyPath(policy.epoch),
      "no remembered state: a rollback to an older, fully signed site cannot be detected"
    )
  }
  if (policy.phase === "legacy") {
    out.notice(
      "NOT_YET_ACTIVE",
      policyPath(policy.epoch),
      "the post-quantum policy is not activated; classical checks belong to verify-asc"
    )
    return {
      status: out.failed ? "failed" : "not-activated",
      epoch: policy.epoch,
      phase: policy.phase,
      policyValidity,
      artifactChecks: {},
      policySha256: current.sha256,
      localHistory: input.state ? "retained" : "first-observation",
      externalWitness: null,
      findings: out.findings,
      nextState: undefined,
    }
  }
  const { artifacts, checks } = await verifyArtifacts(policy, input, out)
  const failed = out.failed
  return {
    status: failed ? "failed" : "authenticated",
    policyValidity,
    artifactChecks: checks,
    epoch: policy.epoch,
    phase: policy.phase,
    policySha256: current.sha256,
    localHistory: input.state ? "retained" : "first-observation",
    externalWitness: null,
    findings: out.findings,
    nextState: failed
      ? undefined
      : {
          version: 2,
          origin: policy.origin,
          observedAt: new Date(
            Math.max(
              now,
              input.state?.version === 2
                ? Date.parse(input.state.observedAt)
                : now
            )
          ).toISOString(),
          epoch: policy.epoch,
          policySha256: current.sha256,
          artifacts,
        },
  }
}
