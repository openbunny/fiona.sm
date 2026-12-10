import { execFileSync } from "node:child_process"

import { afterEach, describe, expect, it, vi } from "vitest"

import { executablePath } from "@/lib/executable-path"
import { commitHash, commitUrl } from "@/lib/site/commit-hash"

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("commitUrl", () => {
  it("names the full commit on the source repository", () => {
    vi.stubEnv("COMMIT_SHA", "1234567890abcdef1234567890abcdef12345678")

    expect(commitUrl()).toBe(
      "https://github.com/openbunny/fiona.sm/commit/1234567890abcdef1234567890abcdef12345678"
    )
  })
})

describe("commitHash", () => {
  it("uses COMMIT_SHA, trimmed to the first seven characters", () => {
    vi.stubEnv("COMMIT_SHA", "1234567890abcdef1234567890abcdef12345678")

    expect(commitHash()).toBe("1234567")
  })

  it("ignores a value that is not a 40-character hex sha and falls through", () => {
    vi.stubEnv("COMMIT_SHA", "not-a-sha")

    expect(commitHash()).toMatch(/^[0-9a-f]{7}$/i)
  })

  it("falls back to the checked-out commit when no env var is set", () => {
    vi.stubEnv("COMMIT_SHA", "")

    const head = execFileSync("git", ["rev-parse", "HEAD"], {
      encoding: "utf8",
    }).trim()

    expect(commitHash()).toBe(head.slice(0, 7))
  })
})

describe("commitHash from git", () => {
  afterEach(() => {
    vi.doUnmock("node:child_process")
    vi.resetModules()
  })

  it("asks the git resolved outside node_modules", async () => {
    vi.stubEnv("COMMIT_SHA", "")
    const files: unknown[] = []
    vi.resetModules()
    vi.doMock("node:child_process", () => ({
      execFileSync: (file: unknown) => {
        files.push(file)
        return `${"c".repeat(40)}\n`
      },
    }))

    const isolated = await import("@/lib/site/commit-hash")

    expect(isolated.commitHash()).toBe("ccccccc")
    expect(files).toStrictEqual([executablePath("git")])
  })

  it("fails loudly, naming the fix, rather than rendering a placeholder", async () => {
    vi.stubEnv("COMMIT_SHA", "")
    vi.resetModules()
    vi.doMock("node:child_process", () => ({
      execFileSync: () => {
        throw new Error("not a git repository")
      },
    }))

    const isolated = await import("@/lib/site/commit-hash")

    expect(() => isolated.commitHash()).toThrow(
      /No commit hash is available at build time/
    )
  })
})
