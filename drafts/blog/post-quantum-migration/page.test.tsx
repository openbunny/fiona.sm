/** @vitest-environment jsdom */

import { existsSync } from "node:fs"

import { cleanup, screen } from "@testing-library/react"
import { renderToReadableStream } from "react-dom/server"
import { afterEach, describe, expect, it, vi } from "vitest"

import type * as PostsModule from "@/lib/blog/posts"
import { posts } from "@/lib/blog/posts"

const { slug, draft } = vi.hoisted(() => {
  const slug = "post-quantum-migration"
  return {
    slug,
    draft: {
      slug,
      title: "moving fiona.sm toward post-quantum security",
      date: "2026-12-04",
      href: `/blog/${slug}`,
    },
  }
})

vi.mock("@/lib/blog/posts", async (original) => {
  const actual = await original<typeof PostsModule>()
  return {
    ...actual,
    requirePostBySlug: (wanted: string) =>
      wanted === slug ? draft : actual.requirePostBySlug(wanted),
  }
})

afterEach(() => {
  cleanup()
  document.body.innerHTML = ""
})

describe("post-quantum migration draft", () => {
  it("is not registered, routed or signed", () => {
    expect(posts.map((post) => post.slug)).not.toContain(slug)
    expect(existsSync(`app/blog/${slug}`)).toBe(false)
    expect(existsSync(`public/posts/${slug}.txt`)).toBe(false)
  })

  it("renders as a post with every citation resolving", async () => {
    const { default: Draft } = await import("./page")
    const stream = await renderToReadableStream(await Draft())
    await stream.allReady
    document.body.innerHTML = await new Response(stream).text()
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain(
      "post-quantum"
    )
    const text = document.body.textContent ?? ""
    expect(text).toContain("is pinned on main in commit 5828a6d")
    expect(text).toContain("three files carry three signatures each")
    const articleElement = document.querySelector("article")
    const formulas = articleElement?.querySelectorAll("math") ?? []
    expect(formulas.length).toBeGreaterThan(40)
    expect(
      articleElement?.querySelectorAll('math[display="block"]').length
    ).toBeGreaterThanOrEqual(14)
    for (const formula of formulas) formula.remove()
    const article = articleElement?.textContent ?? ""
    expect(article.length).toBeGreaterThan(9000)
    expect(article).toBe(article.toLowerCase())
    expect(article).toContain("commit 03b00bd")
    expect(article).toContain("commit 5828a6d")
    expect(article.trimEnd().endsWith("-f")).toBe(true)
    for (const id of [
      "rainbow",
      "sike",
      "fips204",
      "fips205",
      "nist-categories",
      "rfc9980",
      "rfc8032",
      "mldsa-malleability",
      "mldsa-usehint",
      "rfc9580",
      "rfc9106",
      "rfc8785",
      "commit-policy",
      "commit-ci",
      "commit-activation",
    ]) {
      expect(document.getElementById(`ref-${id}`)).not.toBeNull()
    }
  })
})
