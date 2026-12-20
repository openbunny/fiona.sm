import { describe, expect, it } from "vitest"

import { posts } from "@/lib/blog/posts"
import { iconUrls } from "@/lib/images/icon-urls"
import { htmlDocumentRoutes, routeHeaders } from "@/lib/site/route-headers"
import { site } from "@/lib/site/site"

const cacheControlOf = (source: string): string =>
  routeHeaders
    .filter((rule) => rule.source === source)
    .flatMap((rule) => rule.headers)
    .find((header) => header.key === "Cache-Control")?.value ?? ""

const contentTypeOf = (source: string): string =>
  routeHeaders
    .filter((rule) => rule.source === source)
    .flatMap((rule) => rule.headers)
    .find((header) => header.key === "Content-Type")?.value ?? ""

const everyCacheRule = routeHeaders
  .flatMap((rule) =>
    rule.headers.map((header) => ({ source: rule.source, header }))
  )
  .filter(({ header }) => header.key === "Cache-Control")

const iconAssets = ["/favicon.ico", "/manifest.webmanifest"]

const shareCards = [
  "/opengraph-image/:digest",
  "/:route/opengraph-image/:digest",
  "/:section/:route/opengraph-image/:digest",
]

const contentAddressed = [
  "/posts/:slug/:digest.txt",
  "/img/:name",
  ...shareCards,
  "/crypto/keys/:fingerprint/:digest.asc",
]

describe("indexing policy", () => {
  it("sets X-Robots-Tag on no route, leaving indexing to each page's robots meta", () => {
    const tagged = routeHeaders.filter((rule) =>
      rule.headers.some((header) => header.key === "X-Robots-Tag")
    )

    expect(tagged).toEqual([])
  })
})

describe("link headers", () => {
  const linkOf = (source: string): string =>
    routeHeaders
      .filter((rule) => rule.source === source)
      .flatMap((rule) => rule.headers)
      .find((header) => header.key === "Link")?.value ?? ""

  it("points the home page at its agent summary, feed, and privacy policy", () => {
    expect(linkOf("/")).toBe(
      '</llms.txt>; rel="describedby"; type="text/plain", ' +
        '</feed.xml>; rel="alternate"; type="application/atom+xml", ' +
        '</privacy>; rel="privacy-policy"'
    )
  })

  it("links every published post to its plain-text article", () => {
    expect(linkOf("/blog/:slug")).toBe(
      '</posts/:slug.txt>; rel="alternate"; type="text/plain"'
    )
    expect(posts.length).toBeGreaterThan(0)
    for (const post of posts) {
      expect(post.href).toBe(`/blog/${post.slug}`)
      expect(post.slug).toMatch(/^[^/.]+$/u)
    }
  })

  it("names no post link on a blog route that is not a post", () => {
    const removedFrom = (source: string) =>
      routeHeaders.find((rule) => rule.source === source)?.unset ?? []

    expect(linkOf("/blog")).toBe("")
    expect(removedFrom("/blog/verify-posts")).toEqual(["Link"])
    expect(removedFrom("/blog/:slug.txt")).toEqual(["Link"])
  })

  it.each(["/posts/:slug.txt", "/posts/:slug/:digest.txt"])(
    "declares the post page canonical for %s",
    (source) => {
      expect(linkOf(source)).toBe(`<${site.url}/blog/:slug>; rel="canonical"`)
    }
  )
})

