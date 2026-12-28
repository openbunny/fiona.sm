import type { MathJaxNewcmFont } from "@mathjax/mathjax-newcm-font/js/svg.js"
import type { LiteElement } from "@mathjax/src/js/adaptors/lite/Element.js"
import type {
  LiteAdaptor,
  liteAdaptor,
} from "@mathjax/src/js/adaptors/liteAdaptor.js"
import type { RegisterHTMLHandler } from "@mathjax/src/js/handlers/html.js"
import type { TeX } from "@mathjax/src/js/input/tex.js"
import type { SVG } from "@mathjax/src/js/output/svg.js"
import { type ReactElement, cache } from "react"

import { StaticMarkup } from "@/components/blog/static-markup"

type MathDocument = {
  convert(tex: string, options: { display: boolean }): LiteElement
  outputJax: {
    font: { loadDynamicFilesSync(): void }
    fontCache: { cache: ReadonlyMap<string, string> }
  }
}

type MathJax = {
  asyncLoad: (name: string) => unknown
  asyncIsSynchronous: boolean
  document(
    root: string,
    options: {
      InputJax: TeX<unknown, unknown, unknown>
      OutputJax: SVG<unknown, unknown, unknown>
    }
  ): MathDocument
}

type Engine = {
  readonly adaptor: LiteAdaptor
  readonly document: MathDocument
}

let engine: Engine | undefined

function loaded<T>(name: string, value: unknown): T {
  if (value === undefined || value === null) {
    throw new Error(
      `MathJax module ${name} did not export the expected binding`
    )
  }
  if (typeof value !== "function" && typeof value !== "object") {
    throw new Error(`MathJax module ${name} exported a ${typeof value}`)
  }
  return value as T
}

function mathEngine(): Engine {
  if (engine) return engine
  const load = process
    .getBuiltinModule("node:module")
    .createRequire(`${process.cwd()}/package.json`)
  const { mathjax } = loaded<{ mathjax: MathJax }>(
    "@mathjax/src/js/mathjax.js",
    load("@mathjax/src/js/mathjax.js")
  )
  const { TeX: TexInput } = loaded<{ TeX: typeof TeX }>(
    "@mathjax/src/js/input/tex.js",
    load("@mathjax/src/js/input/tex.js")
  )
  const { SVG: SvgOutput } = loaded<{ SVG: typeof SVG }>(
    "@mathjax/src/js/output/svg.js",
    load("@mathjax/src/js/output/svg.js")
  )
  const { liteAdaptor: createAdaptor } = loaded<{
    liteAdaptor: typeof liteAdaptor
  }>(
    "@mathjax/src/js/adaptors/liteAdaptor.js",
    load("@mathjax/src/js/adaptors/liteAdaptor.js")
  )
  const { RegisterHTMLHandler: registerHandler } = loaded<{
    RegisterHTMLHandler: typeof RegisterHTMLHandler
  }>(
    "@mathjax/src/js/handlers/html.js",
    load("@mathjax/src/js/handlers/html.js")
  )
  load("@mathjax/src/js/input/tex/base/BaseConfiguration.js")
  load("@mathjax/src/js/input/tex/ams/AmsConfiguration.js")
  const { MathJaxNewcmFont: fontData } = loaded<{
    MathJaxNewcmFont: typeof MathJaxNewcmFont
  }>(
    "@mathjax/mathjax-newcm-font/js/svg.js",
    load("@mathjax/mathjax-newcm-font/js/svg.js")
  )
  mathjax.asyncLoad = (name: string): unknown => load(name)
  mathjax.asyncIsSynchronous = true
  const adaptor = createAdaptor()
  registerHandler(adaptor)
  const document = mathjax.document("", {
    InputJax: new TexInput({
      packages: ["base", "ams"],
      formatError: (_jax: unknown, error: Error): never => {
        throw error
      },
    }),
    OutputJax: new SvgOutput({
      fontData,
      fontCache: "global",
      linebreaks: { inline: false },
    }),
  })
  document.outputJax.font.loadDynamicFilesSync()
  engine = { adaptor, document }
  return engine
}

function escapeAttribute(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
}

function attribute(
  adaptor: LiteAdaptor,
  element: LiteElement,
  name: string
): string | undefined {
  const value: unknown = adaptor.getAttribute(element, name)
  return typeof value === "string" ? value : undefined
}

