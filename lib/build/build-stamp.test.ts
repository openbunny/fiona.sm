import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { afterEach, describe, expect, it } from "vitest"

import {
  buildStampPath,
  buildStampProblem,
  parseBuildStamp,
  readBuildStamp,
  sourceDigest,
  writeBuildStamp,
} from "@/lib/build/build-stamp"

const roots: string[] = []

function scratch(): string {
  const root = mkdtempSync(join(tmpdir(), "build-stamp-"))
  roots.push(root)
  return root
}

function repository(
  files: ReadonlyArray<readonly [string, string]>,
  ignore: ReadonlyArray<string> = []
): string {
  const root = scratch()
  execFileSync("git", ["init", "--quiet"], { cwd: root, stdio: "ignore" })
  for (const [path, contents] of files) {
    mkdirSync(join(root, path, ".."), { recursive: true })
    writeFileSync(join(root, path), contents)
  }
  if (ignore.length > 0) {
    writeFileSync(join(root, ".gitignore"), `${ignore.join("\n")}\n`)
  }
  execFileSync("git", ["add", "."], { cwd: root, stdio: "ignore" })
  return root
}

const buildIgnore = ["/.next/"]

afterEach(() => {
  for (const root of roots.splice(0))
    rmSync(root, { recursive: true, force: true })
})

describe("sourceDigest", () => {
  it("changes when a tracked file's content changes", () => {
    const root = repository([["a.txt", "one\n"]])
    const before = sourceDigest(root)
    writeFileSync(join(root, "a.txt"), "two\n")
    expect(sourceDigest(root)).not.toBe(before)
  })

  it("changes when an untracked but unignored file appears", () => {
    const root = repository([["a.txt", "one\n"]])
    const before = sourceDigest(root)
    writeFileSync(join(root, "b.txt"), "one\n")
    expect(sourceDigest(root)).not.toBe(before)
  })

  it("ignores an ignored file", () => {
    const root = repository([["a.txt", "one\n"]], ["ignored.txt"])
    const before = sourceDigest(root)
    writeFileSync(join(root, "ignored.txt"), "anything\n")
    expect(sourceDigest(root)).toBe(before)
  })

  it("distinguishes a tracked file deleted from the working tree", () => {
    const root = repository([["a.txt", "one\n"]])
    const before = sourceDigest(root)
    rmSync(join(root, "a.txt"))
    expect(sourceDigest(root)).not.toBe(before)
  })

  it("returns a lowercase hex sha256", () => {
    expect(sourceDigest(repository([["a.txt", "one\n"]]))).toMatch(
      /^[0-9a-f]{64}$/
    )
  })
})

describe("writeBuildStamp and readBuildStamp", () => {
  it("round-trips a stamp the tree it describes produces", () => {
    const root = repository([["a.txt", "one\n"]], buildIgnore)
    mkdirSync(join(root, ".next"), { recursive: true })
    const written = writeBuildStamp(root)
    expect(written).toEqual({ version: 1, digest: sourceDigest(root) })
    expect(readBuildStamp(root)).toEqual(written)
  })

  it("reports no stamp before one is written", () => {
    expect(readBuildStamp(repository([["a.txt", "one\n"]]))).toBeUndefined()
  })
})

describe("parseBuildStamp", () => {
  it("refuses text that is not JSON", () => {
    expect(() => parseBuildStamp("not json")).toThrow(/is not JSON/)
  })

  it("refuses a JSON array", () => {
    expect(() => parseBuildStamp("[]")).toThrow(/is not a JSON object/)
  })

  it("refuses a stamp from another version", () => {
    expect(() =>
      parseBuildStamp(JSON.stringify({ version: 2, digest: "a".repeat(64) }))
    ).toThrow(/is not a version 1 build stamp/)
  })

  it("refuses a digest that is not a SHA-256", () => {
    expect(() =>
      parseBuildStamp(JSON.stringify({ version: 1, digest: "abc" }))
    ).toThrow(/not a SHA-256 source digest/)
  })
})

describe("buildStampProblem", () => {
  it("reports a tree that has no stamp", () => {
    const root = repository([["a.txt", "one\n"]])
    expect(buildStampProblem(root)).toMatch(/does not exist/)
  })

  it("accepts a stamp written for the current tree", () => {
    const root = repository([["a.txt", "one\n"]], buildIgnore)
    mkdirSync(join(root, ".next"), { recursive: true })
    writeBuildStamp(root)
    expect(buildStampProblem(root)).toBeUndefined()
  })

  it("reports a stamp that predates the working tree", () => {
    const root = repository([["a.txt", "one\n"]], buildIgnore)
    mkdirSync(join(root, ".next"), { recursive: true })
    writeBuildStamp(root)
    writeFileSync(join(root, "a.txt"), "two\n")
    expect(buildStampProblem(root)).toMatch(/predates the working tree/)
  })

  it("names the stamp path in its message", () => {
    const root = repository([["a.txt", "one\n"]])
    expect(buildStampProblem(root)).toContain(buildStampPath)
  })
})
