import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { cspMetaOf } from "@/lib/site/csp-meta"
import { inlineScriptHashes } from "@/lib/site/inline-script-hashes"

const OUT = "out"

const pages = readdirSync(OUT, { recursive: true, encoding: "utf8" })
  .filter((path) => path.endsWith(".html"))
  .sort()

describe("per-page CSP meta element", () => {
  it("finds exported pages to check", () => {
    expect(pages).not.toEqual([])
  })

  it.each(pages)("%s opens its head with its own script policy", (path) => {
    const html = readFileSync(join(OUT, path), "utf8")

    expect(html).toMatch(
      /<head[^>]*><meta http-equiv="Content-Security-Policy" content="script-src /u
    )
    const listed = (cspMetaOf(html)?.match(/'sha256-[^']+'/gu) ?? []).sort()
    expect(listed).toEqual(inlineScriptHashes(html))
  })
})
