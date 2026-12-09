import { readFileSync } from "node:fs"

import { beforeEach, describe, expect, it, vi } from "vitest"

import type { Evaluation } from "@/lib/pqc/evaluate"
import { verifyAgainstAnchor } from "@/lib/pqc/monitor"
import { parsePolicy } from "@/lib/pqc/policy"
import type { StateLock } from "@/lib/pqc/state"
import { VerifierUnavailableError } from "@/lib/pqc/verifier-types"

const stubs = vi.hoisted(() => ({
  evaluate: vi.fn<() => Promise<Evaluation>>(),
  lockState: vi.fn<() => Promise<StateLock>>(),
  commit: vi.fn<StateLock["commit"]>(),
  release: vi.fn<StateLock["release"]>(),
}))

vi.mock("@/lib/pqc/evaluate", () => ({ evaluate: stubs.evaluate }))
vi.mock("@/lib/pqc/state", () => ({ lockState: stubs.lockState }))
vi.mock("@/lib/pqc/checker", () => ({ sopChecker: () => ({}) }))

const anchor = parsePolicy(readFileSync("lib/pqc/anchor/1.json"))
const otherDigest = "0".repeat(64)

function deps() {
  return { readPolicy: vi.fn(() => Promise.resolve(anchor)), warn: vi.fn() }
}

function lock(state: StateLock["state"] = undefined): StateLock {
  return { state, commit: stubs.commit, release: stubs.release }
}

function authenticated(): Evaluation {
  return {
    status: "authenticated",
    epoch: anchor.policy.epoch,
    phase: anchor.policy.phase,
    policySha256: anchor.sha256,
    localHistory: "first-observation",
    externalWitness: null,
    policyValidity: "valid",
    artifactChecks: {},
    findings: [],
    nextState: {
      version: 1,
      epoch: anchor.policy.epoch,
      policySha256: anchor.sha256,
      artifacts: {},
    },
  }
}

const supplied = {
  site: "public",
  trustAnchor: "/fixture/anchor.json",
  trustAnchorSha256: anchor.sha256,
}

beforeEach(() => {
  for (const stub of Object.values(stubs)) stub.mockReset()
  stubs.lockState.mockResolvedValue(lock())
  stubs.evaluate.mockResolvedValue(authenticated())
})

describe("verifyAgainstAnchor refusals", () => {
  it("records the normalised expected digest when it refuses arguments before reading an anchor", async () => {
    const io = deps()
    const result = await verifyAgainstAnchor(
      { site: "public", trustAnchorSha256: otherDigest.toUpperCase() },
      io
    )
    expect(result).toEqual({
      kind: "refused",
      stage: "arguments",
      reason: "--trust-anchor-sha256 needs --trust-anchor",
      persistence: "skipped",
      anchor: {
        source: "repository-pin",
        expectedDigest: otherDigest,
        actualDigest: null,
        matchesExpected: null,
        independentAcquisition: "unverified",
      },
    })
    expect(io.readPolicy).not.toHaveBeenCalled()
  })

  it("refuses at the anchor stage when the supplied anchor cannot be read", async () => {
    const io = deps()
    io.readPolicy.mockRejectedValue(new Error("policy is not JSON"))
    const result = await verifyAgainstAnchor(supplied, io)
    expect(result).toMatchObject({
      kind: "refused",
      stage: "anchor",
      reason: "policy is not JSON",
      persistence: "skipped",
      anchor: { source: "supplied-file", actualDigest: null },
    })
    expect(stubs.lockState).not.toHaveBeenCalled()
  })

  it("records both digests when the supplied anchor hashes to another value", async () => {
    const result = await verifyAgainstAnchor(
      { ...supplied, trustAnchorSha256: otherDigest },
      deps()
    )
    expect(result).toMatchObject({
      kind: "refused",
      stage: "anchor",
      persistence: "skipped",
      anchor: {
        expectedDigest: otherDigest,
        actualDigest: anchor.sha256,
        matchesExpected: false,
      },
    })
    expect(stubs.lockState).not.toHaveBeenCalled()
  })

  it("refuses migration without a retained state and releases the lock", async () => {
    const result = await verifyAgainstAnchor(
      { ...supplied, state: "/fixture/state.json", migrateState: true },
      deps()
    )
    expect(result).toMatchObject({
      kind: "refused",
      stage: "state-read",
      reason: "migration requires an existing version 1 state",
      persistence: "skipped",
    })
    expect(stubs.evaluate).not.toHaveBeenCalled()
    expect(stubs.release).toHaveBeenCalledOnce()
  })

  it("refuses at verification when a verifier is unavailable and saves nothing", async () => {
    stubs.evaluate.mockRejectedValue(
      new VerifierUnavailableError("rsopv is not on PATH")
    )
    const result = await verifyAgainstAnchor(
      { ...supplied, state: "/fixture/state.json" },
      deps()
    )
    expect(result).toMatchObject({
      kind: "refused",
      stage: "verification",
      reason: "rsopv is not on PATH",
      persistence: "skipped",
    })
    expect(stubs.commit).not.toHaveBeenCalled()
    expect(stubs.release).toHaveBeenCalledOnce()
  })

  it("reports uncertain persistence when the state write fails", async () => {
    stubs.commit.mockRejectedValue(new Error("state.json changed"))
    const result = await verifyAgainstAnchor(
      { ...supplied, state: "/fixture/state.json" },
      deps()
    )
    expect(result).toMatchObject({
      kind: "refused",
      stage: "state-write",
      reason: "state.json changed",
      persistence: "uncertain",
      anchor: { matchesExpected: true },
    })
    expect(stubs.release).toHaveBeenCalledOnce()
  })

  it("reports a lock that cannot be released after a failed verification as uncertain persistence", async () => {
    stubs.evaluate.mockRejectedValue(new Error("fetch failed"))
    stubs.release.mockRejectedValue(new Error("lost lock"))
    const result = await verifyAgainstAnchor(
      { ...supplied, state: "/fixture/state.json" },
      deps()
    )
    expect(result).toMatchObject({
      kind: "refused",
      stage: "state-release",
      reason: "lost lock",
      persistence: "uncertain",
    })
    expect(stubs.commit).not.toHaveBeenCalled()
  })
})
