import { existsSync } from "node:fs"
import { readFile } from "node:fs/promises"
import { basename, join } from "node:path"

import type { canary as publishedCanary } from "@/lib/canary/canary"
import { statementRenewBy } from "@/lib/canary-statement"
import {
  type CanaryArchive,
  listCanaryArchives,
  unexpectedCanaryEntries,
} from "@/lib/canary/canary-history"
import {
  RENEWAL_WARNING_LEAD_DAYS,
  releaseAdmits,
} from "@/lib/canary/renewal-reminder"
import { errorMessage } from "@/lib/error-message"
import { statementDate, statementDateTime, todayIsoUtc } from "@/lib/iso-date"
import {
  algorithmFromPublicKey,
  asClearsignedBody,
  canonicalArmor,
  fingerprintFromPublicKey,
  primaryUserIdFromPublicKey,
  verifiedDetachedSignature,
  verifiedPublicKeyArmor,
  verifyClearsignedBlock,
  verifyClearsignedSha512,
} from "@/lib/openpgp-armor"
import { loadAnchor } from "@/lib/pqc/anchor"
import { subjectProblem } from "@/lib/pqc/artifact-subject"
import { classicalDigestProblem } from "@/lib/pqc/classical-profile"
import { sha256Hex } from "@/lib/pqc/policy"
import { securityPolicyHref } from "@/lib/publish/security-policy"
import { buildSecurityTxt, securityTxtHref } from "@/lib/publish/security-txt"

export type AscCanary = Pick<
  typeof publishedCanary,
  | "userId"
  | "email"
  | "fingerprint"
  | "priorFingerprints"
  | "algorithm"
  | "signedAt"
  | "renewBy"
  | "previousStatementHash"
  | "moneroBlockHeight"
  | "moneroBlockHash"
  | "siteOrigin"
  | "publicKeyHref"
>

export type AscGateInput = {
  readonly root: string
  readonly canary: AscCanary
  readonly anchorDir: string
  readonly today?: string
}

type Fail = (message: string) => void

type ChainLink = {
  readonly source: string
  readonly hash: string | undefined
  readonly declaredPrevious: string | null | undefined
}

const unreadableKey = "public/fiona.asc did not parse as one armored key block"
const previousStatementPattern = /^previous statement: sha256:([0-9a-f]{64})$/gm
const asOfLinePattern = /^as of .*$/gm
const utf8 = new TextDecoder("utf8", { fatal: true })

async function attempt<Value>(
  fail: Fail,
  label: string,
  run: () => Value | Promise<Value>
): Promise<Value | undefined> {
  try {
    return await run()
  } catch (cause) {
    fail(`${label}: ${errorMessage(cause)}`)
    return undefined
  }
}

const readText = (fail: Fail, filePath: string, source: string) =>
  attempt(fail, `${source} is not readable`, () => readFile(filePath, "utf8"))

function firstDifference(found: string, expected: string) {
  const foundLines = found.split("\n")
  const expectedLines = expected.split("\n")
  let line = 0
  while (foundLines[line] === expectedLines[line]) line += 1
  const quote = (text: string | undefined) =>
    text === undefined ? "end of file" : JSON.stringify(text)
  return {
    line: String(line + 1),
    found: quote(foundLines[line]),
    expected: quote(expectedLines[line]),
  }
}

async function assertCanonicalArmor(
  fail: Fail,
  armored: string,
  source: string
): Promise<void> {
  const canonical = await attempt(fail, `${source} armor is not readable`, () =>
    canonicalArmor(armored)
  )
  if (canonical === undefined || canonical === armored) return

  const at = firstDifference(armored, canonical)
  fail(
    `${source} is not byte-identical to its canonical armor at line ${at.line} (${at.found} where ${at.expected} belongs): no signature covers that difference, so a reader would see unsigned text`
  )
}

function assertAsserts(
  fail: Fail,
  cleartext: string,
  phrase: string,
  source: string
): void {
  if (!cleartext.includes(phrase)) {
    fail(`${source} does not assert: ${phrase}`)
  }
}

function assertAsOfOnce(
  fail: Fail,
  cleartext: string,
  expected: string,
  source: string
): void {
  const lines = [...cleartext.matchAll(asOfLinePattern)].map(
    (match) => match[0]
  )
  if (lines.length !== 1) {
    fail(
      `${source} carries ${lines.length} "as of" lines, expected exactly one: the signed statement is ambiguous about its own time`
    )
    return
  }

  if (lines[0] !== expected) {
    fail(`${source} signs "${lines[0] ?? ""}", expected "${expected}"`)
  }
}

