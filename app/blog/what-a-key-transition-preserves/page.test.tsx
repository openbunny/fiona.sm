/** @vitest-environment jsdom */

import { renderToReadableStream } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { requirePostBySlug } from "@/lib/blog/posts"
import { extractArticleText } from "@/lib/manifest/article-text"
import { selfCiteId } from "@/lib/blog/self-cite"

import KeyTransitionPage, { metadata } from "./page"

describe("the key transition follow-up", () => {
  it("cites the immutable migration revision and includes its digest in the article text", async () => {
    const post = requirePostBySlug("what-a-key-transition-preserves")
    const target = post.relations?.[0]
    expect(target?.role).toBe("follows")
    const stream = await renderToReadableStream(await KeyTransitionPage())
    await stream.allReady
    const html = await new Response(stream).text()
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
    const marks = [
      ...doc.querySelectorAll<HTMLAnchorElement>("article a[href^='#ref-']"),
    ]
    expect(marks.length).toBeGreaterThan(0)
    for (const mark of marks) {
      expect(
        doc
          .getElementById(mark.hash.slice(1))
          ?.querySelector(`a[href="#${mark.id}"]`)
      ).toBeTruthy()
    }
    expect(doc.querySelector("h1")?.textContent).toBe(post.title)
    expect(doc.querySelector("time")?.dateTime).toBe(post.date)
    expect(metadata.alternates?.canonical).toBe(post.href)
    expect(
      doc.querySelector("picture source")?.getAttribute("srcset")
    ).toContain(post.artwork?.staticSrc)
    expect(doc.querySelector("article")?.textContent?.trimEnd()).toMatch(/-f$/u)
  })
})
