import { copyFileSync, mkdirSync, statSync } from "node:fs"
import { join } from "node:path"

const source = join(
  "node_modules",
  "pdfjs-dist",
  "legacy",
  "build",
  "pdf.worker.min.mjs"
)
const targetDir = join(process.argv[2] ?? "out", "vendor")
const target = join(targetDir, "pdf.worker.min.mjs")

const { size } = statSync(source)
if (size < 10_000) {
  throw new Error(
    `${source} is ${String(size)} bytes; copy-pdf-worker refuses a worker under 10000 bytes as truncated`
  )
}

mkdirSync(targetDir, { recursive: true })
copyFileSync(source, target)
