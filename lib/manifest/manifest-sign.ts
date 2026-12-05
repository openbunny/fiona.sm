import { randomUUID } from "node:crypto"
import { readFile, rename, rm, writeFile } from "node:fs/promises"

import { join } from "node:path"

import { canary } from "@/lib/canary/canary"
import { generateManifestText } from "@/lib/manifest/manifest-generate"
import {
  fingerprintFromPublicKey,
  verifyClearsigned,
} from "@/lib/openpgp-armor"
import {
  cardSigningKey,
  clearsignWithCard,
  exportPublicKey,
  type Logger,
} from "@/lib/renew/gpg-card"
import { loadAnchor } from "@/lib/pqc/anchor"
import { withSigningLock } from "@/lib/renew/signing-lock"

export type SignManifestOptions = {
  readonly manifestPath: string
  readonly buildOutputDir: string
  readonly publicKeyPath: string
  readonly dryRun: boolean
  readonly logger?: Logger
}

export type SignManifestDeps = {
  readonly generateManifestText: typeof generateManifestText
  readonly cardSigningKey: typeof cardSigningKey
  readonly exportPublicKey: typeof exportPublicKey
  readonly clearsignWithCard: typeof clearsignWithCard
  readonly fingerprintFromPublicKey: typeof fingerprintFromPublicKey
  readonly verifyClearsigned: typeof verifyClearsigned
  readonly postQuantumActive: () => boolean
  readonly root: string
}

const manifestLabel = "public/posts.asc"

const productionDeps: SignManifestDeps = {
  generateManifestText,
  cardSigningKey,
  exportPublicKey,
  clearsignWithCard,
  fingerprintFromPublicKey,
  verifyClearsigned,
  postQuantumActive: () =>
    loadAnchor(join(process.cwd(), "lib/pqc/anchor")).policy.phase !== "legacy",
  root: process.cwd(),
}

async function readPublishedPublicKey(path: string): Promise<string> {
  try {
    return await readFile(path, "utf8")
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

function assertSigningKeyMatchesCanary(
  fingerprint: string,
  postQuantumActive: boolean
): void {
  if (fingerprint === canary.fingerprint) {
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
      "The card's signing key does not match the fingerprint lib/canary/canary.ts names.",
      `  Expected ${canary.fingerprint}`,
      `  Card     ${fingerprint}`,
      "  The manifest carries no key identity of its own: it always signs with",
      "  whatever key the canary currently names. Insert the canary's card.",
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
  try {
    await writeFile(stagedPath, data, { encoding: "utf8", flag: "wx" })
    await rename(stagedPath, path)
  } catch (error) {
    await rm(stagedPath, { force: true })
    throw error
  }
}

export async function signManifest(
  options: SignManifestOptions,
  deps: SignManifestDeps = productionDeps
): Promise<string> {
  const generate = () => {
    options.logger?.info("Hashing built post content…")
    return deps.generateManifestText({
      fingerprint: canary.fingerprint,
      buildOutputDir: options.buildOutputDir,
    })
  }

  if (options.dryRun) {
    return generate()
  }

  return withSigningLock(deps.root, () =>
    signUnderLock(options, deps, generate())
  )
}

async function readIfPresent(path: string): Promise<string | undefined> {
  try {
    return await readFile(path, "utf8")
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined
    throw error
  }
}

async function signUnderLock(
  options: SignManifestOptions,
  deps: SignManifestDeps,
  plaintext: string
): Promise<string> {
  const log = options.logger
  const previous = await readIfPresent(options.manifestPath)
  const publishedPublicKey = await readPublishedPublicKey(options.publicKeyPath)

  log?.info("Reading the signing key from the OpenPGP card…")
  const key = await deps.cardSigningKey(log)
  log?.info("Exporting the public key…")
  const cardPublicKey = await deps.exportPublicKey(key)
  const fingerprint = await deps.fingerprintFromPublicKey(cardPublicKey)
  assertSigningKeyMatchesCanary(fingerprint, deps.postQuantumActive())

  log?.info("Clearsigning the manifest…")
  const signed = await deps.clearsignWithCard(
    plaintext,
    key,
    manifestLabel,
    log
  )

  log?.info(`Verifying the signature against ${options.publicKeyPath}…`)
  let cleartext: string
  try {
    cleartext = await deps.verifyClearsigned(signed, publishedPublicKey)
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

  if (asClearsignedBody(cleartext) !== asClearsignedBody(plaintext)) {
    throw new Error(
      [
        "The signed manifest's body is not the manifest that was generated.",
        `  Nothing was written to ${options.manifestPath}.`,
        "  Re-run manifest sign.",
      ].join("\n")
    )
  }

  if ((await readIfPresent(options.manifestPath)) !== previous) {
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
