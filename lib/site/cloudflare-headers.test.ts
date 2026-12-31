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

function ruleMatch(
  path: string,
  request: string
): Record<string, string> | undefined {
  const pattern = path
    .split("*")
    .map((part) => part.replaceAll(/[/\\^$+?.()|[\]{}]/gu, "\\$&"))
    .join("(?<splat>.*)")
    .replaceAll(/:([A-Za-z]\w*)/gu, "(?<$1>[^/]+)")
  const found = new RegExp(`^${pattern}$`, "u").exec(request)
  return found === null ? undefined : { ...found.groups }
}

function servedHeaders(file: string, request: string): Map<string, string[]> {
  const served = new Map<string, string[]>()
  const rules = parseRules(file)
    .map((rule) => ({ rule, groups: ruleMatch(rule.path, request) }))
    .filter(({ groups }) => groups !== undefined)
    .sort((left, right) =>
      Buffer.compare(Buffer.from(left.rule.path), Buffer.from(right.rule.path))
    )
  for (const { rule, groups } of rules) {
    for (const key of rule.unset) served.delete(key.toLowerCase())
    for (const [key, raw] of rule.set) {
      let value = raw
      for (const [name, part] of Object.entries(groups ?? {})) {
        value = value.replaceAll(`:${name}`, part)
      }
      served.set(key.toLowerCase(), [
        ...(served.get(key.toLowerCase()) ?? []),
        value,
      ])
    }
  }
  return served
}

