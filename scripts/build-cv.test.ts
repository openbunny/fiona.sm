import type * as CvBuildModule from "@/lib/publish/cv-build"

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const cv = vi.hoisted(() => ({ buildCv: vi.fn() }))

vi.mock("@/lib/publish/cv-build", async () => {
  const actual = await vi.importActual<typeof CvBuildModule>(
    "@/lib/publish/cv-build"
  )
  return { ...actual, buildCv: cv.buildCv }
})

const write = vi.hoisted(() => vi.fn())

beforeEach(() => {
  vi.resetModules()
  cv.buildCv.mockReset()
  write.mockReset()
  vi.spyOn(process.stdout, "write").mockImplementation(write as never)
})

afterEach(() => {
  vi.restoreAllMocks()
})

async function run(): Promise<void> {
  await import("@/scripts/build-cv")
}

describe("build-cv", () => {
  it("prints the built PDF and its stamp", async () => {
    cv.buildCv.mockResolvedValue({ stamp: { commit: "abc123456789" } })

    await run()

    expect(cv.buildCv).toHaveBeenCalledWith(process.cwd())
    expect(write).toHaveBeenCalledWith("public/cv.pdf abc123456789\n")
  })

  it("prints the failure and exits 1", async () => {
    cv.buildCv.mockRejectedValue(new Error("typst refused the page"))
    const error = vi
      .spyOn(process.stderr, "write")
      .mockImplementation(() => true)
    vi.spyOn(process, "exit").mockImplementation((code) => {
      throw new Error(`exit ${String(code)}`)
    })

    await expect(run()).rejects.toThrow(/exit 1/u)

    expect(error).toHaveBeenCalledWith("typst refused the page\n")
  })
})
