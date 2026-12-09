import { readFileSync } from "node:fs"
import { join } from "node:path"

import { format } from "prettier"
import { describe, expect, it } from "vitest"

import { canary } from "@/lib/canary/canary"
import {
  type CanaryState,
  canaryStatePath,
  parseCanaryState,
  parseCanaryStateText,
  serializeCanaryState,
} from "@/lib/canary/canary-state"

const current = "4820FA938BA2573DE08E4FAD45B4B5460D72A034"
const retired = "F39854405552A54D3503D0F65E86E684E851380C"
const older = "1111111111111111111111111111111111111111"

const state: CanaryState = {
  fingerprint: current,
  priorFingerprints: [],
  algorithm: "Ed25519",
  signedAt: "2026-12-07T05:44:37Z",
  renewBy: "2027-01-06",
  previousStatementHash: "a".repeat(64),
  moneroBlockHeight: 3822499,
  moneroBlockHash: "b".repeat(64),
}

describe("parseCanaryState", () => {
  it("accepts the committed state file in the form renewal writes", () => {
    const text = readFileSync(join(process.cwd(), canaryStatePath), "utf8")

    expect(serializeCanaryState(parseCanaryStateText(text))).toBe(text)
  })

  it("is the state lib/canary/canary.ts publishes", () => {
    const text = readFileSync(join(process.cwd(), canaryStatePath), "utf8")

    expect(parseCanaryStateText(text)).toEqual({
      fingerprint: canary.fingerprint,
      priorFingerprints: canary.priorFingerprints,
      algorithm: canary.algorithm,
      signedAt: canary.signedAt,
      renewBy: canary.renewBy,
      previousStatementHash: canary.previousStatementHash,
      moneroBlockHeight: canary.moneroBlockHeight,
      moneroBlockHash: canary.moneroBlockHash,
    })
  })

  it("names the file and the defect when the text is not JSON", () => {
    expect(() => parseCanaryStateText("{")).toThrow(
      `Invalid ${canaryStatePath}`
    )
  })

  it("accepts a fresh chain without a previous statement hash", () => {
    const { previousStatementHash: _omitted, ...fresh } = state

    expect(parseCanaryState(fresh)).toEqual(fresh)
  })

  it.each([
    ["a lowercase fingerprint", { fingerprint: current.toLowerCase() }],
    ["a short prior fingerprint", { priorFingerprints: ["ABCD"] }],
    ["an empty algorithm", { algorithm: "" }],
    [
      "a signing instant with fractional seconds",
      { signedAt: "2026-12-07T05:44:37.5Z" },
    ],
    [
      "a signing instant with an offset",
      { signedAt: "2026-12-07T05:44:37+01:00" },
    ],
    ["an impossible renew-by date", { renewBy: "2027-02-30" }],
    ["a negative block height", { moneroBlockHeight: -1 }],
    ["a fractional block height", { moneroBlockHeight: 1.5 }],
    ["an unsafe block height", { moneroBlockHeight: 2 ** 53 }],
    ["an uppercase block hash", { moneroBlockHash: "B".repeat(64) }],
    ["a short previous statement hash", { previousStatementHash: "deadbeef" }],
    ["an unknown field", { signedOn: "2026-12-07" }],
  ])("rejects %s", (_label, change) => {
    expect(() => parseCanaryState({ ...state, ...change })).toThrow(
      canaryStatePath
    )
  })

  it("rejects a retired fingerprint becoming current again", () => {
    expect(() =>
      parseCanaryState({ ...state, priorFingerprints: [retired, current] })
    ).toThrow(/Rotation is one-way/u)
  })

  it("rejects a prior fingerprint listed twice", () => {
    expect(() =>
      parseCanaryState({ ...state, priorFingerprints: [retired, retired] })
    ).toThrow(`Duplicate prior fingerprint ${retired}`)
  })
})

describe("serializeCanaryState", () => {
  it.each([
    [[]],
    [[retired]],
    [[older, retired]],
    [[older, retired, "2222222222222222222222222222222222222222"]],
  ])(
    "writes what prettier writes for prior fingerprints %j",
    async (priors) => {
      const text = serializeCanaryState({ ...state, priorFingerprints: priors })

      expect(
        await format(text, { filepath: join(process.cwd(), canaryStatePath) })
      ).toBe(text)
      expect(parseCanaryState(JSON.parse(text))).toEqual({
        ...state,
        priorFingerprints: priors,
      })
    }
  )

  it("refuses to write a state it would refuse to read", () => {
    expect(() =>
      serializeCanaryState({ ...state, priorFingerprints: [current] })
    ).toThrow(/Rotation is one-way/u)
  })
})
