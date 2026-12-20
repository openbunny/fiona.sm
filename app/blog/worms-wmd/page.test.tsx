/** @vitest-environment jsdom */

import { cleanup, screen, within } from "@testing-library/react"
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest"

import { renderHtml } from "@/tests/support/render-html"

import WormsWmdPage from "./page"

afterEach(() => {
  cleanup()
  document.body.innerHTML = ""
})

let html = ""

beforeAll(async () => {
  html = await renderHtml(<WormsWmdPage />)
})

beforeEach(() => {
  document.body.innerHTML = html
})

function sourceHref(refId: string): string | null {
  const ref = document.getElementById(refId)
  if (ref === null) {
    throw new Error(`${refId} not found`)
  }
  return within(ref).getByRole("link", { name: "Source" }).getAttribute("href")
}

describe("WormsWmdPage", () => {
  it("reuses one number for the original fix, cited twice", () => {
    const marks = screen.getAllByRole("link", { name: /^\[\d\]$/ })
    expect(marks.map((mark) => mark.textContent)).toEqual([
      "[1]",
      "[2]",
      "[3]",
      "[4]",
      "[3]",
    ])
  })

  it("lists every cited reference once, in first-appearance order", () => {
    expect(
      [...document.querySelectorAll("#references li")].map((item) => item.id)
    ).toEqual([
      "ref-worms-wmd",
      "ref-macos-26-release-notes",
      "ref-wormswmd-macos-fix",
      "ref-wormswmd",
    ])
  })

  it("gives the twice-cited original fix two back-links", () => {
    expect(
      document.querySelectorAll(
        '#ref-wormswmd-macos-fix a[href^="#cite-wormswmd-macos-fix-"]'
      )
    ).toHaveLength(2)
  })

  it("links each reference to its source", () => {
    expect(sourceHref("ref-worms-wmd")).toBe(
      "https://store.steampowered.com/app/327030/Worms_WMD/"
    )
    expect(sourceHref("ref-macos-26-release-notes")).toBe(
      "https://developer.apple.com/documentation/macos-release-notes/macos-26-release-notes"
    )
    expect(sourceHref("ref-wormswmd-macos-fix")).toBe(
      "https://github.com/cboyd0319/WormsWMD-macOS-Fix"
    )
    expect(sourceHref("ref-wormswmd")).toBe(
      "https://github.com/openbunny/wormswmd"
    )
  })

  it("shows the results screenshot inside the article, described for a screen reader", () => {
    const shot = screen.getByRole("img", { name: /results screen/ })
    expect(shot).toHaveAttribute(
      "src",
      "/img/18b57a57bcbefbae09c768845e08fcf75ea2ddda63249e2fe3bc9415a894facee2a4527de0c0344093c646791384375263f36451b0cf7afd803f4de308d1af23.webp"
    )
    expect(shot.closest("article")).not.toBeNull()
    expect(
      shot.closest("figure")?.querySelector("figcaption")
    ).toHaveTextContent("Old screenshot, I didnt win this time")
  })
})
