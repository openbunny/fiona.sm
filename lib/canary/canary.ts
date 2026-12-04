import { readFileSync, statSync } from "node:fs"
import { join } from "node:path"

import { siteOrigin } from "../site/site-constants"

const publicDir = join(process.cwd(), "public")
const statementPath = join(publicDir, "canary.asc")
const publicKeyPath = join(publicDir, "fiona.asc")

const priorFingerprints: readonly string[] = []

function readRequiredFile(path: string, purpose: string): string {
  if (statSync(path, { throwIfNoEntry: false }) === undefined) {
    throw new Error(`${path} is missing. ${purpose}`)
  }

  return readFileSync(path, "utf8")
}

function lazyRequiredFile(path: string, purpose: string): () => string {
  let cached: string | undefined
  return (): string => {
    if (cached === undefined) {
      cached = readRequiredFile(path, purpose)
    }
    return cached
  }
}

const readSignedStatement = lazyRequiredFile(
  statementPath,
  "This site publishes a key canary and does not build without a signed statement: clearsign a statement and write it to public/canary.asc."
)

const readPublicKey = lazyRequiredFile(
  publicKeyPath,
  "This site publishes a key canary and does not build without the public key it is signed with: export it to public/fiona.asc."
)

export const canary = {
  name: "fiona",
  displayName: "fiona",
  email: "mail@fiona.sm",
  fingerprint: "4820FA938BA2573DE08E4FAD45B4B5460D72A034",
  priorFingerprints,
  algorithm: "Ed25519",
  signedOn: "2026-12-04",
  signedAt: "2026-12-04T13:59:12Z",
  renewBy: "2027-01-03",
  previousStatementHash:
    "eb7adaf884f4f7190a3b4dcd9586bd4d7e947dc827a863de377c1854c891760d",
  moneroBlockHeight: 3820568,
  moneroBlockHash:
    "d9c5c1134d60b475a68cfed04ced197520b7f037da8c869c2901ab702b64e24a",
  siteOrigin,
  publicKeyHref: "/fiona.asc",
  statementHref: "/canary.asc",
  get publicKey(): string {
    return readPublicKey()
  },
  get signedStatement(): string {
    return readSignedStatement()
  },
} as const
