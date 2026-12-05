/** @vitest-environment jsdom */

import { screen } from "@testing-library/react"
import { renderToReadableStream } from "react-dom/server"
import { afterEach, describe, expect, it, vi } from "vitest"

import { CanaryPage } from "@/components/canary/canary-page"
import { postQuantumStepGroups } from "@/components/canary/post-quantum-verify"
import type * as CanaryHistory from "@/lib/canary/canary-history"
import { loadAnchor } from "@/lib/pqc/anchor"

const archives = vi.hoisted(() => ({ list: vi.fn(() => [] as unknown[]) }))

vi.mock("@/lib/canary/canary-history", async () => {
  const actual = await vi.importActual<typeof CanaryHistory>(
    "@/lib/canary/canary-history"
  )
  return { ...actual, listCanaryArchives: archives.list }
})

afterEach(() => {
  document.body.innerHTML = ""
})

async function renderPage(): Promise<void> {
  const stream = await renderToReadableStream(<CanaryPage />)
  await stream.allReady
  document.body.innerHTML = await new Response(stream).text()
}

describe("CanaryPage without a canary history", () => {
  it("numbers sections in order, with no history section", async () => {
    archives.list.mockReturnValue([])
    await renderPage()

    const ids = [...document.querySelectorAll("main section[id]")].map(
      (section) => section.id
    )

    expect(ids).toEqual([
      "statement",
      "public-key",
      "verify",
      "post-quantum",
      "proof-of-date",
    ])

    const numbers = [
      ...document.querySelectorAll("main h2 > span[aria-hidden]"),
    ].map((span) => span.textContent)
    expect(numbers).toEqual(["1", "2", "3", "4", "5"])
    expect(
      screen.queryByRole("heading", { name: /statement history/ })
    ).toBeNull()
  })
})

describe("CanaryPage with an activated post-quantum policy", () => {
  it("renders every command the pinned policy derives, verbatim", async () => {
    archives.list.mockReturnValue([])
    await renderPage()

    const rendered = [
      ...document.querySelectorAll("section#post-quantum li code"),
    ].map((code) => code.textContent.replace(/^\$/u, ""))

    const groups = postQuantumStepGroups(loadAnchor().policy)

    expect(rendered).toEqual(
      [...groups.policy, ...groups.files, ...groups.checks, groups.state].map(
        (step) => step.command
      )
    )
  })

  it("asks for the independently obtained policy digest before any command", async () => {
    archives.list.mockReturnValue([])
    await renderPage()

    const section = document.querySelector("section#post-quantum")
    const first = section?.querySelector("#post-quantum-first")
    const firstCommand = section?.querySelector("[data-commands]")

    expect(first?.textContent).toContain(
      "get the policy sha-256 from outside this site"
    )
    expect(
      first &&
        firstCommand &&
        first.compareDocumentPosition(firstCommand) &
          Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
  })

  it("requires gpg, sqop and rsopv among the required checks", async () => {
    archives.list.mockReturnValue([])
    await renderPage()

    const required = document.querySelector(
      "#post-quantum-required"
    )?.textContent
    expect(required).toContain("gpg --assert-signer")
    expect(required).toContain("sqop verify")
    expect(required).toContain("rsopv verify")
  })

  it("labels the gpg-only check as the classical portion", async () => {
    archives.list.mockReturnValue([])
    await renderPage()

    expect(document.querySelector("section#verify")?.textContent).toContain(
      "passing them does not complete the policy"
    )
  })

  it("makes no independent-checks claim", async () => {
    archives.list.mockReturnValue([])
    await renderPage()

    const text = document.querySelector("main")?.textContent ?? ""
    expect(text).not.toMatch(/three independent checks/)
  })
})
