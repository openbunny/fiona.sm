import { describe, expect, it } from "vitest"

import {
  HIDDEN_ATTRIBUTE,
  homeNoJsCritical,
  INLINE_DISPLAY_NONE,
  stripForNoScript,
  visibleMarkup,
} from "@/tests/support/nojs"
import { readBuildOutput } from "@/tests/support/build-output"

const INDEX_HTML = ".next/server/app/index.html"

describe("no-JS content of / (personal home)", () => {
  it("carries the display name, the link to /canary, and the footer's two links", () => {
    const html = stripForNoScript(readBuildOutput(INDEX_HTML))

    for (const text of homeNoJsCritical()) {
      expect(html, `missing without JS: ${text}`).toContain(text)
    }
  })

  it("never hides critical content with a literal HTML attribute or inline style", () => {
    const html = visibleMarkup(readBuildOutput(INDEX_HTML))

    expect(html).not.toMatch(HIDDEN_ATTRIBUTE)
    expect(html).not.toMatch(INLINE_DISPLAY_NONE)
  })
})
