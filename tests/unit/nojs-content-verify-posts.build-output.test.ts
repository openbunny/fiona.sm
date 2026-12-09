import { describe, expect, it } from "vitest"

import {
  HIDDEN_ATTRIBUTE,
  INLINE_DISPLAY_NONE,
  stripForNoScript,
  unescapeHtml,
  verifyPostsNoJsCritical,
  visibleMarkup,
} from "@/tests/support/nojs"
import { readBuildOutput } from "@/tests/support/build-output"

const VERIFY_HTML = ".next/server/app/blog/verify-posts.html"

describe("no-JS content of /blog/verify-posts", () => {
  it("carries every critical string once scripts and noscript wrappers are stripped", async () => {
    const html = unescapeHtml(stripForNoScript(readBuildOutput(VERIFY_HTML)))

    for (const text of await verifyPostsNoJsCritical()) {
      expect(html, `missing without JS: ${text.slice(0, 48)}`).toContain(text)
    }

    expect(html).not.toContain("docs/post-manifest.md")
    expect(html).not.toContain("lib/manifest/article-text.ts")
  })

  it("never hides critical content with a literal HTML attribute or inline style", () => {
    const html = visibleMarkup(readBuildOutput(VERIFY_HTML))

    expect(html).not.toMatch(HIDDEN_ATTRIBUTE)
    expect(html).not.toMatch(INLINE_DISPLAY_NONE)
  })
})
