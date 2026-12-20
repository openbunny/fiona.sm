import { writeFileAtomically } from "@/lib/atomic-write"
import {
  canonicalArmor,
  fingerprintFromPublicKey,
  type VerifiedSignature,
} from "@/lib/openpgp-armor"
import { sha256Hex } from "@/lib/pqc/policy"
import {
  maxArtifactBytes,
  readRegularFile,
  readRequiredFile,
} from "@/lib/pqc/site"
import {
  cardSigningKey,
  exportPublicKey,
  type Logger,
} from "@/lib/renew/gpg-card"
import {
  assertSignedBySelection,
  loadSigningContext,
  type SigningOptions,
} from "@/lib/renew/signing-profile"
import { withSigningLock } from "@/lib/signing-lock"

export type SigningContext = Awaited<ReturnType<typeof loadSigningContext>>

export type CardSigningDeps = {
  readonly canonicalArmor: typeof canonicalArmor
  readonly cardSigningKey: typeof cardSigningKey
  readonly exportPublicKey: typeof exportPublicKey
  readonly fingerprintFromPublicKey: typeof fingerprintFromPublicKey
  readonly loadSigningContext: typeof loadSigningContext
  readonly root: string
}

export const cardSigningDeps: CardSigningDeps = {
  canonicalArmor,
  cardSigningKey,
  exportPublicKey,
  fingerprintFromPublicKey,
  loadSigningContext,
  root: process.cwd(),
}

export type CardSignature<Verified> = {
  readonly command: string
  readonly outputPath: string
  readonly publicKeyPath: string
  readonly selection: SigningOptions
  readonly logger?: Logger | undefined
  readonly sign: (key: string) => Promise<string>
  readonly verify: (signed: string, publicKey: string) => Promise<Verified>
  readonly accept?: (verified: Verified) => void
  readonly beforeWrite?: (context: SigningContext) => Promise<void>
}

async function readPublishedPublicKey(path: string): Promise<string> {
  try {
    const data = await readRequiredFile(path, maxArtifactBytes)
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
      data
    )
  } catch (error) {
    throw new Error(
      [
        `Cannot read the published public key at ${path}.`,
        "  The new signature must verify against this file before it is written,",
        "  and the card has not been asked to sign anything.",
        "  Run `bun run canary renew` first if this is a fresh checkout.",
      ].join("\n"),
      { cause: error }
    )
  }
}

function assertCardPrimary(
  fingerprint: string,
  primary: string,
  postQuantumActive: boolean,
  command: string
): void {
  if (fingerprint === primary) return

  const replacement = postQuantumActive
    ? [
        "  The post-quantum trust policy is active and pins this classical key, so",
        "  a replacement needs a new policy epoch, not `canary renew --rotate`.",
      ]
    : [
        "  If this key is a deliberate replacement, rotate the canary first with",
        `  \`bun run canary renew --rotate\` and re-run ${command} afterward.`,
      ]
  throw new Error(
    [
      `The card certificate does not match the primary fingerprint selected for ${command}.`,
      `  Expected ${primary}`,
      `  Card     ${fingerprint}`,
      ...replacement,
      "  Nothing has been signed.",
    ].join("\n")
  )
}

export async function assertPublishableArmor(
  canonicalize: typeof canonicalArmor,
  armored: string,
  label: string,
  consequence: string
): Promise<void> {
  if ((await canonicalize(armored)) === armored) return
  throw new Error(
    [
      `${label} would not be in the canonical armor verify-asc requires (canonicalArmor in lib/openpgp-armor.ts), so the build would reject it.`,
      `  ${consequence}`,
    ].join("\n")
  )
}

async function existingDigest(path: string): Promise<string | undefined> {
  const bytes = await readRegularFile(path, maxArtifactBytes)
  return bytes === undefined ? undefined : sha256Hex(bytes)
}

export function withLockedSigningContext<T>(
  deps: Pick<CardSigningDeps, "loadSigningContext" | "root">,
  selection: SigningOptions,
  initial: SigningContext,
  work: (context: SigningContext) => Promise<T>
): Promise<T> {
  return withSigningLock(initial.root, async () => {
    const current = await deps.loadSigningContext(deps.root, selection)
    if (
      current.pinned.sha256 !== initial.pinned.sha256 ||
      current.root !== initial.root
    ) {
      throw new Error(
        "The signing policy changed before the signing lock was acquired"
      )
    }
    return work(current)
  })
}

export async function writeCardSignature<
  Verified extends Omit<VerifiedSignature, "signatureCreatedAt">,
>(
  request: CardSignature<Verified>,
  context: SigningContext,
  deps: CardSigningDeps
): Promise<string> {
  const log = request.logger
  const previous = await existingDigest(request.outputPath)
  const publishedPublicKey = await readPublishedPublicKey(request.publicKeyPath)

  if (
    context.certificate !== undefined &&
    publishedPublicKey !== context.certificate
  ) {
    throw new Error(
      "The published certificate differs from the exact policy certificate"
    )
  }

  const key = await deps.cardSigningKey(log)
  if (key !== context.selected) {
    throw new Error(
      `Card signing fingerprint ${key} differs from selected fingerprint ${context.selected}`
    )
  }
  log?.info("Exporting the public key…")
  const fingerprint = await deps.fingerprintFromPublicKey(
    await deps.exportPublicKey(key)
  )
  assertCardPrimary(
    fingerprint,
    context.primary,
    context.pinned.policy.phase !== "legacy",
    request.command
  )

  const signed = await request.sign(key)
  await assertPublishableArmor(
    deps.canonicalArmor,
    signed,
    request.outputPath,
    "Nothing was written."
  )

  log?.info(`Verifying the signature against ${request.publicKeyPath}…`)
  let verified: Verified
  try {
    verified = await request.verify(signed, publishedPublicKey)
  } catch (error) {
    throw new Error(
      [
        `The new signature does not verify against ${request.publicKeyPath}.`,
        `  Nothing was written to ${request.outputPath}.`,
        `  Re-run ${request.command}.`,
      ].join("\n"),
      { cause: error }
    )
  }
  assertSignedBySelection(verified, {
    primary: context.primary,
    signer: context.selected,
  })
  request.accept?.(verified)

  const finalContext = await deps.loadSigningContext(
    deps.root,
    request.selection
  )
  if (
    finalContext.pinned.sha256 !== context.pinned.sha256 ||
    (await readPublishedPublicKey(request.publicKeyPath)) !== publishedPublicKey
  ) {
    throw new Error(
      `Signing policy or public certificate changed during ${request.command}`
    )
  }
  await request.beforeWrite?.(finalContext)
  if ((await existingDigest(request.outputPath)) !== previous) {
    throw new Error(
      [
        `${request.outputPath} changed while this run was signing.`,
        `  Nothing was written; re-run ${request.command}.`,
      ].join("\n")
    )
  }
  await writeFileAtomically(request.outputPath, signed)
  return fingerprint
}
