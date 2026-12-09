/** @vitest-environment jsdom */

import { describe, expect, it } from "vitest"

import Page from "@/app/canary/page"
import { renderHtml } from "@/tests/support/render-html"
import {
  canaryNoJsCritical,
  siteLastChangedLine,
  stripForNoScript,
  unescapeHtml,
} from "@/tests/support/nojs"

describe("Page without JavaScript", () => {
  it("carries every critical string once scripts and noscript wrappers are stripped", async () => {
    const html = unescapeHtml(stripForNoScript(await renderHtml(<Page />)))

    for (const text of [siteLastChangedLine(), ...canaryNoJsCritical()]) {
      expect(html, `missing without JS: ${text.slice(0, 48)}`).toContain(text)
    }
  })

  it("renders no freshness verdict before the visitor clock is read", async () => {
    const html = unescapeHtml(stripForNoScript(await renderHtml(<Page />)))

    expect(html).toContain("not compared yet")
    expect(html).not.toMatch(/data-state="(valid|expired|future)"/)
  })

  it("gates every copy button behind js-only", async () => {
    const html = await renderHtml(<Page />)

    expect(html.match(/\bjs-only\b/g)?.length ?? 0).toBeGreaterThanOrEqual(2)
  })
})
