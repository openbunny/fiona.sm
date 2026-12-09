import { describe, expect, it } from "vitest"

import { postMetadata } from "@/lib/blog/post-metadata"
import { posts } from "@/lib/blog/posts"
import { site } from "@/lib/site/site"

describe("postMetadata", () => {
  it.each(posts)(
    "describes $slug from its entry in lib/blog/posts.ts",
    (post) => {
      const metadata = postMetadata(post.slug)

      expect(metadata.title).toBe(post.title)
      expect(metadata.description).toBe(post.description)
      expect(metadata.openGraph?.description).toBe(post.description)
      expect(metadata.twitter?.description).toBe(post.description)
    }
  )

  it.each(posts)(
    "keeps $slug's canonical url and names its plain-text copy as an alternate",
    (post) => {
      expect(postMetadata(post.slug).alternates).toEqual({
        canonical: post.href,
        types: { "text/plain": `/posts/${post.slug}.txt` },
      })
    }
  )

  it.each(posts)(
    "previews $slug as its own post, keeping the site-wide open graph fields",
    (post) => {
      expect(postMetadata(post.slug).openGraph).toMatchObject({
        url: `https://fiona.sm/blog/${post.slug}`,
        title: post.title,
        siteName: site.name,
        locale: site.locale,
      })
      expect(postMetadata(post.slug).twitter).toMatchObject({
        card: "summary_large_image",
        title: post.title,
      })
    }
  )

  it.each(posts)("dates $slug and names its author for open graph", (post) => {
    expect(postMetadata(post.slug).openGraph).toMatchObject({
      type: "article",
      publishedTime: `${post.date}T00:00:00Z`,
      modifiedTime: `${post.updated ?? post.date}T00:00:00Z`,
      authors: ["https://fiona.sm/cv"],
    })
  })

  it("refuses a slug no post publishes", () => {
    expect(() => postMetadata("no-such-post")).toThrow(/no post/)
  })
})
