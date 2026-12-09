import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { execa } from "execa"
import { afterEach, describe, expect, it } from "vitest"

const root = process.cwd()
const script = join(root, "scripts/check-pinned-deps.ts")
const timeout = 120_000
const fixtures: string[] = []

afterEach(() => {
  for (const dir of fixtures.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

function fixtureDir(packageJson: string | undefined): string {
  const dir = mkdtempSync(join(tmpdir(), "check-pinned-deps-"))
  fixtures.push(dir)
  if (packageJson !== undefined) {
    writeFileSync(join(dir, "package.json"), packageJson)
  }
  return dir
}

async function run(
  cwd: string
): Promise<{ exitCode: number | undefined; stdout: string; stderr: string }> {
  const result = await execa("bun", ["run", script], { cwd, reject: false })
  return {
    exitCode: result.exitCode,
    stdout: String(result.stdout),
    stderr: String(result.stderr),
  }
}

describe("check-pinned-deps", () => {
  it(
    "exits 0 with nothing printed against the real repository root",
    async () => {
      const result = await run(root)
      expect(result).toEqual({ exitCode: 0, stdout: "", stderr: "" })
    },
    timeout
  )

  it(
    "exits 1 printing one message per violation",
    async () => {
      const dir = fixtureDir(
        JSON.stringify({
          dependencies: { lodash: "*" },
          devDependencies: { prettier: "^3.9.6" },
        })
      )
      const result = await run(dir)
      expect(result.exitCode).toBe(1)
      expect(result.stdout).toBe("")
      expect(result.stderr.trimEnd().split("\n")).toEqual([
        expect.stringMatching(/^dependencies pins lodash to "\*", /),
        expect.stringMatching(
          /^devDependencies pins prettier to "\^3\.9\.6", /
        ),
      ])
    },
    timeout
  )

  it(
    "exits 2 naming the resolved path when package.json is missing",
    async () => {
      const dir = fixtureDir(undefined)
      const result = await run(dir)
      expect(result.exitCode).toBe(2)
      expect(result.stderr).toContain("package.json not found at")
      expect(result.stderr).toContain(join(dir, "package.json"))
      expect(result.stdout).toBe("")
    },
    timeout
  )

  it(
    "exits 2 naming the parse failure when package.json is not valid JSON",
    async () => {
      const result = await run(fixtureDir("{ not json"))
      expect(result.exitCode).toBe(2)
      expect(result.stderr).toContain("package.json did not parse as JSON")
    },
    timeout
  )

  it(
    "exits 2, not 0, when no dependency field is present to scan",
    async () => {
      const result = await run(
        fixtureDir(JSON.stringify({ name: "empty", version: "1.0.0" }))
      )
      expect(result.exitCode).toBe(2)
      expect(result.stderr).toContain("declares no dependencies")
      expect(result.stdout).toBe("")
    },
    timeout
  )
})
