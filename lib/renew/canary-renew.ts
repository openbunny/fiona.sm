import { existsSync, lstatSync } from "node:fs"
import { createHash } from "node:crypto"
import {
  mkdir,
  mkdtemp,
  readFile,
  rename,
  rm,
  writeFile,
} from "node:fs/promises"
import { basename, dirname, join } from "node:path"

import { createInterface } from "node:readline/promises"

import { format, resolveConfig } from "prettier"

import { canary } from "@/lib/canary/canary"
import { archiveKeyName, listCanaryArchives } from "@/lib/canary/canary-history"
import {
  assertValidPriorFingerprints,
  patchCanarySource,
  priorFingerprintsFromCanarySource,
} from "@/lib/renew/canary-module"
import type { Custody, KeyScope } from "@/lib/canary/statement-scope"
import { buildCanaryPlaintext, policyKeyScope } from "@/lib/renew/canary-text"
import {
  cardSigningKey,
  clearsignWithCard,
  exportPublicKey,
  type Logger,
} from "@/lib/renew/gpg-card"
import {
  addIsoDays,
  formatLongDateTime,
  MS_PER_DAY,
  nowIsoUtc,
} from "@/lib/iso-date"
import {
  type SignaturePolicy,
  buildEmailSignatureHtml,
  buildEmailSignatureText,
  emailSignatureHtmlPath,
  emailSignatureTextPath,
  signaturePolicy,
} from "@/lib/publish/email-signature"
import {
  buildSecurityPolicy,
  securityPolicyHref,
} from "@/lib/publish/security-policy"
import {
  type SigningOptions,
  loadSigningContext,
} from "@/lib/renew/signing-profile"
import { asClearsignedBody } from "@/lib/manifest/manifest-sign"
import { localSite } from "@/lib/pqc/site"
import { sha256Hex } from "@/lib/pqc/policy"
import { loadAnchor } from "@/lib/pqc/anchor"
import { withSigningLock } from "@/lib/renew/signing-lock"
import { buildSecurityTxt } from "@/lib/publish/security-txt"
import { confirmationDepth, fetchConfirmedBlock } from "@/lib/renew/monero"
import {
  algorithmFromPublicKey,
  binaryFromPublicKey,
  canonicalArmor,
  fingerprintFromPublicKey,
  primaryUserIdFromPublicKey,
  verifiedClearsigned,
  verifyClearsignedBlock,
} from "@/lib/openpgp-armor"
import { buildRenewByBadge, patchReadmeBadge } from "@/lib/publish/readme-badge"
import {
  buildReadmeProofDate,
  patchReadmeProofDate,
} from "@/lib/publish/readme-proof-date"
import { buildWkdPolicy, wkdKeyHref, wkdPolicyHref } from "@/lib/publish/wkd"
import { maxRenewDays } from "@/lib/renew/renew-days"

export type RenewOptions = SigningOptions & {
  readonly days: number
  readonly dryRun: boolean
  readonly rotate: boolean
  readonly custody?: Custody | undefined
  readonly logger?: Logger
}

export type RenewDeps = {
  readonly root: string
  readonly logger?: Logger
  readonly sleep: (milliseconds: number) => Promise<void>
  readonly fetchConfirmedBlock: typeof fetchConfirmedBlock
  readonly cardSigningKey: typeof cardSigningKey
  readonly exportPublicKey: typeof exportPublicKey
  readonly clearsignWithCard: typeof clearsignWithCard
  readonly verifyClearsigned: typeof verifiedClearsigned
  readonly canonicalArmor: typeof canonicalArmor
  readonly fingerprintFromPublicKey: typeof fingerprintFromPublicKey
  readonly algorithmFromPublicKey: typeof algorithmFromPublicKey
  readonly binaryFromPublicKey: typeof binaryFromPublicKey
  readonly primaryUserIdFromPublicKey: typeof primaryUserIdFromPublicKey
  readonly formatCanaryModule: (source: string, path: string) => Promise<string>
  readonly loadedCanarySignedAt: string
}

type PendingWrite = {
  readonly path: string
  readonly data: string | Uint8Array
}

type OutputPaths = {
  readonly archiveStatement: string
  readonly archiveKey: string
  readonly publicKey: string
  readonly statement: string
  readonly securityTxt: string
  readonly securityPolicy: string
  readonly wkdKey: string
  readonly wkdPolicy: string
  readonly signatureText: string
  readonly signatureHtml: string
  readonly readme: string
  readonly canaryModule: string
}

const signingLatencyBudgetSeconds = 20
const stagedSuffix = ".tmp"
const backupSuffix = ".prev"

