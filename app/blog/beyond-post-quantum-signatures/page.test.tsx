/** @vitest-environment jsdom */
// cspell:ignore valsorda cirg rustsec

import { renderToReadableStream } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { requirePostBySlug } from "@/lib/blog/posts"
import { selfCiteId } from "@/lib/blog/self-cite"
import { BEYOND_POST_QUANTUM_SIGNATURES_PLATE } from "@/lib/images/plates"
import { extractArticleText } from "@/lib/manifest/article-text"

import BeyondPostQuantumSignaturesPage, { metadata } from "./page"

const sources = [
  "joint-statement",
  "openai-anthropic",
  "nist-statement",
  "quantum-leap",
  selfCiteId("post-quantum-migration"),
  selfCiteId("what-a-key-transition-preserves"),
  selfCiteId("post-quantum-ssh"),
  "lattice-papers",
  "pq-still-safe",
  "cirg",
  "curve-origins",
  "seeds-solved",
  "valsorda",
  "cf-pqc-docs",
  "ir-8547",
  "rustsec-0610",
  "sequoia-news",
]

async function renderPage(): Promise<string> {
  const stream = await renderToReadableStream(
    await BeyondPostQuantumSignaturesPage()
  )
  await stream.allReady
  return new Response(stream).text()
}

describe("the december 2026 review post", () => {
  it("cites the exact revisions it relates to and keeps their digests in the article text", async () => {
    const post = requirePostBySlug("beyond-post-quantum-signatures")
    const html = await renderPage()
    const doc = new DOMParser().parseFromString(html, "text/html")
    const article = extractArticleText(html)
    for (const relation of post.relations ?? []) {
      expect(
        doc
          .getElementById(`ref-${selfCiteId(relation.slug)}`)
          ?.querySelector(
            `a[href="https://fiona.sm/posts/${relation.slug}/${relation.sha256}.txt"]`
          )
      ).toBeTruthy()
      expect(article).toContain(relation.sha256)
    }
    expect(post.relations?.map(({ role, slug }) => `${role} ${slug}`)).toEqual([
      "follows post-quantum-ssh",
      "cites post-quantum-migration",
      "cites what-a-key-transition-preserves",
    ])
    expect(article).toContain("8 december 2026 at 19:52 utc")
    expect(article).toContain("X25519MLKEM768")
  })

  it("lists every cited source in first-appearance order, each reachable both ways", async () => {
    const doc = new DOMParser().parseFromString(await renderPage(), "text/html")
    expect(
      [...doc.querySelectorAll("li[id^='ref-']")].map(({ id }) => id)
    ).toEqual(sources.map((id) => `ref-${id}`))
    const marks = [
      ...doc.querySelectorAll<HTMLAnchorElement>("article a[href^='#ref-']"),
    ]
    expect(new Set(marks.map(({ hash }) => hash.slice(5)))).toEqual(
      new Set(sources)
    )
    for (const mark of marks) {
      expect(
        doc
          .getElementById(mark.hash.slice(1))
          ?.querySelector(`a[href="#${mark.id}"]`)
      ).toBeTruthy()
    }
  })

  it("renders the post's metadata and its artwork and ends on the signature", async () => {
    const post = requirePostBySlug("beyond-post-quantum-signatures")
    const doc = new DOMParser().parseFromString(await renderPage(), "text/html")
    expect(doc.querySelector("h1")?.textContent).toBe(post.title)
    expect(doc.querySelector("time")?.dateTime).toBe("2026-12-08")
    expect(metadata.alternates?.canonical).toBe(post.href)
    expect(post.artwork).toBe(BEYOND_POST_QUANTUM_SIGNATURES_PLATE)
    const picture = doc.querySelector("main picture")
    expect(picture?.querySelector("img")?.getAttribute("src")).toBe(
      BEYOND_POST_QUANTUM_SIGNATURES_PLATE.animatedSrc
    )
    expect(picture?.querySelector("source")?.getAttribute("srcset")).toBe(
      BEYOND_POST_QUANTUM_SIGNATURES_PLATE.staticSrc
    )
    expect(doc.querySelector("article picture")).toBeNull()
    expect(doc.getElementById("current")?.tagName).toBe("H2")
    expect(doc.querySelector("article")?.textContent?.trimEnd()).toMatch(/-f$/u)
  })
})
