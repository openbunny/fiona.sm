import type * as FsModule from "node:fs"

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import type * as AnchorModule from "@/lib/pqc/anchor"
import { anchorDir, checkoutRoot } from "@/lib/pqc/anchor"
import { type ParsedPolicy, parsePolicy, sha256Hex } from "@/lib/pqc/policy"
import type * as SiteModule from "@/lib/pqc/site"
import type { Evaluation } from "@/lib/pqc/evaluate"
import type { GateResult } from "@/lib/pqc/gate"

const actualFs = await vi.importActual<typeof FsModule>("node:fs")
const anchorBytes = actualFs.readFileSync("lib/pqc/anchor/0.json")

const stubs = vi.hoisted(() => ({
  runGate: vi.fn<() => Promise<GateResult>>(),
  evaluate: vi.fn<() => Promise<Evaluation>>(),
  lockState: vi.fn(),
  commit: vi.fn(),
  release: vi.fn(),
  planActivation: vi.fn(),
  writeStaging: vi.fn(),
  signingCommands: vi.fn<() => string[]>(),
  verifyStaging: vi.fn<() => Promise<Evaluation>>(),
  finalizeStaging: vi.fn<
    () => Promise<{
      kind: "promoted" | "already finalized"
      epoch: number
      files: string[]
    }>
  >(),
  resignCommands: vi.fn<() => string[]>(),
  requireClassicallySigned: vi.fn(),
  freezeInputs: vi.fn<() => Promise<Map<string, string>>>(),
  freezePin: vi.fn<() => Promise<{ frozen: string; live: string }>>(),
  checkedPin: vi.fn<() => Promise<{ live: string; bytes: Uint8Array }>>(),
  mkdir: vi.fn(),
  mkdtemp: vi.fn<() => Promise<string>>(),
  activeAnchor: vi.fn<() => ParsedPolicy | undefined>(),
  siteRead: vi.fn<(path: string) => Promise<Uint8Array | undefined>>(),
  inspectCertificate: vi.fn<() => Promise<{ fingerprint: string }>>(),
  readFileSync: vi.fn<(path: string) => Uint8Array>(),
}))

vi.mock("@/lib/pqc/gate", () => ({ runGate: stubs.runGate }))
vi.mock("@/lib/pqc/anchor", async (original) => {
  const actual = await original<typeof AnchorModule>()
  return {
    ...actual,
    loadAnchor: () => stubs.activeAnchor() ?? actual.loadRoot(),
  }
})
vi.mock("@/lib/pqc/site", async (original) => ({
  ...(await original<typeof SiteModule>()),
  localSite: () => ({ read: stubs.siteRead }),
}))
vi.mock("@/lib/pqc/evaluate", () => ({ evaluate: stubs.evaluate }))
vi.mock("@/lib/pqc/state", () => ({ lockState: stubs.lockState }))
vi.mock("@/lib/pqc/checker", () => ({
  sopChecker: () => ({ inspectCertificate: stubs.inspectCertificate }),
}))
vi.mock("@/lib/pqc/ceremony", () => ({
  planActivation: stubs.planActivation,
  writeStaging: stubs.writeStaging,
  signingCommands: stubs.signingCommands,
  verifyStaging: stubs.verifyStaging,
  finalizeStaging: stubs.finalizeStaging,
  resignCommands: stubs.resignCommands,
  requireClassicallySigned: stubs.requireClassicallySigned,
  freezeInputs: stubs.freezeInputs,
  freezePin: stubs.freezePin,
  checkedPin: stubs.checkedPin,
  overlaySite: () => ({ read: async () => undefined }),
}))
vi.mock("node:fs/promises", () => ({
  mkdir: stubs.mkdir,
  mkdtemp: stubs.mkdtemp,
}))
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

