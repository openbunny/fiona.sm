import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

import { pdfLinkPages } from "@/lib/publish/pdf-links"

function pdf(...pageAnnotations: string[][]): Uint8Array {
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids [${pageAnnotations.map((_, page) => `${page + 3} 0 R`).join(" ")}] /Count ${pageAnnotations.length} >>`,
    ...pageAnnotations.map(
      (annotations) =>
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 100 100] /Annots [${annotations.map((annotation) => `<< /Type /Annot /Subtype /${annotation} /Rect [0 0 10 10] >>`).join(" ")}] >>`
    ),
  ]
  const body = objects
    .map((object, index) => `${index + 1} 0 obj\n${object}\nendobj\n`)
    .join("")
  return new TextEncoder().encode(
    `%PDF-1.7\n${body}trailer\n<< /Root 1 0 R /Size ${objects.length + 1} >>\n%%EOF\n`
  )
}

describe("pdfLinkPages", () => {
  it("names each page that carries a link annotation", async () => {
    await expect(
      pdfLinkPages(pdf([], ["Link"], ["Text", "Link"]))
    ).resolves.toEqual([2, 3])
  })

  it("ignores annotations of other subtypes", async () => {
    await expect(pdfLinkPages(pdf(["Text"], []))).resolves.toEqual([])
  })

  it("finds no link in the published CV", async () => {
    await expect(
      pdfLinkPages(new Uint8Array(readFileSync("public/cv.pdf")))
    ).resolves.toEqual([])
  })

  it("rejects bytes that are not a PDF", async () => {
    await expect(
      pdfLinkPages(new TextEncoder().encode("not a pdf"))
    ).rejects.toThrow()
  })
})
