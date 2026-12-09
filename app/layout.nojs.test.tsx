/** @vitest-environment jsdom */

import { afterEach, describe, expect, it, vi } from "vitest"

import RootLayout from "@/app/layout"
import { renderHtml } from "@/tests/support/render-html"

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("RootLayout without JavaScript", () => {
  it("carries no application analytics beacon reference, even in production", async () => {
    vi.stubEnv("NODE_ENV", "production")

    const html = await renderHtml(
      <RootLayout>
        <p>content</p>
      </RootLayout>
    )

    expect(html).not.toContain("/_vercel/insights")
    expect(html).not.toContain("/_vercel/speed-insights")
    expect(html).not.toMatch(/<script[^>]* src=/i)
  })
})