describe("route cache policy", () => {
  it("gives every published post and the cv page the same document policy", () => {
    expect(htmlDocumentRoutes).toContain("/blog/:slug")
    expect(htmlDocumentRoutes).toContain("/cv")
  })

  it.each(htmlDocumentRoutes)(
    "never serves the %s document from a stale cache",
    (source) => {
      const document = cacheControlOf(source)

      expect(document).toBe("public, max-age=0, s-maxage=60, must-revalidate")
      expect(document).not.toContain("stale-while-revalidate")
    }
  )

  it.each(htmlDocumentRoutes)(
    "labels the %s document utf-8 html, so no reader sniffs its encoding",
    (source) => {
      expect(contentTypeOf(source)).toBe("text/html; charset=utf-8")
    }
  )

  it("allows stale-while-revalidate only on the fixed-URL icons", () => {
    const stale = everyCacheRule
      .filter(({ header }) => header.value.includes("stale-while-revalidate"))
      .map(({ source }) => source)

    expect(stale).toEqual(iconAssets)
  })

  it("requires revalidation on every rule but the icons and the content-addressed one", () => {
    const withoutRevalidation = everyCacheRule
      .filter(({ source }) => !iconAssets.includes(source))
      .filter(({ header }) => !header.value.includes("must-revalidate"))
      .map(({ source }) => source)

    expect(withoutRevalidation).toEqual(contentAddressed)
  })

  it("allows immutable only where the url names the digest of what it serves", () => {
    const immutable = everyCacheRule
      .filter(({ header }) => header.value.includes("immutable"))
      .map(({ source }) => source)

    expect(immutable).toEqual(contentAddressed)
  })

  it("declares no cache lifetime for a canary date that may not exist", () => {
    const dated = cacheControlOf("/canary/:date.asc")

    expect(dated).toBe("public, max-age=0, must-revalidate")
    expect(dated).not.toContain("immutable")
    expect(dated).not.toMatch(/max-age=[1-9]/u)
    expect(dated).not.toContain("s-maxage")
  })

  it("keeps a lifetime on the fixed URLs that always resolve", () => {
    expect(cacheControlOf("/canary.asc")).toBe(
      "public, max-age=300, must-revalidate"
    )
    expect(cacheControlOf("/fiona.asc")).toBe(
      "public, max-age=300, must-revalidate"
    )
    expect(cacheControlOf("/posts.asc")).toBe(
      "public, max-age=300, must-revalidate"
    )
    expect(cacheControlOf("/posts/:slug.txt")).toBe(
      "public, max-age=300, must-revalidate"
    )
  })

  it("sets the CSP only site-wide, so /cv carries worker-src 'none'", () => {
    const withCsp = routeHeaders.filter((rule) =>
      rule.headers.some((header) => header.key === "Content-Security-Policy")
    )
    expect(withCsp.map((rule) => rule.source)).toEqual(["/*"])
    expect(
      withCsp[0]?.headers.find(
        (header) => header.key === "Content-Security-Policy"
      )?.value
    ).toContain("worker-src 'none'")
  })

  it("serves a CV page and keeps the original PDF available inline", () => {
    expect(cacheControlOf("/cv")).toBe(
      "public, max-age=0, s-maxage=60, must-revalidate"
    )
    expect(contentTypeOf("/cv.pdf")).toBe("application/pdf")
    expect(cacheControlOf("/cv.pdf")).toBe("public, max-age=0, must-revalidate")
    expect(
      routeHeaders
        .find((rule) => rule.source === "/cv.pdf")
        ?.headers.find((header) => header.key === "Content-Disposition")?.value
    ).toBe('inline; filename="fiona-cv.pdf"')
  })

  it("serves the CV signature as a detached signature that revalidates with the PDF it covers", () => {
    expect(contentTypeOf("/cv.pdf.asc")).toBe("application/pgp-signature")
    expect(cacheControlOf("/cv.pdf.asc")).toBe(cacheControlOf("/cv.pdf"))
  })

  it("serves the clearsigned post manifest as plain text, not a detached signature", () => {
    expect(contentTypeOf("/posts.asc")).toBe("text/plain; charset=utf-8")
  })

  it("serves each post's published article text as plain text, the same as the manifest", () => {
    expect(contentTypeOf("/posts/:slug.txt")).toBe("text/plain; charset=utf-8")
  })

  it("caches every icon immutably, since each file name is the digest of its content", () => {
    const files = Object.values(iconUrls)
    expect(
      files.length,
      "no icon was discovered, so this test would pass having checked nothing"
    ).toBeGreaterThanOrEqual(7)

    for (const file of files) {
      expect(file).toMatch(/^\/img\/[0-9a-f]{128}\.(svg|png)$/u)
    }
    expect(cacheControlOf("/img/:name")).toBe(
      "public, max-age=31536000, immutable"
    )
  })
})

