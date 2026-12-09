/** @vitest-environment jsdom */

import type { Reference } from "@openbunny/react"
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
import { posts } from "@/lib/blog/posts"
import { selfCiteId } from "@/lib/blog/self-cite"
import { canary } from "@/lib/canary/canary"
import { formatLongDate } from "@/lib/iso-date"
import { ogCardImage } from "@/lib/images/og-cards"
import { HOME_PLATE } from "@/lib/images/plates"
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
        formatLongDate(post.date)
      )
    }
  )

  it.each(posts)(
    "exports $slug's metadata from its own entry in lib/blog/posts.ts",
    async (post) => {
      expect((await importPage(post.slug)).metadata).toEqual(
        postMetadata(post.slug)
      )
    }
  )

  it.each(posts)(
    "shows $slug's declared artwork, or none, and never the home plate",
    async (post) => {
      const document = await renderPost(post.slug)
      const plate = document.querySelector("main picture")

      if (post.artwork === undefined) {
        expect(plate).toBeNull()
      } else {
        expect(plate?.querySelector("img")?.getAttribute("src")).toBe(
          post.artwork.animatedSrc
        )
        expect(
          plate
            ?.querySelector('source[media="(prefers-reduced-motion: reduce)"]')
            ?.getAttribute("srcset")
        ).toBe(post.artwork.staticSrc)
      }
      expect(document.querySelector("article picture")).toBeNull()
      expect(
        document.querySelector(`img[src="${HOME_PLATE.animatedSrc}"]`)
      ).toBeNull()
      expect(
        document.querySelector(`source[srcset="${HOME_PLATE.staticSrc}"]`)
      ).toBeNull()
    }
  )

  it.each(posts)(
    "marks $slug current in the site bar, under a linked blog",
    async (post) => {
      const document = await renderPost(post.slug)
      const bar = document.querySelector(
        'nav[aria-label="path and directory listing"]'
      )

      expect(bar?.querySelector('[aria-current="page"]')?.textContent).toBe(
        post.slug
      )
      expect(
        [...(bar?.querySelectorAll("a") ?? [])]
          .find((link) => link.textContent === "blog")
          ?.getAttribute("href")
      ).toBe("/blog")
      expect(
        document.querySelector('a[aria-label^="up to "]')?.getAttribute("href")
      ).toBe("/blog")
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
    "states $slug's manifest entry, or its absence, beside the verification links",
    async (post) => {
      const document = await renderPost(post.slug)
      const entry = manifestEntryForSlug(post.slug, readManifestLookup())
      const note = [...document.querySelectorAll("aside")].find(
        (aside) => aside.querySelector('a[href="/blog/verify-posts"]') !== null
      )

      expect(note).toBeDefined()
      if (entry === undefined) {
        expect(note?.textContent).toContain("not in the manifest.")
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
    "links every citation mark in $slug to a reference that links back, with no underline",
    async (post) => {
      const document = await renderPost(post.slug)
      const marks = [
        ...document.querySelectorAll<HTMLAnchorElement>(
          'article a[href^="#ref-"]'
        ),
      ]

      expect(marks.length).toBeGreaterThan(0)
      for (const mark of marks) {
        expect(mark.className).not.toMatch(/underline/u)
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
        expect(
          document
            .getElementById(`ref-${selfCiteId(relation.slug)}`)
            ?.querySelector(
              `a[href="https://fiona.sm/posts/${relation.slug}/${relation.sha256}.txt"]`
            )
        ).not.toBeNull()
        expect(article).toContain(relation.sha256)
      }
    }
  )
})

describe("PostArticle structured data", () => {
  it.each(posts)(
    "describes $slug in a BlogPosting block and a BreadcrumbList outside the signed article",
    async (post) => {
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
        [
          "beyond-post-quantum-signatures",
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
      "back to citation 2, occurrence 1 of 2^1",
      "back to citation 2, occurrence 2 of 2^2",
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
      "derivation: why?"
    )
    expect(details?.textContent).toContain("because")
  })
})
