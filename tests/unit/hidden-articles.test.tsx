import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import Home from "@/app/page"
import Blog from "@/app/blog/page"
import BlogPageByNumber from "@/app/blog/page/[page]/page"
import VerifyPosts from "@/app/blog/verify-posts/page"
import { GET as feed } from "@/app/feed.xml/route"
import { GET as llms } from "@/app/llms.txt/route"
import { GET as llmsFull } from "@/app/llms-full.txt/route"
import robots from "@/app/robots"
import sitemap from "@/app/sitemap"
import { Bibliography } from "@/components/blog/bibliography"
import { createCitationCollector } from "@/lib/blog/citation-collector"
import { PostRelations } from "@/components/blog/post-relations"
import { postMetadata } from "@/lib/blog/post-metadata"
import {
  BLOG_POSTS_PER_PAGE,
  blogPageCount,
  blogPostsForPage,
  posts,
  requirePostBySlug,
} from "@/lib/blog/posts"
import * as siteFiles from "@/lib/pqc/site"
import { renderHtml } from "@/tests/support/render-html"

const slug = "coding-agent-harness"
const hidden = requirePostBySlug(slug)
const next = requirePostBySlug("beyond-post-quantum-signatures")

beforeEach(() => {
  Object.defineProperty(hidden, "hidden", { configurable: true, value: true })
})

afterEach(() => {
  Reflect.deleteProperty(hidden, "hidden")
})

describe("hidden articles", () => {
  it.each([
    ["home and latest-post banner", () => renderHtml(<Home />)],
    ["blog list and JSON-LD", () => renderHtml(<Blog />)],
    [
      "paginated blog",
      async () =>
        renderHtml(
          await BlogPageByNumber({ params: Promise.resolve({ page: "1" }) })
        ),
    ],
    ["verification example", async () => renderHtml(await VerifyPosts())],
    ["Atom", () => feed().text()],
    ["llms.txt", () => llms().text()],
    ["llms-full.txt", () => llmsFull().text()],
    ["sitemap", () => JSON.stringify(sitemap())],
  ])("omits the post from %s", async (_surface, output) => {
    const body = await output()
    expect(body).toContain(next.href)
    expect(body).not.toContain(slug)
    expect(body).not.toContain(hidden.title)
  })

  it("excludes hidden articles from pagination and keeps explicit false visible", () => {
    const fillers = Array.from(
      { length: BLOG_POSTS_PER_PAGE - 1 },
      (_, index) => ({
        ...next,
        slug: `listed-${String(index)}`,
        hidden: false,
      })
    )
    const source = [hidden, next, ...fillers]
    expect(blogPageCount(source)).toBe(1)
    expect(blogPostsForPage(1, source)).toEqual([next, ...fillers])
    expect(blogPostsForPage(2, source)).toBeNull()
  })

  it("keeps the direct URL and asks crawlers to skip indexing it", async () => {
    const { default: Page } =
      await import("@/app/blog/coding-agent-harness/page")
    const html = await renderHtml(<Page />)
    expect(html).toContain(hidden.title)
    expect(html).not.toContain('"@type":"BlogPosting"')
    expect(postMetadata(slug)).toMatchObject({
      alternates: { canonical: hidden.href },
      robots: { index: false },
    })
    expect(postMetadata(next.slug).robots).toBeUndefined()
    expect(JSON.stringify(robots())).not.toContain(slug)
  })

  it("links only from the owning article to the proof and its verification commands", async () => {
    const proof = `/posts/${slug}/proof.asc`
    vi.spyOn(siteFiles, "localSite").mockReturnValue({
      read(path) {
        return Promise.resolve(path === proof ? new Uint8Array([1]) : undefined)
      },
    })
    const { default: Page } =
      await import("@/app/blog/coding-agent-harness/page")
    const html = await renderHtml(<Page />)
    expect(html).toContain(`href="${proof}"`)
    expect(html).toContain("proof.asc.signed.txt")
    expect(html).toContain("proof.composite.sig")
    expect(html).toContain("proof.hash-based.sig")
    expect(await renderHtml(<Blog />)).not.toContain(proof)
  })

  it("uses the anonymous citation anchor as the key serialized into page data", () => {
    const id = "self-hidden-fixture"
    const collector = createCitationCollector()
    collector.cite([id])
    const bibliography = Bibliography({
      items: [
        {
          id,
          authors: "Fiona",
          year: 2026,
          title: "Unlisted article",
          venue: "fiona.sm",
        },
      ],
      cited: collector.close(),
      anchorId: () => "unlisted.1",
    })
    expect(bibliography.props).toMatchObject({
      children: [{ key: "unlisted.1", props: { id: "ref-unlisted.1" } }],
    })
  })

  it("keeps citation numbering without publishing a hidden target or its slug", async () => {
    const target = requirePostBySlug("post-quantum-migration")
    Object.defineProperty(target, "hidden", { configurable: true, value: true })
    try {
      const { default: Page } =
        await import("@/app/blog/what-a-key-transition-preserves/page")
      const html = await renderHtml(<Page />)
      expect(html).toContain("Unlisted article")
      expect(html).toContain('href="#ref-unlisted.')
      expect(html).not.toContain(target.slug)
    } finally {
      Reflect.deleteProperty(target, "hidden")
    }
  })

  it("omits hidden targets from outbound and inbound related links", async () => {
    const relation = { role: "cites", slug, sha256: "a".repeat(64) } as const
    const forward = { ...next, relations: [relation] }
    const backward = {
      ...hidden,
      hidden: true,
      relations: [{ ...relation, slug: next.slug }],
    }
    expect(
      await renderHtml(<PostRelations post={forward} source={posts} />)
    ).toBe("")
    expect(
      await renderHtml(
        <PostRelations
          post={{ ...next, relations: [] }}
          source={[next, backward]}
        />
      )
    ).toBe("")
  })
})
