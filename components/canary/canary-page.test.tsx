/** @vitest-environment jsdom */

import { screen } from "@testing-library/react"
import { renderToReadableStream } from "react-dom/server"
import { afterEach, describe, expect, it, vi } from "vitest"

import { CanaryPage } from "@/components/canary/canary-page"
import { postQuantumStepGroups } from "@/components/canary/post-quantum-verify"
import type * as CanaryHistory from "@/lib/canary/canary-history"
import { loadAnchor } from "@/lib/pqc/anchor"
import {
  sameOriginLimit,
  trustAnchorDistribution,
  trustAnchorRequirement,
} from "@/lib/pqc/summary"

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
      [groups.state, ...groups.policy, ...groups.files, ...groups.checks].map(
        (step) => step.command
      )
    )
  })

  it("asks for an independently authenticated policy digest before any command", async () => {
    archives.list.mockReturnValue([])
    await renderPage()

    const section = document.querySelector("section#post-quantum")
    const first = section?.querySelector("#post-quantum-first")
    const firstCommand = section?.querySelector("[data-commands]")

    expect(first?.textContent).toContain(
      "authenticate the policy sha-256 independently of this site"
    )
    expect(first?.textContent).toContain(trustAnchorRequirement)
    expect(first?.textContent).toContain(trustAnchorDistribution)
    expect(first?.textContent).toContain(sameOriginLimit)
    expect(first?.textContent).not.toMatch(
      /any other channel|signature of every email|outside this site/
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

  it("repeats no channel claim the trust-anchor wording replaced", async () => {
    archives.list.mockReturnValue([])
    await renderPage()

    const text = document.querySelector("main")?.textContent ?? ""
    expect(text).not.toMatch(
      /outside this site|obtained elsewhere|from elsewhere|any other channel|signature of every email/
    )
  })

  it("reads the custody scope from the verified statement", async () => {
    archives.list.mockReturnValue([])
    await renderPage()

    const scope = document.querySelector("[data-scope]")
    expect(scope?.getAttribute("data-scope")).toBe("named")
    expect(scope?.textContent).toContain(
      `every key the statement lists (${String(loadAnchor().policy.identities.length)})`
    )
    expect(scope?.textContent).toContain("is the policy this page shows")
  })

  it("claims no verification and bakes no currentness into the html", async () => {
    archives.list.mockReturnValue([])
    await renderPage()

    const about = [...document.querySelectorAll("main section")].find(
      (section) =>
        section.querySelector("h2")?.textContent === "about this canary"
    )
    const text = about?.textContent ?? ""
    expect(text).toContain("this page runs no verifier")
    expect(text).toContain("without javascript the comparison does not run")
    expect(text).not.toMatch(/\bsecure\b|\bcurrent\b|\bvalid signature from\b/)
    expect(about?.querySelectorAll(".bg-sprout, .text-sprout")).toHaveLength(0)
  })
})
