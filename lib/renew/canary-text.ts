import {
  type Custody,
  type KeyScope,
  custodyClauses,
  keyListLines,
  keyScopeProblem,
  unchangedClauses,
  unnamedCustodyClauses,
} from "@/lib/canary/statement-scope"
import { formatLongDate, formatLongDateTime } from "@/lib/iso-date"
import type { ParsedPolicy } from "@/lib/pqc/policy"

const moneroBlockHashPattern = /^[0-9a-f]{64}$/
const draftMarker = "[["

export type CanaryPlaintextInput = {
  readonly name: string
  readonly email: string
  readonly signedAt: string
  readonly renewBy: string
  readonly moneroBlockHeight: number
  readonly moneroBlockHash: string
  readonly previousStatementHash?: string
  readonly keyScope?: KeyScope
}

type StatementParts = {
  readonly name: string
  readonly email: string
  readonly asOf: string
  readonly renewBy: string
  readonly moneroBlockHeight: string
  readonly moneroBlockHash: string
  readonly previousStatementHash: string | undefined
  readonly keyList: ReadonlyArray<string>
  readonly custody: readonly [string, string]
}

function statementText(parts: StatementParts): string {
  return [
    `i am ${parts.name} <${parts.email}>.`,
    "",
    "this is a pgp key canary.",
    "",
    ...(parts.keyList.length === 0 ? [] : [...parts.keyList, ""]),
    `as of ${parts.asOf}:`,
    "",
    ...parts.custody,
    ...unchangedClauses,
    "",
    "if the signature fails to verify against the published key, what you are reading is not what i signed: treat it as tampered with.",
    "",
    `if this page is not renewed with a freshly signed statement by ${parts.renewBy}, this statement no longer speaks for today. a missed renewal alone is not proof that the key is compromised.`,
    "",
    `proof of date: monero block ${parts.moneroBlockHeight}`,
    parts.moneroBlockHash,
    ...(parts.previousStatementHash === undefined
      ? []
      : [`previous statement: sha256:${parts.previousStatementHash}`]),
    "",
  ].join("\n")
}

function assertKeyScope(scope: KeyScope): void {
  const problem = keyScopeProblem(scope)
  if (problem !== undefined) throw new Error(`Key scope: ${problem}`)
}

export function policyKeyScope(
  parsed: ParsedPolicy,
  custody: Custody
): KeyScope {
  const scope = {
    custody,
    policyEpoch: parsed.policy.epoch,
    policySha256: parsed.sha256,
    keys: parsed.policy.identities.map(({ role, fingerprint }) => ({
      role,
      fingerprint,
    })),
  }
  assertKeyScope(scope)
  return scope
}

export function buildCanaryPlaintext(input: CanaryPlaintextInput): string {
  if (!moneroBlockHashPattern.test(input.moneroBlockHash)) {
    throw new Error("Monero block hash must be 64 hex characters")
  }

  if (
    input.previousStatementHash !== undefined &&
    !moneroBlockHashPattern.test(input.previousStatementHash)
  ) {
    throw new Error("Previous statement hash must be 64 hex characters")
  }

  if (
    !Number.isInteger(input.moneroBlockHeight) ||
    input.moneroBlockHeight < 0
  ) {
    throw new Error("Monero block height must be a non-negative integer")
  }

  if (input.keyScope !== undefined) assertKeyScope(input.keyScope)

  const text = statementText({
    name: input.name,
    email: input.email,
    asOf: formatLongDateTime(input.signedAt),
    renewBy: formatLongDate(input.renewBy),
    moneroBlockHeight: String(input.moneroBlockHeight),
    moneroBlockHash: input.moneroBlockHash,
    previousStatementHash: input.previousStatementHash,
    keyList: input.keyScope === undefined ? [] : keyListLines(input.keyScope),
    custody:
      input.keyScope === undefined
        ? unnamedCustodyClauses
        : custodyClauses[input.keyScope.custody],
  })
  if (text.includes(draftMarker)) {
    throw new Error("Statement contains an unfilled draft slot")
  }
  return text
}

export type CanaryDraftInput = {
  readonly name: string
  readonly email: string
  readonly policy: ParsedPolicy
  readonly custody: Custody | undefined
}

export function buildCanaryDraft(input: CanaryDraftInput): string {
  const scope = policyKeyScope(input.policy, input.custody ?? "classical")
  return statementText({
    name: input.name,
    email: input.email,
    asOf: "[[signing minute, set by canary renew]]",
    renewBy: "[[renew-by date, set by canary renew]]",
    moneroBlockHeight: "[[height, fetched by canary renew]]",
    moneroBlockHash: "[[block hash, fetched by canary renew]]",
    previousStatementHash:
      "[[sha-256 of the outgoing public/canary.asc, computed by canary renew]]",
    keyList: keyListLines(scope),
    custody:
      input.custody === undefined
        ? [
            "1. [[owner assertion: choose custody classical or every-listed]]",
            "2. [[owner assertion: follows the choice for clause 1]]",
          ]
        : custodyClauses[input.custody],
  })
}
