/** @vitest-environment jsdom */

import { describe, expect, it } from "vitest"

import { requirePostBySlug } from "@/lib/blog/posts"
import { extractArticleText } from "@/lib/manifest/article-text"
import { selfCiteId } from "@/lib/blog/self-cite"
import { renderHtml } from "@/tests/support/render-html"

import KeyTransitionPage from "./page"

describe("the key transition follow-up", () => {
  it("cites the immutable migration revision and includes its digest in the article text", async () => {
    const post = requirePostBySlug("what-a-key-transition-preserves")
    const target = post.relations?.[0]
    expect(target?.role).toBe("follows")
    const html = await renderHtml(await KeyTransitionPage())
    const doc = new DOMParser().parseFromString(html, "text/html")
    const digest =
      "ce4839cb66961da1c0f4756340b40500ea2d27e9d04359fc06557923d4535cda"
    const archive = `/posts/post-quantum-migration/${digest}.txt`
    const source = doc.getElementById(
      `ref-${selfCiteId("post-quantum-migration")}`
    )
    expect(
      source?.querySelector(`a[href="https://fiona.sm${archive}"]`)
    ).toBeTruthy()
    const article = extractArticleText(html)
    expect(article).toContain(digest)
    expect(article).toContain("which bytes each signer receives")
    expect(article).toContain(String.raw`\bigwedge_{k\in\{31,34\}}`)
    expect(doc.querySelector("figure figcaption")?.id).toBe(
      "manifest-signatures"
    )
  })
})
