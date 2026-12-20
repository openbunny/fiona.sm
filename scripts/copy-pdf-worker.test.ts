import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const files = vi.hoisted(() => ({
  copy: vi.fn(),
  mkdir: vi.fn(),
  size: 0,
}))

vi.mock("node:fs", () => ({
  copyFileSync: files.copy,
  mkdirSync: files.mkdir,
  statSync: () => ({ size: files.size }),
}))

beforeEach(() => {
  vi.resetModules()
  files.copy.mockClear()
  files.mkdir.mockClear()
  files.size = 50_000
})

afterEach(() => {
  vi.unstubAllEnvs()
})

async function run(argv: readonly string[]): Promise<void> {
  const original = process.argv
  process.argv = [...original.slice(0, 2), ...argv]
  try {
    await import("@/scripts/copy-pdf-worker")
  } finally {
    process.argv = original
  }
}

describe("copy-pdf-worker", () => {
  it("copies the worker into out/vendor by default", async () => {
    await run([])

    expect(files.mkdir.mock.calls).toEqual([
      ["out/vendor", { recursive: true }],
    ])
    expect(files.copy.mock.calls).toEqual([
      [
        "node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs",
        "out/vendor/pdf.worker.min.mjs",
      ],
    ])
  })

  it("takes a different export directory as its argument", async () => {
    await run(["dist"])

    expect(files.copy.mock.calls[0]?.[1]).toBe("dist/vendor/pdf.worker.min.mjs")
  })

  it("refuses a truncated worker instead of publishing it", async () => {
    files.size = 9_999

    await expect(run([])).rejects.toThrow(/under 10000 bytes as truncated/u)
    expect(files.copy).not.toHaveBeenCalled()
  })

  it("treats the threshold itself as complete", async () => {
    files.size = 10_000

    await run([])

    expect(files.copy).toHaveBeenCalledTimes(1)
  })
})