function outputPaths(root: string): OutputPaths {
  const archiveDir = join(root, "public/canary")

  return {
    archiveStatement: join(archiveDir, `${canary.signedOn}.asc`),
    archiveKey: join(archiveDir, archiveKeyName(canary.signedOn)),
    publicKey: join(root, "public/fiona.asc"),
    statement: join(root, "public/canary.asc"),
    securityTxt: join(root, "public/.well-known/security.txt"),
    securityPolicy: join(root, `public${securityPolicyHref}`),
    wkdKey: join(root, `public${wkdKeyHref(canary.email)}`),
    wkdPolicy: join(root, `public${wkdPolicyHref}`),
    signatureText: join(root, emailSignatureTextPath),
    signatureHtml: join(root, emailSignatureHtmlPath),
    readme: join(root, "README.md"),
    canaryModule: join(root, "lib/canary/canary.ts"),
  }
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message
  }

  return typeof error === "string" ? error : "unknown error"
}

async function sleepMilliseconds(milliseconds: number): Promise<void> {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, milliseconds)
  })
}

async function waitOutLateMinute(deps: RenewDeps): Promise<void> {
  const now = Date.now()
  const remainingMilliseconds = 60_000 - (now % 60_000)
  if (remainingMilliseconds > signingLatencyBudgetSeconds * 1000) {
    return
  }

  deps.logger?.info(
    `Pausing ${Math.round(remainingMilliseconds / 1000)}s for the next UTC minute\u2026`
  )
  deps.logger?.info(
    "  gpg stamps the signature a few seconds after the statement is built,"
  )
  deps.logger?.info(
    "  and a stamp in the next minute would abort the renewal after your touch."
  )
  deps.logger?.info(
    "  Nothing has been signed yet; the PIN prompt comes after this."
  )
  await deps.sleep(remainingMilliseconds)
}

export async function formatCanaryModuleWithPrettier(
  source: string,
  path: string
): Promise<string> {
  return format(source, { ...(await resolveConfig(path)), filepath: path })
}

const productionDeps: RenewDeps = {
  root: process.cwd(),
  sleep: sleepMilliseconds,
  fetchConfirmedBlock,
  cardSigningKey,
  exportPublicKey,
  clearsignWithCard,
  verifyClearsigned: verifiedClearsigned,
  canonicalArmor,
  fingerprintFromPublicKey,
  algorithmFromPublicKey,
  binaryFromPublicKey,
  primaryUserIdFromPublicKey,
  formatCanaryModule: formatCanaryModuleWithPrettier,
  loadedCanarySignedAt: canary.signedAt,
}

export async function renewCanary(
  options: RenewOptions,
  deps: RenewDeps = productionDeps
): Promise<string> {
  if (options.rotate && options.candidateRoot)
    throw new Error("use candidate preparation without --rotate")
  const context = await loadSigningContext(deps.root, options)
  const target = { ...deps, root: context.root }
  const run = async () => {
    const current = await loadSigningContext(deps.root, options)
    if (current.pinned.sha256 !== context.pinned.sha256)
      throw new Error("policy changed during preparation")
    return renewUnderLock(options, target, current)
  }
  return options.dryRun ? run() : withSigningLock(target.root, run)
}

