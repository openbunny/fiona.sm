import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { MathFormula, renderMathMl } from "@/components/blog/math-formula"

describe("MathFormula", () => {
  it("renders TeX to MathML with no inline style or script", () => {
    const html = renderToStaticMarkup(
      <MathFormula tex="m = 2^{21}\,\mathrm{KiB},\ t = 1,\ p = 4" display />
    )
    expect(html).toContain("<math")
    expect(html).toContain('display="block"')
    expect(html).not.toMatch(/\sstyle=|<script/u)
  })

  it("refuses invalid TeX instead of rendering an error", () => {
    expect(() => renderMathMl("\\frac{1}{", false)).toThrow()
  })

  it("refuses commands that need trust", () => {
    expect(() =>
      renderMathMl("\\href{https://example.invalid}{x}", false)
    ).toThrow()
  })
})
