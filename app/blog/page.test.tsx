/** @vitest-environment jsdom */

import { cleanup, screen, within } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { canary } from "@/lib/canary/canary"
import { BLOG_POSTS_PER_PAGE, type BlogPost } from "@/lib/blog/posts"
import type * as blogPosts from "@/lib/blog/posts"
import { renderHtml } from "@/tests/support/render-html"

const mockPosts = vi.hoisted(() => ({ current: [] as BlogPost[] }))

function makePosts(count: number): BlogPost[] {
  return Array.from({ length: count }, (_, index) => ({
    slug: `post-${index}`,
    title: `Post ${index}`,
    description: "a fixture post.",
    date: `2026-01-${String(index + 1).padStart(2, "0")}`,
    href: `/blog/post-${index}`,
  }))
}

vi.mock("@/lib/blog/posts", async () => {
  const actual = await vi.importActual<typeof blogPosts>("@/lib/blog/posts")
  return {
    ...actual,
    get posts() {
      return mockPosts.current
    },
    postsLatestFirst: (source?: readonly BlogPost[]) =>
      actual.postsLatestFirst(source ?? mockPosts.current),
    blogPageCount: (source?: readonly BlogPost[]) =>
      actual.blogPageCount(source ?? mockPosts.current),
    blogPostsForPage: (page: number, source?: readonly BlogPost[]) =>
      actual.blogPostsForPage(page, source ?? mockPosts.current),
  }
})

afterEach(() => {
  cleanup()
  document.body.innerHTML = ""
  mockPosts.current = []
})

async function renderBlogPage(): Promise<void> {
  const { default: BlogPage } = await import("@/app/blog/page")
  document.body.innerHTML = await renderHtml(<BlogPage />)
}

describe("BlogPage", () => {
  it("opens with a blog heading", async () => {
    await renderBlogPage()

    expect(screen.getByRole("heading", { level: 1, name: "Blog" })).toBeTruthy()
  })

  it("states plainly that nothing is published when the list is empty", async () => {
    await renderBlogPage()

    expect(screen.getByText("Nothing published yet.")).toBeTruthy()
    expect(within(screen.getByRole("main")).queryByRole("list")).toBeNull()
  })

  it("renders one entry per post, latest first, with a machine-readable date", async () => {
    mockPosts.current = [
      {
        slug: "first",
        title: "First post",
        description: "a fixture post.",
        date: "2026-01-05",
        href: "/blog/first",
      },
      {
        slug: "second",
        title: "Second post",
        description: "a fixture post.",
        date: "2026-06-15",
        href: "/blog/second",
      },
    ]

    await renderBlogPage()

    const main = screen.getByRole("main")
    const items = within(main).getAllByRole("listitem")
    expect(items).toHaveLength(2)

    const titles = within(main)
      .getAllByRole("link")
      .map((link) => link.textContent)
    expect(titles).toEqual(["Second post", "First post"])

    const times = [...document.querySelectorAll("time")]
    expect(times).toHaveLength(2)
    expect(times[0]?.getAttribute("dateTime")).toBe("2026-06-15")
    expect(times[1]?.getAttribute("dateTime")).toBe("2026-01-05")
  })

  it("shows the site bar with blog current, home linked, and only the verify-posts entry", async () => {
    await renderBlogPage()

    const site = within(screen.getByRole("navigation", { name: "Site" }))
    expect(site.getByRole("link", { name: "Blog" })).toHaveAttribute(
      "aria-current",
      "page"
    )

    const nav = screen.getByRole("navigation", {
      name: "Path and directory listing",
    })
    const current = within(nav).getByText("blog", {
      selector: "span[aria-current]",
    })
    expect(current.getAttribute("aria-current")).toBe("page")

    const home = within(nav).getByRole("link", { name: "fiona.sm" })
    expect(home).toHaveAttribute("href", "/")
    const entries = within(nav)
      .getAllByRole("link")
      .filter((entry) => entry !== home)
    expect(entries.map((entry) => entry.textContent)).toEqual(["/verify-posts"])
  })

  it("carries the site footer's privacy and mail links", async () => {
    await renderBlogPage()

    expect(
      screen.getByRole("link", { name: "Privacy" }).getAttribute("href")
    ).toBe("/privacy")
    expect(
      screen.getByRole("link", { name: canary.email }).getAttribute("href")
    ).toBe(`mailto:${canary.email}`)
  })

  it("renders no pagination controls at exactly the page size", async () => {
    mockPosts.current = makePosts(BLOG_POSTS_PER_PAGE)

    await renderBlogPage()

    expect(
      screen.queryByRole("navigation", { name: "Blog pagination" })
    ).toBeNull()
  })

  it("shows pagination naming the current page and the next page's link, with no previous link", async () => {
    mockPosts.current = makePosts(BLOG_POSTS_PER_PAGE + 1)

    await renderBlogPage()

    expect(
      screen.getByText("Page 1 of 2", { selector: "header p" })
    ).toBeTruthy()
    const pagination = screen.getByRole("navigation", {
      name: "Blog pagination",
    })
    expect(
      within(pagination).queryByRole("link", { name: /^Previous/ })
    ).toBeNull()
    const next = within(pagination).getByRole("link", { name: /^Next/ })
    expect(next).toHaveAttribute("href", "/blog/page/2")
    expect(next).toHaveAttribute("aria-label", "Next page, 2")
    expect(next.textContent).toBe("Older")
  })

  it("gives the next link a chevron svg with no bare glyph text", async () => {
    mockPosts.current = makePosts(BLOG_POSTS_PER_PAGE + 1)

    await renderBlogPage()

    const pagination = screen.getByRole("navigation", {
      name: "Blog pagination",
    })
    const next = within(pagination).getByRole("link", { name: /^Next/ })
    const svg = next.querySelector("svg")
    expect(svg).not.toBeNull()
    expect(svg).toHaveAttribute("aria-hidden", "true")
    expect(svg).toHaveAttribute("focusable", "false")
    expect(next.textContent).not.toMatch(/[‹›]/)
  })

  it("describes the blog and every post in one Blog block beside its breadcrumbs", async () => {
    mockPosts.current = makePosts(BLOG_POSTS_PER_PAGE + 1)
    await renderBlogPage()

    const blocks = [
      ...document.querySelectorAll('script[type="application/ld+json"]'),
    ].map((block) => block.textContent)
    expect(blocks).toHaveLength(2)
    const data = JSON.parse(
      blocks.find((text) => text.includes('"@type":"Blog"')) ?? ""
    ) as { readonly blogPost: readonly unknown[] }
    expect(data).toHaveProperty("@type", "Blog")
    expect(data.blogPost).toHaveLength(BLOG_POSTS_PER_PAGE + 1)
  })
})