async function renewUnderLock(
  options: RenewOptions,
  deps: RenewDeps,
  context: Awaited<ReturnType<typeof loadSigningContext>>
): Promise<string> {
  const log = options.logger

  if (
    !Number.isSafeInteger(options.days) ||
    options.days < 1 ||
    options.days > maxRenewDays
  ) {
    throw new Error(
      `Days must be a whole number from 1 to ${String(maxRenewDays)}, not ${String(options.days)}. Nothing has been signed.`
    )
  }

  if (options.rotate) {
    assertRotationAllowed(join(deps.root, "lib/pqc/anchor"))
  }

  const paths = outputPaths(deps.root)
  const emailPolicy = signaturePolicy(context.pinned)
  const mail = context.pinned.policy.correspondence
  const checkedAt = nowIsoUtc()
  if (checkedAt.slice(0, 10) === canary.signedOn) {
    throw new Error(
      `The published statement is dated ${canary.signedOn}, today in UTC, and public/canary/${canary.signedOn}.asc can archive only one statement, so a second renewal today would block every later one. Renew after 00:00 UTC. Nothing has been signed.`
    )
  }
  const outgoingStatement = existsSync(paths.statement)
    ? await readFile(paths.statement, "utf8")
    : undefined
  const previousStatementHash =
    outgoingStatement === undefined
      ? undefined
      : createHash("sha256").update(outgoingStatement, "utf8").digest("hex")

  const keyScope =
    options.custody === undefined
      ? undefined
      : policyKeyScope(context.pinned, options.custody)

  log?.info(
    `Fetching the Monero block ${String(confirmationDepth)} below the chain tip\u2026`
  )
  const block = await deps.fetchConfirmedBlock(checkedAt)
  assertMoneroAdvance(block.height, checkedAt)

  if (options.dryRun) {
    return buildStatement(
      checkedAt,
      options.days,
      block,
      previousStatementHash,
      keyScope
    ).plaintext
  }

  log?.info("Checking canary archives\u2026")
  const archiveDir = join(deps.root, "public/canary")
  assertArchivesReadable(archiveDir)
  assertNoStrandedFiles(paths)
  const archive = await planArchive(paths)
  await assertArchivable(archive)

  const canaryModuleSource = await readFile(paths.canaryModule, "utf8")
  assertLoadedCanaryIsCurrent(canaryModuleSource, deps.loadedCanarySignedAt)
  const existingPriorFingerprints = priorFingerprintsFromCanarySource(
    canaryModuleSource,
    canary.fingerprint
  )

  log?.info("Reading the signing key from the YubiKey\u2026")
  const key = await deps.cardSigningKey(log)
  log?.info("Exporting the public key\u2026")
  const cardCertificate = await deps.exportPublicKey(key)
  const fingerprint = await deps.fingerprintFromPublicKey(cardCertificate)
  if (
    context.certificate &&
    (key !== context.selected || fingerprint !== context.primary)
  ) {
    throw new Error(
      "card signing slot and primary must match the reviewed policy"
    )
  }
  if (!options.rotate && !context.certificate && key !== context.selected) {
    throw new Error(
      "the card signing slot differs from the active signing fingerprint"
    )
  }
  const publicKey = context.certificate ?? cardCertificate
  await assertPublishableArmor(
    publicKey,
    "public/fiona.asc",
    "Nothing has been signed.",
    deps
  )
  assertKeyContinuity(
    fingerprint,
    options.rotate || Boolean(options.candidateRoot)
  )
  let mailArmor = publicKey
  if (mail) {
    const bytes = await localSite(join(deps.root, "public")).read(
      mail.certificate
    )
    if (!bytes || sha256Hex(bytes) !== mail.certificateSha256)
      throw new Error("correspondence certificate differs from its pin")
    mailArmor = new TextDecoder("utf-8", { fatal: true }).decode(bytes)
    if (
      (await deps.fingerprintFromPublicKey(mailArmor)) !==
      mail.fingerprint.toUpperCase()
    )
      throw new Error("correspondence primary differs from its pin")
  }
  const mailFingerprint = mail?.fingerprint.toUpperCase() ?? fingerprint
  const mailHref = mail?.certificate ?? canary.publicKeyHref
  await assertKeyIdentity(publicKey, deps)
  const priorFingerprints =
    fingerprint === canary.fingerprint
      ? existingPriorFingerprints
      : [...existingPriorFingerprints, canary.fingerprint]
  assertValidPriorFingerprints(priorFingerprints, fingerprint)

  log?.info("Rehearsing outputs against provisional values\u2026")
  const rehearsed = await rehearseOutputs(
    {
      paths,
      mailArmor,
      publicKey,
      fingerprint,
      priorFingerprints,
      canaryModuleSource,
      days: options.days,
      moneroBlockHeight: block.height,
      moneroBlockHash: block.hash.toLowerCase(),
      ...(previousStatementHash === undefined ? {} : { previousStatementHash }),
      mailFingerprint,
      mailHref,
      signaturePolicy: emailPolicy,
    },
    deps
  )

  await waitOutLateMinute(deps)

  log?.info("Building the canary statement\u2026")
  const statement = buildStatement(
    nowIsoUtc(),
    options.days,
    block,
    previousStatementHash,
    keyScope
  )

  const review = options.candidateRoot
    ? await mkdtemp(join(deps.root, "canary-review-"))
    : undefined
  async function signAndVerify(text: string, label: string) {
    const prefix = review && join(review, basename(label))
    if (prefix) {
      const digest = sha256Hex(Buffer.from(text))
      await writeFile(prefix + ".unsigned", text, {
        flag: "wx",
        mode: 0o400,
        flush: true,
      })
      if (!process.stdin.isTTY || !process.stderr.isTTY)
        throw new Error(
          "review of frozen canary inputs requires an interactive owner terminal"
        )
      const terminal = createInterface({
        input: process.stdin,
        output: process.stderr,
      })
      try {
        const answer = await terminal.question(
          `Review ${prefix}.unsigned with an independent viewer.
Signing subkey ${key}
SHA-256 ${digest}
Enter the reviewed SHA-256 to request this signature: `
        )
        if (answer !== digest)
          throw new Error("reviewed digest differs; signing cancelled")
      } finally {
        terminal.close()
      }
      if ((await readFile(prefix + ".unsigned", "utf8")) !== text)
        throw new Error("frozen input changed")
    }
    const wrapper = await deps.clearsignWithCard(text, key, label, log)
    await assertPublishableArmor(wrapper, label, "Nothing was written.", deps)
    const verified = context.certificate
      ? await verifyClearsignedBlock(wrapper, publicKey)
      : await deps.verifyClearsigned(wrapper, publicKey)
    if (
      context.certificate &&
      (!("signerFingerprint" in verified) ||
        verified.signerFingerprint !== key.toLowerCase() ||
        !("primaryFingerprint" in verified) ||
        verified.primaryFingerprint !== context.primary.toLowerCase() ||
        !("hashAlgorithm" in verified) ||
        verified.hashAlgorithm !== 10)
    )
      throw new Error(
        "verified signer or digest differs from the selected profile"
      )
    if (asClearsignedBody(verified.cleartext) !== asClearsignedBody(text))
      throw new Error("signed text differs from the reviewed input")
    if (prefix) {
      await writeFile(prefix + ".signed", wrapper, {
        flag: "wx",
        mode: 0o400,
        flush: true,
      })
      await writeFile(
        prefix + ".sha256",
        sha256Hex(Buffer.from(wrapper)) + "\n",
        { flag: "wx", mode: 0o400, flush: true }
      )
    }
    return { wrapper, verified }
  }

  log?.info("Clearsigning the canary statement…")
  const { wrapper: signedStatement, verified: statementVerification } =
    await signAndVerify(statement.plaintext, "public/canary.asc")
  const recordedSignedAt = statementVerification.signatureCreatedAt
  if (
    formatLongDateTime(recordedSignedAt) !==
    formatLongDateTime(statement.signedAt)
  ) {
    throw new Error(
      [
        `public/canary.asc signature creation time ${recordedSignedAt} is outside the signed minute ${statement.signedAt}.`,
        "  Nothing was written and the security.txt touch was not requested.",
        "  Re-run the renewal.",
      ].join("\n")
    )
  }

  const recordedSignedOn = recordedSignedAt.slice(0, 10)

  log?.info("Clearsigning security.txt\u2026")
  const securityFields = buildSecurityTxt({
    email: canary.email,
    fingerprint: mailFingerprint,
    siteOrigin: canary.siteOrigin,
    publicKeyHref: mailHref,
    expires: statement.renewBy,
    policyUrl: `${canary.siteOrigin}${securityPolicyHref}`,
  })
  const { wrapper: securityTxt } = await signAndVerify(
    securityFields,
    "public/.well-known/security.txt"
  )

  await assertUnchangedSinceRead(paths, outgoingStatement, canaryModuleSource)

  log?.info("Writing all output files\u2026")
  await writeCanaryFiles({
    signaturePolicy: emailPolicy,
    mailHref,
    mailFingerprint,
    formatCanaryModule: deps.formatCanaryModule,
    canaryModuleSource,
    paths,
    rehearsed,
    publicKey,
    signedStatement,
    securityTxt,
    fingerprint,
    priorFingerprints,
    signedOn: recordedSignedOn,
    signedAt: recordedSignedAt,
    renewBy: statement.renewBy,
    moneroBlockHeight: block.height,
    moneroBlockHash: block.hash.toLowerCase(),
    ...(previousStatementHash === undefined ? {} : { previousStatementHash }),
    archive,
  })

  const archiveLine =
    archive.length === 0
      ? "nothing archived; this is the first statement of a fresh chain"
      : `Archived public/canary/${canary.signedOn}.asc and ${archiveKeyName(canary.signedOn)}`

  return [
    "Wrote public/fiona.asc",
    "Wrote public/canary.asc",
    "Wrote public/.well-known/security.txt (clearsigned)",
    `Wrote public${securityPolicyHref}`,
    `Wrote public${wkdKeyHref(canary.email)} (binary, WKD)`,
    `Wrote public${wkdPolicyHref}`,
    `Wrote ${emailSignatureTextPath}`,
    `Wrote ${emailSignatureHtmlPath}`,
    archiveLine,
    "Updated lib/canary/canary.ts",
    "Updated README.md (renew-by badge and proof-of-date example)",
    `Fingerprint ${fingerprint}`,
    fingerprint === canary.fingerprint
      ? "Key unchanged"
      : `Key rotated from ${canary.fingerprint}`,
    `signedAt ${recordedSignedAt} renewBy ${statement.renewBy}`,
    `Monero ${block.height} ${block.hash.toLowerCase()}`,
    "Run: bun run lint && bun run typecheck && bun run test && bun run test:e2e",
    "",
  ].join("\n")
}

