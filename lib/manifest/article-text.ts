import { JSDOM } from "jsdom"

const ELEMENT_NODE = 1
const TEXT_NODE = 3

const blockTags = new Set([
  "p",
  "div",
  "li",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "blockquote",
  "pre",
  "dt",
  "dd",
  "tr",
  "td",
  "th",
  "caption",
  "figcaption",
  "table",
  "ul",
  "ol",
  "section",
  "header",
  "footer",
])

const droppedTags = new Set(["script", "style", "annotation"])

const LABEL_ROW_PX = 2
const LETTER = /\p{L}/u

interface Label {
  readonly x: number
  readonly y: number
  readonly bold: boolean
  readonly text: string
}

function labelOf(element: Element): Label {
  return {
    x: Number(element.getAttribute("x")),
    y: Number(element.getAttribute("y")),
    bold: element.getAttribute("font-weight") === "700",
    text: (element.textContent ?? "").replaceAll(/\s+/g, " ").trim(),
  }
}

function labelSeparator(previous: Label, next: Label): string {
  if (Math.abs(previous.y - next.y) <= LABEL_ROW_PX) {
    return " · "
  }
  if (previous.x !== next.x) {
    return "\n"
  }
  if (previous.bold && !next.bold) {
    return ": "
  }
  if (previous.text.endsWith(",")) {
    return " "
  }
  return LETTER.test(previous.text + next.text) ? "\n" : " · "
}

function figureText(labels: readonly Label[]): string {
  const rows = labels.reduce<Label[][]>((grouped, label) => {
    const row = grouped.at(-1)
    const first = row?.[0]
    if (
      row !== undefined &&
      first !== undefined &&
      Math.abs(first.y - label.y) <= LABEL_ROW_PX
    ) {
      row.push(label)
    } else {
      grouped.push([label])
    }
    return grouped
  }, [])
  const ordered = rows.flatMap((row) => row.toSorted((a, b) => a.x - b.x))
  const text = ordered
    .map((label, index) => {
      const previous = ordered[index - 1]
      return previous === undefined
        ? label.text
        : labelSeparator(previous, label) + label.text
    })
    .join("")
  return [...new Set(text.split("\n"))].join("\n")
}

function appendVisibleText(node: ParentNode, parts: string[]): void {
  for (const child of Array.from(node.childNodes)) {
    if (child.nodeType === TEXT_NODE) {
      parts.push((child.textContent ?? "").replaceAll(/\s+/g, " "))
      continue
    }

    if (child.nodeType !== ELEMENT_NODE) {
      continue
    }

    const element = child as Element
    const tag = element.tagName.toLowerCase()
    if (
      droppedTags.has(tag) ||
      element.classList.contains("sr-only") ||
      element.getAttribute("aria-hidden") === "true"
    ) {
      continue
    }

    if (tag === "svg" && element.parentElement?.classList.contains("math")) {
      parts.push(
        (element.getAttribute("aria-label") ?? "").replaceAll(/\s+/g, " ")
      )
    }

    const labels =
      tag === "svg" ? Array.from(element.querySelectorAll("text"), labelOf) : []
    if (labels.length > 0) {
      if (!element.classList.contains("md:hidden")) {
        parts.push("\n", figureText(labels), "\n")
      }
      continue
    }

    const isBlock = blockTags.has(tag)
    if (isBlock) {
      parts.push("\n")
    }
    appendVisibleText(element, parts)
    if (isBlock) {
      parts.push("\n")
    }
  }
}

export function extractArticleText(pageHtml: string): string {
  const dom = new JSDOM(pageHtml)
  const articles = dom.window.document.querySelectorAll("article")

  if (articles.length !== 1) {
    throw new Error(
      `Page carries ${String(articles.length)} <article> elements, expected exactly 1.`
    )
  }

  const article = articles[0]
  if (article === undefined) {
    throw new Error("Page carries 0 <article> elements, expected exactly 1.")
  }

  const parts: string[] = []
  appendVisibleText(article, parts)

  const lines = parts
    .join("")
    .split("\n")
    .map((line) => line.replaceAll(/\s+/g, " ").trim())
    .filter((line) => line.length > 0)

  return lines.join("\n").normalize("NFC")
}
