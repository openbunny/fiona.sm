/** @vitest-environment jsdom */

import type { ReactElement } from "react"
import { renderToReadableStream, renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { Derivation } from "@/components/blog/post-article"
import { posts } from "@/lib/blog/posts"
import { isOgCardKey, ogCardImage } from "@/lib/images/og-cards"
import {
  manifestEntryForSlug,
  readManifestLookup,
} from "@/lib/manifest/manifest-lookup"
import { blogPostingJsonLd } from "@/lib/site/structured-data"

async function renderPost(slug: string): Promise<Document> {
  const { default: Page } = (await import(`@/app/blog/${slug}/page.tsx`)) as {
    readonly default: () => Promise<ReactElement>
  }
  const stream = await renderToReadableStream(await Page())
  await stream.allReady
  return new DOMParser().parseFromString(
    await new Response(stream).text(),
    "text/html"
  )
}

describe("PostArticle structured data", () => {
  it.each(posts)(
    "describes $slug in a BlogPosting block and a BreadcrumbList outside the signed article",
    async (post) => {
      if (!isOgCardKey(post.slug)) {
        throw new Error(`${post.slug} has no share card to name as its image`)
      }
      const document = await renderPost(post.slug)
      const blocks = document.querySelectorAll(
        'script[type="application/ld+json"]'
      )

      expect(blocks).toHaveLength(2)
      expect(document.querySelector("article script")).toBeNull()
      expect(JSON.parse(blocks[1]?.textContent ?? "")).toMatchObject({
        "@type": "BreadcrumbList",
      })
      expect(blocks[0]?.closest("article")).toBeNull()
      expect(document.querySelector("article script")).toBeNull()
      expect(JSON.parse(blocks[0]?.textContent ?? "")).toEqual(
        blogPostingJsonLd({
          post,
          imageUrl: (await ogCardImage(post.slug, post.href)).url,
          sha256: manifestEntryForSlug(post.slug, readManifestLookup())?.sha256,
        })
      )
    }
  )
})

describe("PostArticle reading guide", () => {
  it.each(posts)(
    "links to the declared sections of $slug when it has a reading guide",
    async (post) => {
      const document = await renderPost(post.slug)
      const guide = document.querySelector('nav[aria-label="contents"]')
      if (
        ["post-quantum-migration", "what-a-key-transition-preserves"].includes(
          post.slug
        )
      ) {
        expect(guide).toBeTruthy()
        const links = guide?.querySelectorAll<HTMLAnchorElement>("a") ?? []
        expect(links.length).toBeGreaterThan(0)
        for (const link of links) {
          expect(document.getElementById(link.hash.slice(1))).toBeTruthy()
        }
      } else {
        expect(guide).toBeNull()
      }
    }
  )
})

describe("Derivation", () => {
  it("renders a closed disclosure whose summary states the question", () => {
    const html = renderToStaticMarkup(
      <Derivation question="why?">
        <p>because</p>
      </Derivation>
    )
    const details = new DOMParser()
      .parseFromString(html, "text/html")
      .querySelector("details")
    expect(details?.hasAttribute("open")).toBe(false)
    expect(details?.querySelector("summary")?.textContent).toBe(
      "derivation: why?"
    )
    expect(details?.textContent).toContain("because")
  })
})
