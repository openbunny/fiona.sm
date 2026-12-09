import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { JSDOM } from "jsdom"
import { describe, expect, it } from "vitest"

import { cspMetaOf } from "@/lib/site/csp-meta"
import { inlineScriptHashes } from "@/lib/site/inline-script-hashes"
import { routeHeaders } from "@/lib/site/route-headers"
import {
  readBuildOutput,
  requireBuildOutput,
} from "@/tests/support/build-output"

const OUT = "out"

const files = readdirSync(requireBuildOutput(OUT), {
  recursive: true,
  withFileTypes: true,
})
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name).slice(OUT.length + 1))
  .sort()
const pages = files.filter((path) => path.endsWith(".html"))

const scriptBearing =
  'script, style, link[rel~="modulepreload" i], link[rel~="preload" i][as="script" i]'

function servedContentType(request: string): string | undefined {
  return routeHeaders
    .filter(({ source }) =>
      new RegExp(
        `^${source
          .replaceAll(".", "\\.")
          .replaceAll("*", ".*")
          .replaceAll(/:\w+/gu, "[^/]+")}$`,
        "u"
      ).test(request)
    )
    .sort((left, right) =>
      Buffer.compare(Buffer.from(left.source), Buffer.from(right.source))
    )
    .flatMap(({ headers }) => headers)
    .findLast(({ key }) => key === "Content-Type")?.value
}

describe("per-page CSP meta element", () => {
  it("finds exported pages to check", () => {
    expect(pages).not.toEqual([])
  })

  it.each(pages)(
    "%s carries its own script policy ahead of every script-bearing element",
    (path) => {
      const html = readBuildOutput(join(OUT, path))
      const { document } = new JSDOM(html).window
      const policies = document.querySelectorAll(
        'meta[http-equiv="Content-Security-Policy"]'
      )

      expect(policies).toHaveLength(1)
      const [meta] = policies
      expect(meta?.parentElement).toBe(document.head)
      expect(meta?.getAttribute("content")).toMatch(/^script-src /u)
      const bearers = document.querySelectorAll(scriptBearing)
      expect(bearers.length).toBeGreaterThan(0)
      for (const element of bearers) {
        expect(
          meta?.compareDocumentPosition(element),
          element.outerHTML.slice(0, 80)
        ).toBe(document.defaultView?.Node.DOCUMENT_POSITION_FOLLOWING)
      }
      const listed = (cspMetaOf(html)?.match(/'sha256-[^']+'/gu) ?? []).sort()
      expect(listed).toEqual(inlineScriptHashes(html))
    }
  )
})

describe("declared encoding", () => {
  it.each(pages)(
    "%s declares utf-8 within the 1024 bytes a browser reads for its encoding",
    (path) => {
      const firstKilobyte = readFileSync(join(OUT, path))
        .subarray(0, 1024)
        .toString("latin1")

      expect(firstKilobyte).toMatch(/<meta charset="utf-8"\s*\/?>/iu)
    }
  )

  it.each(pages)("%s is served as utf-8 html", (path) => {
    const request = `/${path.replace(/(?:^|\/)index\.html$|\.html$/u, "")}`

    expect(servedContentType(request)).toBe("text/html; charset=utf-8")
  })

  it("labels no other exported file html", () => {
    const labelled = files
      .filter((path) => !path.endsWith(".html"))
      .filter((path) => servedContentType(`/${path}`)?.startsWith("text/html"))

    expect(labelled).toEqual([])
  })
})
