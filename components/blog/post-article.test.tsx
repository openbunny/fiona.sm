/** @vitest-environment jsdom */

import { existsSync } from "node:fs"
import { join } from "node:path"

import type { Reference } from "@/lib/content-types"
import type { ReactElement, ReactNode } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import {
  Derivation,
  Paragraph,
  PostArticle,
} from "@/components/blog/post-article"
import type { Metadata } from "next"

import { postMetadata } from "@/lib/blog/post-metadata"
import { postBySlug, posts, postTextHref } from "@/lib/blog/posts"
import { selfCiteId } from "@/lib/blog/self-cite"
import { canary } from "@/lib/canary/canary"
import { formatShortDate } from "@/lib/iso-date"
import { ogCardImage } from "@/lib/images/og-cards"
import { articleProofHref } from "@/lib/manifest/article-proof"
import { extractArticleText } from "@/lib/manifest/article-text"
import {
  manifestEntryForSlug,
  readManifestLookup,
} from "@/lib/manifest/manifest-lookup"
import { blogPostingJsonLd } from "@/lib/site/structured-data"
import { renderHtml } from "@/tests/support/render-html"

type PostPage = {
  readonly default: () => Promise<ReactElement>
  readonly metadata: Metadata
}

const importPage = (slug: string): Promise<PostPage> =>
  import(`@/app/blog/${slug}/page.tsx`) as Promise<PostPage>

const parse = (html: string): Document =>
  new DOMParser().parseFromString(html, "text/html")

async function renderElement(element: ReactElement): Promise<Document> {
  return parse(await renderHtml(element))
}

const renderedPosts = new Map<string, Promise<string>>()

async function renderPostHtml(slug: string): Promise<string> {
  const cached = renderedPosts.get(slug)
  if (cached !== undefined) return cached
  const html = importPage(slug).then(async ({ default: page }) =>
    renderHtml(await page())
  )
  renderedPosts.set(slug, html)
  return html
}

async function renderPost(slug: string): Promise<Document> {
  return parse(await renderPostHtml(slug))
}

function reference(id: string): Reference {
  return { id, authors: id, year: 2026, title: id, venue: "test" }
}

async function Later({
  children,
}: {
  readonly children: ReactNode
}): Promise<ReactElement> {
  await new Promise((resolve) => setTimeout(resolve, 5))
  return <>{children}</>
}

