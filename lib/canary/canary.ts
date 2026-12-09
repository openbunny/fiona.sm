import { readFileSync, statSync } from "node:fs"
import { join } from "node:path"

import storedState from "./canary-state.json" with { type: "json" }
import { parseCanaryState } from "./canary-state"
import { siteOrigin } from "../site/site-constants"

const publicDir = join(process.cwd(), "public")
const statementPath = join(publicDir, "canary.asc")
const publicKeyPath = join(publicDir, "fiona.asc")

const state = parseCanaryState(storedState)

function readRequiredFile(path: string, purpose: string): string {
  if (statSync(path, { throwIfNoEntry: false }) === undefined) {
    throw new Error(`${path} is missing. ${purpose}`)
  }

  return readFileSync(path, "utf8")
}

function lazyRequiredFile(path: string, purpose: string): () => string {
  let cached: string | undefined
  return (): string => (cached ??= readRequiredFile(path, purpose))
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
  get userId(): string {
    return `${this.name} <${this.email}>`
  },
  fingerprint: state.fingerprint,
  priorFingerprints: state.priorFingerprints,
  algorithm: state.algorithm,
  get signedOn(): string {
    return this.signedAt.slice(0, 10)
  },
  signedAt: state.signedAt,
  renewBy: state.renewBy,
  previousStatementHash: state.previousStatementHash,
  moneroBlockHeight: state.moneroBlockHeight,
  moneroBlockHash: state.moneroBlockHash,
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
