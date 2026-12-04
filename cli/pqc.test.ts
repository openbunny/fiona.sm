import type * as FsModule from "node:fs"

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import type { Evaluation } from "@/lib/pqc/evaluate"
import type { GateResult } from "@/lib/pqc/gate"

const actualFs = await vi.importActual<typeof FsModule>("node:fs")
const anchorBytes = actualFs.readFileSync("lib/pqc/anchor/0.json")

const stubs = vi.hoisted(() => ({
  runGate: vi.fn<() => Promise<GateResult>>(),
  evaluate: vi.fn<() => Promise<Evaluation>>(),
  readState: vi.fn(),
  writeState: vi.fn(),
  planActivation: vi.fn(),
  writeStaging: vi.fn(),
  signingCommands: vi.fn<() => string[]>(),
  verifyStaging: vi.fn<() => Promise<Evaluation>>(),
  finalize: vi.fn<() => Promise<string[]>>(),
  resignCommands: vi.fn<() => string[]>(),
  requireClassicallySigned: vi.fn(),
  alreadyFinalized: vi.fn<() => Promise<boolean>>(),
  mkdir: vi.fn(),
  readFileSync: vi.fn<(path: string) => Uint8Array>(),
}))

vi.mock("@/lib/pqc/gate", () => ({ runGate: stubs.runGate }))
vi.mock("@/lib/pqc/evaluate", () => ({ evaluate: stubs.evaluate }))
vi.mock("@/lib/pqc/state", () => ({
  readState: stubs.readState,
  writeState: stubs.writeState,
}))
vi.mock("@/lib/pqc/checker", () => ({ sopChecker: () => ({}) }))
vi.mock("@/lib/pqc/ceremony", () => ({
  planActivation: stubs.planActivation,
  writeStaging: stubs.writeStaging,
  signingCommands: stubs.signingCommands,
  verifyStaging: stubs.verifyStaging,
  finalize: stubs.finalize,
  resignCommands: stubs.resignCommands,
  requireClassicallySigned: stubs.requireClassicallySigned,
  alreadyFinalized: stubs.alreadyFinalized,
  overlaySite: () => ({ read: async () => undefined }),
}))
vi.mock("node:fs/promises", () => ({ mkdir: stubs.mkdir }))
vi.mock("node:fs", async (original) => {
  const actual = await original<typeof FsModule>()
  return {
    ...actual,
    readFileSync: (path: string, ...rest: unknown[]) =>
      String(path).startsWith("/fixture/")
        ? stubs.readFileSync(String(path))
        : actual.readFileSync(path, ...(rest as [])),
  }
})

function evaluation(overrides: Partial<Evaluation> = {}): Evaluation {
  return {
    status: "authenticated",
    epoch: 1,
    phase: "dual",
    policySha256: "a".repeat(64),
    witnessed: false,
    findings: [
      { code: "UNWITNESSED", severity: "notice", subject: "/x", detail: "d" },
    ],
    nextState: {
      version: 1,
      epoch: 1,
      policySha256: "a".repeat(64),
      artifacts: {},
    },
    ...overrides,
  }
}

async function runCli(argv: readonly string[]) {
  const output: string[] = []
  const stdout = vi
    .spyOn(process.stdout, "write")
    .mockImplementation((chunk) => {
      output.push(String(chunk))
      return true
    })
  const stderr = vi
    .spyOn(process.stderr, "write")
    .mockImplementation(() => true)
  const original = process.argv
  process.exitCode = undefined
  process.argv = ["bun", "cli/pqc.ts", ...argv]
  try {
    vi.resetModules()
    await import("./pqc")
    await vi.waitFor(() => expect(process.exitCode).toBeDefined())
  } finally {
    process.argv = original
    stdout.mockRestore()
    stderr.mockRestore()
  }
  const exitCode = process.exitCode
  process.exitCode = undefined
  return { exitCode, stdout: output.join("") }
}