function assertRenewByOnce(
  fail: Fail,
  canary: AscCanary,
  cleartext: string,
  source: string
): void {
  let renewBy: string
  try {
    renewBy = statementRenewBy(cleartext)
  } catch (cause) {
    fail(`${source}: ${errorMessage(cause)}`)
    return
  }

  if (renewBy !== canary.renewBy) {
    fail(
      `${source} commits to renewal by ${renewBy}, but lib/canary/canary.ts declares renewBy ${canary.renewBy}: the signed statement and the constant disagree about the renewal deadline, and one of them is wrong`
    )
  }
}

function declaredPreviousHash(
  fail: Fail,
  statementText: string,
  source: string
): string | undefined {
  const matches = [...statementText.matchAll(previousStatementPattern)]

  if (matches.length > 1) {
    fail(
      `${source} carries ${matches.length} "previous statement: sha256:<64 hex>" lines, expected at most one: the published chain cannot be walked through it`
    )
    return undefined
  }

  return matches[0]?.[1]
}

async function verifiedKey(
  fail: Fail,
  canary: AscCanary,
  publicKey: string | undefined
): Promise<string | undefined> {
  const keyArmor =
    publicKey === undefined
      ? undefined
      : await attempt(
          fail,
          "public/fiona.asc is not readable as one armored key block",
          () => verifiedPublicKeyArmor(publicKey)
        )

  if (keyArmor !== undefined && publicKey !== undefined) {
    await assertCanonicalArmor(fail, publicKey, "public/fiona.asc")
  }

  const verifyingKey = keyArmor === undefined ? undefined : publicKey

  async function checkKeyProperty(
    property: string,
    read: (armoredKey: string) => Promise<string>,
    expected: string,
    mismatch: (value: string) => string
  ): Promise<void> {
    if (verifyingKey === undefined) {
      fail(`public/fiona.asc ${property} not checked: ${unreadableKey}`)
      return
    }

    const value = await attempt(
      fail,
      `public/fiona.asc ${property} is not readable`,
      () => read(verifyingKey)
    )
    if (value !== undefined && value !== expected) fail(mismatch(value))
  }

  await checkKeyProperty(
    "fingerprint",
    fingerprintFromPublicKey,
    canary.fingerprint,
    (fingerprint) =>
      `public/fiona.asc is ${fingerprint}, canary.fingerprint is ${canary.fingerprint}`
  )
  await checkKeyProperty(
    "algorithm",
    algorithmFromPublicKey,
    canary.algorithm,
    (algorithm) =>
      `public/fiona.asc is ${algorithm}, canary.algorithm is ${canary.algorithm}`
  )
  await checkKeyProperty(
    "primary user id",
    primaryUserIdFromPublicKey,
    canary.userId,
    (primaryUserId) =>
      `public/fiona.asc certifies "${primaryUserId}", expected "${canary.userId}"`
  )

  return verifyingKey
}

async function statementPrevious(
  fail: Fail,
  canary: AscCanary,
  statement: string | undefined,
  verifyingKey: string | undefined
): Promise<string | undefined> {
  if (statement === undefined) return undefined
  await assertCanonicalArmor(fail, statement, "public/canary.asc")

  if (verifyingKey === undefined) {
    fail(`public/canary.asc not verified: ${unreadableKey}`)
    return undefined
  }

  const verification = await attempt(
    fail,
    "public/canary.asc does not verify",
    () => verifyClearsignedBlock(statement, verifyingKey)
  )
  if (verification === undefined) return undefined

  const { cleartext, signatureCreatedAt, hashAlgorithm } = verification
  const digest = classicalDigestProblem("public/canary.asc", hashAlgorithm)
  if (digest !== undefined) fail(digest)
  const previous = declaredPreviousHash(fail, cleartext, "public/canary.asc")
  if (signatureCreatedAt !== canary.signedAt) {
    fail(
      `public/canary.asc signature creation time ${signatureCreatedAt} does not equal canary.signedAt ${canary.signedAt}`
    )
  }
  assertAsserts(fail, cleartext, `i am ${canary.userId}.`, "public/canary.asc")
  assertAsOfOnce(
    fail,
    cleartext,
    `as of ${statementDateTime(canary.signedAt)}:`,
    "public/canary.asc"
  )
  assertRenewByOnce(fail, canary, cleartext, "public/canary.asc")
  assertAsserts(
    fail,
    cleartext,
    [
      `proof of date: monero block ${canary.moneroBlockHeight}`,
      canary.moneroBlockHash,
      ...(canary.previousStatementHash === undefined
        ? []
        : [`previous statement: sha256:${canary.previousStatementHash}`]),
    ].join("\n"),
    "public/canary.asc"
  )
  return previous
}

