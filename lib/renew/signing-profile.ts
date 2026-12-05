import { realpath, stat } from "node:fs/promises"
import { join, relative, resolve, sep } from "node:path"

import { loadAnchor } from "@/lib/pqc/anchor"
import { planClassicalRotation } from "@/lib/pqc/classical-rotation"
import { sopChecker } from "@/lib/pqc/checker"
import { classicalProfileProblem } from "@/lib/pqc/evaluate"
import { maxPolicyBytes, parsePolicy, sha256Hex } from "@/lib/pqc/policy"
import { localSite, readRegularFile } from "@/lib/pqc/site"

export type SigningOptions = {
  candidateRoot?: string | undefined
  candidatePolicy?: string | undefined
  candidateSha256?: string | undefined
  signingSubkey?: string | undefined
}

function contains(parent: string, child: string): boolean {
  const part = relative(parent, child)
  return part !== ".." && !part.startsWith(`..${sep}`)
}

export async function loadSigningContext(
  source: string,
  options: SigningOptions
) {
  let root = await realpath(source)
  const anchor = loadAnchor(join(root, "lib/pqc/anchor"))
  let pinned = anchor
  if (
    [
      options.candidateRoot,
      options.candidatePolicy,
      options.candidateSha256,
    ].some((value) => value !== undefined)
  ) {
    if (
      !options.candidateRoot ||
      !options.candidatePolicy ||
      !options.candidateSha256
    ) {
      throw new Error(
        "candidate preparation needs --candidate-root, --candidate-policy and --candidate-sha256"
      )
    }
    const candidate = await realpath(options.candidateRoot)
    const info = await stat(candidate)
    if (
      !info.isDirectory() ||
      (info.mode & 0o077) !== 0 ||
      info.uid !== process.getuid?.() ||
      contains(root, candidate) ||
      contains(candidate, root)
    ) {
      throw new Error(
        "use a separate owner-only private candidate directory outside the checkout"
      )
    }
    const policyFile = resolve(options.candidatePolicy)
    const bytes = await readRegularFile(policyFile, maxPolicyBytes)
    if (!bytes || sha256Hex(bytes) !== options.candidateSha256) {
      throw new Error("candidate policy differs from the reviewed sha-256")
    }
    pinned = parsePolicy(bytes)
    const base = loadAnchor(join(candidate, "lib/pqc/anchor"))
    if (
      base.sha256 !== anchor.sha256 ||
      pinned.policy.version !== 2 ||
      pinned.policy.predecessor?.sha256 !== anchor.sha256 ||
      pinned.policy.epoch !== anchor.policy.epoch + 1
    ) {
      throw new Error(
        "candidate must prepare the immediate successor of the current pin"
      )
    }
    root = candidate
  }
  const identity = pinned.policy.identities.find(
    ({ role }) => role === "classical"
  )
  if (!identity) throw new Error("policy lacks a classical identity")
  const primary = identity.fingerprint.toUpperCase()
  const profile = identity.classicalProfile
  const selected = options.signingSubkey?.toUpperCase() ?? primary
  let certificate: string | undefined
  if (profile) {
    if (profile.keyVersion !== 4)
      throw new Error("the owner card interface requires a full v4 fingerprint")
    if (!profile.signingKeys.includes(selected.toLowerCase())) {
      throw new Error(
        "--signing-subkey must name an explicitly authorized full signing subkey fingerprint"
      )
    }
    const bytes = await localSite(join(root, "public")).read(
      identity.certificate
    )
    if (!bytes || sha256Hex(bytes) !== identity.certificateSha256)
      throw new Error("the selected public certificate differs from its pin")
    const facts = await sopChecker().inspectCertificate("classical", bytes)
    const problem = classicalProfileProblem(
      facts,
      profile,
      pinned.policy.expires
    )
    if (facts.fingerprint !== identity.fingerprint || problem)
      throw new Error(problem ?? "classical primary fingerprint mismatch")
    if (options.candidateRoot) {
      const now = Date.now()
      if (
        Date.parse(pinned.policy.issued) > now ||
        Date.parse(pinned.policy.expires) <= now
      ) {
        throw new Error(
          "the proposed signing policy falls outside its validity interval"
        )
      }
      const reproduced = await planClassicalRotation({
        anchor,
        reader: localSite(join(source, "public")),
        checker: sopChecker(),
        classicalCertificate: bytes,
        curve: profile.curve,
        signingKeys: profile.signingKeys,
        issued: pinned.policy.issued,
        expires: pinned.policy.expires,
      })
      if (reproduced.policy.sha256 !== pinned.sha256)
        throw new Error(
          "candidate policy differs from the authorized routine rotation"
        )
    }
    certificate = new TextDecoder("utf-8", { fatal: true }).decode(bytes)
  } else if (selected !== primary)
    throw new Error("the active profile requires the primary signing key")
  return { root, pinned, selected, primary, certificate }
}
