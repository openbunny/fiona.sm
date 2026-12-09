import { describe, expect, it } from "vitest"

import { canary } from "@/lib/canary/canary"
import { securityHeaders } from "@/lib/site/security-headers"
import {
  metadata,
  routeMetadata,
  routeSocialMetadata,
} from "@/lib/site/metadata"
import { site } from "@/lib/site/site"

describe("metadata robots", () => {
  it("lets every route be indexed and followed, with unrestricted previews", () => {
    expect(metadata.robots).toEqual({
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
      "max-video-preview": -1,
      googleBot: {
        index: true,
        follow: true,
        "max-snippet": -1,
        "max-image-preview": "large",
        "max-video-preview": -1,
      },
    })
  })

  it("carries no restricting directive a route would inherit", () => {
    const serialized = JSON.stringify(metadata.robots)

    for (const directive of [
      "noindex",
      "nofollow",
      "nocache",
      "noarchive",
      "nosnippet",
      "noimageindex",
    ]) {
      expect(serialized).not.toContain(directive)
    }
  })
})

describe("metadata author", () => {
  it("links rel=author to the cv page rather than a mail address", () => {
    expect(metadata.authors).toEqual([
      { name: site.name, url: `${site.url}/cv` },
    ])
  })
})

describe("metadata alternates", () => {
  it("claims this origin as canonical and nothing else", () => {
    expect(metadata.alternates?.canonical).toBe("/")
  })

  it("points the key and statement types at this site's own paths", () => {
    expect(metadata.alternates?.types).toEqual({
      "application/pgp-keys": canary.publicKeyHref,
      "text/plain": canary.statementHref,
    })
  })
})

describe("metadata pgp:fingerprint", () => {
  it("republishes the fingerprint the canary attests to, not a copy", () => {
    expect(metadata.other?.["pgp:fingerprint"]).toBe(canary.fingerprint)
  })

  it("is a full forty-character fingerprint, so an empty one fails", () => {
    expect(metadata.other?.["pgp:fingerprint"]).toMatch(/^[0-9A-F]{40}$/)
  })
})

describe("metadata referrer and format detection", () => {
  it("sends no referrer, matching the Referrer-Policy response header", () => {
    expect(metadata.referrer).toBe("no-referrer")
    expect(
      securityHeaders.find((header) => header.key === "Referrer-Policy")?.value
    ).toBe(metadata.referrer)
  })

  it("leaves the address and the fingerprint as plain text", () => {
    expect(metadata.formatDetection).toEqual({
      email: false,
      address: false,
      telephone: false,
    })
  })
})

describe("metadata origin", () => {
  it("resolves relative metadata against this site's own origin", () => {
    expect(metadata.metadataBase?.toString()).toBe(`${site.url}/`)
  })
})

describe("home openGraph", () => {
  it("identifies fiona as a profile at the site root", () => {
    expect(metadata.openGraph).toMatchObject({
      type: "profile",
      url: site.url,
      title: site.homeTitle,
    })
  })

  it("keeps the site name as fiona, distinct from the home title", () => {
    expect(metadata.openGraph?.siteName).toBe(site.name)
    expect(site.name).toBe("fiona")
  })
})

describe("routeSocialMetadata", () => {
  it("builds a route's own og:title, og:url, and og:type", () => {
    const result = routeSocialMetadata({
      title: "privacy",
      description:
        "what this site records about a visit, and what it does not.",
      path: "/privacy",
      type: "website",
    })

    expect(result.openGraph).toMatchObject({
      type: "website",
      url: `${site.url}/privacy`,
      title: "privacy",
      description:
        "what this site records about a visit, and what it does not.",
    })
  })

  it("tags a post as an article rather than the site-wide profile", () => {
    const result = routeSocialMetadata({
      title: "a quiet canary is usually an accident",
      description: "the arithmetic, worked with bayes' rule.",
      path: "/blog/tickerbox-cli",
      type: "article",
    })

    expect(result.openGraph).toMatchObject({ type: "article" })
  })

  it("still carries the site-wide fields a route override must not drop", () => {
    const result = routeSocialMetadata({
      title: "privacy",
      description:
        "what this site records about a visit, and what it does not.",
      path: "/privacy",
      type: "website",
    })

    expect(result.openGraph?.siteName).toBe(site.name)
    expect(result.openGraph?.locale).toBe(site.locale)
  })

  it("carries an article's dates and authors into its open graph tags", () => {
    const result = routeSocialMetadata({
      title: "tickerbox-cli",
      description: "a post.",
      path: "/blog/tickerbox-cli",
      type: "article",
      publishedTime: "2026-10-01",
      modifiedTime: "2026-10-05",
      authors: [`${site.url}/cv`],
    })

    expect(result.openGraph).toMatchObject({
      type: "article",
      publishedTime: "2026-10-01",
      modifiedTime: "2026-10-05",
      authors: [`${site.url}/cv`],
    })
  })

  it("gives an article the large card, since every post renders its own share image", () => {
    const result = routeSocialMetadata({
      title: "tickerbox-cli",
      description: "a post.",
      path: "/blog/tickerbox-cli",
      type: "article",
    })

    expect(result.twitter).toMatchObject({ card: "summary_large_image" })
  })

  it("gives a website route the large card unless it declares the small one", () => {
    const carded = routeSocialMetadata({
      title: "canary",
      description: "a page.",
      path: "/canary",
      type: "website",
    })
    const plain = routeSocialMetadata({
      title: "not found",
      description: "a page.",
      path: "/",
      type: "website",
      twitterCard: "summary",
    })

    expect(carded.twitter).toMatchObject({ card: "summary_large_image" })
    expect(plain.twitter).toMatchObject({ card: "summary" })
  })
})

describe("routeMetadata", () => {
  it("names the path once as canonical and open graph url, with the large card", () => {
    expect(
      routeMetadata({
        title: "privacy",
        description: "a page.",
        path: "/privacy",
      })
    ).toEqual({
      title: "privacy",
      description: "a page.",
      alternates: { canonical: "/privacy" },
      openGraph: {
        type: "website",
        locale: site.locale,
        url: `${site.url}/privacy`,
        siteName: site.name,
        title: "privacy",
        description: "a page.",
      },
      twitter: {
        card: "summary_large_image",
        title: "privacy",
        description: "a page.",
      },
    })
  })

  it("keeps an absolute document title apart from the social title, and adds alternate types", () => {
    const result = routeMetadata({
      title: "blog",
      absoluteTitle: "fiona's blog",
      description: "a page.",
      path: "/blog",
      alternateTypes: { "text/plain": "/posts.asc" },
    })

    expect(result.title).toEqual({ absolute: "fiona's blog" })
    expect(result.openGraph?.title).toBe("blog")
    expect(result.alternates).toEqual({
      canonical: "/blog",
      types: { "text/plain": "/posts.asc" },
    })
  })
})
