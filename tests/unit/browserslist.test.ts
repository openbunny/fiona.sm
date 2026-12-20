import { readFileSync } from "node:fs"

import modernBrowserslistTarget from "next/dist/shared/lib/modern-browserslist-target"
import { describe, expect, it } from "vitest"

describe("browserslist", () => {
  it("names the browsers the installed next.js compiles for by default", () => {
    const { browserslist } = JSON.parse(
      readFileSync("package.json", "utf8")
    ) as { browserslist?: unknown }

    expect(browserslist).toEqual(modernBrowserslistTarget)
  })
})