function exLength(value: string | undefined, tex: string): number {
  const match = /^(-?[\d.]+)ex$/u.exec(value ?? "")
  if (!match?.[1] || !Number.isFinite(Number(match[1]))) {
    throw new Error(
      `formula produced an unexpected length ${String(value)}: ${tex}`
    )
  }
  return Number(match[1])
}

function round(value: number): string {
  return String(Math.round(value * 1000) / 1000)
}

function baselineAligned(adaptor: LiteAdaptor, svg: LiteElement, tex: string) {
  const style = attribute(adaptor, svg, "style") ?? ""
  const shift = /^vertical-align: (-?[\d.]+)ex;$/u.exec(style)
  const depth = shift?.[1] ? -Number(shift[1]) : 0
  const height = exLength(attribute(adaptor, svg, "height"), tex)
  const box = (attribute(adaptor, svg, "viewBox") ?? "").split(" ").map(Number)
  const [x, y, width, boxHeight] = box
  if (
    box.length !== 4 ||
    [x, y, width, boxHeight].some((n) => n === undefined || Number.isNaN(n))
  ) {
    throw new Error(`formula produced an unexpected viewBox: ${tex}`)
  }
  const unitsPerEx = (boxHeight ?? 0) / height
  adaptor.removeAttribute(svg, "style")
  adaptor.setAttribute(svg, "height", `${round(height - depth)}ex`)
  adaptor.setAttribute(
    svg,
    "viewBox",
    `${String(x)} ${String(y)} ${String(width)} ${round((boxHeight ?? 0) - depth * unitsPerEx)}`
  )
  adaptor.setAttribute(svg, "overflow", "visible")
}

const emittedGlyphs = cache((): Set<string> => new Set())

function glyphDefinitions(
  markup: string,
  glyphs: ReadonlyMap<string, string>,
  emitted: Set<string>,
  tex: string
): string {
  const ids = [
    ...new Set(
      [...markup.matchAll(/xlink:href="#([^"]+)"/gu)].map((m) => m[1] ?? "")
    ),
  ]
  const paths = ids.flatMap((id) => {
    if (emitted.has(id)) return []
    const path = glyphs.get(id)
    if (path === undefined) {
      throw new Error(`formula uses glyph ${id}, which has no path: ${tex}`)
    }
    emitted.add(id)
    return [`<path id="${id}" d="${path}"></path>`]
  })
  return paths.length === 0 ? "" : `<defs>${paths.join("")}</defs>`
}

export function renderMathSvg(
  tex: string,
  display: boolean,
  emitted = new Set<string>()
): string {
  const { adaptor, document } = mathEngine()
  const [svg, ...rest] = adaptor.childNodes(document.convert(tex, { display }))
  if (svg === undefined || rest.length > 0 || adaptor.kind(svg) !== "svg") {
    throw new Error(`formula did not render as exactly one svg: ${tex}`)
  }
  const element = svg as LiteElement
  if (display) adaptor.removeAttribute(element, "style")
  else baselineAligned(adaptor, element, tex)
  // cspell:ignore texclass
  const rendered = adaptor
    .outerHTML(element)
    .replaceAll(/ data-(?:latex|mml-node|c|mjx-texclass)="[^"]*"/gu, "")
  const defs = glyphDefinitions(
    rendered,
    document.outputJax.fontCache.cache,
    emitted,
    tex
  )
  const markup = rendered.replace(
    /^<svg([^>]*)>/u,
    (_, attributes: string) =>
      `<svg${attributes} aria-label="${escapeAttribute(tex)}">${defs}`
  )
  if (/\sstyle=|<script|<foreignObject|<image|href="(?!#)/iu.test(markup)) {
    throw new Error(
      `formula renders markup the CSP blocks or that loads outside content: ${tex}`
    )
  }
  return markup
}

export function MathFormula({
  tex,
  display = false,
  after,
}: {
  readonly tex: string
  readonly display?: boolean
  readonly after?: string
}): ReactElement {
  const markup = renderMathSvg(tex, display, emittedGlyphs())
  return display ? (
    <StaticMarkup
      as="div"
      className="math my-6 [scrollbar-width:thin] overflow-x-auto max-sm:text-[0.85em]"
      markup={markup}
    />
  ) : (
    <span className="whitespace-nowrap">
      <StaticMarkup as="span" className="math" markup={markup} />
      {after}
    </span>
  )
}
