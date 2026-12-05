import { describe, expect, it } from "vitest"

import { cloudflareHeaders } from "@/lib/site/cloudflare-headers"

type Rule = {
  readonly path: string
  readonly unset: readonly string[]
  readonly set: ReadonlyMap<string, string>
}

function parseRules(file: string): Rule[] {
  return file
    .trim()
    .split("\n\n")
    .map((block) => {
      const [path = "", ...lines] = block.split("\n").map((line) => line.trim())
      const set = new Map<string, string>()
      const unset: string[] = []
      for (const line of lines) {
        if (line.startsWith("! ")) {
          unset.push(line.slice(2))
          continue
        }
        const separator = line.indexOf(": ")
        const key = line.slice(0, separator)
        const value = line.slice(separator + 2)
        const existing = set.get(key)
        set.set(key, existing === undefined ? value : `${existing}, ${value}`)
      }
      return { path, unset, set }
    })
}

function ruleMatches(path: string, request: string): boolean {
  const pattern = path
    .split("*")
    .map((part) => part.replaceAll(/[\\^$+?.()|[\]{}]/gu, "\\$&"))
    .join(".*")
    .replaceAll(/:[A-Za-z]\w*/gu, "[^/]+")
  return new RegExp(`^${pattern}$`, "u").test(request)
}

function servedHeaders(file: string, request: string): Map<string, string[]> {
  const served = new Map<string, string[]>()
  const rules = parseRules(file)
    .filter((rule) => ruleMatches(rule.path, request))
    .sort((left, right) =>
      Buffer.compare(Buffer.from(left.path), Buffer.from(right.path))
    )
  for (const rule of rules) {
    for (const key of rule.unset) served.delete(key.toLowerCase())
    for (const [key, value] of rule.set) {
      served.set(key.toLowerCase(), [
        ...(served.get(key.toLowerCase()) ?? []),
        value,
      ])
    }
  }
  return served
}

