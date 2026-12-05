import { randomUUID } from "node:crypto"
import { lstat, open, realpath, rename, rm } from "node:fs/promises"

import { dirname, join, resolve } from "node:path"

import { generateManifestText } from "@/lib/manifest/manifest-generate"
import {
  fingerprintFromPublicKey,
  verifyClearsignedBlock,
} from "@/lib/openpgp-armor"
import {
  cardSigningKey,
  clearsignWithCard,
  exportPublicKey,
  type Logger,
} from "@/lib/renew/gpg-card"
import { allowedClassicalHash } from "@/lib/pqc/evaluate"
import { loadSigningContext } from "@/lib/renew/signing-profile"
import { maxArtifactBytes, readRegularFile } from "@/lib/pqc/site"
import { sha256Hex } from "@/lib/pqc/policy"
import { withSigningLock } from "@/lib/renew/signing-lock"

type SigningContext = Awaited<ReturnType<typeof loadSigningContext>>
type SigningSelection = Parameters<typeof loadSigningContext>[1]

export type SignManifestOptions = SigningSelection & {
  readonly manifestPath: string
  readonly buildOutputDir: string
  readonly publicKeyPath: string
  readonly expectedSha256?: string
  readonly dryRun: boolean
  readonly logger?: Logger
}

export type SignManifestDeps = {
  readonly generateManifestText: typeof generateManifestText
  readonly cardSigningKey: typeof cardSigningKey
  readonly exportPublicKey: typeof exportPublicKey
  readonly clearsignWithCard: typeof clearsignWithCard
  readonly fingerprintFromPublicKey: typeof fingerprintFromPublicKey
  readonly verifyClearsignedBlock: typeof verifyClearsignedBlock
  readonly loadSigningContext: typeof loadSigningContext
  readonly root: string
}

const manifestLabel = "public/posts.asc"

const productionDeps: SignManifestDeps = {
  generateManifestText,
  cardSigningKey,
  exportPublicKey,
  clearsignWithCard,
  fingerprintFromPublicKey,
  verifyClearsignedBlock,
  loadSigningContext,
  root: process.cwd(),
}

async function readPublishedPublicKey(path: string): Promise<string> {
  try {
    const data = await readRegularFile(path, maxArtifactBytes)
    if (!data) throw new Error("Missing public certificate")
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
      data
    )
  } catch (error) {
    throw new Error(
      [
        `Cannot read the published public key at ${path}.`,
        "  The manifest must clearsign-verify against this file before it is written,",
        "  and the card has not been asked to sign anything.",
        "  Run `bun run canary renew` first if this is a fresh checkout, or pass",
        "  --public-key to point at the file.",
      ].join("\n"),
      { cause: error }
    )
  }
}

export function asClearsignedBody(text: string): string {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/[ \t]+$/, ""))
    .join("\n")
    .replace(/\n+$/, "")
}

function assertCardPrimary(
  fingerprint: string,
  primary: string,
  postQuantumActive: boolean
): void {
  if (fingerprint === primary) {
    return
  }

  const replacement = postQuantumActive
    ? [
        "  The post-quantum trust policy is active and pins this classical key, so",
        "  a replacement needs a new policy epoch, not `canary renew --rotate`.",
      ]
    : [
        "  If this key is a deliberate replacement, rotate the canary first with",
        "  `bun run canary renew --rotate` and re-run manifest sign afterward.",
      ]
  throw new Error(
    [
      "The card certificate does not match the primary fingerprint selected for manifest signing.",
      `  Expected ${primary}`,
      `  Card     ${fingerprint}`,

      ...replacement,
      "  Nothing has been signed.",
    ].join("\n")
  )
}

async function writeManifestAtomically(
  path: string,
  data: string
): Promise<void> {
  const stagedPath = `${path}.${randomUUID()}.tmp`
  const handle = await open(stagedPath, "wx", 0o600)
  try {
    try {
      await handle.writeFile(data, "utf8")
      await handle.sync()
    } finally {
      await handle.close()
    }
    await rename(stagedPath, path)
    const directory = await open(dirname(path), "r")
    try {
      await directory.sync()
    } finally {
      await directory.close()
    }
  } finally {
    await rm(stagedPath, { force: true })
  }
}

export async function signManifest(
  options: SignManifestOptions,
  deps: SignManifestDeps = productionDeps
): Promise<string> {
  const initial = await deps.loadSigningContext(deps.root, options)
  const candidate = options.candidateRoot !== undefined
  if (candidate) {
    await assertCandidateManifestPath(options.manifestPath, initial.root)
    if (!options.dryRun && options.expectedSha256 === undefined) {
      throw new Error(
        "Candidate signing requires the SHA-256 of the reviewed manifest"
      )
    }
  }
  const generate = (primary: string) => {
    options.logger?.info("Hashing built post content…")
    const plaintext = deps.generateManifestText({
      fingerprint: primary,
      buildOutputDir: options.buildOutputDir,
    })
    if (options.expectedSha256 !== undefined) {
      const digest = sha256Hex(Buffer.from(plaintext, "utf8"))
      if (digest !== options.expectedSha256) {
        throw new Error(
          `The generated manifest has SHA-256 ${digest}. The reviewed manifest requires ${options.expectedSha256}. Review the frozen inputs before signing.`
        )
      }
    }
    return plaintext
  }

  if (options.dryRun) {
    return generate(initial.primary)
  }

  return withSigningLock(initial.root, async () => {
    const current = await deps.loadSigningContext(deps.root, options)
    if (
      current.pinned.sha256 !== initial.pinned.sha256 ||
      current.root !== initial.root
    ) {
      throw new Error(
        "The signing policy changed before the manifest lock was acquired"
      )
    }
    return signUnderLock(options, deps, generate(current.primary), current)
  })
}

