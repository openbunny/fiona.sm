import { type IdentityRole, identityRoles } from "@/lib/pqc/policy"

export const custodyChoices = ["classical", "every-listed"] as const
export type Custody = (typeof custodyChoices)[number]

type NamedKey = {
  readonly role: IdentityRole
  readonly fingerprint: string
}

export type KeyScope = {
  readonly custody: Custody
  readonly policyEpoch: number
  readonly policySha256: string
  readonly keys: ReadonlyArray<NamedKey>
}

export const unnamedCustodyClauses = [
  "1. i have sole control of the private key matching the fingerprint published on this page.",
  "2. i have not disclosed that private key to any third party.",
] as const

export const custodyClauses: Record<Custody, readonly [string, string]> = {
  classical: [
    "1. i have sole control of the private key matching the classical fingerprint listed above.",
    "2. i have not disclosed that private key to any third party.",
  ],
  "every-listed": [
    "1. i have sole control of the private keys matching every fingerprint listed above.",
    "2. i have not disclosed those private keys to any third party.",
  ],
}

export const unchangedClauses = [
  "3. i have not been compelled to produce cryptographic keys or plaintext.",
  "4. i have not been served with a secret warrant, gag order, or national security letter.",
  "5. i am not under duress.",
] as const

const sha256Pattern = /^[0-9a-f]{64}$/u
const fingerprintPattern = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/u
const keyListHeading =
  /^signing keys named by trust policy epoch (\d+), sha256:([0-9a-f]{64}):$/u
const keyLine = /^([a-z-]+): ([0-9a-f]+)$/u

export function keyScopeProblem(scope: KeyScope): string | undefined {
  if (!Number.isSafeInteger(scope.policyEpoch) || scope.policyEpoch < 0)
    return "policy epoch must be a non-negative integer"
  if (!sha256Pattern.test(scope.policySha256))
    return "policy sha-256 must be 64 lowercase hex characters"
  if (scope.keys.length === 0) return "a key scope names at least one key"
  const roles = scope.keys.map((key) => key.role)
  if (new Set(roles).size !== roles.length)
    return "a key scope names each role once"
  for (const key of scope.keys) {
    if (!identityRoles.includes(key.role)) return `unknown role ${key.role}`
    if (!fingerprintPattern.test(key.fingerprint))
      return `${key.role} fingerprint must be 40 or 64 lowercase hex characters`
  }
  if (scope.custody === "classical" && !roles.includes("classical"))
    return "classical custody needs a classical key in the list"
  return undefined
}

export function keyListLines(scope: KeyScope): ReadonlyArray<string> {
  return [
    `signing keys named by trust policy epoch ${String(scope.policyEpoch)}, sha256:${scope.policySha256}:`,
    ...scope.keys.map((key) => `${key.role}: ${key.fingerprint}`),
  ]
}

export type StatementKeyScope =
  | { readonly kind: "unnamed" }
  | ({ readonly kind: "named" } & KeyScope)
  | { readonly kind: "unrecognised"; readonly reason: string }

function namedKeys(
  lines: ReadonlyArray<string>
): Omit<KeyScope, "custody"> | { readonly reason: string } {
  const start = lines.findIndex((line) => keyListHeading.test(line))
  const heading = keyListHeading.exec(lines[start] ?? "")
  if (heading === null)
    return {
      reason: "clause 1 refers to a key list the statement does not carry",
    }
  const keys: NamedKey[] = []
  for (const line of lines.slice(start + 1)) {
    if (line === "") break
    const match = keyLine.exec(line)
    const role = identityRoles.find((candidate) => candidate === match?.[1])
    if (match === null || role === undefined)
      return { reason: `unrecognised key line: ${line}` }
    keys.push({ role, fingerprint: match[2] ?? "" })
  }
  return {
    policyEpoch: Number(heading[1]),
    policySha256: heading[2] ?? "",
    keys,
  }
}

export function statementKeyScope(cleartext: string): StatementKeyScope {
  const lines = cleartext.split(/\r?\n/u)
  const first = lines.find((line) => line.startsWith("1. "))
  const second = lines.find((line) => line.startsWith("2. "))
  if (first === unnamedCustodyClauses[0] && second === unnamedCustodyClauses[1])
    return { kind: "unnamed" }
  const custody = custodyChoices.find(
    (choice) =>
      custodyClauses[choice][0] === first &&
      custodyClauses[choice][1] === second
  )
  if (custody === undefined)
    return {
      kind: "unrecognised",
      reason: "clauses 1 and 2 match no wording this site knows",
    }
  const listed = namedKeys(lines)
  if ("reason" in listed) return { kind: "unrecognised", reason: listed.reason }
  const scope = { custody, ...listed }
  const problem = keyScopeProblem(scope)
  return problem === undefined
    ? { kind: "named", ...scope }
    : { kind: "unrecognised", reason: problem }
}
