/** @vitest-environment jsdom */

import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { PostRelations } from "@/components/blog/post-relations"
import type { ArticleRelation, BlogPost } from "@/lib/blog/posts"

function post(
  slug: string,
  title: string,
  relations?: readonly ArticleRelation[],
  date = "2026-01-01"
): BlogPost {
  return {
    slug,
    title,
    description: "a fixture post.",
    date,
    href: `/blog/${slug}`,
    ...(relations === undefined ? {} : { relations }),
  }
}

const sha256 = "ab".repeat(32)
const otherSha = "cd".repeat(32)

function render(post: BlogPost, source: readonly BlogPost[]): Document {
  return new DOMParser().parseFromString(
    renderToStaticMarkup(<PostRelations post={post} source={source} />),
    "text/html"
  )
}

describe("PostRelations", () => {
  const earlier = post("earlier", "earlier title")
  const other = post("other", "other title")
  const later = post(
    "later",
    "later title",
    [
      { role: "follows", slug: "earlier", sha256 },
      { role: "supersedes", slug: "other", sha256: otherSha },
    ],
    "2026-02-01"
  )
  const source = [earlier, other, later]

  it("renders nothing when a post neither declares nor receives a relation", () => {
    expect(
      renderToStaticMarkup(<PostRelations post={earlier} source={[earlier]} />)
    ).toBe("")
  })

  it("states follows and supersedes, each pinned to its archive", () => {
    const nav = render(later, source).querySelector(
      'nav[aria-label="related posts"]'
    )

    expect(nav?.textContent).toContain(
      `follows earlier title at sha-256 ${sha256}`
    )
    expect(nav?.textContent).toContain(
      `supersedes other title at sha-256 ${otherSha}`
    )
    expect(nav?.querySelector("a[href='/blog/earlier']")).not.toBeNull()
    expect(
      nav?.querySelector(`a[href='/posts/other/${otherSha}.txt']`)
    ).not.toBeNull()
  })

  it("states an inbound follow-up on the earlier post", () => {
    const nav = render(earlier, source).querySelector(
      'nav[aria-label="related posts"]'
    )

    expect(nav?.textContent).toContain(
      `later title follows this post at sha-256 ${sha256}`
    )
    expect(nav?.querySelector("a[href='/blog/later']")).not.toBeNull()
    expect(
      nav?.querySelector(`a[href='/posts/earlier/${sha256}.txt']`)
    ).not.toBeNull()
  })

  it("throws when a relation names a slug the source does not publish", () => {
    const broken = post("later", "later title", [
      { role: "cites", slug: "missing", sha256 },
    ])

    expect(() => render(broken, [broken])).toThrow(/does not publish/)
  })
})