async function checkSecurityTxt(
  fail: Fail,
  { canary, anchorDir }: AscGateInput,
  securityTxt: string | undefined,
  verifyingKey: string | undefined
): Promise<void> {
  const source = "public/.well-known/security.txt"
  if (securityTxt === undefined) return
  await assertCanonicalArmor(fail, securityTxt, source)

  if (verifyingKey === undefined) {
    fail(`${source} not verified: ${unreadableKey}`)
    return
  }

  const fields = await attempt(fail, `${source} does not verify`, () =>
    verifyClearsignedSha512(securityTxt, verifyingKey)
  )
  if (fields === undefined) return

  const mail = loadAnchor(anchorDir).policy.correspondence
  if (mail) {
    const problem = subjectProblem(securityTxtHref, fields, {
      origin: canary.siteOrigin,
      fingerprint: canary.fingerprint.toLowerCase(),
      userIds: [],
      correspondence: mail,
    })
    if (problem) fail(`${source}: ${problem}`)
  }

  const signed = asClearsignedBody(fields)
  const expected = asClearsignedBody(
    buildSecurityTxt({
      email: canary.email,
      fingerprint: mail?.fingerprint ?? canary.fingerprint,
      siteOrigin: canary.siteOrigin,
      publicKeyHref: mail?.certificate ?? canary.publicKeyHref,
      expires: canary.renewBy,
      policyUrl: `${canary.siteOrigin}${securityPolicyHref}`,
    })
  )
  if (signed !== expected) {
    const at = firstDifference(signed, expected)
    fail(
      `${source} signs ${at.found} at line ${at.line} of its fields, where lib/canary/canary.ts and the pinned policy give ${at.expected}: the signed file and the constants disagree, and one of them is wrong`
    )
  }
}

async function archivedChain(
  fail: Fail,
  { root, canary }: AscGateInput,
  verifyingKey: string | undefined
): Promise<ChainLink[]> {
  const directory = join(root, "public/canary")
  let archives: CanaryArchive[] = []
  try {
    archives = listCanaryArchives(directory)
  } catch (cause) {
    fail(`public/canary could not be read: ${errorMessage(cause)}`)
  }

  const links: ChainLink[] = []
  for (const archive of archives) {
    const bytes = await attempt(fail, `${archive.href} is not readable`, () =>
      readFile(archive.filePath)
    )
    const armored =
      bytes === undefined
        ? undefined
        : await attempt(fail, `${archive.href} is not readable`, () =>
            utf8.decode(bytes)
          )
    const keySource =
      archive.keyPath === undefined
        ? "public/fiona.asc"
        : `/canary/${basename(archive.keyPath)}`
    const archiveKey =
      archive.keyPath === undefined
        ? verifyingKey
        : await readText(fail, archive.keyPath, keySource)

    if (bytes === undefined || armored === undefined) continue

    await assertCanonicalArmor(fail, armored, archive.href)
    if (archive.keyPath !== undefined && archiveKey !== undefined) {
      await assertCanonicalArmor(fail, archiveKey, keySource)
    }

    if (archiveKey === undefined) {
      if (archive.keyPath === undefined) {
        fail(`${archive.href} not verified: ${unreadableKey}`)
      }
      continue
    }

    const archiveFingerprint = await attempt(
      fail,
      `${keySource} is not readable as one armored key block`,
      () => fingerprintFromPublicKey(archiveKey)
    )
    if (archiveFingerprint === undefined) continue

    if (
      archiveFingerprint !== canary.fingerprint &&
      !canary.priorFingerprints.includes(archiveFingerprint)
    ) {
      fail(
        `${archive.href} is keyed by ${archiveFingerprint}, which is neither canary.fingerprint nor a listed prior fingerprint`
      )
      continue
    }

    const archived = await attempt(
      fail,
      `${archive.href} does not verify`,
      () => verifyClearsignedSha512(armored, archiveKey)
    )
    links.push({
      source: archive.href,
      hash: sha256Hex(bytes),
      declaredPrevious:
        archived === undefined
          ? null
          : declaredPreviousHash(fail, archived, archive.href),
    })
    if (archived !== undefined) {
      assertAsserts(
        fail,
        archived,
        `as of ${statementDate(archive.signedOn)}`,
        archive.href
      )
    }
  }
  return links
}

function walkChain(fail: Fail, links: readonly ChainLink[]): void {
  for (const [index, link] of links.entries()) {
    const declared = link.declaredPrevious
    if (declared === null) continue
    const older = links[index + 1]

    if (older === undefined) {
      if (declared !== undefined) {
        fail(
          `${link.source} chains to sha256:${declared}, but it is the oldest published statement and no earlier statement is published: an older statement has been removed`
        )
      }
      continue
    }

    if (declared === undefined) {
      fail(
        `${link.source} carries no "previous statement: sha256:<64 hex>" line, but ${older.source} is published as an earlier statement: the published chain cannot be walked through it`
      )
      continue
    }

    if (older.hash !== undefined && declared !== older.hash) {
      fail(
        `${link.source} chains to sha256:${declared}, but ${older.source} hashes to sha256:${older.hash}: published history is missing, altered, or out of order`
      )
    }
  }
}

