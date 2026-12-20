import type * as ReleaseModule from "@/lib/pqc/release"

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const release = vi.hoisted(() => ({
  awaitRelease: vi.fn(),
  verifyRelease: vi.fn(),
}))

vi.mock("@/lib/pqc/release", async () => {
  const actual =
    await vi.importActual<typeof ReleaseModule>("@/lib/pqc/release")
  return {
    ...actual,
    awaitRelease: release.awaitRelease,
    verifyRelease: release.verifyRelease,
  }
})

const write = vi.hoisted(() => vi.fn())

beforeEach(() => {
  vi.resetModules()
  release.awaitRelease.mockReset()
  release.verifyRelease.mockReset()
  write.mockReset()
  vi.spyOn(process.stdout, "write").mockImplementation(write as never)
})

afterEach(() => {
  vi.restoreAllMocks()
})

async function run(): Promise<void> {
  await import("@/scripts/verify-release")
}

describe("verify-release", () => {
  it("prints the verifier's result as JSON", async () => {
    release.awaitRelease.mockImplementation(
      async (request: () => Promise<unknown>) => request()
    )
    release.verifyRelease.mockResolvedValue({ ok: true, epoch: 3 })

    await run()

    expect(write).toHaveBeenCalledWith('{"ok":true,"epoch":3}\n')
  })

  it("checks the export against the pinned origin and epoch", async () => {
    release.awaitRelease.mockImplementation(
      async (request: () => Promise<unknown>) => request()
    )
    release.verifyRelease.mockResolvedValue({ ok: true })

    await run()

    const input = release.verifyRelease.mock.calls[0]?.[0] as {
      expected: { read: unknown }
      request: unknown
      now: Date
    }
    expect(typeof input.expected.read).toBe("function")
    expect(typeof input.request).toBe("function")
    expect(input.now).toBeInstanceOf(Date)
  })

  it("lets a failed verification propagate instead of printing a pass", async () => {
    release.awaitRelease.mockRejectedValue(new Error("release differs"))

    await expect(run()).rejects.toThrow(/release differs/u)
    expect(write).not.toHaveBeenCalled()
  })
})
