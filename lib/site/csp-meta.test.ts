import { describe, expect, it } from "vitest"

import { cspMetaOf, withCspMeta } from "@/lib/site/csp-meta"

const page = (head: string, body = "") =>
  `<!DOCTYPE html><html lang="en"><head>${head}</head><body>${body}</body></html>`

describe("withCspMeta", () => {
  it("puts the page's script policy first in the head, before any script", () => {
    const html = withCspMeta(
      page('<meta charSet="utf-8"/><script>self.boot()</script>')
    )

    expect(html).toMatch(
      /^<!DOCTYPE html><html lang="en"><head><meta http-equiv="Content-Security-Policy" content="script-src 'self' 'sha256-[A-Za-z0-9+/]+=*' 'unsafe-inline' https:\/\/static\.cloudflareinsights\.com\/beacon\.min\.js\/"><meta charSet/u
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

  it("refuses a page that already carries a policy or has no head", () => {
    const once = withCspMeta(page("<script>a()</script>"))

    expect(() => withCspMeta(once)).toThrow(/already carries/u)
    expect(() => withCspMeta("<p>no head</p>")).toThrow(/no <head>/u)
  })
})
