/** @vitest-environment jsdom */

import type { Reference } from "@openbunny/react"
import type { ReactElement, ReactNode } from "react"
import { renderToReadableStream, renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import {
  Derivation,
  Paragraph,
  PostArticle,
} from "@/components/blog/post-article"
import { posts } from "@/lib/blog/posts"
import { isOgCardKey, ogCardImage } from "@/lib/images/og-cards"
import {
  manifestEntryForSlug,
  readManifestLookup,
} from "@/lib/manifest/manifest-lookup"
import { blogPostingJsonLd } from "@/lib/site/structured-data"

async function renderElement(element: ReactElement): Promise<Document> {
  const stream = await renderToReadableStream(element)
  await stream.allReady
  return new DOMParser().parseFromString(
    await new Response(stream).text(),
    "text/html"
  )
}

async function renderPost(slug: string): Promise<Document> {
  const { default: Page } = (await import(`@/app/blog/${slug}/page.tsx`)) as {
    readonly default: () => Promise<ReactElement>
  }
  return renderElement(await Page())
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