describe("published post pages", () => {
  it.each(posts)(
    "heads $slug with its registered title and machine-readable date",
    async (post) => {
      const document = await renderPost(post.slug)

      expect(document.querySelector("h1")?.textContent).toBe(post.title)
      expect(
        document.querySelector("main time")?.getAttribute("dateTime")
      ).toBe(post.date)
      expect(document.querySelector("main time")?.textContent).toBe(
        formatShortDate(post.date)
      )
    }
  )

  it.each(posts)(
    "exports $slug's metadata from its own entry in lib/blog/posts.ts",
    async (post) => {
      const { metadata } = await importPage(post.slug)
      expect(metadata).toEqual(postMetadata(post.slug))
      if (post.hidden) expect(metadata.robots).toMatchObject({ index: false })
      else expect(metadata.robots).toBeUndefined()
    }
  )

  it.each(posts)(
    "underlines Blog on the site bar for $slug, with no path trail",
    async (post) => {
      const document = await renderPost(post.slug)

      expect(
        document.querySelector('nav[aria-label="Path and directory listing"]')
      ).toBeNull()
      const blogSection = document.querySelector(
        'nav[aria-label="Site"] a[href="/blog"]'
      )
      expect(blogSection?.textContent).toBe("Blog")
      expect(blogSection?.hasAttribute("aria-current")).toBe(false)
      expect(blogSection?.className.split(" ")).toContain("underline")
    }
  )

  it.each(posts)(
    "carries the site footer's privacy and mail links on $slug",
    async (post) => {
      const footer = (await renderPost(post.slug)).querySelector("footer")

      expect(footer?.querySelector('a[href="/privacy"]')).not.toBeNull()
      expect(
        footer?.querySelector(`a[href="mailto:${canary.email}"]`)
      ).not.toBeNull()
    }
  )

  it.each(posts)(
    "shows $slug's verification links for its publication status",
    async (post) => {
      const document = await renderPost(post.slug)
      const entry = manifestEntryForSlug(post.slug, readManifestLookup())
      const note = [...document.querySelectorAll("aside")].find(
        (aside) => aside.querySelector('a[href="/blog/verify-posts"]') !== null
      )

      if (post.hidden) {
        const path = articleProofHref(post)
        const proofLink = document.querySelector(`main aside a[href="${path}"]`)
        expect(entry).toBeUndefined()
        expect(note).toBeUndefined()
        expect(document.querySelector('main a[href="/posts.asc"]')).toBeNull()
        if (existsSync(join("public", path))) {
          expect(proofLink?.textContent).toBe("Signed article proof")
          expect(
            proofLink
              ?.closest("aside")
              ?.querySelector(`a[href="${postTextHref(post)}"]`)
          ).not.toBeNull()
        } else expect(proofLink).toBeNull()
        return
      }

      expect(note).toBeDefined()
      if (entry === undefined) {
        expect(note?.textContent).toContain("Not in the manifest.")
        expect(note?.querySelector('a[href="/posts.asc"]')).toBeNull()
      } else {
        expect(note?.textContent).toContain(entry.sha256)
        expect(note?.querySelector('a[href="/posts.asc"]')).not.toBeNull()
      }
    }
  )

  it.each(posts)("ends $slug's article on the -f sign-off", async (post) => {
    const document = await renderPost(post.slug)

    expect(document.querySelector("article")?.textContent?.trimEnd()).toMatch(
      /-f$/u
    )
  })

  it.each(posts)(
    "links every citation mark in $slug to a reference that links back, underlined only on hover",
    async (post) => {
      const document = await renderPost(post.slug)
      const marks = [
        ...document.querySelectorAll<HTMLAnchorElement>(
          'article a[href^="#ref-"]'
        ),
      ]

      expect(marks.length).toBeGreaterThan(0)
      for (const mark of marks) {
        expect(mark.className).toMatch(/\bhover:underline\b/u)
        expect(mark.className.replace(/\bhover:underline\b/u, "")).not.toMatch(
          /underline/u
        )
        expect(
          document
            .getElementById(mark.hash.slice(1))
            ?.querySelector(`a[href="#${mark.id}"]`)
        ).not.toBeNull()
      }
      for (const reference of document.querySelectorAll('li[id^="ref-"]')) {
        expect(
          reference.querySelectorAll(
            `a[href^="#cite-${reference.id.slice(4)}-"]`
          ).length
        ).toBeGreaterThan(0)
      }
    }
  )

  it.each(posts)(
    "cites the archived revision of each post $slug relates to, digest in the article text",
    async (post) => {
      const html = await renderPostHtml(post.slug)
      const document = parse(html)
      const article = extractArticleText(html)

      for (const relation of post.relations ?? []) {
        const reference = document.getElementById(
          `ref-${selfCiteId(relation.slug)}`
        )
        const archive = `https://fiona.sm/posts/${relation.slug}/${relation.sha256}.txt`
        if (postBySlug(relation.slug)?.hidden) {
          expect(reference).toBeNull()
          expect(document.querySelector(`a[href="${archive}"]`)).toBeNull()
        } else
          expect(
            reference?.querySelector(`a[href="${archive}"]`)
          ).not.toBeNull()
        expect(article).toContain(relation.sha256)
      }
    }
  )
})

