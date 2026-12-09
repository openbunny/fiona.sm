import { readFile } from "node:fs/promises"

import { pdfLinkPages } from "@/lib/publish/pdf-links"

const [path] = process.argv.slice(2)
if (path === undefined) {
  process.stderr.write("usage: bun scripts/check-pdf-links.ts <file.pdf>\n")
  process.exit(2)
}

const pages = await pdfLinkPages(new Uint8Array(await readFile(path)))
if (pages.length > 0) {
  process.stderr.write(
    `${path}: link annotations on page ${pages.join(", ")}\n`
  )
  process.exit(1)
}