type PendingStatement = {
  readonly signedAt: string
  readonly renewBy: string
  readonly plaintext: string
}

function buildStatement(
  signedAt: string,
  days: number,
  block: { readonly height: number; readonly hash: string },
  previousStatementHash: string | undefined,
  keyScope: KeyScope | undefined
): PendingStatement {
  const renewBy = addIsoDays(signedAt.slice(0, 10), days)

  return {
    signedAt,
    renewBy,
    plaintext: buildCanaryPlaintext({
      name: canary.name,
      email: canary.email,
      signedAt,
      renewBy,
      moneroBlockHeight: block.height,
      moneroBlockHash: block.hash.toLowerCase(),
      ...(previousStatementHash === undefined ? {} : { previousStatementHash }),
      ...(keyScope === undefined ? {} : { keyScope }),
    }),
  }
}

type RehearsedOutputs = {
  readonly algorithm: string
  readonly wkdKey: Uint8Array
  readonly readmeSource: string
}

async function rehearseOutputs(
  input: {
    readonly paths: OutputPaths
    readonly mailArmor: string
    readonly publicKey: string
    readonly fingerprint: string
    readonly priorFingerprints: readonly string[]
    readonly canaryModuleSource: string
    readonly days: number
    readonly moneroBlockHeight: number
    readonly moneroBlockHash: string
    readonly previousStatementHash?: string
    readonly mailFingerprint: string
    readonly mailHref: string
    readonly signaturePolicy: ReturnType<typeof signaturePolicy>
  },
  deps: RenewDeps
): Promise<RehearsedOutputs> {
  try {
    const algorithm = await deps.algorithmFromPublicKey(input.publicKey)
    const wkdKey = await deps.binaryFromPublicKey(input.mailArmor)
    const readmeSource = await readFile(input.paths.readme, {
      encoding: "utf8",
    })

    const signedAt = nowIsoUtc()
    const signedOn = signedAt.slice(0, 10)
    const renewBy = addIsoDays(signedOn, input.days)

    patchReadmeBadge(
      readmeSource,
      buildRenewByBadge({
        renewBy,
        siteOrigin: canary.siteOrigin,
        statementHref: canary.statementHref,
      })
    )
    patchReadmeProofDate(
      readmeSource,
      buildReadmeProofDate({
        moneroBlockHeight: input.moneroBlockHeight,
        moneroBlockHash: input.moneroBlockHash,
      })
    )
    await deps.formatCanaryModule(
      patchCanarySource(input.canaryModuleSource, {
        fingerprint: input.fingerprint,
        priorFingerprints: input.priorFingerprints,
        algorithm,
        signedOn,
        signedAt,
        renewBy,
        moneroBlockHeight: input.moneroBlockHeight,
        moneroBlockHash: input.moneroBlockHash,
        previousStatementHash: input.previousStatementHash ?? null,
      }),
      input.paths.canaryModule
    )
    buildSecurityTxt({
      email: canary.email,
      fingerprint: input.mailFingerprint,
      siteOrigin: canary.siteOrigin,
      publicKeyHref: input.mailHref,
      expires: renewBy,
      policyUrl: `${canary.siteOrigin}${securityPolicyHref}`,
    })
    buildSecurityPolicy({
      name: canary.name,
      email: canary.email,
      fingerprint: input.mailFingerprint,
      siteOrigin: canary.siteOrigin,
      publicKeyHref: input.mailHref,
      statementHref: canary.statementHref,
    })
    buildWkdPolicy(canary.email)
    const signature = {
      mailFingerprint: input.mailFingerprint,
      signingFingerprint: input.fingerprint,
      siteOrigin: canary.siteOrigin,
      policy: input.signaturePolicy,
    }
    buildEmailSignatureText(signature)
    buildEmailSignatureHtml(signature)

    return { algorithm, wkdKey, readmeSource }
  } catch (error) {
    throw new Error(
      [
        `Renewal aborted before the first touch: ${errorMessage(error)}`,
        "  Every output file was rehearsed against provisional values first, so this",
        "  would have failed after both touches; the card was not asked to sign anything.",
        "  Fix the file above and re-run renew.",
      ].join("\n"),
      { cause: error }
    )
  }
}

