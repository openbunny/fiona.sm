import { existsSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { dynamic, GET } from "@/app/llms-full.txt/route"
import { posts, postTextHref } from "@/lib/blog/posts"
import { readPostText } from "@/lib/blog/post-text"
import { absoluteUrl } from "@/lib/site/site"

describe("/llms-full.txt", () => {
  it("is rendered once, at build time", () => {
    expect(dynamic).toBe("force-static")
  })

  it("carries each listed post's URL and text verbatim and omits hidden posts", async () => {
    const response = GET()
    const text = await response.text()

    expect(response.headers.get("content-type")).toBe(
      "text/plain; charset=utf-8"
    )
    for (const post of posts) {
      const url = absoluteUrl(post.href)
      if (post.hidden) {
        expect(text).not.toContain(url)
        expect(text.split("\n")).not.toContain(`## ${post.title}`)
        if (existsSync(join("public", postTextHref(post)))) {
          expect(text).not.toContain(readPostText(post).trimEnd())
        }
      } else {
        expect(text).toContain(`- URL: ${url}`)
        expect(text).toContain(readPostText(post).trimEnd())
      }
    }
  })
})
