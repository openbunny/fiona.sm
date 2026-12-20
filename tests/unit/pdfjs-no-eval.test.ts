import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

const shippedBuilds = ["pdf.mjs", "pdf.worker.min.mjs"].map((name) =>
  join("node_modules", "pdfjs-dist", "legacy", "build", name)
)
const coreJsGlobalFallback = [
  'Function("return this")()',
  "Function('return this')()",
]
const identifierChars = "abcdefghijklmnopqrstuvwxyz0123456789_$."

function bareFunctionCalls(source: string): string[] {
  const found: string[] = []
  let at = source.indexOf("Function(")
  while (at !== -1) {
    const before = at === 0 ? "" : source.charAt(at - 1).toLowerCase()
    if (!identifierChars.includes(before)) {
      found.push(source.slice(at, at + 24))
    }
    at = source.indexOf("Function(", at + 1)
  }
  return found
}

describe("pdf.js builds", () => {
  it.each(shippedBuilds)("%s cannot compile code at runtime", (path) => {
    const source = coreJsGlobalFallback.reduce(
      (text, fallback) => text.replaceAll(fallback, ""),
      readFileSync(path, "utf8")
    )
    expect(source).not.toContain("eval(")
    expect(source).not.toContain("isEvalSupported")
    expect(bareFunctionCalls(source)).toEqual([])
  })
})
