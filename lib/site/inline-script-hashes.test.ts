import { createHash } from "node:crypto"

import { describe, expect, it } from "vitest"

import {
  inlineScriptHashes,
  withScriptHashes,
} from "@/lib/site/inline-script-hashes"

const hash = (text: string) =>
  `'sha256-${createHash("sha256").update(text, "utf8").digest("base64")}'`

describe("inlineScriptHashes", () => {
  it("hashes executable inline scripts byte for byte and skips the rest", () => {
    const html = [
      "<!doctype html><html><head>",
      '<script>self.__next_f.push([1,"&amp; <b>"])</script>',
      '<script type="module">import "x"</script>',
      '<script src="/a.js"></script>',
      '<script type="application/ld+json">{"a":1}</script>',
      '<script>self.__next_f.push([1,"&amp; <b>"])</script>',
      "</head></html>",
    ].join("")
    expect(inlineScriptHashes(html)).toEqual(
      [hash('self.__next_f.push([1,"&amp; <b>"])'), hash('import "x"')].sort()
    )
  })

  it("returns nothing for a page without inline scripts", () => {
    expect(inlineScriptHashes("<p>static</p>")).toEqual([])
  })
})

describe("withScriptHashes", () => {
  const csp =
    "default-src 'self'; script-src 'self' 'unsafe-inline' https://b.example/x.js; worker-src 'none'"

  it("adds hashes after 'self' and keeps 'unsafe-inline' as the CSP1 fallback", () => {
    expect(withScriptHashes(csp, ["'sha256-AA=='"])).toBe(
      "default-src 'self'; script-src 'self' 'sha256-AA==' 'unsafe-inline' https://b.example/x.js; worker-src 'none'"
    )
  })

  it("allows no inline script on a page without any", () => {
    expect(withScriptHashes(csp, [])).toBe(
      "default-src 'self'; script-src 'self' https://b.example/x.js; worker-src 'none'"
    )
  })

  it("refuses a directive it cannot insert into rather than leaving unsafe-inline fail-open", () => {
    const reordered =
      "script-src https://b.example/x.js 'self' 'unsafe-inline'; worker-src 'none'"
    expect(() => withScriptHashes(reordered, ["'sha256-AA=='"])).toThrow(
      /could not insert/u
    )
  })

  it("hashes every executable script type and no data block", () => {
    const html = [
      '<script type="importmap">{"imports":{}}</script>',
      '<script type="speculationrules">{"prefetch":[]}</script>',
      '<script type="text/javascript; charset=utf-8">a()</script>',
      '<script type="application/json">{"data":1}</script>',
      '<script type="text/plain">b()</script>',
    ].join("")
    expect(inlineScriptHashes(html)).toEqual(
      [hash('{"imports":{}}'), hash('{"prefetch":[]}'), hash("a()")].sort()
    )
  })
})
