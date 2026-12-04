import katex from "katex"
import type { ReactElement } from "react"

export function renderMathMl(tex: string, display: boolean): string {
  const untrusted: string[] = []
  const markup = katex.renderToString(tex, {
    output: "mathml",
    displayMode: display,
    throwOnError: true,
    strict: "error",
    trust: (context) => {
      untrusted.push(context.command)
      return false
    },
  })
  if (untrusted.length > 0) {
    throw new Error(
      `formula uses ${untrusted.join(", ")}, which loads or links outside content: ${tex}`
    )
  }
  if (/\sstyle=/u.test(markup)) {
    throw new Error(
      `formula renders an inline style attribute, which the CSP blocks: ${tex}`
    )
  }
  return markup
}

export function MathFormula({
  tex,
  display = false,
}: {
  readonly tex: string
  readonly display?: boolean
}): ReactElement {
  const markup = renderMathMl(tex, display)
  return display ? (
    <div
      className="my-6 overflow-x-auto"
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  ) : (
    <span dangerouslySetInnerHTML={{ __html: markup }} />
  )
}
