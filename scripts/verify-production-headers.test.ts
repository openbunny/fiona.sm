import type * as FsModule from "node:fs"

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const files = vi.hoisted(() => ({ read: vi.fn() }))

vi.mock("node:fs", async () => {
  const actual = await vi.importActual<typeof FsModule>("node:fs")
  return { ...actual, readFileSync: files.read }
})

const write = vi.hoisted(() => vi.fn())
const error = vi.hoisted(() => vi.fn())

beforeEach(() => {
  vi.resetModules()
  files.read.mockReset()
  write.mockReset()
  error.mockReset()
  files.read.mockReturnValue(["/yes", "  X-Declared: 1"].join("\n"))
  vi.spyOn(process.stdout, "write").mockImplementation(write as never)
  vi.spyOn(console, "error").mockImplementation(error as never)
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

type Reply = {
  status: number
  headers: Record<string, string>
}

function replies(
  respond: (path: string) => Reply = () => ({
    status: 200,
    headers: { "x-declared": "1" },
  })
): void {
  vi.stubGlobal(
    "fetch",
    vi.fn((url: URL) => {
      const { status, headers } = respond(url.pathname)
      return Promise.resolve(new Response(null, { status, headers }))
    })
  )
}

async function run(): Promise<void> {
  await import("@/scripts/verify-production-headers")
}

function failingExit(): void {
  vi.spyOn(process, "exit").mockImplementation(((code?: number) => {
    throw new Error(`exit ${String(code)}`)
  }) as never)
}

describe("verify-production-headers", () => {
  it("passes when production sends only declared headers", async () => {
    replies()

    await run()

    expect(write).toHaveBeenCalledWith(
      expect.stringMatching(/sends only declared headers/u)
    )
  })

  it("reads the declared names from the export's _headers file", async () => {
    replies()

    await run()

    expect(files.read).toHaveBeenCalledWith("out/_headers", "utf8")
  })

  it("fails on a header the export never declares", async () => {
    failingExit()
    replies(() => ({
      status: 200,
      headers: { "x-declared": "1", "x-undeclared": "1" },
    }))

    await expect(run()).rejects.toThrow(/exit 1/u)

    expect(error).toHaveBeenCalledWith(expect.stringMatching(/x-undeclared/u))
  })

  it("skips a path Cloudflare challenged and still checks the rest", async () => {
    replies((path) =>
      path === "/"
        ? { status: 403, headers: { "cf-mitigated": "challenge" } }
        : { status: 200, headers: { "x-declared": "1" } }
    )

    await run()

    expect(write).toHaveBeenCalledWith(expect.stringMatching(/of \d+ paths/u))
  })

  it("fails when every request was challenged", async () => {
    failingExit()
    replies(() => ({ status: 403, headers: { "cf-mitigated": "challenge" } }))

    await expect(run()).rejects.toThrow(/exit 1/u)

    expect(error).toHaveBeenCalledWith(
      "::error::Cloudflare challenged every request, so no production header was checked"
    )
  })
})
