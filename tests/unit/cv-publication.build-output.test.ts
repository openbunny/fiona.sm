import { readFileSync, readdirSync } from "node:fs"

import { describe, expect, it } from "vitest"

import { cvSignatureFailures } from "@/lib/canary/asc-gate"
import { pdfActiveContent } from "@/lib/publish/pdf-active-content"
import { pdfLinkPages } from "@/lib/publish/pdf-links"
import { requireBuildOutput } from "@/tests/support/build-output"

const outFiles = readdirSync(requireBuildOutput("out"), {
  recursive: true,
  encoding: "utf8",
})
const pdf = readFileSync(requireBuildOutput("out/cv.pdf"))

describe("exported cv", () => {
  it("publishes no resume source and no PDF but the CV", () => {
    expect(outFiles.filter((file) => file.endsWith(".typ"))).toEqual([])
    expect(outFiles.filter((file) => file.endsWith(".pdf"))).toEqual(["cv.pdf"])
  })

  it("is a PDF", () => {
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-")
    expect(pdf.length).toBeGreaterThan(1024)
  })

  it("carries no active content", () => {
    expect(pdfActiveContent(pdf)).toEqual([])
  })

  it("carries no link annotation", async () => {
    await expect(pdfLinkPages(new Uint8Array(pdf))).resolves.toEqual([])
  })

  it("carries the detached signature verify-asc accepts", async () => {
    expect(await cvSignatureFailures(process.cwd(), { site: "out" })).toEqual(
      []
    )
  })
})
