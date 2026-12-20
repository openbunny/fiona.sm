import { describe, expect, it } from "vitest"

import { posts } from "@/lib/blog/posts"
import { canary } from "@/lib/canary/canary"
import { readBuildOutput } from "@/tests/support/build-output"
import {
  canaryNoJsCritical,
  HIDDEN_ATTRIBUTE,
  homeNoJsCritical,
  INLINE_DISPLAY_NONE,
  stripForNoScript,
  unescapeHtml,
  verifyPostsNoJsCritical,
  visibleMarkup,
} from "@/tests/support/nojs"

const BLOG_POST_HTML = ".next/server/app/blog/tickerbox-cli.html"

const post = posts.find((candidate) => candidate.slug === "tickerbox-cli")
if (post === undefined) {
  throw new Error("expected a tickerbox-cli post fixture in lib/blog/posts")
}

const routes: ReadonlyArray<{
  readonly route: string
  readonly file: string
  readonly critical: () => readonly string[] | Promise<readonly string[]>
  readonly absent?: readonly string[]
}> = [
  {
    route: "/",
    file: ".next/server/app/index.html",
    critical: homeNoJsCritical,
  },
  {
    route: "/canary",
    file: ".next/server/app/canary.html",
    critical: canaryNoJsCritical,
  },
  {
    route: "/blog/verify-posts",
    file: ".next/server/app/blog/verify-posts.html",
    critical: verifyPostsNoJsCritical,
    absent: ["docs/post-manifest.md", "lib/manifest/article-text.ts"],
  },
  {
    route: "/blog",
    file: ".next/server/app/blog.html",
    critical: () => [canary.displayName, post.title, `href="${post.href}"`],
  },
  {
    route: "/blog/tickerbox-cli",
    file: BLOG_POST_HTML,
    critical: () => [post.title, 'href="/privacy"', 'href="/blog"'],
  },
]

describe.each(routes)(
  "no-JS content of $route",
  ({ file, critical, absent }) => {
    it("carries every critical string once scripts and noscript wrappers are stripped", async () => {
      const html = unescapeHtml(stripForNoScript(readBuildOutput(file)))

      for (const text of await critical()) {
        expect(html, `missing without JS: ${text.slice(0, 48)}`).toContain(text)
      }
      for (const text of absent ?? []) {
        expect(html).not.toContain(text)
      }
    })

    it("never hides critical content with a literal HTML attribute or inline style", () => {
      const html = visibleMarkup(readBuildOutput(file))

      expect(html).not.toMatch(HIDDEN_ATTRIBUTE)
      expect(html).not.toMatch(INLINE_DISPLAY_NONE)
    })
  }
)

describe("no-JS content of /blog/tickerbox-cli", () => {
  it("gates every copy control behind js-only", () => {
    const html = readBuildOutput(BLOG_POST_HTML)

    const copyControls = html.match(/aria-label="Copy command/g)?.length ?? 0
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
