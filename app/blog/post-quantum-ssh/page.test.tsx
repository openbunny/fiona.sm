/** @vitest-environment jsdom */
// cspell:ignore sntrup hostkeys myproposal valsorda russh keytype hostkey

import { describe, expect, it } from "vitest"

import { requirePostBySlug } from "@/lib/blog/posts"
import { selfCiteId } from "@/lib/blog/self-cite"
import { extractArticleText } from "@/lib/manifest/article-text"
import { renderHtml } from "@/tests/support/render-html"

import PostQuantumSshPage from "./page"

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
  return renderHtml(await PostQuantumSshPage())
}

describe("the post-quantum ssh follow-up", () => {
  it("relates to the revisions it names, in role order, and quotes their findings", async () => {
    const post = requirePostBySlug("post-quantum-ssh")
    const article = extractArticleText(await renderPage())
    expect(post.relations?.map(({ role, slug }) => `${role} ${slug}`)).toEqual([
      "follows what-a-key-transition-preserves",
      "cites post-quantum-migration",
    ])
    expect(article).toContain("between 12:32 and 15:34 utc")
    expect(article).toContain("not yet enabled by default")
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

  it("heads its corrections section with a linkable h2", async () => {
    const doc = new DOMParser().parseFromString(await renderPage(), "text/html")
    expect(doc.getElementById("corrections")?.tagName).toBe("H2")
  })
})
