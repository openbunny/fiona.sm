import katex from "katex"
import type { ReactElement } from "react"

type Alphabet = {
  readonly upper: number
  readonly lower: number
  readonly digit: number
}

const alphabets = new Map<string, Alphabet>([
  ["bold", { upper: 0x1d400, lower: 0x1d41a, digit: 0x1d7ce }],
  ["double-struck", { upper: 0x1d538, lower: 0x1d552, digit: 0x1d7d8 }],
  ["monospace", { upper: 0x1d670, lower: 0x1d68a, digit: 0x1d7f6 }],
])

const doubleStruckBmp = new Map<string, string>([
  ["C", "\u2102"],
  ["H", "\u210D"],
  ["N", "\u2115"],
  ["P", "\u2119"],
  ["Q", "\u211A"],
  ["R", "\u211D"],
  ["Z", "\u2124"],
])

function mathAlphanumeric(variant: string, char: string): string {
  const bmpLetter =
    variant === "double-struck" ? doubleStruckBmp.get(char) : undefined
  const base = alphabets.get(variant)
  if (bmpLetter !== undefined || base === undefined) return bmpLetter ?? char
  const code = char.codePointAt(0) ?? 0
  if (char >= "A" && char <= "Z") {
    return String.fromCodePoint(base.upper + code - 0x41)
  }
  if (char >= "a" && char <= "z") {
    return String.fromCodePoint(base.lower + code - 0x61)
  }
  if (char >= "0" && char <= "9") {
    return String.fromCodePoint(base.digit + code - 0x30)
  }
  return char
}

export function withMathAlphanumerics(markup: string): string {
  return markup.replaceAll(
    /<(mi|mn) mathvariant="(bold|double-struck|monospace)">([^<]*)<\/\1>/gu,
    (_, tag: string, variant: string, text: string) => {
      const mapped = [...text]
        .map((char) => mathAlphanumeric(variant, char))
        .join("")
      return tag === "mi"
        ? `<mi mathvariant="normal">${mapped}</mi>`
        : `<mn>${mapped}</mn>`
    }
  )
}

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
  return withMathAlphanumerics(markup)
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
      className="my-6 [scrollbar-width:thin] overflow-x-auto max-sm:text-[0.85em]"
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  ) : (
    <span dangerouslySetInnerHTML={{ __html: markup }} />
  )
}
