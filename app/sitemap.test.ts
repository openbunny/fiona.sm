import { afterEach, describe, expect, it, vi } from "vitest"

import sitemap from "@/app/sitemap"
import {
  BLOG_POSTS_PER_PAGE,
  type BlogPost,
  postModifiedOn,
  posts,
  postsLatestFirst,
} from "@/lib/blog/posts"
import type * as blogPosts from "@/lib/blog/posts"
import { canary } from "@/lib/canary/canary"

const override = vi.hoisted(() => ({
  posts: undefined as BlogPost[] | undefined,
}))

vi.mock("@/lib/blog/posts", async () => {
  const actual = await vi.importActual<typeof blogPosts>("@/lib/blog/posts")
  return {
    ...actual,
    get posts() {
      return override.posts ?? actual.posts
    },
  }
})

afterEach(() => {
  override.posts = undefined
})

const urls = (): readonly string[] => sitemap().map((entry) => entry.url)

describe("sitemap", () => {
  it("lists every indexable page by absolute url", () => {
    expect(urls()).toEqual(
      expect.arrayContaining([
        "https://fiona.sm/",
        "https://fiona.sm/cv",
        "https://fiona.sm/blog",
        "https://fiona.sm/blog/verify-posts",
        "https://fiona.sm/canary",
        "https://fiona.sm/privacy",
      ])
    )
    expect(new Set(urls()).size).toBe(urls().length)
  })

  it("lists each listed post by its latest edit and omits hidden posts", () => {
    const entries = sitemap()

    for (const post of posts) {
      const entry = entries.find(
        ({ url }) => url === `https://fiona.sm${post.href}`
      )
      if (post.hidden) expect(entry).toBeUndefined()
      else expect(entry?.lastModified).toBe(postModifiedOn(post))
    }
  })

  it("dates the blog index by its latest post and the canary by its signature", () => {
    const entries = sitemap()
    const lastModified = (url: string): unknown =>
      entries.find((entry) => entry.url === url)?.lastModified

    expect(lastModified("https://fiona.sm/blog")).toBe(
      postsLatestFirst(posts)[0]?.date
    )
    expect(lastModified("https://fiona.sm/canary")).toBe(canary.signedAt)
  })

  it("lists only blog pages past the first, which redirects to /blog", () => {
    override.posts = Array.from(
      { length: 2 * BLOG_POSTS_PER_PAGE + 1 },
      (_, index) => ({
        slug: `post-${index}`,
        title: `post ${index}`,
        description: "a fixture post.",
        date: "2026-01-01",
        href: `/blog/post-${index}`,
      })
    )

    expect(urls().filter((url) => url.includes("/blog/page/"))).toEqual([
      "https://fiona.sm/blog/page/2",
      "https://fiona.sm/blog/page/3",
    ])
  })

  it("leaves change frequency and priority to the crawler", () => {
    for (const entry of sitemap()) {
      expect(entry).not.toHaveProperty("changeFrequency")
      expect(entry).not.toHaveProperty("priority")
    }
  })
})
