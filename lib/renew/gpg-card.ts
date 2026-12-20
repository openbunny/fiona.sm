import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { execa } from "execa"

import { executablePath } from "@/lib/executable-path"
import { gpgClassicalDigest } from "@/lib/pqc/classical-profile"
import {
  cardSerialForKey,
  signingFingerprintFromCard,
} from "@/lib/renew/gpg-colon"

export type Logger = {
  readonly info: (message: string) => void
  readonly warn: (message: string) => void
  readonly error: (message: string) => void
}

const silentLogger: Logger = {
  info: () => {},
  warn: () => {},
  error: () => {},
}

export async function exportPublicKey(key: string): Promise<string> {
  const result = await execa(executablePath("gpg"), [
    "--armor",
    "--export",
    key,
  ])
  if (result.stdout.trim() === "") {
    throw new Error(`gpg exported an empty public key for ${key}`)
  }

  return `${result.stdout.trimEnd()}\n`
}

export async function cardSigningKey(
  logger: Logger = silentLogger
): Promise<string> {
  logger.info("Reading the signing key from the OpenPGP card\u2026")
  return signingFingerprintFromCard(await cardStatus())
}

async function cardStatus(): Promise<string> {
  const gpg = executablePath("gpg")
  try {
    const result = await execa(gpg, ["--with-colons", "--card-status"])
    return result.stdout
  } catch (error) {
    throw new Error(
      "gpg found no OpenPGP card; insert the canary YubiKey and try again",
      { cause: error }
    )
  }
}

async function secretKeyListing(key: string): Promise<string> {
  const gpg = executablePath("gpg")
  try {
    const result = await execa(gpg, [
      "--with-colons",
      "--list-secret-keys",
      key,
    ])
    return result.stdout
  } catch (error) {
    const stderr =
      typeof error === "object" && error !== null && "stderr" in error
        ? String(error.stderr)
        : ""
    if (stderr.includes("No secret key")) {
      return ""
    }
    throw new Error(
      `gpg could not list the secret keys: ${error instanceof Error ? error.message : String(error)}`,
      { cause: error }
    )
  }
}

async function signWithCard(
  mode: readonly string[],
  input: string | Uint8Array,
  key: string,
  label: string,
  logger: Logger
): Promise<string> {
  cardSerialForKey(await secretKeyListing(key), key)
  const dir = await mkdtemp(join(tmpdir(), "fiona-card-"))
  const inputPath = join(dir, "input")
  const signedPath = join(dir, "signed.asc")

  try {
    await writeFile(inputPath, input, { mode: 0o600, flag: "wx" })
    logger.info(`Signing ${label} with ${key}`)
    logger.info("Enter your OpenPGP user PIN when pinentry appears\u2026")
    logger.info("Touch the YubiKey when it blinks (signature UIF is on)\u2026")
    await execa(
      executablePath("gpg"),
      [
        ...mode,
        "--armor",
        "--digest-algo",
        gpgClassicalDigest,
        "--local-user",
        `${key}!`,
        "--output",
        signedPath,
        inputPath,
      ],
      { stdio: "inherit" }
    )
    return await readFile(signedPath, { encoding: "utf8" })
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

export const clearsignWithCard = (
  plaintext: string,
  key: string,
  label: string,
  logger: Logger = silentLogger
): Promise<string> =>
  signWithCard(["--clearsign"], plaintext, key, label, logger)

export const detachSignWithCard = (
  data: Uint8Array,
  key: string,
  label: string,
  logger: Logger = silentLogger
): Promise<string> =>
  signWithCard(["--no-textmode", "--detach-sign"], data, key, label, logger)
