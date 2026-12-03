import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

const shippedBuilds = ["pdf.mjs", "pdf.worker.min.mjs"].map((name) =>
  join("node_modules", "pdfjs-dist", "legacy", "build", name)
)
const evaluation = /new Function\s*\(|\beval\s*\(|isEvalSupported/u

describe("pdf.js builds", () => {
  it.each(shippedBuilds)("%s cannot compile code at runtime", (path) => {
    expect(readFileSync(path, "utf8")).not.toMatch(evaluation)
  })
})
