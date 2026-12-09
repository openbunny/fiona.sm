import { readFileSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import {
  type KeyScope,
  keyScopeProblem,
  statementKeyScope,
  unnamedCustodyClauses,
} from "@/lib/canary/statement-scope"
import { verifyClearsigned } from "@/lib/openpgp-armor"
import { loadAnchor } from "@/lib/pqc/anchor"
import { buildCanaryPlaintext, policyKeyScope } from "@/lib/renew/canary-text"

const blockHash = "a".repeat(64)

function statement(keyScope?: KeyScope): string {
  return buildCanaryPlaintext({
    name: "fiona",
    email: "mail@fiona.sm",
    signedAt: "2027-01-01T12:00:00Z",
    renewBy: "2027-01-31",
    moneroBlockHeight: 1,
    moneroBlockHash: blockHash,
    ...(keyScope === undefined ? {} : { keyScope }),
  })
}

describe("statementKeyScope", () => {
  it("reads the published statement as naming every key the pinned policy lists", async () => {
    const root = process.cwd()
    const cleartext = await verifyClearsigned(
      readFileSync(join(root, "public/canary.asc"), "utf8"),
      readFileSync(join(root, "public/fiona.asc"), "utf8")
    )
    expect(statementKeyScope(cleartext)).toEqual({
      kind: "named",
      ...policyKeyScope(loadAnchor(), "every-listed"),
    })
  })

  it("reads the unnamed wording the template still emits by default", () => {
    expect(statementKeyScope(statement())).toEqual({ kind: "unnamed" })
  })

  it.each(["classical", "every-listed"] as const)(
    "round-trips a %s key scope built from the pinned policy",
    (custody) => {
      const scope = policyKeyScope(loadAnchor(), custody)
      expect(statementKeyScope(statement(scope))).toEqual({
        kind: "named",
        ...scope,
      })
    }
  )

  it("reports altered clause wording as unrecognised", () => {
    const altered = statement().replace(
      unnamedCustodyClauses[0],
      "1. i have sole control of some private key."
    )
    expect(statementKeyScope(altered).kind).toBe("unrecognised")
  })

  it("reports named clauses without their key list as unrecognised", () => {
    const named = statement(policyKeyScope(loadAnchor(), "classical"))
    const stripped = named
      .split("\n")
      .filter((line) => !line.startsWith("signing keys named by"))
      .join("\n")
    const scope = statementKeyScope(stripped)
    expect(scope).toHaveProperty("kind", "unrecognised")
    expect(scope).toHaveProperty("reason", expect.stringContaining("key list"))
  })

  it("reports an unknown role in the key list as unrecognised", () => {
    const named = statement(policyKeyScope(loadAnchor(), "every-listed"))
    expect(
      statementKeyScope(named.replace(/^hash-based: /mu, "spare: ")).kind
    ).toBe("unrecognised")
  })
})

describe("keyScopeProblem", () => {
  const scope = policyKeyScope(loadAnchor(), "classical")

  it("accepts the pinned policy's keys", () => {
    expect(keyScopeProblem(scope)).toBeUndefined()
  })

  it.each([
    [{ ...scope, policySha256: "F".repeat(64) }, /sha-256/],
    [{ ...scope, policyEpoch: -1 }, /epoch/],
    [{ ...scope, keys: [] }, /at least one/],
    [{ ...scope, keys: [...scope.keys, ...scope.keys] }, /each role once/],
    [
      {
        ...scope,
        keys: scope.keys.map((key) => ({ ...key, fingerprint: "abc" })),
      },
      /fingerprint/,
    ],
    [
      {
        ...scope,
        keys: scope.keys.filter((key) => key.role !== "classical"),
      },
      /classical custody/,
    ],
  ])("rejects %o", (bad, message) => {
    expect(keyScopeProblem(bad)).toMatch(message)
  })
})
