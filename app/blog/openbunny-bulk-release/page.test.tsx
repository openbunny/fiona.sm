/** @vitest-environment jsdom */

import { cleanup, screen, within } from "@testing-library/react"
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest"

import { renderHtml } from "@/tests/support/render-html"

import OpenbunnyBulkReleasePage from "./page"

afterEach(() => {
  cleanup()
  document.body.innerHTML = ""
})

let html = ""

beforeAll(async () => {
  html = await renderHtml(<OpenbunnyBulkReleasePage />)
})

beforeEach(() => {
  document.body.innerHTML = html
})

const REFERENCE_IDS = [
  "openbunny",
  "glyphmark",
  "material-icons",
  "scrollmark",
  "control-panel-for-twitter",
  "dotgithub",
  "react",
  "theme",
  "fiona-sm",
] as const

describe("OpenbunnyBulkReleasePage", () => {
  it("numbers citations by first appearance, one number per distinct source", () => {
    const marks = Array.from(
      document.querySelectorAll<HTMLAnchorElement>('a[href^="#ref-"]')
    )
    expect(
      marks.map((mark) => [mark.getAttribute("href"), mark.textContent])
    ).toEqual([
      ["#ref-openbunny", "[1]"],
      ["#ref-glyphmark", "[2]"],
      ["#ref-material-icons", "[3]"],
      ["#ref-scrollmark", "[4]"],
      ["#ref-control-panel-for-twitter", "[5]"],
      ["#ref-dotgithub", "[6]"],
      ["#ref-react", "7"],
      ["#ref-theme", "8"],
      ["#ref-fiona-sm", "[9]"],
    ])
  })

  it("renders the component and style libraries as one grouped marker", () => {
    const group = screen.getByRole("link", { name: "7" }).parentElement
    expect(group?.textContent).toBe("[7, 8]")
    expect(screen.getByRole("link", { name: "8" })).toHaveAttribute(
      "href",
      "#ref-theme"
    )
  })

  it("lists every cited reference once, in first-appearance order", () => {
    const items = [...document.querySelectorAll("#references li")]
    expect(items).toHaveLength(REFERENCE_IDS.length)
    expect(items.map((item) => item.id)).toEqual(
      REFERENCE_IDS.map((id) => `ref-${id}`)
    )
  })

  it("gives each once-cited source a single back-link", () => {
    for (const id of REFERENCE_IDS) {
      expect(
        document.querySelectorAll(`#ref-${id} a[href^="#cite-${id}-"]`)
      ).toHaveLength(1)
    }
  })

  it("cites the openbunny organisation and each of its repositories as distinct sources", () => {
    function sourceHref(refId: string): string | null {
      const ref = document.getElementById(refId)
      if (ref === null) {
        throw new Error(`${refId} not found`)
      }
      return within(ref)
        .getByRole("link", { name: "Source" })
        .getAttribute("href")
    }

    expect(sourceHref("ref-openbunny")).toBe("https://github.com/openbunny/")
    expect(sourceHref("ref-glyphmark")).toBe(
      "https://github.com/openbunny/glyphmark"
    )
    expect(sourceHref("ref-fiona-sm")).toBe(
      "https://github.com/openbunny/fiona.sm"
    )
  })

  it("cites the browser extension glyphmark reimplements, and the one scrollmark was tested against, as sources of their own", () => {
    function sourceHref(refId: string): string | null {
      const ref = document.getElementById(refId)
      if (ref === null) {
        throw new Error(`${refId} not found`)
      }
      return within(ref)
        .getByRole("link", { name: "Source" })
        .getAttribute("href")
    }

    expect(sourceHref("ref-material-icons")).toBe(
      "https://github.com/material-extensions/material-icons-browser-extension"
    )
    expect(sourceHref("ref-control-panel-for-twitter")).toBe(
      "https://apps.apple.com/us/app/control-panel-for-twitter/id1668516167"
    )
  })

  it("sets an animated heart at 155 by 155 pixels, in the paragraph above the thanks", () => {
    const heart = document.querySelector<HTMLImageElement>(
      'img[src="/img/29b9bdaae2e942a116e934fbddd964e0823f23eaa1a643a5a5e9685f0fc092a16e46686a52282a14daae2cbc0317bacbb0d912acd782200a19c527ed295dbf2f.webp"]'
    )
    expect(heart).not.toBeNull()
    expect(heart?.getAttribute("alt")).toBe("")
    expect(heart?.className).toBe("")
    expect(heart?.getAttribute("width")).toBe("155")
    expect(heart?.getAttribute("height")).toBe("155")

    const heartParagraph = heart?.closest("p")
    expect(heartParagraph?.children).toHaveLength(1)
    expect(heartParagraph?.textContent).toBe("")

    const thanksParagraph = Array.from(
      document.querySelectorAll("article > p")
    ).find((paragraph) =>
      paragraph.textContent?.includes("exceptional continued support")
    )
    expect(thanksParagraph?.textContent?.trim()).toBe(
      "I want to thank my boyfriend John and my best friend Sasha for their exceptional continued support!"
    )
    expect(
      Array.from(thanksParagraph?.querySelectorAll("strong") ?? []).map(
        (name) => name.textContent
      )
    ).toEqual(["John", "Sasha"])

    expect(thanksParagraph?.previousElementSibling).toBe(heartParagraph)
    expect(thanksParagraph?.firstElementChild?.tagName).not.toBe("IMG")
  })

  it("signs off with -f as the last paragraph", () => {
    const paragraphs = Array.from(document.querySelectorAll("article > p")).map(
      (paragraph) => paragraph.textContent
    )
    expect(paragraphs.at(-1)).toBe("-f")
  })
})