export async function canaryFailures(input: AscGateInput): Promise<string[]> {
  const { root, canary } = input
  const failures: string[] = []
  const fail: Fail = (message) => failures.push(message)

  const publicKey = await readText(
    fail,
    join(root, "public/fiona.asc"),
    "public/fiona.asc"
  )
  const statement = await readText(
    fail,
    join(root, "public/canary.asc"),
    "public/canary.asc"
  )
  const securityTxt = await readText(
    fail,
    join(root, "public/.well-known/security.txt"),
    "public/.well-known/security.txt"
  )

  const verifyingKey = await verifiedKey(fail, canary, publicKey)
  const currentPrevious = await statementPrevious(
    fail,
    canary,
    statement,
    verifyingKey
  )
  await checkSecurityTxt(fail, input, securityTxt, verifyingKey)

  const manifestPath = join(root, "public/posts.asc")
  const manifest = existsSync(manifestPath)
    ? await readText(fail, manifestPath, "public/posts.asc")
    : undefined
  if (manifest !== undefined) {
    await assertCanonicalArmor(fail, manifest, "public/posts.asc")
  }

  walkChain(fail, [
    {
      source: "public/canary.asc",
      hash: undefined,
      declaredPrevious: currentPrevious,
    },
    ...(await archivedChain(fail, input, verifyingKey)),
  ])

  try {
    for (const entry of unexpectedCanaryEntries(join(root, "public/canary"))) {
      fail(`public/canary/${entry}`)
    }
  } catch (cause) {
    fail(`public/canary could not be read: ${errorMessage(cause)}`)
  }

  if (!releaseAdmits(canary.renewBy, input.today ?? todayIsoUtc())) {
    fail(
      `the canary must be renewed before release: ${String(RENEWAL_WARNING_LEAD_DAYS)} or fewer days (UTC dates) remain before its renew-by date ${canary.renewBy}. Run \`bun run canary renew\` and re-sign it as docs/security/PQC_CEREMONY.md describes`
    )
  }

  return failures
}

export async function cvSignatureFailures(
  root: string,
  site = "public"
): Promise<string[]> {
  const failures: string[] = []
  const fail: Fail = (message) => failures.push(message)
  const source = `${site}/cv.pdf.asc`
  const pdfSource = `${site}/cv.pdf`
  const keySource = `${site}/fiona.asc`
  const resign = "the owner signs each CV build with `bun run cv sign`"
  const signaturePath = join(root, source)
  if (!existsSync(signaturePath)) {
    fail(`${source} is missing: ${resign}`)
    return failures
  }

  const signature = await readText(fail, signaturePath, source)
  const pdf = await attempt(
    fail,
    `${pdfSource} is not readable; \`bun run build\` builds it`,
    () => readFile(join(root, pdfSource))
  )
  const publicKey = await attempt(
    fail,
    `${source} not verified: ${keySource} is not readable`,
    () => readFile(join(root, keySource), "utf8")
  )
  if (signature === undefined) return failures
  await assertCanonicalArmor(fail, signature, source)
  if (pdf === undefined || publicKey === undefined) return failures

  const verified = await attempt(
    fail,
    `${source} is not a detached signature over ${pdfSource} by ${keySource}; ${resign}`,
    () => verifiedDetachedSignature(pdf, signature, publicKey)
  )
  if (verified) {
    const digest = classicalDigestProblem(source, verified.hashAlgorithm)
    if (digest) fail(digest)
    const classical = loadAnchor().policy.identities.find(
      (identity) => identity.role === "classical"
    )
    const authorized = new Set(
      [
        verified.primaryFingerprint.toLowerCase(),
        ...(classical?.classicalProfile?.signingKeys ?? []),
      ].map((fingerprint) => fingerprint.toLowerCase())
    )
    if (!authorized.has(verified.signerFingerprint.toLowerCase())) {
      fail(
        `${source} is signed by ${verified.signerFingerprint}, which is neither the certificate's primary key nor a signing subkey the pinned policy authorizes; ${resign}`
      )
    }
  }
  return failures
}

export async function ascFailures(input: AscGateInput): Promise<string[]> {
  return [
    ...(await canaryFailures(input)),
    ...(await cvSignatureFailures(input.root)),
  ]
}
