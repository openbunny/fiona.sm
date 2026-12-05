import { execFileSync } from "node:child_process"

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { siteLastChangedAt } from "@/lib/site/commit-date"

const syntheticCommitDate = "2019-03-04T05:06:07+00:00"

beforeEach(() => {
  vi.stubEnv("COMMIT_DATE", undefined)
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("siteLastChangedAt", () => {
  it("uses the commit date supplied to the build", () => {
    vi.stubEnv("COMMIT_DATE", syntheticCommitDate)
    vi.stubEnv("COMMIT_SHA", "a".repeat(40))

    expect(siteLastChangedAt()).toBe("2019-03-04T05:06:07Z")
  })

  it.each(["", "tomorrow"])(
    "rejects an invalid supplied commit date: %s",
    (date) => {
      vi.stubEnv("COMMIT_DATE", date)
      vi.stubEnv("COMMIT_SHA", "a".repeat(40))

      expect(() => siteLastChangedAt()).toThrow("COMMIT_DATE is invalid")
    }
  )

  it("returns the checked-out HEAD commit's own committer date", () => {
    vi.stubEnv("VERCEL_GIT_COMMIT_SHA", "")
    vi.stubEnv("COMMIT_SHA", "")

    const raw = execFileSync("git", ["log", "-1", "--format=%cI", "HEAD"], {
      encoding: "utf8",
    }).trim()
    const expected = `${new Date(raw).toISOString().slice(0, 19)}Z`

    expect(siteLastChangedAt()).toBe(expected)
  })

  it("fails loudly, naming the commit, for a sha git has never seen", () => {
    const unknownSha = "f".repeat(40)
    vi.stubEnv("VERCEL_GIT_COMMIT_SHA", unknownSha)
    vi.stubEnv("COMMIT_SHA", "")

    expect(() => siteLastChangedAt()).toThrow(
      `No committer date is available for commit ${unknownSha}`
    )
  })
})

describe("siteLastChangedAt when no commit is resolvable at all", () => {
  afterEach(() => {
    vi.doUnmock("node:child_process")
    vi.resetModules()
  })

  it("fails loudly rather than rendering a placeholder", async () => {
    vi.stubEnv("VERCEL_GIT_COMMIT_SHA", "")
    vi.stubEnv("COMMIT_SHA", "")
    vi.resetModules()
    vi.doMock("node:child_process", () => ({
      execFileSync: () => {
        throw new Error("not a git repository")
      },
    }))

    const isolated = await import("@/lib/site/commit-date")

    expect(() => isolated.siteLastChangedAt()).toThrow(
      /No commit hash is available at build time/
    )
  })

  it("asks git for the selected commit's committer date and reports it in UTC", async () => {
    const selected = "b".repeat(40)
    vi.stubEnv("VERCEL_GIT_COMMIT_SHA", selected)
    vi.stubEnv("COMMIT_SHA", "")
    const calls: unknown[][] = []
    vi.resetModules()
    vi.doMock("node:child_process", () => ({
      execFileSync: (...args: unknown[]) => {
        calls.push(args)
        return "2019-03-04T06:06:07+01:00\n"
      },
    }))

    const isolated = await import("@/lib/site/commit-date")

    expect(isolated.siteLastChangedAt()).toBe("2019-03-04T05:06:07Z")
    expect(calls).toEqual([
      [
        "git",
        ["log", "-1", "--format=%cI", selected],
        { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
      ],
    ])
  })

  it("fails loudly on committer-date output git itself could not have produced", async () => {
    const knownSha = "a".repeat(40)
    vi.stubEnv("VERCEL_GIT_COMMIT_SHA", knownSha)
    vi.stubEnv("COMMIT_SHA", "")
    vi.resetModules()
    vi.doMock("node:child_process", () => ({
      execFileSync: () => "%cI",
    }))

    const isolated = await import("@/lib/site/commit-date")

    expect(() => isolated.siteLastChangedAt()).toThrow(
      `No committer date is available for commit ${knownSha}`
    )
  })
})
