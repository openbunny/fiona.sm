import { createHash } from "node:crypto"
import { join } from "node:path"

import { canonicalArmor, verifiedDetachedSignature } from "@/lib/openpgp-armor"
import { buildCv, cvPdfPath } from "@/lib/publish/cv-build"
import { maxArtifactBytes, readRegularFile } from "@/lib/pqc/site"
import {
  cardSigningDeps,
  type CardSigningDeps,
  withLockedSigningContext,
  writeCardSignature,
} from "@/lib/renew/card-signing"
import { detachSignWithCard, type Logger } from "@/lib/renew/gpg-card"

export type SignCvOptions = {
  readonly signaturePath: string
  readonly publicKeyPath: string
  readonly signingSubkey?: string | undefined
  readonly dryRun: boolean
  readonly logger?: Logger
}

export type SignCvDeps = CardSigningDeps & {
  readonly buildCv: typeof buildCv
  readonly detachSignWithCard: typeof detachSignWithCard
  readonly verifiedDetachedSignature: typeof verifiedDetachedSignature
}

const productionDeps: SignCvDeps = {
  ...cardSigningDeps,
  buildCv,
  detachSignWithCard,
  verifiedDetachedSignature,
}

const sha512Hex = (bytes: Uint8Array) =>
  createHash("sha512").update(bytes).digest("hex")

async function readPdf(path: string): Promise<Uint8Array> {
  const pdf = await readRegularFile(path, maxArtifactBytes)
  if (pdf === undefined) throw new Error(`${path} does not exist`)
  return pdf
}

export async function signCv(
  options: SignCvOptions,
  deps: SignCvDeps = productionDeps
): Promise<string> {
  const selection = { signingSubkey: options.signingSubkey }
  const initial = await deps.loadSigningContext(deps.root, selection)
  const { pdf, stamp } = await deps.buildCv(deps.root)
  if (stamp.dirty) {
    throw new Error(
      [
        "cv/ has uncommitted changes, so the PDF carries a -dirty stamp that no deploy build reproduces.",
        "  Commit cv/ and re-run cv sign; the card has not been asked to sign anything.",
      ].join("\n")
    )
  }
  const digest = sha512Hex(pdf)
  const subject = [
    `File    ${cvPdfPath}`,
    `Size    ${String(pdf.length)} bytes`,
    `SHA-512 ${digest}`,
    `Commit  ${stamp.commit}`,
  ]
  if (options.dryRun) {
    return [...subject, `Signer  ${initial.selected}`, ""].join("\n")
  }

  return withLockedSigningContext(deps, selection, initial, async (context) => {
    const log = options.logger
    const fingerprint = await writeCardSignature(
      {
        command: "cv sign",
        outputPath: options.signaturePath,
        publicKeyPath: options.publicKeyPath,
        selection,
        logger: log,
        sign: async (key) => {
          const signed = await deps.detachSignWithCard(pdf, key, cvPdfPath, log)
          if ((await canonicalArmor(signed)) !== signed) {
            throw new Error(
              [
                "gpg wrote armor that differs from canonicalArmor in lib/openpgp-armor.ts, which verify-asc requires.",
                `  Nothing was written to ${options.signaturePath}.`,
              ].join("\n")
            )
          }
          return signed
        },
        verify: (signed, publicKey) =>
          deps.verifiedDetachedSignature(pdf, signed, publicKey),
        beforeWrite: async () => {
          if (sha512Hex(await readPdf(join(deps.root, cvPdfPath))) !== digest) {
            throw new Error(
              [
                `${cvPdfPath} changed while this run was signing.`,
                "  Nothing was written; re-run cv sign.",
              ].join("\n")
            )
          }
        },
      },
      context,
      deps
    )
    return [
      `Wrote ${options.signaturePath}`,
      ...subject,
      `Fingerprint ${fingerprint}`,
      "Run: bun run verify-asc",
      "",
    ].join("\n")
  })
}