describe("cloudflareHeaders", () => {
  it("writes a fixed set of pattern rules that no post, image or revision grows", () => {
    const rules = parseRules(cloudflareHeaders())

    expect(rules.length).toBeLessThan(50)
    for (const { path } of rules) {
      expect(path).not.toMatch(/[0-9a-f]{40}|tickerbox|worms-wmd/u)
    }
  })

  it("keeps inline PDF headers on the original document only", () => {
    const headers = cloudflareHeaders()
    expect(servedHeaders(headers, "/cv.pdf").get("content-type")).toEqual([
      "application/pdf",
    ])
    expect(
      servedHeaders(headers, "/cv.pdf").get("content-disposition")
    ).toEqual(['inline; filename="fiona-cv.pdf"'])
    expect(servedHeaders(headers, "/cv").get("content-type")).toEqual([
      "text/html; charset=utf-8",
    ])
    expect(servedHeaders(headers, "/cv").get("content-disposition")).toBe(
      undefined
    )
    expect(servedHeaders(headers, "/cv.pdf.asc").get("content-type")).toEqual([
      "application/pgp-signature",
    ])
    expect(
      servedHeaders(headers, "/cv.pdf.asc").get("content-disposition")
    ).toBe(undefined)
  })

  it("caches a content-named file as immutable and leaves misses to the 404 Worker", () => {
    const headers = cloudflareHeaders()

    for (const path of [
      `/posts/example/${"d".repeat(64)}.txt`,
      `/img/${"e".repeat(128)}.webp`,
    ]) {
      expect(servedHeaders(headers, path).get("cache-control"), path).toEqual([
        "public, max-age=31536000, immutable",
      ])
    }
    const card = servedHeaders(headers, `/opengraph-image/${"a".repeat(128)}`)
    expect(card.get("content-type")).toEqual(["image/png"])
    expect(card.get("cache-control")).toEqual([
      "public, max-age=31536000, immutable",
    ])
    expect(
      servedHeaders(headers, "/canary/2020-01-01.asc").get("cache-control")
    ).toEqual(["public, max-age=0, must-revalidate"])
  })

  it("labels every html document utf-8 html, and its navigation payload plain text", () => {
    const headers = cloudflareHeaders()

    for (const page of [
      "/",
      "/privacy",
      "/canary",
      "/cv",
      "/blog",
      "/blog/page/2",
      "/blog/tickerbox-cli",
      "/blog/verify-posts",
    ]) {
      expect(servedHeaders(headers, page).get("content-type"), page).toEqual([
        "text/html; charset=utf-8",
      ])
    }
    for (const payload of ["/blog/tickerbox-cli.txt", "/blog/page/2.txt"]) {
      expect(
        servedHeaders(headers, payload).get("content-type"),
        payload
      ).toEqual(["text/plain; charset=utf-8"])
    }
  })

  it("caches the hashed build assets immutably", () => {
    expect(
      servedHeaders(cloudflareHeaders(), "/_next/static/chunks/app.js").get(
        "cache-control"
      )
    ).toEqual(["public, max-age=31536000, immutable"])
  })

  it("serves each route its own value of every overridden header", () => {
    const headers = cloudflareHeaders()

    expect(servedHeaders(headers, "/").get("cache-control")).toEqual([
      "public, max-age=0, s-maxage=60, must-revalidate",
    ])
    expect(
      servedHeaders(headers, "/cv").get("content-security-policy")
    ).toEqual([expect.stringContaining("worker-src 'none'")])
  })

  it("sends no X-Robots-Tag on any page or file", () => {
    const headers = cloudflareHeaders()

    expect(headers).not.toMatch(/x-robots-tag/iu)
  })

  it("links the home page to its agent summary, feed, and privacy policy once", () => {
    const headers = cloudflareHeaders()

    expect(servedHeaders(headers, "/").get("link")).toEqual([
      '</llms.txt>; rel="describedby"; type="text/plain", </feed.xml>; rel="alternate"; type="application/atom+xml", </privacy>; rel="privacy-policy"',
    ])
  })

  it("links a post page to its article text, and only a post page", () => {
    const headers = cloudflareHeaders()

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
    const headers = cloudflareHeaders()

    expect(
      servedHeaders(headers, "/posts/tickerbox-cli.txt").get("link")
    ).toEqual(['<https://fiona.sm/blog/tickerbox-cli>; rel="canonical"'])
    expect(
      servedHeaders(headers, `/posts/worms-wmd/${digest}.txt`).get("link")
    ).toEqual(['<https://fiona.sm/blog/worms-wmd>; rel="canonical"'])
    expect(servedHeaders(headers, "/blog/tickerbox-cli.txt").get("link")).toBe(
      undefined
    )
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
    const headers = cloudflareHeaders()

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
    for (const [path, contentType, immutable] of [
      ["/crypto/policy/1.json", "application/json", false],
      [
        `/crypto/policy/1.json.${"a".repeat(64)}.sig`,
        "application/pgp-signature",
        false,
      ],
      [
        `/crypto/keys/${"a".repeat(64)}/${"b".repeat(64)}.asc`,
        "application/pgp-keys",
        true,
      ],
      [
        `/crypto/signatures/posts.asc.${"a".repeat(64)}.sig`,
        "application/pgp-signature",
        false,
      ],
      [
        `/crypto/signatures/.well-known/security.txt.${"a".repeat(64)}.sig`,
        "application/pgp-signature",
        false,
      ],
    ] as const) {
      const served = servedHeaders(headers, path)
      expect(served.get("content-type"), path).toEqual([contentType])
      expect(served.get("cache-control"), path).toEqual([
        immutable
          ? "public, max-age=31536000, immutable"
          : "public, max-age=0, must-revalidate",
      ])
    }
    for (const page of ["/", "/cv", "/blog/tickerbox-cli"]) {
      const served = servedHeaders(headers, page)
      expect(served.get("access-control-allow-origin"), page).toBe(undefined)
      expect(served.get("cross-origin-resource-policy"), page).toEqual([
        "same-origin",
      ])
    }
  })

  it("applies the security headers and revalidating default to every path", () => {
    const headers = cloudflareHeaders()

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

  it("leaves inline-script hashes to each page's own CSP meta element", () => {
    const headers = cloudflareHeaders()
    const scriptSrc = (path: string) =>
      servedHeaders(headers, path)
        .get("content-security-policy")
        ?.map((csp) => /script-src ([^;]*)/u.exec(csp)?.[1])

    expect(headers).not.toContain("sha256-")
    for (const path of ["/", "/blog", "/cv", "/no-such-page", "/fiona.asc"]) {
      expect(scriptSrc(path)).toEqual([
        "'self' 'unsafe-inline' https://static.cloudflareinsights.com/beacon.min.js/",
      ])
    }
    expect(
      servedHeaders(headers, "/cv").get("content-security-policy")?.[0]
    ).toContain("worker-src 'none'")
  })

  it("writes no rule for a page whose only header would be its CSP", () => {
    const headers = cloudflareHeaders()

    expect(headers.split("\n")).not.toContain("/static")
  })
})

describe("hidden article headers", () => {
  it("applies noindex to articles, their separate forms and their assets", () => {
    const rules = cloudflareHeaders([
      "/blog/hidden",
      "/blog/hidden/*",
      "/blog/hidden.txt",
      "/posts/hidden.txt",
      "/posts/hidden/*",
      "/downloads/hidden.md",
      "/downloads/hidden.pdf",
      "/img/hidden.webp",
    ])
    for (const path of [
      "/blog/hidden",
      "/blog/hidden/opengraph-image/digest",
      "/blog/hidden/__next._tree.txt",
      "/blog/hidden.txt",
      "/posts/hidden.txt",
      "/posts/hidden/digest.txt",
      "/posts/hidden/proof.asc",
      "/posts/hidden/proof.composite.sig",
      "/posts/hidden/proof.hash-based.sig",
      "/downloads/hidden.md",
      "/downloads/hidden.pdf",
      "/img/hidden.webp",
    ]) {
      expect(servedHeaders(rules, path).get("x-robots-tag")).toEqual([
        "noindex",
      ])
    }
    for (const path of ["/blog/visible", "/posts/visible.txt", "/robots.txt"]) {
      expect(servedHeaders(rules, path).has("x-robots-tag")).toBe(false)
    }
  })
})