function assertMoneroAdvance(height: number, checkedAt: string): void {
  if (height <= canary.moneroBlockHeight) {
    throw new Error(
      `Monero block height ${height} does not advance published height ${canary.moneroBlockHeight}`
    )
  }

  const elapsedDays = Math.max(
    1,
    (Date.parse(checkedAt) - Date.parse(canary.signedAt)) / MS_PER_DAY
  )
  const maximumAdvance = Math.ceil(elapsedDays * 900 + 120)
  if (height - canary.moneroBlockHeight > maximumAdvance) {
    throw new Error(
      `Monero block advance ${height - canary.moneroBlockHeight} is implausible for ${elapsedDays.toFixed(1)} days`
    )
  }
}

function assertLoadedCanaryIsCurrent(source: string, signedAt: string): void {
  if (source.includes(`signedAt: "${signedAt}"`)) return
  throw new Error(
    [
      "lib/canary/canary.ts changed after this renewal loaded it; another renewal probably finished meanwhile.",
      "  Re-run renew so it starts from the current statement. The card was not asked to sign anything.",
    ].join("\n")
  )
}

async function assertUnchangedSinceRead(
  paths: OutputPaths,
  statement: string | undefined,
  canaryModuleSource: string
): Promise<void> {
  const current = existsSync(paths.statement)
    ? await readFile(paths.statement, "utf8")
    : undefined
  const moduleSource = await readFile(paths.canaryModule, "utf8")
  if (current === statement && moduleSource === canaryModuleSource) return
  throw new Error(
    [
      "public/canary.asc or lib/canary/canary.ts changed while this renewal was signing.",
      "  Nothing was written; the new signatures chain to a statement that is no longer current.",
      "  Re-run renew.",
    ].join("\n")
  )
}

