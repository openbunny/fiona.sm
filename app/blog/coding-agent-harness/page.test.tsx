/** @vitest-environment jsdom */

import { cleanup, screen } from "@testing-library/react"
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest"

import { renderHtml } from "@/tests/support/render-html"

import CodingAgentHarnessPage from "./page"

let html = ""

beforeAll(async () => {
  html = await renderHtml(<CodingAgentHarnessPage />)
})

beforeEach(() => {
  document.body.innerHTML = html
})

afterEach(() => {
  cleanup()
  document.body.innerHTML = ""
})

describe("CodingAgentHarnessPage", () => {
  it("numbers its figures and tables in order", () => {
    const captions = [...document.querySelectorAll("figcaption")].map(
      (caption) => /^(?:Figure|Table) \d+/.exec(caption.textContent)?.[0]
    )
    const numbered = (kind: string): (string | undefined)[] =>
      captions.filter((caption) => caption?.startsWith(kind))
    expect(captions).not.toContain(undefined)
    expect(numbered("Figure")).toEqual(
      Array.from({ length: 7 }, (_, index) => `Figure ${String(index + 1)}`)
    )
    expect(numbered("Table")).toEqual(
      Array.from({ length: 4 }, (_, index) => `Table ${String(index + 1)}`)
    )
  })

  it("lists every reference with a source", () => {
    expect(document.querySelectorAll("#references li")).toHaveLength(12)
    expect(screen.getAllByRole("link", { name: "Source" })).toHaveLength(12)
  })

  it("names every scrollable figure for a screen reader", () => {
    const regions = screen.getAllByRole("region", {
      name: /diagram|distribution|time|map|rates|ranges|parts|cache|routing|protocol/i,
    })
    expect(regions.filter((region) => region.tabIndex === 0)).toHaveLength(11)
  })
})