async function assertCandidateManifestPath(
  path: string,
  root: string
): Promise<void> {
  const target = join(root, "public", "posts.asc")
  if (
    resolve(path) !== target ||
    (await realpath(dirname(path))) !== dirname(target) ||
    (
      await lstat(path).catch((error: NodeJS.ErrnoException) => {
        if (error.code === "ENOENT") return undefined
        throw error
      })
    )?.isFile() === false
  ) {
    throw new Error(
      "Candidate manifest must be public/posts.asc inside the private candidate root"
    )
  }
}

async function existingDigest(path: string): Promise<string | undefined> {
  const bytes = await readRegularFile(path, maxArtifactBytes)
  return bytes === undefined ? undefined : sha256Hex(bytes)
}

async function signUnderLock(
  options: SignManifestOptions,
  deps: SignManifestDeps,
  plaintext: string,
  context: SigningContext
): Promise<string> {
  const log = options.logger
  const previous = await existingDigest(options.manifestPath)
  const publishedPublicKey = await readPublishedPublicKey(options.publicKeyPath)

  if (
    context.certificate !== undefined &&
    publishedPublicKey !== context.certificate
  ) {
    throw new Error(
      "The public manifest certificate differs from the exact policy certificate"
    )
  }

  log?.info("Reading the signing key from the OpenPGP card…")
  const key = await deps.cardSigningKey(log)
  if (key !== context.selected) {
    throw new Error(
      `Card signing fingerprint ${key} differs from selected fingerprint ${context.selected}`
    )
  }
  log?.info("Exporting the public key…")
  const cardPublicKey = await deps.exportPublicKey(key)
  const fingerprint = await deps.fingerprintFromPublicKey(cardPublicKey)
  assertCardPrimary(
    fingerprint,
    context.primary,
    context.pinned.policy.phase !== "legacy"
  )

  log?.info("Clearsigning the manifest…")
  const signed = await deps.clearsignWithCard(
    plaintext,
    key,
    manifestLabel,
    log
  )

  log?.info(`Verifying the signature against ${options.publicKeyPath}…`)
  let verified: Awaited<ReturnType<typeof verifyClearsignedBlock>>
  try {
    verified = await deps.verifyClearsignedBlock(signed, publishedPublicKey)
  } catch (error) {
    throw new Error(
      [
        `The new signature does not clearsign-verify against ${options.publicKeyPath}.`,
        `  Nothing was written to ${options.manifestPath}.`,
        "  Re-run manifest sign.",
      ].join("\n"),
      { cause: error }
    )
  }

  const profile = context.pinned.policy.identities.find(
    (identity) => identity.role === "classical"
  )?.classicalProfile
  if (
    verified.primaryFingerprint.toUpperCase() !== context.primary ||
    verified.signerFingerprint.toUpperCase() !== context.selected ||
    (profile && !allowedClassicalHash(profile, verified.hashAlgorithm))
  ) {
    throw new Error(
      "Verified manifest signer or digest algorithm differs from the selected classical profile"
    )
  }
  if (asClearsignedBody(verified.cleartext) !== asClearsignedBody(plaintext)) {
    throw new Error(
      [
        "The signed manifest's body is not the manifest that was generated.",
        `  Nothing was written to ${options.manifestPath}.`,
        "  Re-run manifest sign.",
      ].join("\n")
    )
  }

  const finalContext = await deps.loadSigningContext(deps.root, options)
  if (
    finalContext.pinned.sha256 !== context.pinned.sha256 ||
    (await readPublishedPublicKey(options.publicKeyPath)) !== publishedPublicKey
  ) {
    throw new Error(
      "Signing policy or public certificate changed during manifest signing"
    )
  }
  if (options.candidateRoot !== undefined)
    await assertCandidateManifestPath(options.manifestPath, finalContext.root)
  if ((await existingDigest(options.manifestPath)) !== previous) {
    throw new Error(
      [
        `${options.manifestPath} changed while this run was signing.`,
        "  Nothing was written; re-run manifest sign.",
      ].join("\n")
    )
  }
  await writeManifestAtomically(options.manifestPath, signed)

  return [
    `Wrote ${options.manifestPath}`,
    `Fingerprint ${fingerprint}`,
    "Run: bun run manifest verify",
    "",
  ].join("\n")
}