beforeEach(() => {
  for (const stub of Object.values(stubs)) stub.mockReset()
  stubs.readFileSync.mockReturnValue(anchorBytes)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("pqc status", () => {
  it("reports the pinned legacy anchor as not activated", async () => {
    const run = await runCli(["status", "--json"])
    expect(run.exitCode).toBe(0)
    expect(JSON.parse(run.stdout)).toMatchObject({
      epoch: 0,
      phase: "legacy",
      activated: false,
    })
    expect((await runCli(["status"])).exitCode).toBe(0)
  })
})

describe("pqc gate", () => {
  it.each([
    [{ ok: true, phase: "legacy", epoch: 0, findings: [] }, 0],
    [{ ok: true, phase: "dual", epoch: 1, findings: [] }, 0],
    [
      {
        ok: false,
        phase: "legacy",
        epoch: 0,
        findings: [
          {
            code: "NOT_YET_ACTIVE",
            severity: "error",
            subject: "/crypto",
            detail: "d",
          },
        ],
      },
      1,
    ],
  ] as const)("exits by the gate result %#", async (result, code) => {
    stubs.runGate.mockResolvedValue(result as unknown as GateResult)
    expect((await runCli(["gate", "--site", "out"])).exitCode).toBe(code)
  })

  it("exits 2 when the gate cannot run", async () => {
    stubs.runGate.mockRejectedValue(new Error("unreadable"))
    expect((await runCli(["gate"])).exitCode).toBe(2)
  })
})

describe("pqc verify", () => {
  it("requires a site or remote origin", async () => {
    expect((await runCli(["verify"])).exitCode).toBe(2)
  })

  it("verifies a local site, updates state and reports failures", async () => {
    stubs.evaluate.mockResolvedValue(evaluation())
    stubs.readState.mockResolvedValue(undefined)
    const ok = await runCli([
      "verify",
      "--site",
      "out",
      "--state",
      "/tmp/state.json",
    ])
    expect(ok.exitCode).toBe(0)
    expect(stubs.writeState).toHaveBeenCalledOnce()
    stubs.evaluate.mockResolvedValue(
      evaluation({
        status: "failed",
        nextState: undefined,
        findings: [
          {
            code: "MISSING_SIGNATURE",
            severity: "error",
            subject: "/s",
            detail: "d",
          },
        ],
      })
    )
    expect((await runCli(["verify", "--site", "out"])).exitCode).toBe(1)
  })

  it("accepts an independent trust anchor and prints JSON", async () => {
    stubs.evaluate.mockResolvedValue(evaluation())
    const run = await runCli([
      "verify",
      "--remote",
      "https://example.invalid",
      "--trust-anchor",
      "/fixture/anchor.json",
      "--json",
    ])
    expect(run.exitCode).toBe(0)
    expect(JSON.parse(run.stdout).status).toBe("authenticated")
  })
})

describe("pqc inspect-policy", () => {
  it("prints the policy and its digest", async () => {
    const run = await runCli(["inspect-policy", "/fixture/anchor.json"])
    expect(run.exitCode).toBe(0)
    expect(JSON.parse(run.stdout).policy.epoch).toBe(0)
  })
})

describe("pqc ceremony", () => {
  const planArgs = [
    "ceremony",
    "plan",
    "--staging",
    "/tmp/s",
    "--composite-cert",
    "/fixture/c.asc",
    "--hash-cert",
    "/fixture/h.asc",
    "--issued",
    "2026-12-05T00:00:00Z",
    "--expires",
    "2027-06-01T00:00:00Z",
    "--composite-key",
    "/k/c",
    "--hash-key",
    "/k/h",
  ]

  it("stages a plan and prints commands without signing", async () => {
    stubs.planActivation.mockResolvedValue({
      policy: { policy: { epoch: 1 }, sha256: "b".repeat(64) },
      files: new Map(),
      steps: [],
    })
    stubs.signingCommands.mockReturnValue(["sqop sign ..."])
    const run = await runCli([
      ...planArgs,
      "--outgoing-composite-key",
      "/k/old-c",
    ])
    expect(run.exitCode).toBe(0)
    expect(run.stdout).toBe("sqop sign ...\n")
    expect(stubs.planActivation).toHaveBeenCalledWith(
      expect.objectContaining({ phase: "dual" })
    )
    expect(stubs.signingCommands).toHaveBeenCalledWith(
      expect.anything(),
      "/tmp/s",
      "public",
      {
        incoming: { composite: "/k/c", "hash-based": "/k/h" },
        outgoing: { composite: "/k/old-c", "hash-based": undefined },
      },
      expect.objectContaining({ epoch: 0 })
    )
  })

  it("prints no commands for an artifact that does not verify classically", async () => {
    stubs.planActivation.mockResolvedValue({
      policy: { policy: { epoch: 1 }, sha256: "b".repeat(64) },
      files: new Map(),
      steps: [],
    })
    stubs.requireClassicallySigned.mockRejectedValue(
      new Error("refusing to print signing commands for /canary.asc")
    )
    const run = await runCli(planArgs)
    expect(run.exitCode).toBe(2)
    expect(run.stdout).toBe("")
    expect(stubs.mkdir).not.toHaveBeenCalled()
  })

  it("verifies staging", async () => {
    stubs.verifyStaging.mockResolvedValue(evaluation())
    expect(
      (await runCli(["ceremony", "verify", "--staging", "/tmp/s"])).exitCode
    ).toBe(0)
    stubs.verifyStaging.mockResolvedValue(evaluation({ status: "failed" }))
    expect(
      (await runCli(["ceremony", "verify", "--staging", "/tmp/s", "--json"]))
        .exitCode
    ).toBe(1)
  })

  it("finalizes only a staging that advances the epoch by one", async () => {
    stubs.evaluate.mockResolvedValue(evaluation({ epoch: 3 }))
    expect(
      (await runCli(["ceremony", "finalize", "--staging", "/tmp/s"])).exitCode
    ).toBe(2)
    expect(stubs.finalize).not.toHaveBeenCalled()
    stubs.evaluate.mockResolvedValue(evaluation())
    stubs.finalize.mockResolvedValue(["/crypto/policy/1.json"])
    expect(
      (await runCli(["ceremony", "finalize", "--staging", "/tmp/s"])).exitCode
    ).toBe(0)
  })

  it("reports an already finalized staging without promoting again", async () => {
    stubs.alreadyFinalized.mockResolvedValue(true)
    expect(
      (await runCli(["ceremony", "finalize", "--staging", "/tmp/s"])).exitCode
    ).toBe(0)
    expect(stubs.evaluate).not.toHaveBeenCalled()
    expect(stubs.finalize).not.toHaveBeenCalled()
  })
})

describe("review hardening", () => {
  it("refuses to print re-signing commands while the policy is legacy", async () => {
    expect((await runCli(["resign"])).exitCode).toBe(2)
    expect(stubs.resignCommands).not.toHaveBeenCalled()
  })

  it("fails when the trust anchor does not match the recorded digest", async () => {
    stubs.evaluate.mockResolvedValue(evaluation())
    const mismatch = await runCli([
      "verify",
      "--site",
      "out",
      "--trust-anchor",
      "/fixture/anchor.json",
      "--trust-anchor-sha256",
      "0".repeat(64),
    ])
    expect(mismatch.exitCode).toBe(2)
    expect(stubs.evaluate).not.toHaveBeenCalled()
    expect(
      (
        await runCli([
          "verify",
          "--site",
          "out",
          "--trust-anchor-sha256",
          "0".repeat(64),
        ])
      ).exitCode
    ).toBe(2)
  })

  it("fails ceremony verify unless staging advances the pin by one", async () => {
    stubs.verifyStaging.mockResolvedValue(
      evaluation({ epoch: 0, phase: "legacy", status: "not-activated" })
    )
    expect(
      (await runCli(["ceremony", "verify", "--staging", "/tmp/missing"]))
        .exitCode
    ).toBe(1)
  })

  it("does not create the staging directory when planning fails", async () => {
    stubs.planActivation.mockRejectedValue(
      new Error("--issued is in the future")
    )
    const run = await runCli([
      "ceremony",
      "plan",
      "--staging",
      "/tmp/s",
      "--composite-cert",
      "/fixture/c.asc",
      "--hash-cert",
      "/fixture/h.asc",
      "--issued",
      "2030-01-01T00:00:00Z",
      "--expires",
      "2030-06-01T00:00:00Z",
      "--site",
      "/fixture/site",
    ])
    expect(run.exitCode).toBe(2)
    expect(stubs.mkdir).not.toHaveBeenCalled()
  })
})
