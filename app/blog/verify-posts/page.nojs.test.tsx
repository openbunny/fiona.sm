/** @vitest-environment jsdom */

import { describe, expect, it } from "vitest"

import Page from "@/app/blog/verify-posts/page"
import { renderHtml } from "@/tests/support/render-html"
import {
  siteLastChangedLine,
  stripForNoScript,
  unescapeHtml,
  verifyPostsNoJsCritical,
} from "@/tests/support/nojs"

describe("VerifyPage without JavaScript", () => {
  it("carries every critical string once scripts and noscript wrappers are stripped", async () => {
    const html = unescapeHtml(stripForNoScript(await renderHtml(<Page />)))

    for (const text of [
      siteLastChangedLine(),
      ...(await verifyPostsNoJsCritical()),
    ]) {
      expect(html, `missing without JS: ${text.slice(0, 48)}`).toContain(text)
    }

    expect(html).not.toContain("docs/post-manifest.md")
    expect(html).not.toContain("lib/manifest/article-text.ts")
  })

  it("gates every copy button behind js-only", async () => {
    const html = await renderHtml(<Page />)

    expect(html.match(/\bjs-only\b/g)?.length ?? 0).toBeGreaterThanOrEqual(2)
  })
})
