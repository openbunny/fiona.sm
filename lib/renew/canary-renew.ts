import { existsSync, lstatSync } from "node:fs"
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

import { canary } from "@/lib/canary/canary"
import { archiveKeyName, listCanaryArchives } from "@/lib/canary/canary-history"
import {
  type CanaryState,
  canaryStatePath,
  parseCanaryStateText,
  serializeCanaryState,
} from "@/lib/canary/canary-state"
import type { Custody, KeyScope } from "@/lib/canary/statement-scope"
import { errorMessage } from "@/lib/error-message"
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
  assertSignedBySelection,
  loadSigningContext,
} from "@/lib/renew/signing-profile"
import { localSite } from "@/lib/pqc/site"
import { sha256Hex } from "@/lib/pqc/policy"
import { loadAnchor } from "@/lib/pqc/anchor"
import { withSigningLock } from "@/lib/renew/signing-lock"
import { buildSecurityTxt } from "@/lib/publish/security-txt"
import { confirmationDepth, fetchConfirmedBlock } from "@/lib/renew/monero"
import {
  algorithmFromPublicKey,
  asClearsignedBody,
  binaryFromPublicKey,
  canonicalArmor,
  fingerprintFromPublicKey,
  primaryUserIdFromPublicKey,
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
  readonly verifyClearsignedBlock: typeof verifyClearsignedBlock
  readonly canonicalArmor: typeof canonicalArmor
  readonly fingerprintFromPublicKey: typeof fingerprintFromPublicKey
  readonly algorithmFromPublicKey: typeof algorithmFromPublicKey
  readonly binaryFromPublicKey: typeof binaryFromPublicKey
  readonly primaryUserIdFromPublicKey: typeof primaryUserIdFromPublicKey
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
  readonly canaryState: string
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
    canaryState: join(root, canaryStatePath),
  }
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

const productionDeps: RenewDeps = {
  root: process.cwd(),
  sleep: sleepMilliseconds,
  fetchConfirmedBlock,
  cardSigningKey,
  exportPublicKey,
  clearsignWithCard,
  verifyClearsignedBlock,
  canonicalArmor,
  fingerprintFromPublicKey,
  algorithmFromPublicKey,
  binaryFromPublicKey,
  primaryUserIdFromPublicKey,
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
  const outgoingStatement = await readOptionalFile(paths.statement)
  const previousStatementHash =
    outgoingStatement === undefined
      ? undefined
      : sha256Hex(Buffer.from(outgoingStatement, "utf8"))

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

  const stateSource = await readFile(paths.canaryState, "utf8")
  const loadedState = parseCanaryStateText(stateSource)
  assertLoadedCanaryIsCurrent(loadedState, deps.loadedCanarySignedAt)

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
      ? loadedState.priorFingerprints
      : [...loadedState.priorFingerprints, canary.fingerprint]

  log?.info("Rehearsing outputs against provisional values\u2026")
  const outputsFor = (
    inputs: RehearsedInputs,
    signedAt: string,
    renewBy: string
  ): RenderedOutputs =>
    renderOutputs({
      readmeSource: inputs.readmeSource,
      state: {
        fingerprint,
        priorFingerprints,
        algorithm: inputs.algorithm,
        signedAt,
        renewBy,
        ...(previousStatementHash === undefined
          ? {}
          : { previousStatementHash }),
        moneroBlockHeight: block.height,
        moneroBlockHash: block.hash,
      },
      mailFingerprint,
      mailHref,
      signaturePolicy: emailPolicy,
    })
  const rehearsed = await beforeFirstTouch(async () => {
    const inputs: RehearsedInputs = {
      algorithm: await deps.algorithmFromPublicKey(publicKey),
      wkdKey: await deps.binaryFromPublicKey(mailArmor),
      readmeSource: await readFile(paths.readme, "utf8"),
    }
    const provisionalSignedAt = nowIsoUtc()
    outputsFor(
      inputs,
      provisionalSignedAt,
      addIsoDays(provisionalSignedAt.slice(0, 10), options.days)
    )
    return inputs
  })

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
    const verified = await deps.verifyClearsignedBlock(wrapper, publicKey)
    assertSignedBySelection(verified, { primary: fingerprint, signer: key })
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

  const outputs = outputsFor(rehearsed, recordedSignedAt, statement.renewBy)

  log?.info("Clearsigning security.txt\u2026")
  const { wrapper: securityTxt } = await signAndVerify(
    outputs.securityTxt,
    "public/.well-known/security.txt"
  )

  await assertUnchangedSinceRead(paths, outgoingStatement, stateSource)

  log?.info("Writing all output files\u2026")
  await assertArchivable(archive)
  await commitWrites([
    ...archive,
    { path: paths.publicKey, data: publicKey },
    { path: paths.statement, data: signedStatement },
    { path: paths.securityTxt, data: securityTxt },
    { path: paths.securityPolicy, data: outputs.securityPolicy },
    { path: paths.wkdKey, data: rehearsed.wkdKey },
    { path: paths.wkdPolicy, data: outputs.wkdPolicy },
    { path: paths.signatureText, data: outputs.signatureText },
    { path: paths.signatureHtml, data: outputs.signatureHtml },
    { path: paths.readme, data: outputs.readme },
    { path: paths.canaryState, data: outputs.canaryState },
  ])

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
    `Updated ${canaryStatePath}`,
    "Updated README.md (renew-by badge and proof-of-date example)",
    `Fingerprint ${fingerprint}`,
    fingerprint === canary.fingerprint
      ? "Key unchanged"
      : `Key rotated from ${canary.fingerprint}`,
    `signedAt ${recordedSignedAt} renewBy ${statement.renewBy}`,
    `Monero ${block.height} ${block.hash}`,
    ...[
      ...(context.pinned.policy.phase === "legacy"
        ? []
        : [
            "run the justfile recipe pqc-resign; the active post-quantum policy needs every changed artifact re-signed",
          ]),
      "run the justfile recipes quality and bun-e2e",
    ].map((step, index) => `${index === 0 ? "Next" : "Then"}: ${step}`),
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
      moneroBlockHash: block.hash,
      ...(previousStatementHash === undefined ? {} : { previousStatementHash }),
      ...(keyScope === undefined ? {} : { keyScope }),
    }),
  }
}

