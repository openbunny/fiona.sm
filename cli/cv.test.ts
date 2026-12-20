import type * as CvSignModule from "@/lib/publish/cv-sign"

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const FINGERPRINT = "0123456789ABCDEF0123456789ABCDEF01234567"

const cv = vi.hoisted(() => ({ signCv: vi.fn() }))

vi.mock("@/lib/publish/cv-sign", async () => {
  const actual = await vi.importActual<typeof CvSignModule>(
    "@/lib/publish/cv-sign"
  )
  return { ...actual, signCv: cv.signCv }
})

class ProcessExit extends Error {}

type CliRun = {
  readonly stdout: string
  readonly stderr: string
  readonly exitCode: number | undefined
  readonly thrown: unknown
}

function chunkText(chunk: unknown): string {
  if (typeof chunk === "string") return chunk
  if (chunk instanceof Uint8Array) return new TextDecoder().decode(chunk)
  return ""
}

async function runCli(argv: readonly string[]): Promise<CliRun> {
  const stdoutChunks: string[] = []
  const stderrChunks: string[] = []
  const stdout = vi
    .spyOn(process.stdout, "write")
    .mockImplementation((chunk) => {
      stdoutChunks.push(chunkText(chunk))
      return true
    })
  const stderr = vi
    .spyOn(process.stderr, "write")
    .mockImplementation((chunk) => {
      stderrChunks.push(chunkText(chunk))
      return true
    })

  let exitCode: number | undefined
  const exit = vi.spyOn(process, "exit").mockImplementation((code) => {
    exitCode = typeof code === "number" ? code : 0
    throw new ProcessExit("the CLI exited")
  })

  const originalArgv = process.argv
  process.argv = ["bun", "cli/cv.ts", ...argv]

  let thrown: unknown
  try {
    vi.resetModules()
    await import("@/cli/cv")
  } catch (error) {
    thrown = error
  } finally {
    process.argv = originalArgv
  }

  stdout.mockRestore()
  stderr.mockRestore()
  exit.mockRestore()

  return {
    stdout: stdoutChunks.join(""),
    stderr: stderrChunks.join(""),
    exitCode,
    thrown,
  }
}

beforeEach(() => {
  cv.signCv.mockReset()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("cv sign", () => {
  it("signs public/cv.pdf.asc with the published key", async () => {
    cv.signCv.mockResolvedValue("public/cv.pdf.asc")

    const run = await runCli(["sign"])

    expect(run.thrown).toBeUndefined()
    expect(run.exitCode).toBeUndefined()
    expect(cv.signCv).toHaveBeenCalledWith(
      expect.objectContaining({
        signaturePath: "public/cv.pdf.asc",
        publicKeyPath: "public/fiona.asc",
        dryRun: false,
      })
    )
    expect(run.stdout).toContain("public/cv.pdf.asc")
  })

  it("passes a dry run and a named signing subkey through", async () => {
    cv.signCv.mockResolvedValue("public/cv.pdf.asc")

    await runCli(["sign", "--dry-run", "--signing-subkey", FINGERPRINT])

    expect(cv.signCv).toHaveBeenCalledWith(
      expect.objectContaining({
        dryRun: true,
        signingSubkey: FINGERPRINT,
      })
    )
  })

  it("reports a signing failure and exits 1", async () => {
    cv.signCv.mockRejectedValue(new Error("cv/ has uncommitted changes"))

    const run = await runCli(["sign"])

    expect(run.exitCode).toBe(1)
    expect(run.stderr).toContain("cv/ has uncommitted changes")
  })
})
