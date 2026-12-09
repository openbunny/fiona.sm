import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { execa } from "execa"
import { afterEach, describe, expect, it } from "vitest"

const root = process.cwd()
const script = join(root, "scripts/verify-asc.ts")
const timeout = 120_000
const fixtures: string[] = []

afterEach(() => {
  for (const dir of fixtures.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

const verify = (cwd: string) =>
  execa("bun", ["run", script], { cwd, reject: false })

describe("scripts/verify-asc.ts", () => {
  it(
    "exits 0 silently on the published tree",
    async () => {
      const result = await verify(root)

      expect(result.stderr).toBe("")
      expect(result.stdout).toBe("")
      expect(result.exitCode).toBe(0)
    },
    timeout
  )

  it(
    "exits 1 and prints each failure on stderr for the tree it runs in",
    async () => {
      const dir = mkdtempSync(join(tmpdir(), "verify-asc-"))
      fixtures.push(dir)
      for (const path of [
        "lib/pqc/anchor",
        "public/fiona.asc",
        "public/canary.asc",
        "public/posts.asc",
        "public/.well-known/security.txt",
        "public/canary",
      ]) {
        cpSync(join(root, path), join(dir, path), { recursive: true })
      }
      writeFileSync(join(dir, "public/canary/notes.txt"), "stray\n")

      const result = await verify(dir)

      expect(result.exitCode).toBe(1)
      expect(result.stderr).toBe(
        [
          "public/canary/notes.txt is neither a dated statement nor its key archive",
          "public/cv.pdf.asc is missing: the owner signs public/cv.pdf with `bun run cv sign`",
        ].join("\n")
      )
    },
    timeout
  )
})
