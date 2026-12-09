import { readFileSync, readdirSync, statSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

import { cvSignatureFailures } from "@/lib/canary/asc-gate"
import { pdfActiveContent } from "@/lib/publish/pdf-active-content"

const redirects = readFileSync("public/_redirects", "utf8").trim().split("\n")

describe("cv publication", () => {
  it("routes canonical PDF and aliases without exposing private source", () => {
    expect(redirects).not.toContain("/cv /cv.pdf 200")
    expect(redirects).toContain("/resume /cv 308")
    expect(redirects).toContain("/CV /cv 308")
  })

  it("publishes no resume source and no other person's PDF", () => {
    function paths(dir: string): string[] {
      return readdirSync(dir).flatMap((name) => {
        const file = join(dir, name)
        return statSync(file).isDirectory() ? paths(file) : [file]
      })
    }

    const files = paths("public")
    expect(files.filter((file) => file.endsWith(".typ"))).toEqual([])
    expect(files.filter((file) => file.endsWith(".pdf"))).toEqual([
      "public/cv.pdf",
    ])
  })

  it("validates the published PDF", () => {
    const pdf = readFileSync("public/cv.pdf")
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-")
    expect(pdf.length).toBeGreaterThan(1024)
  })

  it("publishes a PDF with no active content", () => {
    expect(pdfActiveContent(readFileSync("public/cv.pdf"))).toEqual([])
  })

  it("publishes a detached signature over the PDF that verify-asc accepts", async () => {
    expect(await cvSignatureFailures(process.cwd())).toEqual([])
  })
})
