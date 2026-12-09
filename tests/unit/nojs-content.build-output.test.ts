import { describe, expect, it } from "vitest"

import {
  canaryNoJsCritical,
  HIDDEN_ATTRIBUTE,
  INLINE_DISPLAY_NONE,
  stripForNoScript,
  unescapeHtml,
  visibleMarkup,
} from "@/tests/support/nojs"
import { readBuildOutput } from "@/tests/support/build-output"

const CANARY_HTML = ".next/server/app/canary.html"

describe("no-JS content of /canary", () => {
  it("carries every critical string once scripts and noscript wrappers are stripped", () => {
    const html = unescapeHtml(stripForNoScript(readBuildOutput(CANARY_HTML)))

    for (const text of canaryNoJsCritical()) {
      expect(html, `missing without JS: ${text.slice(0, 48)}`).toContain(text)
    }
  })

  it("never hides critical content with a literal HTML attribute or inline style", () => {
    const html = visibleMarkup(readBuildOutput(CANARY_HTML))

    expect(html).not.toMatch(HIDDEN_ATTRIBUTE)
    expect(html).not.toMatch(INLINE_DISPLAY_NONE)
  })
})
