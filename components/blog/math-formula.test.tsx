import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import {
  MathFormula,
  renderMathMl,
  withMathAlphanumerics,
} from "@/components/blog/math-formula"

describe("MathFormula", () => {
  it("renders TeX to MathML with no inline style or script", () => {
    const html = renderToStaticMarkup(
      <MathFormula tex="m = 2^{21}\,\mathrm{KiB},\ t = 1,\ p = 4" display />
    )
    expect(html).toContain("<math")
    expect(html).toContain('display="block"')
    expect(html).not.toMatch(/\sstyle=|<script/u)
  })

  it("writes bold, double-struck and monospace as unicode math letters, which mathml core renders", () => {
    const html = renderMathMl(
      String.raw`\mathbf{A}\mathbf{s}_1 \in \mathbb{Z}_q, \mathbb{F}_p, \mathtt{0x0A}`,
      false
    )
    expect(html).not.toMatch(/mathvariant="(?:bold|double-struck|monospace)"/u)
    expect(html).toContain('<mi mathvariant="normal">\u{1D400}</mi>')
    expect(html).toContain('<mi mathvariant="normal">\u{1D42C}</mi>')
    expect(html).toContain('<mi mathvariant="normal">\u2124</mi>')
    expect(html).toContain('<mi mathvariant="normal">\u{1D53D}</mi>')
    expect(html).toContain("<mn>\u{1D7F6}</mn>")
    expect(html).toContain('<mi mathvariant="normal">\u{1D6A1}</mi>')
  })

  it("leaves normal and italic identifiers untouched", () => {
    const markup = '<mi>x</mi><mi mathvariant="normal">len</mi>'
    expect(withMathAlphanumerics(markup)).toBe(markup)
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
