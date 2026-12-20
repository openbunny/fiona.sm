import type * as ExportPrivacyModule from "@/lib/site/export-privacy"

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const privacy = vi.hoisted(() => ({ exportPrivacyProblems: vi.fn() }))

vi.mock("@/lib/site/export-privacy", async () => {
  const actual = await vi.importActual<typeof ExportPrivacyModule>(
    "@/lib/site/export-privacy"
  )
  return { ...actual, exportPrivacyProblems: privacy.exportPrivacyProblems }
})

beforeEach(() => {
  vi.resetModules()
  privacy.exportPrivacyProblems.mockReset()
})

afterEach(() => {
  vi.restoreAllMocks()
})

async function run(argv: readonly string[]): Promise<void> {
  const original = process.argv
  process.argv = [...original.slice(0, 2), ...argv]
  try {
    await import("@/scripts/check-export-privacy")
  } finally {
    process.argv = original
  }
}

function refusingExit(): void {
  vi.spyOn(process, "exit").mockImplementation((code) => {
    throw new Error(`exit ${String(code)}`)
  })
}

describe("check-export-privacy", () => {
  it("refuses to run without a directory", async () => {
    refusingExit()
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined)

    await expect(run([])).rejects.toThrow(/exit 2/u)

    expect(privacy.exportPrivacyProblems).not.toHaveBeenCalled()
    expect(error).toHaveBeenCalledWith(
      "usage: check-export-privacy <directory>"
    )
  })

  it("passes a clean export", async () => {
    privacy.exportPrivacyProblems.mockResolvedValue([])
    const exit = vi.spyOn(process, "exit")

    await run(["out"])

    expect(privacy.exportPrivacyProblems).toHaveBeenCalledWith("out")
    expect(exit).not.toHaveBeenCalled()
  })

  it("names every file it refuses and exits 1", async () => {
    privacy.exportPrivacyProblems.mockResolvedValue([
      { path: "secret.txt", reason: "matches a private path" },
      { path: "keys/id_ed25519", reason: "carries a private key" },
    ])
    refusingExit()
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined)

    await expect(run(["out"])).rejects.toThrow(/exit 1/u)

    expect(error.mock.calls.map((call) => String(call[0]))).toEqual([
      "out/secret.txt: matches a private path",
      "out/keys/id_ed25519: carries a private key",
      "2 file(s) in out must not be published; nothing was deployed from this build",
    ])
  })
})