describe("the cv pdf", () => {
  it("names the cv page as its canonical, so the pdf does not compete with it", () => {
    const link = routeHeaders
      .filter((rule) => rule.source === "/cv.pdf")
      .flatMap((rule) => rule.headers)
      .find((header) => header.key === "Link")?.value

    expect(link).toBe(`<${site.url}/cv>; rel="canonical"`)
  })
})

describe("the feed route", () => {
  it("declares an atom content type, since next infers none for a route handler", () => {
    expect(contentTypeOf("/feed.xml")).toBe(
      "application/atom+xml; charset=utf-8"
    )
  })

  it("shares the home page's revalidation cadence, not a long-lived asset ttl", () => {
    const feed = cacheControlOf("/feed.xml")

    expect(feed).toBe("public, max-age=0, s-maxage=60, must-revalidate")
    expect(feed).not.toContain("stale-while-revalidate")
  })
})

describe("cross-origin reads of public files", () => {
  const publicFiles = [
    "/fiona.asc",
    "/canary.asc",
    "/posts.asc",
    "/posts/:slug/:digest.txt",
    "/posts/:slug.txt",
    "/img/:name",
    "/.well-known/openpgpkey/hu/:hash",
    "/.well-known/openpgpkey/policy",
    "/canary/status.json",
    "/canary/:date.asc",
    "/feed.xml",
    "/llms.txt",
    "/llms-full.txt",
    "/robots.txt",
    "/sitemap.xml",
    "/humans.txt",
    "/security-policy.txt",
    ...shareCards,
    "/.well-known/security.txt",
    "/crypto/*",
  ]

  it("relaxes the embed policy on the public machine-readable files only", () => {
    const relaxed = routeHeaders
      .filter((rule) =>
        rule.headers.some(
          (header) =>
            header.key === "Cross-Origin-Resource-Policy" &&
            header.value === "cross-origin"
        )
      )
      .map((rule) => rule.source)

    expect(relaxed).toEqual(publicFiles)
  })

  it("reads freely on exactly those paths, and nowhere else", () => {
    const readable = routeHeaders
      .filter((rule) =>
        rule.headers.some(
          (header) =>
            header.key === "Access-Control-Allow-Origin" && header.value === "*"
        )
      )
      .map((rule) => rule.source)

    expect(readable).toEqual(publicFiles)
  })

  it("never allows credentials on a cross-origin read", () => {
    const keys = routeHeaders.flatMap((rule) =>
      rule.headers.map((header) => header.key)
    )

    expect(keys).not.toContain("Access-Control-Allow-Credentials")
  })

  it("keeps html routes same-origin for embedding", () => {
    expect(routeHeaders[0]?.source).toBe("/*")
    expect(
      routeHeaders[0]?.headers.find(
        (header) => header.key === "Cross-Origin-Resource-Policy"
      )?.value
    ).toBe("same-origin")
  })
})

describe("the archived revision route", () => {
  it("serves an archived revision as plain text, the same as the current one", () => {
    expect(contentTypeOf("/posts/:slug/:digest.txt")).toBe(
      "text/plain; charset=utf-8"
    )
  })

  it("caches an archived revision forever, since its name is its own digest", () => {
    const archived = cacheControlOf("/posts/:slug/:digest.txt")

    expect(archived).toContain("immutable")
    expect(archived).toContain("max-age=31536000")
  })
})
