/** @vitest-environment jsdom */

import { cleanup, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { renderHtml } from "@/tests/support/render-html"

afterEach(() => {
  cleanup()
  document.body.innerHTML = ""
})

async function renderPost(): Promise<void> {
  const { default: HomebrewTapPage } = await import("./page")
  document.body.innerHTML = await renderHtml(<HomebrewTapPage />)
}

describe("HomebrewTapPage", () => {
  it("numbers its seven sources by first appearance", async () => {
    await renderPost()

    expect(
      screen
        .getAllByRole("link", { name: /^\[\d\]$/ })
        .map((mark) => mark.textContent)
    ).toEqual(["[1]", "[2]", "[3]", "[4]", "[5]", "[6]", "[7]"])
  })

  it("labels each reference's source link and its link back to the citation", async () => {
    await renderPost()

    expect(screen.getAllByRole("link", { name: "Source" })).toHaveLength(7)
    expect(
      screen.getByRole("link", { name: "Back to citation 1" })
    ).toHaveAttribute("href", "#cite-proton-cli-1")
  })

  it("renders the tap commands in copyable command boxes", async () => {
    await renderPost()

    expect(
      screen.getByRole("button", { name: "Copy command: brew tap oa/tap" })
    ).toBeTruthy()
  })
})