function assertRotationAllowed(anchorDirectory: string): void {
  const { policy } = loadAnchor(anchorDirectory)
  if (policy.phase === "legacy") return
  throw new Error(
    [
      "Refusing --rotate: the post-quantum trust policy is active.",
      `  Epoch ${String(policy.epoch)} (${policy.phase}) pins the classical key and needs it to co-sign every policy.`,
      "Replacing it needs a new policy epoch the current keys authorize, which is an owner decision this command does not make.",
      "Nothing was read from the card, signed or written.",
    ].join("\n")
  )
}

function assertKeyContinuity(fingerprint: string, rotate: boolean): void {
  if (fingerprint === canary.fingerprint || rotate) {
    return
  }

  throw new Error(
    [
      "The signing key does not match the published canary.",
      `  Published ${canary.fingerprint}`,
      `  Signing   ${fingerprint}`,
      "Insert the card that holds the published key and re-run.",
      "If replacing the key is deliberate: while the post-quantum policy is legacy, re-run with --rotate;",
      "once it is active, --rotate is refused and a replacement needs a new policy epoch (docs/security/PQC_CEREMONY.md).",
    ].join("\n")
  )
}

async function assertKeyIdentity(
  publicKey: string,
  deps: RenewDeps
): Promise<void> {
  const expected = `${canary.name} <${canary.email}>`
  const primaryUserId = await deps.primaryUserIdFromPublicKey(publicKey)
  if (primaryUserId === expected) {
    return
  }

  throw new Error(
    [
      "The signing key does not certify the canary identity.",
      `  Expected ${expected}`,
      `  Card key ${primaryUserId}`,
      "  Only the canary key may sign canary content, and this is not it.",
      "  Insert the canary card and re-run renew; the card was not asked to sign anything.",
    ].join("\n")
  )
}

function assertArchivesReadable(archiveDir: string): void {
  listCanaryArchives(archiveDir)
}

async function assertPublishableArmor(
  armored: string,
  label: string,
  consequence: string,
  deps: RenewDeps
): Promise<void> {
  if ((await deps.canonicalArmor(armored)) === armored) return
  throw new Error(
    [
      `${label} would not be in the canonical armor verify-asc requires (canonicalArmor in lib/openpgp-armor.ts), so the build would reject it.`,
      `  ${consequence}`,
    ].join("\n")
  )
}

function strandedBeside(paths: OutputPaths, suffix: string): string[] {
  return Object.values(paths)
    .map((path) => `${path}${suffix}`)
    .filter((path) => existsSync(path))
}

function assertNoStrandedFiles(paths: OutputPaths): void {
  const backups = strandedBeside(paths, backupSuffix)
  if (backups.length > 0) {
    throw new Error(
      [
        "A previous renewal left the original of a file it was replacing beside it:",
        ...backups.map((path) => `  ${path}`),
        "  It either could not put the original back or could not clean up after itself.",
        `  Compare each file with its ${backupSuffix} copy, keep the one you want, delete the`,
        `  ${backupSuffix} copy, then re-run renew.`,
        `  Renewal will not start while a ${backupSuffix} copy is present, because replacing`,
        "  the file again would overwrite the only remaining copy of the original.",
        "  The card was not asked for anything.",
      ].join("\n")
    )
  }

  const staged = strandedBeside(paths, stagedSuffix)
  if (staged.length > 0) {
    throw new Error(
      [
        "A previous renewal was interrupted after staging its output beside the file it would replace:",
        ...staged.map((path) => `  ${path}`),
        `  A ${stagedSuffix} file holds output that run never published; the file beside it is unchanged.`,
        "  Delete each file above, then re-run renew.",
        "  Renewal will not start while one is present, because staging would fail on it after both touches.",
        "  The card was not asked for anything.",
      ].join("\n")
    )
  }
}

