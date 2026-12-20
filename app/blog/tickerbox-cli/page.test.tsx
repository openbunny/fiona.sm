/** @vitest-environment jsdom */

import { cleanup, screen, within } from "@testing-library/react"
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest"

import { site } from "@/lib/site/site"
import { renderHtml } from "@/tests/support/render-html"

import TickerboxCliPage from "./page"

let html = ""

beforeAll(async () => {
  html = await renderHtml(<TickerboxCliPage />)
})

beforeEach(() => {
  document.body.innerHTML = html
})

afterEach(() => {
  cleanup()
  document.body.innerHTML = ""
})

describe("TickerboxCliPage", () => {
  it("numbers citations by first appearance, one number per distinct source", () => {
    const marks = screen.getAllByRole("link", { name: /^\[\d\]$/ })
    expect(marks.map((mark) => mark.textContent)).toEqual([
      "[1]",
      "[2]",
      "[3]",
      "[4]",
    ])
  })

  it("lists every cited reference once, in first-appearance order", () => {
    const items = [...document.querySelectorAll("#references li")]
    expect(items).toHaveLength(4)
    expect(items.map((item) => item.id)).toEqual([
      "ref-tickerbox",
      "ref-tickerbox-cli",
      "ref-openbunny",
      "ref-feed",
    ])
  })

  it("gives each once-cited source a single back-link", () => {
    for (const id of ["tickerbox", "tickerbox-cli", "openbunny", "feed"]) {
      expect(
        document.querySelectorAll(`#ref-${id} a[href^="#cite-${id}-"]`)
      ).toHaveLength(1)
    }
  })

  it("cites the openbunny organization and the tickerbox-cli repository as distinct sources", () => {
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
    expect(sourceHref("ref-tickerbox-cli")).toBe(
      "https://github.com/openbunny/tickerbox-cli"
    )
  })

  it("points the feed citation at the site's feedPath, not a literal hardcoded path", () => {
    const ref = document.getElementById("ref-feed")
    if (ref === null) {
      throw new Error("ref-feed not found")
    }
    const feedLink = within(ref).getByRole("link", { name: "Source" })
    expect(feedLink).toHaveAttribute("href", `${site.url}${site.feedPath}`)
  })

  it("renders the install commands in copyable command boxes", () => {
    expect(
      screen.getByRole("button", {
        name: "Copy command: brew install oa/tap/tickerbox-cli",
      })
    ).toBeTruthy()
    expect(
      screen.getByRole("button", {
        name: "Copy command: go install github.com/openbunny/tickerbox-cli@latest",
      })
    ).toBeTruthy()
  })

  it("shows the $ prompt as decorative, not part of the copied text", () => {
    const prompts = screen.getAllByText("$")
    expect(prompts.length).toBeGreaterThan(0)
    for (const prompt of prompts) {
      expect(prompt.getAttribute("aria-hidden")).toBe("true")
    }
  })
})
