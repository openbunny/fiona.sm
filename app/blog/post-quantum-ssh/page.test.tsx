/** @vitest-environment jsdom */
// cspell:ignore sntrup hostkeys myproposal valsorda russh keytype hostkey

import { renderToReadableStream } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { requirePostBySlug } from "@/lib/blog/posts"
import { POST_QUANTUM_SSH_PLATE } from "@/lib/images/plates"
import { selfCiteId } from "@/lib/blog/self-cite"
import { extractArticleText } from "@/lib/manifest/article-text"

import PostQuantumSshPage, { metadata } from "./page"

const sources = [
  selfCiteId("post-quantum-migration"),
  selfCiteId("what-a-key-transition-preserves"),
  "rfc4253",
  "rfc4252",
  "openssh-10.6p2",
  "joint-statement",
  "nsa-advisory",
  "valsorda",
  "openssh-10.6",
  "draft",
  "commit-mldsa87",
  "ml-patton",
  "ml-miller",
  "ml-russh",
  "ml-frederick",
  "commit-import",
  "commit-keytype",
  "commit-order",
  "myproposal-a80500e",
  "commit-es384",
  "verify-10.6p2",
  "eddsa-a80500e",
  "ecdsa-a80500e",
  "rfc10073",
  "fips204",
  "djb-post",
  "cve-2023-6135",
  "ecdsa-sign-a80500e",
  "github-changelog",
  "wip-pr15",
  "github-sntrup",
  "github-hostkeys",
  "github-keys",
  "flake",
  "flake-lock",
  "openssh-10.0",
  "ml-hostkey",
  "ml-hostkey-miller",
  "apple-se",
  "csp",
  "security-headers",
]

async function renderPage(): Promise<string> {
  const stream = await renderToReadableStream(await PostQuantumSshPage())
  await stream.allReady
  return new Response(stream).text()
}

describe("the post-quantum ssh follow-up", () => {
  it("cites the exact revisions it relates to and keeps their digests in the article text", async () => {
    const post = requirePostBySlug("post-quantum-ssh")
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
      "follows what-a-key-transition-preserves",
      "cites post-quantum-migration",
    ])
    expect(article).toContain("between 12:32 and 15:34 utc")
    expect(article).toContain("not yet enabled by default")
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
    const post = requirePostBySlug("post-quantum-ssh")
    const doc = new DOMParser().parseFromString(await renderPage(), "text/html")
    expect(doc.querySelector("h1")?.textContent).toBe(post.title)
    expect(doc.querySelector("time")?.dateTime).toBe("2026-12-06")
    expect(metadata.alternates?.canonical).toBe(post.href)
    expect(post.artwork).toBe(POST_QUANTUM_SSH_PLATE)
    const picture = doc.querySelector("main picture")
    expect(picture?.querySelector("img")?.getAttribute("src")).toBe(
      POST_QUANTUM_SSH_PLATE.animatedSrc
    )
    expect(picture?.querySelector("source")?.getAttribute("srcset")).toBe(
      POST_QUANTUM_SSH_PLATE.staticSrc
    )
    expect(doc.querySelector("article picture")).toBeNull()
    expect(doc.getElementById("corrections")?.tagName).toBe("H2")
    expect(doc.querySelector("article")?.textContent?.trimEnd()).toMatch(/-f$/u)
  })
})
