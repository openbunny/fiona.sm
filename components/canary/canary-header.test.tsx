/** @vitest-environment jsdom */

import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { CanaryHeader } from "@/components/canary/canary-header"
import { canary } from "@/lib/canary/canary"
import { formatLongDate, formatLongDateTime } from "@/lib/iso-date"
import { siteLastChangedAt } from "@/lib/site/commit-date"

afterEach(() => {
  cleanup()
})

describe("CanaryHeader", () => {
  it("opens with the key canary heading", () => {
    render(<CanaryHeader />)

    expect(
      screen.getByRole("heading", { level: 1, name: /Key canary/ })
    ).toBeTruthy()
  })

  it("labels the head with the site's last-changed date, not the statement's signing time", () => {
    render(<CanaryHeader />)

    const lastChangedAt = siteLastChangedAt()
    const time = screen.getByText(
      `Site last changed ${formatLongDate(lastChangedAt.slice(0, 10))}`
    )

    expect(time.tagName).toBe("TIME")
    expect(time.getAttribute("datetime")).toBe(lastChangedAt)
    expect(time.parentElement?.classList.contains("label")).toBe(true)

    expect(time.textContent).not.toBe(formatLongDateTime(canary.signedAt))
    expect(screen.queryByText(/^Signed /i)).toBeNull()
  })

  it("describes the signature arrangement and labels gpg as the classical portion", () => {
    render(<CanaryHeader />)
    const intro = screen.getByText(/A statement/).textContent

    expect(intro).toContain("composite")
    expect(intro).toContain("hash-based")
    expect(intro).toContain("checks the classical signature only")
    expect(intro).toContain("does not complete the policy")
  })
})
