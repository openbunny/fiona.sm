import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs"

export async function pdfLinkPages(pdf: Uint8Array): Promise<number[]> {
  const task = getDocument({ data: pdf, verbosity: 0 })
  try {
    const pdfDocument = await task.promise
    const pages: number[] = []
    for (let number = 1; number <= pdfDocument.numPages; number++) {
      const annotations = await (
        await pdfDocument.getPage(number)
      ).getAnnotations()
      if (annotations.some(({ subtype }) => subtype === "Link")) {
        pages.push(number)
      }
    }
    return pages
  } finally {
    await task.destroy()
  }
}
