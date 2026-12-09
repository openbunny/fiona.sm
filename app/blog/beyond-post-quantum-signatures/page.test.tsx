/** @vitest-environment jsdom */
// cspell:ignore valsorda cirg rustsec

import { describe, expect, it } from "vitest"

import { requirePostBySlug } from "@/lib/blog/posts"
import { selfCiteId } from "@/lib/blog/self-cite"
import { extractArticleText } from "@/lib/manifest/article-text"
import { renderHtml } from "@/tests/support/render-html"

import BeyondPostQuantumSignaturesPage from "./page"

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
  return renderHtml(await BeyondPostQuantumSignaturesPage())
}

describe("the december 2026 review post", () => {
  it("relates to the revisions it names, in role order, and quotes their findings", async () => {
    const post = requirePostBySlug("beyond-post-quantum-signatures")
    const article = extractArticleText(await renderPage())
    expect(post.relations?.map(({ role, slug }) => `${role} ${slug}`)).toEqual([
      "follows post-quantum-ssh",
      "cites post-quantum-migration",
      "cites what-a-key-transition-preserves",
    ])
    expect(article).toContain("8 december 2026 at 19:52 utc")
    expect(article).toContain("X25519MLKEM768")
  })

  it("lists every cited source in first-appearance order", async () => {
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
  })

  it("heads its current section with a linkable h2", async () => {
    const doc = new DOMParser().parseFromString(await renderPage(), "text/html")
    expect(doc.getElementById("current")?.tagName).toBe("H2")
  })
})
