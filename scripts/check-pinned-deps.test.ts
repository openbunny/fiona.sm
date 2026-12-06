import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { execa } from "execa"
import { afterEach, describe, expect, it } from "vitest"

const root = process.cwd()
const script = join(root, "scripts/check-pinned-deps.ts")
const timeout = 120_000
const fixtures: string[] = []
const sha = "0123456789abcdef0123456789abcdef01234567"

afterEach(() => {
  for (const dir of fixtures.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

function fixtureDir(manifest: Record<string, unknown> | undefined): string {
  const dir = mkdtempSync(join(tmpdir(), "check-pinned-deps-"))
  fixtures.push(dir)
  if (manifest !== undefined) {
    writeFileSync(join(dir, "package.json"), JSON.stringify(manifest))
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
    "exits 0 with nothing printed when every dependency is an exact pin",
    async () => {
      const dir = fixtureDir({
        dependencies: { react: "19.2.8" },
        devDependencies: { typescript: "6.0.3" },
      })
      const result = await run(dir)
      expect(result.exitCode).toBe(0)
      expect(result.stdout).toBe("")
      expect(result.stderr).toBe("")
    },
    timeout
  )

  it(
    "exits 1 naming the field, package, and range for a caret version",
    async () => {
      const dir = fixtureDir({
        devDependencies: { prettier: "^3.9.6" },
      })
      const result = await run(dir)
      expect(result.exitCode).toBe(1)
      expect(result.stderr).toContain(
        'devDependencies pins prettier to "^3.9.6"'
      )
      expect(result.stdout).toBe("")
    },
    timeout
  )

  it(
    "exits 1 for a tilde range and a >= range in the same run",
    async () => {
      const dir = fixtureDir({
        devDependencies: {
          stylelint: "~17.15.0",
          typescript: ">=6.0.3",
        },
      })
      const result = await run(dir)
      expect(result.exitCode).toBe(1)
      expect(result.stderr).toContain(
        'devDependencies pins stylelint to "~17.15.0"'
      )
      expect(result.stderr).toContain(
        'devDependencies pins typescript to ">=6.0.3"'
      )
    },
    timeout
  )

  it(
    "exits 1 for a bare wildcard version",
    async () => {
      const dir = fixtureDir({ dependencies: { lodash: "*" } })
      const result = await run(dir)
      expect(result.exitCode).toBe(1)
      expect(result.stderr).toContain('dependencies pins lodash to "*"')
    },
    timeout
  )

  it(
    "does not flag a git+https GitHub dependency pinned to a full commit SHA",
    async () => {
      const dir = fixtureDir({
        dependencies: {
          "with-suffix": `git+https://github.com/example/tool.git#${sha}`,
          "without-suffix": `git+https://github.com/example/tool#${sha}`,
        },
      })
      const result = await run(dir)
      expect(result.exitCode).toBe(0)
      expect(result.stderr).toBe("")
    },
    timeout
  )

  it(
    "exits 1 for a SHA-pinned git dependency on any other host or form",
    async () => {
      const rejected = {
        "other-host": `git+https://example.com/example/tool.git#${sha}`,
        "lookalike-host": `git+https://github.com.example.com/example/tool.git#${sha}`,
        "with-userinfo": `git+https://user@github.com/example/tool.git#${sha}`,
        "plain-https": `https://github.com/example/tool.git#${sha}`,
        ssh: `git+ssh://git@github.com/example/tool.git#${sha}`,
        shorthand: `github:example/tool#${sha}`,
        "short-sha": "git+https://github.com/example/tool.git#0123456",
        branch: "git+https://github.com/example/tool.git#main",
      }
      const dir = fixtureDir({ dependencies: rejected })
      const result = await run(dir)
      expect(result.exitCode).toBe(1)
      for (const [name, version] of Object.entries(rejected)) {
        expect(result.stderr).toContain(
          `dependencies pins ${name} to "${version}"`
        )
      }
    },
    timeout
  )

  it(
    "does not flag an npm: alias whose embedded version is itself exact",
    async () => {
      const dir = fixtureDir({
        dependencies: { aliased: "npm:real-package@1.2.3" },
      })
      const result = await run(dir)
      expect(result.exitCode).toBe(0)
      expect(result.stderr).toBe("")
    },
    timeout
  )

  it(
    "does not flag exact overrides and resolutions, nested ones included",
    async () => {
      const dir = fixtureDir({
        dependencies: { react: "19.2.8" },
        overrides: {
          katex: "0.19.1",
          "minimatch@>=7": "11.0.10",
          parent: { ".": "1.0.0", child: "2.0.0" },
        },
        resolutions: { sharp: "0.35.6" },
      })
      const result = await run(dir)
      expect(result.exitCode).toBe(0)
      expect(result.stderr).toBe("")
    },
    timeout
  )

  it(
    "exits 1 naming the path for a range in overrides or resolutions",
    async () => {
      const dir = fixtureDir({
        dependencies: { react: "19.2.8" },
        overrides: {
          katex: "^0.19.1",
          parent: { ".": "^1.0.0", child: { grandchild: "~2.0.0" } },
          reference: "$react",
          number: 1,
        },
        resolutions: { sharp: "latest" },
      })
      const result = await run(dir)
      expect(result.exitCode).toBe(1)
      expect(result.stderr).toContain('overrides pins katex to "^0.19.1"')
      expect(result.stderr).toContain('overrides pins parent to "^1.0.0"')
      expect(result.stderr).toContain(
        'overrides pins parent > child > grandchild to "~2.0.0"'
      )
      expect(result.stderr).toContain('overrides pins reference to "$react"')
      expect(result.stderr).toContain("overrides pins number to 1")
      expect(result.stderr).toContain('resolutions pins sharp to "latest"')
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
      const dir = fixtureDir(undefined)
      writeFileSync(join(dir, "package.json"), "{ not json")
      const result = await run(dir)
      expect(result.exitCode).toBe(2)
      expect(result.stderr).toContain("package.json did not parse as JSON")
    },
    timeout
  )

  it(
    "exits 2, not 0, when no dependency field is present to scan",
    async () => {
      const dir = fixtureDir({ name: "empty", version: "1.0.0" })
      const result = await run(dir)
      expect(result.exitCode).toBe(2)
      expect(result.stderr).toContain("declares no dependencies")
      expect(result.stdout).toBe("")
    },
    timeout
  )

  it(
    "exits 2, not 0, when every dependency field present is empty",
    async () => {
      const dir = fixtureDir({ dependencies: {}, devDependencies: {} })
      const result = await run(dir)
      expect(result.exitCode).toBe(2)
      expect(result.stderr).toContain("declares no dependencies")
    },
    timeout
  )

  it(
    "exits 0 against the real repository root",
    async () => {
      const result = await run(root)
      expect(result.exitCode).toBe(0)
      expect(result.stdout).toBe("")
      expect(result.stderr).toBe("")
    },
    timeout
  )
})
