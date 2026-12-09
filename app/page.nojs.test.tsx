/** @vitest-environment jsdom */

import { describe, expect, it } from "vitest"

import Page from "@/app/page"
import { renderHtml } from "@/tests/support/render-html"
import { homeNoJsCritical, stripForNoScript } from "@/tests/support/nojs"

describe("Page (personal home) without JavaScript", () => {
  it("carries the display name, the link to /canary, and the footer with no script running", async () => {
    const html = stripForNoScript(await renderHtml(<Page />))

    for (const text of homeNoJsCritical()) {
      expect(html, `missing without JS: ${text}`).toContain(text)
    }
  })

  it("gates nothing behind js-only", async () => {
    const html = await renderHtml(<Page />)

    expect(html).not.toMatch(/\bjs-only\b/)
  })
})
