import {
  type PolicyIdentity,
  type TrustPolicy,
  phaseRank,
} from "@/lib/pqc/policy"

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