async function planArchive(
  paths: OutputPaths
): Promise<readonly PendingWrite[]> {
  const statement = await readOptionalFile(paths.statement)
  if (statement === undefined) {
    return []
  }

  const publicKey = await readFile(paths.publicKey, "utf8")

  return [
    { path: paths.archiveStatement, data: statement },
    { path: paths.archiveKey, data: publicKey },
  ]
}

async function readOptionalFile(path: string): Promise<string | undefined> {
  try {
    return await readFile(path, "utf8")
  } catch (error) {
    if (isEnoent(error)) {
      return undefined
    }

    throw error
  }
}

function isEnoent(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ENOENT"
  )
}

async function assertArchivable(
  archive: readonly PendingWrite[]
): Promise<void> {
  for (const write of archive) {
    if (!existsSync(write.path)) {
      continue
    }

    const existing = await readFile(write.path, "utf8")
    if (existing !== write.data) {
      const name = basename(write.path)
      throw new Error(
        [
          `public/canary/${name} already holds different content; refusing to overwrite archived history.`,
          `  It differs from the file this run would archive there, and lib/canary/canary.ts still`,
          `  names ${canary.signedOn} as the published statement.`,
          "  Either the archived file was edited, or a renewal replaced public/canary.asc",
          "  without lib/canary/canary.ts following it.",
          `  Compare the two, put the ${canary.signedOn} pair back under public/canary/,`,
          "  then re-run renew.",
        ].join("\n")
      )
    }
  }
}

async function discardStaged(paths: readonly string[]): Promise<void> {
  for (const path of paths) {
    await rm(path, { force: true })
  }
}

async function discardBackups(paths: readonly string[]): Promise<void> {
  for (const path of paths) {
    await rm(path, { force: true })
  }
}

type Displaced = {
  readonly path: string
  readonly backupPath: string | undefined
}

async function rollbackDisplaced(
  displaced: readonly Displaced[]
): Promise<readonly Displaced[]> {
  const stranded: Displaced[] = []

  for (const entry of [...displaced].reverse()) {
    try {
      if (entry.backupPath === undefined) {
        await rm(entry.path, { force: true })
      } else {
        await rename(entry.backupPath, entry.path)
      }
    } catch {
      stranded.push(entry)
    }
  }

  return stranded
}

function failedCommitError(
  failedPath: string,
  displaced: readonly Displaced[],
  stranded: readonly Displaced[],
  cause: unknown
): Error {
  const restored = displaced
    .filter((entry) => !stranded.includes(entry))
    .map((entry) => entry.path)

  if (stranded.length === 0) {
    return new Error(
      [
        `Renewal failed while replacing ${failedPath}.`,
        restored.length === 0
          ? "  No file had been replaced yet."
          : `  Rolled back to what it held before the run: ${restored.join(", ")}`,
        "  Nothing is half-published and the staged files were discarded.",
        `  Fix ${failedPath} and re-run renew; the touches this run spent are gone.`,
      ].join("\n"),
      { cause }
    )
  }

  return new Error(
    [
      `Renewal failed while replacing ${failedPath}, and the rollback could not finish.`,
      "  These files still hold what this run wrote:",
      ...stranded.map((entry) =>
        entry.backupPath === undefined
          ? `    ${entry.path} (nothing was there before the run)`
          : `    ${entry.path} (its original is at ${entry.backupPath})`
      ),
      restored.length === 0
        ? "  No other file was replaced."
        : `  Every other replaced file was put back: ${restored.join(", ")}`,
      `  Restore each file above from its ${backupSuffix} copy, or delete that copy if the`,
      "  new file is the one you want, then re-run renew.",
      `  Renewal refuses to start while a ${backupSuffix} copy remains.`,
    ].join("\n"),
    { cause }
  )
}

async function abortCommit(
  failedPath: string,
  displaced: readonly Displaced[],
  staged: readonly string[],
  cause: unknown
): Promise<Error> {
  const stranded = await rollbackDisplaced(displaced)
  await discardStaged(staged)
  return failedCommitError(failedPath, displaced, stranded, cause)
}

