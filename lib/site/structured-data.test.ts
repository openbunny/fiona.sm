import { describe, expect, it } from "vitest"

import type { BlogPost } from "@/lib/blog/posts"
import { canary } from "@/lib/canary/canary"
import {
  blogJsonLd,
  blogPostingJsonLd,
  breadcrumbJsonLd,
  homeJsonLd,
  personId,
  personSameAs,
  profilePageJsonLd,
  serializeJsonLd,
} from "@/lib/site/structured-data"

const unedited: BlogPost = {
  slug: "edited",
  title: "an edited post",
  description: "what the edited post covers.",
  date: "2026-08-01",
  href: "/blog/edited",
}
const post: BlogPost = { ...unedited, updated: "2026-09-30" }

const isoWithZone = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/u

describe("serializeJsonLd", () => {
  it("cannot close the script element it is rendered into", () => {
    const serialized = serializeJsonLd({ name: "</script><script>x()" })

    expect(serialized).not.toContain("<")
    expect(JSON.parse(serialized)).toEqual({ name: "</script><script>x()" })
  })
})

describe("homeJsonLd", () => {
  it("describes the site and the person behind it under stable ids", () => {
    const data = homeJsonLd()
    const graph = data["@graph"] as readonly Record<string, unknown>[]

    expect(data["@context"]).toBe("https://schema.org")
    expect(graph.map((node) => node["@type"])).toEqual(["WebSite", "Person"])
    expect(graph[0]).toMatchObject({
      url: "https://fiona.sm/",
      name: "Fiona",
      alternateName: ["fiona.sm"],
      inLanguage: "en",
      publisher: { "@id": personId },
    })
    expect(graph[1]).toEqual({
      "@type": "Person",
      "@id": "https://fiona.sm/#person",
      name: "Fiona",
      url: "https://fiona.sm/cv",
      email: `mailto:${canary.email}`,
      sameAs: personSameAs,
    })
  })
})

describe("profilePageJsonLd", () => {
  it("makes the person the page's main entity, adding what the cv states", () => {
    const data = profilePageJsonLd({
      name: "Principal Software Engineer CV",
      description: "A CV.",
      jobTitle: "Principal Software Engineer",
      knowsAbout: ["Go"],
    })

    expect(data).toMatchObject({
      "@type": "ProfilePage",
      url: "https://fiona.sm/cv",
      mainEntity: {
        "@type": "Person",
        "@id": personId,
        name: "Fiona",
        jobTitle: "Principal Software Engineer",
        knowsAbout: ["Go"],
      },
    })
  })
})

describe("blogJsonLd", () => {
  it("lists every post it is given, authored by the same person", () => {
    const data = blogJsonLd({ description: "posts.", posts: [post] })

    expect(data).toMatchObject({
      "@type": "Blog",
      url: "https://fiona.sm/blog",
      author: { "@id": personId },
      blogPost: [
        {
          "@type": "BlogPosting",
          headline: "an edited post",
          url: "https://fiona.sm/blog/edited",
          datePublished: "2026-08-01T00:00:00Z",
        },
      ],
    })
  })
})

describe("blogPostingJsonLd", () => {
  it("states the post's headline, dates, author, language, blog and plain text", () => {
    const data = blogPostingJsonLd({
      post,
      imageUrl: "https://fiona.sm/blog/edited/opengraph-image/abc",
    })

    expect(data).toEqual({
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: "an edited post",
      description: "what the edited post covers.",
      url: "https://fiona.sm/blog/edited",
      mainEntityOfPage: {
        "@type": "WebPage",
        "@id": "https://fiona.sm/blog/edited",
      },
      datePublished: "2026-08-01T00:00:00Z",
      dateModified: "2026-09-30T00:00:00Z",
      author: {
        "@type": "Person",
        "@id": personId,
        name: "Fiona",
        url: "https://fiona.sm/cv",
      },
      image: "https://fiona.sm/blog/edited/opengraph-image/abc",
      inLanguage: "en",
      isPartOf: {
        "@type": "Blog",
        "@id": "https://fiona.sm/blog#blog",
        url: "https://fiona.sm/blog",
      },
      encoding: {
        "@type": "MediaObject",
        encodingFormat: "text/plain",
        contentUrl: "https://fiona.sm/posts/edited.txt",
      },
    })
    expect(data["datePublished"]).toMatch(isoWithZone)
    expect(data["dateModified"]).toMatch(isoWithZone)
  })

  it("reports the publication date as the modification date of a post never edited, and omits an unknown image", () => {
    const data = blogPostingJsonLd({ post: unedited })

    expect(data["dateModified"]).toBe("2026-08-01T00:00:00Z")
    expect(data).not.toHaveProperty("image")
  })
})

describe("breadcrumbJsonLd", () => {
  it("gives the home page no trail, since one crumb is no hierarchy", () => {
    expect(breadcrumbJsonLd("/")).toBeNull()
  })

  it("mirrors the visible path trail, leaving the current page unlinked", () => {
    expect(breadcrumbJsonLd("/blog/worms-wmd")).toEqual({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "fiona.sm",
          item: "https://fiona.sm/",
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "blog",
          item: "https://fiona.sm/blog",
        },
        { "@type": "ListItem", position: 3, name: "worms-wmd" },
      ],
    })
  })

  it("names each numbered blog page by its route, since no bar shortens it", () => {
    const data = breadcrumbJsonLd("/blog/page/2")
    const items = data?.["itemListElement"] as readonly { name: string }[]

    expect(items.map((item) => item.name)).toEqual([
      "fiona.sm",
      "blog",
      "page",
      "2",
    ])
  })
})

describe("blogPostingJsonLd citation digest", () => {
  it("names the signed digest and its immutable archived revision", () => {
    const sha256 = "a".repeat(64)
    const data = blogPostingJsonLd({ post, sha256 })

    expect(data["archivedAt"]).toBe(
      `https://fiona.sm/posts/edited/${sha256}.txt`
    )
    expect(data["encoding"]).toMatchObject({ sha256 })
  })

  it("claims no digest for a post the manifest does not list", () => {
    const data = blogPostingJsonLd({ post })

    expect(data).not.toHaveProperty("archivedAt")
    expect(data["encoding"]).not.toHaveProperty("sha256")
  })
})
