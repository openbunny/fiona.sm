import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { execa } from "execa"
import { afterEach, describe, expect, it } from "vitest"

const script = join(process.cwd(), "scripts/check-pdf-links.ts")
const timeout = 120_000
const fixtures: string[] = []

afterEach(() => {
  for (const dir of fixtures.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

async function run(
  ...args: string[]
): Promise<{ exitCode: number | undefined; stdout: string; stderr: string }> {
  const result = await execa("bun", ["run", script, ...args], {
    reject: false,
  })
  return {
    exitCode: result.exitCode,
    stdout: String(result.stdout),
    stderr: String(result.stderr),
  }
}

describe("check-pdf-links", () => {
  it(
    "exits 0 with nothing printed for the published CV",
    async () => {
      await expect(run("public/cv.pdf")).resolves.toEqual({
        exitCode: 0,
        stdout: "",
        stderr: "",
      })
    },
    timeout
  )

  it(
    "exits 1 naming the page that carries a link",
    async () => {
      const dir = mkdtempSync(join(tmpdir(), "check-pdf-links-"))
      fixtures.push(dir)
      const file = join(dir, "link.pdf")
      writeFileSync(
        file,
        [
          "%PDF-1.7",
          "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
          "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
          "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 100 100] /Annots [<< /Type /Annot /Subtype /Link /Rect [0 0 10 10] >>] >> endobj",
          "trailer << /Root 1 0 R /Size 4 >>",
          "%%EOF",
          "",
        ].join("\n")
      )
      await expect(run(file)).resolves.toEqual({
        exitCode: 1,
        stdout: "",
        stderr: `${file}: link annotations on page 1`,
      })
    },
    timeout
  )

  it(
    "exits 2 without a file argument",
    async () => {
      const result = await run()
      expect(result.exitCode).toBe(2)
      expect(result.stderr).toContain("usage:")
    },
    timeout
  )
})
