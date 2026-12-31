import type { BlogPost } from "@/lib/blog/posts"
import {
  articleProofDigest,
  hiddenProofArtifact,
} from "@/lib/manifest/article-proof"
import { binaryFromPublicKey } from "@/lib/openpgp-armor"
import { wkdKeyHref } from "@/lib/publish/wkd"
import {
  hasEnded,
  hasSubjectCheck,
  statedEnd,
  subjectProblem,
} from "@/lib/pqc/artifact-subject"
import {
  classicalBindingDigestProblem,
  classicalDigestProblem,
  classicalProfileProblem,
  classicalSignatureAllowed,
  legacyMailSubkey,
} from "@/lib/pqc/classical-profile"
import {
  type IdentityRole,
  type MailCertificate,
  type ParsedPolicy,
  type PolicyIdentity,
  type TrustPolicy,
  PolicyFormatError,
  parsePolicy,
  policyPath,
  policySignaturePath,
  sha256Hex,
  succeeds,
} from "@/lib/pqc/policy"
import { requiredPolicySigners, weakenings } from "@/lib/pqc/policy-transition"
import {
  type ArtifactRecord,
  type CertificateFacts,
  type Checker,
  type Finding,
  type FindingCode,
  type SignatureOutcome,
  type SiteReader,
  type VerifierState,
  VerifierUnavailableError,
} from "@/lib/pqc/verifier-types"
import { decodeUtf8 } from "@/lib/utf8"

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
  readonly hiddenArticles?: readonly BlogPost[]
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
  if (identity.role === "classical") {
    const digest = classicalBindingDigestProblem(facts)
    if (digest) {
      out.error("UNSUPPORTED_ALGORITHM", identity.certificate, digest)
      return undefined
    }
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
    case "valid": {
      const profile = identity.classicalProfile
      const digest =
        identity.role === "classical"
          ? classicalDigestProblem(
              "the classical signature",
              outcome.hashAlgorithm
            )
          : undefined
      if (digest) {
        out.error("UNSUPPORTED_ALGORITHM", subject, digest)
        return false
      }
      if (profile && !classicalSignatureAllowed(profile, outcome)) {
        out.error(
          "INVALID_SIGNATURE",
          subject,
          "classical signing subkey falls outside the policy profile"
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
    }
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

async function advance(
  current: ParsedPolicy,
  next: ParsedPolicy,
  input: EvaluationInput,
  out: Collector
): Promise<boolean> {
  const subject = policyPath(next.policy.epoch)
  if (!succeeds(next, current)) {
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
  out: Collector,
  article?: BlogPost
) {
  if (article === undefined && !hasSubjectCheck(path)) {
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
  if (article !== undefined) {
    try {
      articleProofDigest(cleartext, new URL(article.href, policy.origin).href)
    } catch (error) {
      out.error("WRONG_SUBJECT", path, String(error))
    }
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
    const digest = classicalBindingDigestProblem(facts)
    if (digest) {
      out.error("UNSUPPORTED_ALGORITHM", mail.certificate, digest)
      return
    }
    key = await binaryFromPublicKey(decodeUtf8(bytes))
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

export function requiresPublishedClassicalCertificate(
  policy: TrustPolicy
): boolean {
  if (policy.version === 2) return true
  const classical = policy.identities.find(
    (identity) => identity.role === "classical"
  )
  return (classical?.certificateSha256 ?? null) !== null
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
  if (requiresPublishedClassicalCertificate(policy)) {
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
  const subjects = [
    ...policy.artifacts.map((artifact) => ({ artifact, article: undefined })),
    ...(input.hiddenArticles ?? []).map((article) => ({
      artifact: hiddenProofArtifact(policy, article),
      article,
    })),
  ]
  for (const { artifact, article } of subjects) {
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
          out,
          article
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
  const result = (
    fields: Omit<
      Evaluation,
      "localHistory" | "externalWitness" | "findings" | "nextState"
    >,
    nextState?: VerifierState
  ): Evaluation => ({
    ...fields,
    localHistory: input.state ? "retained" : "first-observation",
    externalWitness: null,
    findings: out.findings,
    nextState,
  })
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
    return result({
      status: "failed",
      epoch: input.anchor.policy.epoch,
      phase: input.anchor.policy.phase,
      artifactChecks: {},
      policyValidity: "undetermined",
      policySha256: input.anchor.sha256,
    })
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
    return result({
      status: out.failed ? "failed" : "not-activated",
      epoch: policy.epoch,
      phase: policy.phase,
      policyValidity,
      artifactChecks: {},
      policySha256: current.sha256,
    })
  }
  const { artifacts, checks } = await verifyArtifacts(policy, input, out)
  const failed = out.failed
  return result(
    {
      status: failed ? "failed" : "authenticated",
      policyValidity,
      artifactChecks: checks,
      epoch: policy.epoch,
      phase: policy.phase,
      policySha256: current.sha256,
    },
    failed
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
        }
  )
}
