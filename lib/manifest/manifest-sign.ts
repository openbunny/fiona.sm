import { lstat, realpath } from "node:fs/promises"

import { dirname, join, resolve } from "node:path"

import { generateManifestText } from "@/lib/manifest/manifest-generate"
import { asClearsignedBody, verifyClearsignedBlock } from "@/lib/openpgp-armor"
import {
  cardSigningDeps,
  type CardSigningDeps,
  withLockedSigningContext,
  writeCardSignature,
} from "@/lib/renew/card-signing"
import { clearsignWithCard, type Logger } from "@/lib/renew/gpg-card"
import type { loadSigningContext } from "@/lib/renew/signing-profile"
import { sha256Hex } from "@/lib/pqc/policy"
import { isMissingFile } from "@/lib/missing-file"

type SigningSelection = Parameters<typeof loadSigningContext>[1]

export type SignManifestOptions = SigningSelection & {
  readonly manifestPath: string
  readonly buildOutputDir: string
  readonly publicKeyPath: string
  readonly expectedSha256?: string
  readonly dryRun: boolean
  readonly logger?: Logger
}

export type SignManifestDeps = CardSigningDeps & {
  readonly generateManifestText: typeof generateManifestText
  readonly clearsignWithCard: typeof clearsignWithCard
  readonly verifyClearsignedBlock: typeof verifyClearsignedBlock
}

const productionDeps: SignManifestDeps = {
  ...cardSigningDeps,
  generateManifestText,
  clearsignWithCard,
  verifyClearsignedBlock,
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

  return withLockedSigningContext(deps, options, initial, async (context) => {
    const plaintext = generate(context.primary)
    const log = options.logger
    const fingerprint = await writeCardSignature(
      {
        command: "manifest sign",
        outputPath: options.manifestPath,
        publicKeyPath: options.publicKeyPath,
        selection: options,
        logger: log,
        sign: (key) => {
          log?.info("Clearsigning the manifest…")
          return deps.clearsignWithCard(plaintext, key, "public/posts.asc", log)
        },
        verify: deps.verifyClearsignedBlock,
        accept: ({ cleartext }) => {
          if (asClearsignedBody(cleartext) !== asClearsignedBody(plaintext)) {
            throw new Error(
              [
                "The signed manifest's body is not the manifest that was generated.",
                `  Nothing was written to ${options.manifestPath}.`,
                "  Re-run manifest sign.",
              ].join("\n")
            )
          }
        },
        beforeWrite: async (final) => {
          if (candidate)
            await assertCandidateManifestPath(options.manifestPath, final.root)
        },
      },
      context,
      deps
    )
    return [
      `Wrote ${options.manifestPath}`,
      `Fingerprint ${fingerprint}`,
      "Run: bun run manifest verify",
      "",
    ].join("\n")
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
      await lstat(path).catch((error: unknown) => {
        if (isMissingFile(error)) return undefined
        throw error
      })
    )?.isFile() === false
  ) {
    throw new Error(
      "Candidate manifest must be public/posts.asc inside the private candidate root"
    )
  }
}
