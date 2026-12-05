import { describe, expect, it } from "vitest"

import { dynamic, GET } from "@/app/llms-full.txt/route"
import { posts } from "@/lib/blog/posts"
import { readPostText } from "@/lib/blog/post-text"
import { absoluteUrl } from "@/lib/site/site"

describe("/llms-full.txt", () => {
  it("is rendered once, at build time", () => {
    expect(dynamic).toBe("force-static")
  })

  it("carries every post's url and its published article text verbatim", async () => {
    const response = GET()
    const text = await response.text()

    expect(response.headers.get("content-type")).toBe(
      "text/plain; charset=utf-8"
    )
    for (const post of posts) {
      expect(text).toContain(`- url: ${absoluteUrl(post.href)}`)
      expect(text).toContain(readPostText(post).trimEnd())
    }
  })
})
