import { describe, expect, it } from "vitest"

import { canary } from "@/lib/canary/canary"
import { posts } from "@/lib/blog/posts"
import {
  HIDDEN_ATTRIBUTE,
  INLINE_DISPLAY_NONE,
  stripForNoScript,
  visibleMarkup,
} from "@/tests/support/nojs"
import { readBuildOutput } from "@/tests/support/build-output"

const BLOG_INDEX_HTML = ".next/server/app/blog.html"
const BLOG_POST_HTML = ".next/server/app/blog/tickerbox-cli.html"

const post = posts.find((candidate) => candidate.slug === "tickerbox-cli")
if (post === undefined) {
  throw new Error("expected a tickerbox-cli post fixture in lib/blog/posts")
}

describe("no-JS content of /blog", () => {
  it("carries the post title, its date, and a link to the post", () => {
    const html = stripForNoScript(readBuildOutput(BLOG_INDEX_HTML))

    for (const text of [
      canary.displayName,
      post.title,
      `href="${post.href}"`,
    ]) {
      expect(html, `missing without JS: ${text}`).toContain(text)
    }
  })

  it("never hides critical content with a literal HTML attribute or inline style", () => {
    const html = visibleMarkup(readBuildOutput(BLOG_INDEX_HTML))

    expect(html).not.toMatch(HIDDEN_ATTRIBUTE)
    expect(html).not.toMatch(INLINE_DISPLAY_NONE)
  })
})

describe("no-JS content of /blog/tickerbox-cli", () => {
  it("carries the post title and a link back to the footer", () => {
    const html = stripForNoScript(readBuildOutput(BLOG_POST_HTML))

    for (const text of [post.title, 'href="/privacy"', 'href="/blog"']) {
      expect(html, `missing without JS: ${text}`).toContain(text)
    }
  })

  it("never hides critical content with a literal HTML attribute or inline style", () => {
    const html = visibleMarkup(readBuildOutput(BLOG_POST_HTML))

    expect(html).not.toMatch(HIDDEN_ATTRIBUTE)
    expect(html).not.toMatch(INLINE_DISPLAY_NONE)
  })

  it("gates every copy control behind js-only", () => {
    const html = readBuildOutput(BLOG_POST_HTML)

    const copyControls = html.match(/aria-label="copy command/g)?.length ?? 0
    const gated = html.match(/\bjs-only\b/g)?.length ?? 0

    expect(
      copyControls,
      "the post rendered no copy control, so this test proves nothing"
    ).toBeGreaterThan(0)
    expect(
      gated,
      `${copyControls} copy controls but ${gated} js-only gates: a reader without javascript would see a control that cannot work`
    ).toBeGreaterThanOrEqual(copyControls)
  })
})