type RehearsedInputs = {
  readonly algorithm: string
  readonly wkdKey: Uint8Array
  readonly readmeSource: string
}

type RenderedOutputs = {
  readonly readme: string
  readonly canaryState: string
  readonly securityTxt: string
  readonly securityPolicy: string
  readonly wkdPolicy: string
  readonly signatureText: string
  readonly signatureHtml: string
}

function renderOutputs(input: {
  readonly readmeSource: string
  readonly state: CanaryState
  readonly mailFingerprint: string
  readonly mailHref: string
  readonly signaturePolicy: SignaturePolicy | undefined
}): RenderedOutputs {
  const { state } = input
  const signature = {
    mailFingerprint: input.mailFingerprint,
    signingFingerprint: state.fingerprint,
    siteOrigin: canary.siteOrigin,
    policy: input.signaturePolicy,
  }

  return {
    readme: patchReadmeProofDate(
      patchReadmeBadge(
        input.readmeSource,
        buildRenewByBadge({
          renewBy: state.renewBy,
          siteOrigin: canary.siteOrigin,
          statementHref: canary.statementHref,
        })
      ),
      buildReadmeProofDate({
        moneroBlockHeight: state.moneroBlockHeight,
        moneroBlockHash: state.moneroBlockHash,
      })
    ),
    canaryState: serializeCanaryState(state),
    securityTxt: buildSecurityTxt({
      email: canary.email,
      fingerprint: input.mailFingerprint,
      siteOrigin: canary.siteOrigin,
      publicKeyHref: input.mailHref,
      expires: state.renewBy,
      policyUrl: `${canary.siteOrigin}${securityPolicyHref}`,
    }),
    securityPolicy: buildSecurityPolicy({
      name: canary.name,
      email: canary.email,
      fingerprint: input.mailFingerprint,
      siteOrigin: canary.siteOrigin,
      publicKeyHref: input.mailHref,
      statementHref: canary.statementHref,
    }),
    wkdPolicy: buildWkdPolicy(canary.email),
    signatureText: buildEmailSignatureText(signature),
    signatureHtml: buildEmailSignatureHtml(signature),
  }
}

async function beforeFirstTouch<T>(rehearse: () => Promise<T>): Promise<T> {
  try {
    return await rehearse()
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

function assertLoadedCanaryIsCurrent(
  stored: CanaryState,
  loadedSignedAt: string
): void {
  if (stored.signedAt === loadedSignedAt) return
  throw new Error(
    [
      `${canaryStatePath} changed after this renewal loaded it: signedAt is ${stored.signedAt}, not ${loadedSignedAt}.`,
      "  Re-run renew so it starts from the current statement. The card was not asked to sign anything.",
    ].join("\n")
  )
}

async function assertUnchangedSinceRead(
  paths: OutputPaths,
  statement: string | undefined,
  stateSource: string
): Promise<void> {
  if (
    (await readOptionalFile(paths.statement)) === statement &&
    (await readFile(paths.canaryState, "utf8")) === stateSource
  )
    return
  throw new Error(
    [
      `public/canary.asc or ${canaryStatePath} changed while this renewal was signing.`,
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
  const expected = canary.userId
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
          `  It differs from the file this run would archive there, and ${canaryStatePath} still`,
          `  names ${canary.signedOn} as the published statement.`,
          "  Either the archived file was edited, or a renewal replaced public/canary.asc",
          `  without ${canaryStatePath} following it.`,
          `  Compare the two, put the ${canary.signedOn} pair back under public/canary/,`,
          "  then re-run renew.",
        ].join("\n")
      )
    }
  }
}

async function removeAll(paths: readonly string[]): Promise<void> {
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
  await removeAll(staged)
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
    await removeAll(staged)
    throw error
  }

  const occupied = writes
    .map((write) => `${write.path}${backupSuffix}`)
    .filter((path) => lstatSync(path, { throwIfNoEntry: false }) !== undefined)
  if (occupied.length > 0) {
    await removeAll(staged)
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

  await removeAll(
    displaced
      .map((entry) => entry.backupPath)
      .filter((path) => path !== undefined)
  )
}