describe("PostArticle structured data", () => {
  it.each(posts)(
    "describes $slug with structured data for its publication status",
    async (post) => {
      const document = await renderPost(post.slug)
      const blocks = document.querySelectorAll(
        'script[type="application/ld+json"]'
      )

      expect(blocks).toHaveLength(post.hidden ? 1 : 2)
      expect(document.querySelector("article script")).toBeNull()
      expect(JSON.parse(blocks[0]?.textContent ?? "")).toMatchObject({
        "@type": "BreadcrumbList",
      })
      if (post.hidden) return
      expect(blocks[1]?.closest("article")).toBeNull()
      expect(JSON.parse(blocks[1]?.textContent ?? "")).toEqual(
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
      const guide = document.querySelector('nav[aria-label="Contents"]')
      if (
        [
          "beyond-post-quantum-signatures",
          "coding-agent-harness",
          "fund-2",
          "post-quantum-migration",
          "what-a-key-transition-preserves",
          "post-quantum-ssh",
        ].includes(post.slug)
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

describe("PostArticle citations", () => {
  it("lists citations that render after the bibliography, in source order", async () => {
    const document = await renderElement(
      await PostArticle({
        slug: "worms-wmd",
        references: ["late", "early", "both"].map(reference),
        body: (cite) => (
          <>
            <Later>
              <Paragraph>
                {cite("late")} {cite("both")}
              </Paragraph>
            </Later>
            <Paragraph>
              {cite("early", "both")} {cite("late")}
            </Paragraph>
          </>
        ),
      })
    )

    expect(
      [...document.querySelectorAll('li[id^="ref-"]')].map((item) => item.id)
    ).toEqual(["ref-late", "ref-both", "ref-early"])
    expect(
      [...document.querySelectorAll('li[id^="ref-"]')].map((item) =>
        (item.textContent ?? "").slice(0, 9)
      )
    ).toEqual(["[1] late ", "[2] both ", "[3] early"])
    expect(
      [...document.querySelectorAll("article a")].map(
        (link) => `${link.id} ${link.textContent ?? ""}`
      )
    ).toEqual([
      "cite-late-1 [1]",
      "cite-both-1 [2]",
      "cite-early-1 3",
      "cite-both-2 2",
      "cite-late-2 [1]",
    ])
    expect(
      [...document.querySelectorAll("#ref-both a[href^='#cite-']")].map(
        (link) => link.textContent
      )
    ).toEqual([
      "Back to citation 2, occurrence 1 of 2^1",
      "Back to citation 2, occurrence 2 of 2^2",
    ])
  })

  it("refuses a duplicate id, an unknown id, a reference never cited and a late citation", async () => {
    await expect(
      PostArticle({
        slug: "worms-wmd",
        references: [reference("a"), reference("a")],
        body: (cite) => <Paragraph>{cite("a")}</Paragraph>,
      })
    ).rejects.toThrow(/lists reference id a more than once/u)

    await expect(
      PostArticle({
        slug: "worms-wmd",
        references: [reference("a")],
        body: (cite) => <Paragraph>{cite("missing")}</Paragraph>,
      })
    ).rejects.toThrow(/cites missing, which its references do not list/u)

    await expect(
      PostArticle({
        slug: "worms-wmd",
        references: [reference("a"), reference("unused")],
        body: (cite) => <Paragraph>{cite("a")}</Paragraph>,
      })
    ).rejects.toThrow(/lists reference unused but the article body never/u)

    function LateCite({
      cite,
    }: {
      readonly cite: (id: string) => ReactElement
    }): ReactElement {
      return <Paragraph>{cite("a")}</Paragraph>
    }
    await expect(
      renderElement(
        await PostArticle({
          slug: "worms-wmd",
          references: [reference("a")],
          body: (cite) => (
            <>
              <Paragraph>{cite("a")}</Paragraph>
              <LateCite cite={cite} />
            </>
          ),
        })
      )
    ).rejects.toThrow(/after the bibliography was collected/u)
  })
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
      "Derivation: why?"
    )
    expect(details?.textContent).toContain("because")
  })
})
