import { readFileSync, readdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { withCspMeta } from "@/lib/site/csp-meta"

const directory = "out"
const pages = readdirSync(directory, { recursive: true, encoding: "utf8" })
  .filter((path) => path.endsWith(".html"))
  .map((path) => join(directory, path))

if (pages.length === 0) {
  throw new Error(
    "out/ holds no HTML page to give a CSP meta element. Run `next build` first."
  )
}

for (const page of pages) {
  writeFileSync(page, withCspMeta(readFileSync(page, "utf8")))
}
