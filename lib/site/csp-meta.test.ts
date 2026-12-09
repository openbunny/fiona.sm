import { describe, expect, it } from "vitest"

import { cspMetaOf, withCspMeta } from "@/lib/site/csp-meta"

const page = (head: string, body = "") =>
  `<!DOCTYPE html><html lang="en"><head><meta charSet="utf-8"/>${head}</head><body>${body}</body></html>`

describe("withCspMeta", () => {
  it("puts the page's script policy right after its charset, before any script", () => {
    const html = withCspMeta(
      page(
        '<link rel="preload" as="script" href="/app.js"/><script>self.boot()</script>'
      )
    )

    expect(html).toMatch(
      /^<!DOCTYPE html><html lang="en"><head><meta charSet="utf-8"\/><meta http-equiv="Content-Security-Policy" content="script-src 'self' 'sha256-[A-Za-z0-9+/]+=*' 'unsafe-inline' https:\/\/static\.cloudflareinsights\.com\/beacon\.min\.js\/"\/><link rel="preload"/u
    )
  })

  it("lists every inline script on the page, wherever it sits", () => {
    const html = withCspMeta(
      page("<script>a()</script>", "<script>b()</script><script>c()</script>")
    )

    expect(cspMetaOf(html)?.match(/'sha256-/gu)).toHaveLength(3)
  })

  it("drops the inline fallback on a page without inline scripts", () => {
    const html = withCspMeta(page('<script src="/app.js"></script>'))

    expect(cspMetaOf(html)).toBe(
      "script-src 'self' https://static.cloudflareinsights.com/beacon.min.js/"
    )
  })

  it("ignores data blocks such as JSON-LD, which never execute", () => {
    const html = withCspMeta(
      page('<script type="application/ld+json">{"@type":"Person"}</script>')
    )

    expect(cspMetaOf(html)).not.toContain("sha256-")
  })

  it("refuses a page that already carries a policy", () => {
    const once = withCspMeta(page("<script>a()</script>"))

    expect(() => withCspMeta(once)).toThrow(/already carries/u)
  })

  it("refuses a page whose existing policy element is not self-closed", () => {
    const unclosed = page(
      `<meta http-equiv="Content-Security-Policy" content="script-src 'self'">`
    )

    expect(() => withCspMeta(unclosed)).toThrow(/already carries/u)
  })

  it("refuses a page that declares no utf-8 charset", () => {
    expect(() =>
      withCspMeta("<html><head><script>a()</script></head></html>")
    ).toThrow(/no <meta charset="utf-8">/u)
  })

  it.each([
    "<script>a()</script>",
    '<link rel="modulepreload" href="/a.js"/>',
    "<style>p{}</style>",
  ])("refuses a page whose %s precedes its charset", (element) => {
    expect(() =>
      withCspMeta(`<html><head>${element}<meta charSet="utf-8"/></head></html>`)
    ).toThrow(/precedes the page's <meta charset>/u)
  })
})