describe("cloudflareHeaders", () => {
  it("fails when the export contains no files", () => {
    expect(() => cloudflareHeaders([])).toThrow(/contains no assets/)
  })

  it("keeps inline PDF headers on the original document only", () => {
    const headers = cloudflareHeaders(["/cv.pdf", "/cv.html"])
    expect(headers).toContain(
      "/cv.pdf\n  ! Content-Type\n  Content-Type: application/pdf"
    )
    expect(headers).toContain(
      'Content-Disposition: inline; filename="fiona-cv.pdf"'
    )
    expect(headers).not.toContain("/cv\n  ! Content-Type")
  })

  it("keeps missing signed archives revalidating while preserving published route headers", () => {
    const headers = cloudflareHeaders([
      "/index.html",
      "/posts/example/deadbeef.txt",
      "/.well-known/openpgpkey/policy",
      "/opengraph-image/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      "/opengraph-image",
    ])

    expect(
      servedHeaders(headers, "/posts/example/missing.txt").get("cache-control")
    ).toEqual(["public, max-age=0, must-revalidate"])
    expect(headers).toContain(
      "Cache-Control: public, max-age=0, must-revalidate"
    )
    expect(headers).toContain("/posts/example/deadbeef.txt\n  ! Content-Type")
    expect(headers).toContain("/posts/example/deadbeef.txt\n")
    expect(headers).toContain(
      "Cache-Control: public, max-age=31536000, immutable"
    )
    expect(headers).toContain("Cross-Origin-Resource-Policy: cross-origin")
    const card = servedHeaders(headers, `/opengraph-image/${"a".repeat(128)}`)
    expect(card.get("content-type")).toEqual(["image/png"])
    expect(card.get("cache-control")).toEqual([
      "public, max-age=31536000, immutable",
    ])
    expect(headers).not.toContain("/opengraph-image\n")
    expect(headers).not.toContain("/posts/example/missing.txt")
  })

  it("serves each route its own value of every overridden header", () => {
    const headers = cloudflareHeaders(["/index.html", "/cv.html", "/blog.html"])

    expect(servedHeaders(headers, "/").get("cache-control")).toEqual([
      "public, max-age=0, s-maxage=60, must-revalidate",
    ])
    expect(
      servedHeaders(headers, "/cv").get("content-security-policy")
    ).toEqual([expect.stringContaining("worker-src 'self'")])
  })

  it("sends no X-Robots-Tag on any page or file", () => {
    const headers = cloudflareHeaders([
      "/index.html",
      "/cv.html",
      "/blog.html",
      "/404.html",
      "/posts/tickerbox-cli.txt",
      "/cv.pdf",
    ])

    expect(headers).not.toMatch(/x-robots-tag/iu)
  })

  it("links the home page to its agent summary, feed, and privacy policy once", () => {
    const headers = cloudflareHeaders(["/index.html"])

    expect(servedHeaders(headers, "/").get("link")).toEqual([
      '</llms.txt>; rel="describedby"; type="text/plain", </feed.xml>; rel="alternate"; type="application/atom+xml", </privacy>; rel="privacy-policy"',
    ])
  })

  it("links a post page to its article text, and only a post page", () => {
    const headers = cloudflareHeaders([
      "/blog/tickerbox-cli.html",
      "/blog/verify-posts.html",
      "/blog.html",
    ])

    expect(servedHeaders(headers, "/blog/tickerbox-cli").get("link")).toEqual([
      '</posts/tickerbox-cli.txt>; rel="alternate"; type="text/plain"',
    ])
    expect(servedHeaders(headers, "/blog/verify-posts").get("link")).toBe(
      undefined
    )
    expect(servedHeaders(headers, "/blog").get("link")).toBe(undefined)
  })

  it("resolves each article text's canonical link to its own post", () => {
    const digest = "b".repeat(64)
    const headers = cloudflareHeaders([
      "/posts/tickerbox-cli.txt",
      `/posts/worms-wmd/${digest}.txt`,
    ])

    expect(
      servedHeaders(headers, "/posts/tickerbox-cli.txt").get("link")
    ).toEqual(['<https://fiona.sm/blog/tickerbox-cli>; rel="canonical"'])
    expect(
      servedHeaders(headers, `/posts/worms-wmd/${digest}.txt`).get("link")
    ).toEqual(['<https://fiona.sm/blog/worms-wmd>; rel="canonical"'])
    expect(headers).not.toContain(":slug")
  })

  it("lets other origins read the public machine-readable files", () => {
    const card = `/blog/tickerbox-cli/opengraph-image/${"c".repeat(128)}`
    const files = [
      "/feed.xml",
      "/llms.txt",
      "/robots.txt",
      "/sitemap.xml",
      "/posts/tickerbox-cli.txt",
      `/posts/tickerbox-cli/${"d".repeat(64)}.txt`,
      `/img/${"e".repeat(128)}.png`,
      card,
      `/opengraph-image/${"f".repeat(128)}`,
      "/.well-known/security.txt",
      "/crypto/policy/1.json",
      `/crypto/policy/1.json.${"a".repeat(64)}.sig`,
      `/crypto/keys/${"a".repeat(64)}/${"b".repeat(64)}.asc`,
      `/crypto/signatures/canary.asc.${"a".repeat(64)}.sig`,
    ]
    const headers = cloudflareHeaders(["/index.html", "/cv.html", ...files])

    for (const file of files) {
      const served = servedHeaders(headers, file)
      expect(served.get("access-control-allow-origin"), file).toEqual(["*"])
      expect(served.get("cross-origin-resource-policy"), file).toEqual([
        "cross-origin",
      ])
      expect(served.get("access-control-allow-credentials"), file).toBe(
        undefined
      )
    }
    const cryptoRules = parseRules(headers).filter((rule) =>
      rule.path.startsWith("/crypto/")
    )
    expect(cryptoRules.map((rule) => rule.path)).toEqual(["/crypto/*"])
    expect(
      servedHeaders(headers, "/crypto/policy/1.json").get("cache-control")
    ).toEqual(["public, max-age=0, must-revalidate"])
    for (const page of ["/", "/cv", "/humans.txt", "/fiona.asc"]) {
      const served = servedHeaders(headers, page)
      expect(served.get("access-control-allow-origin"), page).toBe(undefined)
      expect(served.get("cross-origin-resource-policy"), page).toEqual([
        "same-origin",
      ])
    }
  })

  it("applies the security headers and revalidating default to every path", () => {
    const headers = cloudflareHeaders(["/index.html", "/cv.html"])

    for (const request of ["/", "/cv", "/blog/", "/canary/2020-01-01.asc"]) {
      const served = servedHeaders(headers, request)
      expect(served.get("content-security-policy")).toHaveLength(1)
      expect(served.get("strict-transport-security")).toHaveLength(1)
      expect(served.get("x-content-type-options")).toEqual(["nosniff"])
    }
    expect(
      servedHeaders(headers, "/canary/2020-01-01.asc").get("cache-control")
    ).toEqual(["public, max-age=0, must-revalidate"])
  })

  it("serves each HTML page a CSP with its own inline script hashes", () => {
    const hashes = new Map([
      ["/index.html", ["'sha256-root'"]],
      ["/cv.html", ["'sha256-cv'"]],
      ["/blog.html", ["'sha256-blog'"]],
      ["/404.html", ["'sha256-missing'"]],
    ])
    const headers = cloudflareHeaders(
      ["/index.html", "/cv.html", "/blog.html", "/404.html", "/fiona.asc"],
      hashes
    )
    const scriptSrc = (path: string) =>
      servedHeaders(headers, path)
        .get("content-security-policy")
        ?.map((csp) => /script-src ([^;]*)/u.exec(csp)?.[1])
    expect(scriptSrc("/")).toEqual([
      "'self' 'sha256-root' 'unsafe-inline' https://static.cloudflareinsights.com/beacon.min.js/",
    ])
    expect(scriptSrc("/blog")?.[0]).toContain("'sha256-blog'")
    expect(scriptSrc("/cv")?.[0]).toContain("'sha256-cv'")
    expect(
      servedHeaders(headers, "/cv").get("content-security-policy")?.[0]
    ).toContain("worker-src 'self'")
    expect(scriptSrc("/no-such-page")?.[0]).toContain("'sha256-missing'")
    expect(scriptSrc("/fiona.asc")?.[0]).toContain("'sha256-missing'")
  })

  it("drops the inline fallback on a page without scripts and needs 404.html", () => {
    const headers = cloudflareHeaders(
      ["/index.html", "/static.html", "/404.html"],
      new Map([
        ["/index.html", ["'sha256-root'"]],
        ["/static.html", []],
        ["/404.html", ["'sha256-missing'"]],
      ])
    )
    expect(
      servedHeaders(headers, "/static").get("content-security-policy")?.[0]
    ).toMatch(
      /script-src 'self' https:\/\/static\.cloudflareinsights\.com\/beacon\.min\.js\/;/u
    )
    expect(() =>
      cloudflareHeaders(
        ["/index.html"],
        new Map([["/index.html", ["'sha256-root'"]]])
      )
    ).toThrow(/no 404\.html/u)
  })
})