async function commitWrites(writes: readonly PendingWrite[]): Promise<void> {
  const staged: string[] = []

  try {
    for (const write of writes) {
      await mkdir(dirname(write.path), { recursive: true })
      const stagedPath = `${write.path}${stagedSuffix}`
      await writeFile(stagedPath, write.data, {
        flag: "wx",
        mode: 0o600,
        flush: true,
      })
      staged.push(stagedPath)
    }
  } catch (error) {
    await discardStaged(staged)
    throw error
  }

  const occupied = writes
    .map((write) => `${write.path}${backupSuffix}`)
    .filter((path) => lstatSync(path, { throwIfNoEntry: false }) !== undefined)
  if (occupied.length > 0) {
    await discardStaged(staged)
    throw new Error(
      [
        `A ${backupSuffix} copy appeared beside an output during this renewal:`,
        ...occupied.map((path) => `  ${path}`),
        "  Nothing was replaced, and that copy is untouched. Find what wrote it,",
        "  keep or delete it, then re-run renew; the signatures from this run are discarded.",
      ].join("\n")
    )
  }

  const displaced: Displaced[] = []

  for (const write of writes) {
    const existing = lstatSync(write.path, { throwIfNoEntry: false })
    const backupPath =
      existing !== undefined && !existing.isDirectory()
        ? `${write.path}${backupSuffix}`
        : undefined

    if (backupPath !== undefined) {
      try {
        await rename(write.path, backupPath)
      } catch (error) {
        throw await abortCommit(write.path, displaced, staged, error)
      }
      displaced.push({ path: write.path, backupPath })
    }

    try {
      await rename(`${write.path}${stagedSuffix}`, write.path)
    } catch (error) {
      throw await abortCommit(write.path, displaced, staged, error)
    }

    if (backupPath === undefined) {
      displaced.push({ path: write.path, backupPath: undefined })
    }
  }

  await discardBackups(
    displaced
      .map((entry) => entry.backupPath)
      .filter((path) => path !== undefined)
  )
}

async function writeCanaryFiles(fields: {
  readonly mailHref: string
  readonly mailFingerprint: string
  readonly signaturePolicy: SignaturePolicy | undefined
  readonly formatCanaryModule: RenewDeps["formatCanaryModule"]
  readonly canaryModuleSource: string
  readonly paths: OutputPaths
  readonly rehearsed: RehearsedOutputs
  readonly publicKey: string
  readonly signedStatement: string
  readonly securityTxt: string
  readonly fingerprint: string
  readonly priorFingerprints: readonly string[]
  readonly signedOn: string
  readonly signedAt: string
  readonly renewBy: string
  readonly moneroBlockHeight: number
  readonly moneroBlockHash: string
  readonly previousStatementHash?: string
  readonly archive: readonly PendingWrite[]
}): Promise<void> {
  const paths = fields.paths
  const algorithm = fields.rehearsed.algorithm

  await assertArchivable(fields.archive)

  const readme = patchReadmeProofDate(
    patchReadmeBadge(
      fields.rehearsed.readmeSource,
      buildRenewByBadge({
        renewBy: fields.renewBy,
        siteOrigin: canary.siteOrigin,
        statementHref: canary.statementHref,
      })
    ),
    buildReadmeProofDate({
      moneroBlockHeight: fields.moneroBlockHeight,
      moneroBlockHash: fields.moneroBlockHash,
    })
  )

  const source = patchCanarySource(fields.canaryModuleSource, {
    fingerprint: fields.fingerprint,
    priorFingerprints: fields.priorFingerprints,
    algorithm,
    signedOn: fields.signedOn,
    signedAt: fields.signedAt,
    renewBy: fields.renewBy,
    moneroBlockHeight: fields.moneroBlockHeight,
    moneroBlockHash: fields.moneroBlockHash,
    previousStatementHash: fields.previousStatementHash ?? null,
  })
  const formatted = await fields.formatCanaryModule(source, paths.canaryModule)

  const signature = {
    mailFingerprint: fields.mailFingerprint,
    signingFingerprint: fields.fingerprint,
    siteOrigin: canary.siteOrigin,
    policy: fields.signaturePolicy,
  }

  await commitWrites([
    ...fields.archive,
    { path: paths.publicKey, data: fields.publicKey },
    { path: paths.statement, data: fields.signedStatement },
    { path: paths.securityTxt, data: fields.securityTxt },
    {
      path: paths.securityPolicy,
      data: buildSecurityPolicy({
        name: canary.name,
        email: canary.email,
        fingerprint: fields.mailFingerprint,
        siteOrigin: canary.siteOrigin,
        publicKeyHref: fields.mailHref,
        statementHref: canary.statementHref,
      }),
    },
    { path: paths.wkdKey, data: fields.rehearsed.wkdKey },
    { path: paths.wkdPolicy, data: buildWkdPolicy(canary.email) },
    {
      path: paths.signatureText,
      data: buildEmailSignatureText(signature),
    },
    {
      path: paths.signatureHtml,
      data: buildEmailSignatureHtml(signature),
    },
    { path: paths.readme, data: readme },
    { path: paths.canaryModule, data: formatted },
  ])
}