const verifiedInputs = new Map([["/canary.asc", new Uint8Array([1])]])
const frozenInputs = new Map([["/canary.asc", "/tmp/s.work/inputs/0.asc"]])
const frozenPin = { frozen: "/tmp/s.work/pin.json", live: "/anchor/pin.json" }
const checkedPinValue = { live: "/anchor/pin.json", bytes: new Uint8Array([1]) }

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

  it("reports the activated epoch 1 pin and checks each post-quantum key's expiry", async () => {
    const activated = parsePolicy(
      actualFs.readFileSync("lib/pqc/anchor/1.json")
    )
    stubs.activeAnchor.mockReturnValue(activated)
    const run = await runCli(["status", "--json"])
    expect(JSON.parse(run.stdout)).toMatchObject({
      epoch: 1,
      phase: "dual",
      activated: true,
      policySha256: activated.sha256,
    })
    stubs.siteRead.mockResolvedValue(new Uint8Array([1]))
    stubs.inspectCertificate.mockResolvedValue({
      fingerprint: "f".repeat(64),
      keys: [
        {
          fingerprint: "f".repeat(64),
          expires: new Date(Date.now() + 30 * 86_400_000).toISOString(),
        },
      ],
    } as never)
    expect((await runCli(["status"])).exitCode).toBe(0)
    expect(stubs.inspectCertificate).toHaveBeenCalledTimes(
      activated.policy.identities.filter(
        (identity) => identity.certificateSha256 !== null
      ).length
    )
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

  const stateArgs = [
    "verify",
    "--site",
    "out",
    "--state",
    "/tmp/state.json",
    "--json",
  ]

  function lockedState() {
    stubs.lockState.mockResolvedValue({
      state: undefined,
      commit: stubs.commit,
      release: stubs.release,
    })
  }

  it("verifies a local site, updates state and reports failures", async () => {
    stubs.evaluate.mockResolvedValue(evaluation())
    lockedState()
    const ok = await runCli(stateArgs)
    expect(ok.exitCode).toBe(0)
    expect(stubs.commit).toHaveBeenCalledOnce()
    expect(stubs.release).toHaveBeenCalledOnce()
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
    stubs.commit.mockClear()
    expect((await runCli(stateArgs)).exitCode).toBe(1)
    expect(stubs.commit).not.toHaveBeenCalled()
  })

  it("reports nothing authenticated when the state cannot be saved", async () => {
    stubs.evaluate.mockResolvedValue(evaluation())
    lockedState()
    stubs.commit.mockRejectedValue(new Error("state.json changed"))
    const run = await runCli(stateArgs)
    expect(run.exitCode).toBe(2)
    expect(run.stdout).not.toContain("authenticated")
    expect(stubs.release).toHaveBeenCalledOnce()
  })

  it("does not verify when the state cannot be locked", async () => {
    stubs.lockState.mockRejectedValue(
      Object.assign(new Error("ENOENT"), { code: "ENOENT" })
    )
    const run = await runCli(stateArgs)
    expect(run.exitCode).toBe(2)
    expect(run.stdout).toBe("")
    expect(stubs.evaluate).not.toHaveBeenCalled()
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
    stubs.requireClassicallySigned.mockResolvedValue(verifiedInputs)
    stubs.freezeInputs.mockResolvedValue(frozenInputs)
    stubs.freezePin.mockResolvedValue(frozenPin)
    stubs.checkedPin.mockResolvedValue(checkedPinValue)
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
      "/tmp/s.work",
      frozenInputs,
      expect.objectContaining({ epoch: 0 }),
      { lockRoot: checkoutRoot, pin: frozenPin }
    )
    expect(stubs.checkedPin).toHaveBeenCalledWith(
      anchorDir,
      expect.objectContaining({ sha256: expect.any(String) })
    )
    expect(stubs.freezePin).toHaveBeenCalledWith("/tmp/s.work", checkedPinValue)
    expect(stubs.checkedPin.mock.invocationCallOrder[0]).toBeLessThan(
      stubs.mkdir.mock.invocationCallOrder[0] ?? 0
    )
    expect(stubs.freezeInputs).toHaveBeenCalledWith(
      "/tmp/s.work",
      verifiedInputs
    )
    expect(stubs.mkdir).toHaveBeenCalledWith("/tmp/s", { mode: 0o700 })
    expect(stubs.mkdir).toHaveBeenCalledWith("/tmp/s.work", { mode: 0o700 })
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

  it("finalizes through one verified transaction and reports its outcome", async () => {
    stubs.finalizeStaging.mockResolvedValue({
      kind: "promoted",
      epoch: 1,
      files: ["/crypto/policy/1.json"],
    })
    expect(
      (await runCli(["ceremony", "finalize", "--staging", "/tmp/s"])).exitCode
    ).toBe(0)
    expect(stubs.finalizeStaging).toHaveBeenCalledWith(
      expect.objectContaining({
        staging: "/tmp/s",
        site: "public",
        lockRoot: checkoutRoot,
      })
    )
    expect(stubs.evaluate).not.toHaveBeenCalled()
  })

  it("fails when the transaction refuses the staging", async () => {
    stubs.finalizeStaging.mockRejectedValue(
      new Error("the staging does not verify as epoch 1; nothing was promoted")
    )
    expect(
      (await runCli(["ceremony", "finalize", "--staging", "/tmp/s"])).exitCode
    ).toBe(2)
  })
})

describe("pqc resign", () => {
  const activated = parsePolicy(actualFs.readFileSync("lib/pqc/anchor/1.json"))
  const classical = activated.policy.identities.find(
    (identity) => identity.role === "classical"
  )
  const certificate = actualFs.readFileSync(
    `public${classical?.certificate ?? ""}`
  )

  it("binds the classical certificate to the pinned digest and fingerprint before printing", async () => {
    stubs.activeAnchor.mockReturnValue(activated)
    stubs.siteRead.mockResolvedValue(new Uint8Array(certificate))
    stubs.inspectCertificate.mockResolvedValue({
      fingerprint: classical?.fingerprint ?? "",
    })
    stubs.requireClassicallySigned.mockResolvedValue(verifiedInputs)
    stubs.mkdtemp.mockResolvedValue("/tmp/work")
    stubs.freezeInputs.mockResolvedValue(frozenInputs)
    stubs.freezePin.mockResolvedValue(frozenPin)
    stubs.checkedPin.mockResolvedValue(checkedPinValue)
    stubs.resignCommands.mockReturnValue(["sqop sign ..."])
    const run = await runCli(["resign", "--artifact", "/canary.asc"])
    expect(run.exitCode).toBe(0)
    expect(run.stdout).toBe("sqop sign ...\n")
    expect(sha256Hex(certificate)).toBe(classical?.certificateSha256)
    expect(stubs.requireClassicallySigned).toHaveBeenCalledWith(
      ["/canary.asc"],
      expect.anything(),
      new Uint8Array(certificate),
      expect.anything()
    )
    expect(stubs.freezeInputs).toHaveBeenCalledWith("/tmp/work", verifiedInputs)
    expect(stubs.resignCommands).toHaveBeenCalledWith(
      activated.policy,
      "public",
      expect.anything(),
      "/tmp/work",
      frozenInputs,
      "/canary.asc",
      { lockRoot: checkoutRoot, pin: frozenPin }
    )
    expect(stubs.checkedPin).toHaveBeenCalledWith(anchorDir, activated)
    expect(stubs.freezePin).toHaveBeenCalledWith("/tmp/work", checkedPinValue)
  })

  it("refuses a classical certificate whose bytes differ from the pinned digest", async () => {
    stubs.activeAnchor.mockReturnValue(activated)
    stubs.siteRead.mockResolvedValue(new TextEncoder().encode("other key"))
    const run = await runCli(["resign"])
    expect(run.exitCode).toBe(2)
    expect(stubs.inspectCertificate).not.toHaveBeenCalled()
    expect(stubs.requireClassicallySigned).not.toHaveBeenCalled()
    expect(stubs.mkdtemp).not.toHaveBeenCalled()
  })

  it("refuses a classical certificate whose fingerprint is not the pinned one", async () => {
    stubs.activeAnchor.mockReturnValue(activated)
    stubs.siteRead.mockResolvedValue(new Uint8Array(certificate))
    stubs.inspectCertificate.mockResolvedValue({ fingerprint: "f".repeat(40) })
    const run = await runCli(["resign"])
    expect(run.exitCode).toBe(2)
    expect(stubs.requireClassicallySigned).not.toHaveBeenCalled()
    expect(stubs.mkdtemp).not.toHaveBeenCalled()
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

  it.each(["", "abc", "g".repeat(64), "0".repeat(63)])(
    "refuses the trust anchor digest %j before reading any input",
    async (digest) => {
      stubs.readFileSync.mockClear()
      stubs.evaluate.mockResolvedValue(evaluation())
      const run = await runCli([
        "verify",
        "--site",
        "out",
        "--trust-anchor",
        "/fixture/anchor.json",
        "--trust-anchor-sha256",
        digest,
      ])
      expect(run.exitCode).toBe(2)
      expect(stubs.readFileSync).not.toHaveBeenCalled()
      expect(stubs.evaluate).not.toHaveBeenCalled()
    }
  )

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
