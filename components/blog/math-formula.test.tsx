import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { MathFormula, renderMathSvg } from "@/components/blog/math-formula"

describe("MathFormula", () => {
  it("typesets TeX to inline svg paths that need no font, mathml or inline style", () => {
    const html = renderToStaticMarkup(
      <MathFormula tex="\mathbf{A} \in \mathbb{Z}_q^{k \times \ell}" display />
    )
    expect(html).toContain("<svg")
    expect(html).toContain("<path")
    expect(html).not.toMatch(/\sstyle=|<math|<text|<script|@font-face/u)
  })

  it("keeps an inline formula in one piece and attaches the punctuation after it", () => {
    const html = renderToStaticMarkup(
      <MathFormula
        tex={Array.from({ length: 30 }, (_, i) => `x_{${String(i)}}`).join(
          " + "
        )}
        after="."
      />
    )
    expect(html.match(/<svg/gu) ?? []).toHaveLength(1)
    expect(html).toContain('overflow="visible"')
    expect(html).toMatch(
      /^<span class="whitespace-nowrap">.*<\/span>\.<\/span>$/u
    )
  })

  it("names the formula by its TeX source, which the signed article text carries", () => {
    const html = renderMathSvg(String.raw`a < b \land c > d`, false)
    expect(html).toMatch(
      /^<svg[^>]*role="img"[^>]*><title>a &lt; b \\land c &gt; d<\/title>/u
    )
  })

  it("aligns each piece to the baseline through its box, not a style", () => {
    const html = renderMathSvg(String.raw`\sum_{i=0}^{n} y_i`, false)
    const height = Number(/height="([\d.]+)ex"/u.exec(html)?.[1])
    const box = /viewBox="[^"]+"/u.exec(html)?.[0] ?? ""
    expect(height).toBeGreaterThan(0)
    expect(box.split(" ")).toHaveLength(4)
    expect(html).not.toContain("vertical-align")
  })

  it("defines each glyph once per page and references it from later formulas", () => {
    const emitted = new Set<string>()
    const first = renderMathSvg("x + y", false, emitted)
    const second = renderMathSvg("y + x", false, emitted)
    expect(first).toContain("<defs>")
    expect(second).not.toContain("<defs>")
    expect(second).toMatch(/xlink:href="#MJX-[^"]+"/u)
    expect(renderMathSvg("y + x", false)).toContain("<defs>")
  })

  it("drops mathjax's debug data attributes, which duplicate the title's TeX", () => {
    const html = renderToStaticMarkup(
      <MathFormula tex="R_q = \mathbb{Z}_q[X]/(X^{256}+1)" display />
    )
    expect(html).not.toMatch(/\sdata-(?:latex|mml-node|c|mjx-[a-z]+)=/u)
    expect(html).toContain(
      String.raw`<title>R_q = \mathbb{Z}_q[X]/(X^{256}+1)</title>`
    )
  })

  it("refuses invalid TeX instead of rendering an error", () => {
    expect(() => renderMathSvg("\\frac{1}{", false)).toThrow()
  })

  it("refuses commands outside the base and ams packages, such as links", () => {
    expect(() =>
      renderMathSvg("\\href{https://example.invalid}{x}", false)
    ).toThrow()
  })
})
