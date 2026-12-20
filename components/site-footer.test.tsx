/** @vitest-environment jsdom */

import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { SiteFooter } from "@/components/site-footer"
import { canary } from "@/lib/canary/canary"
import { fingerprintRows } from "@/lib/canary/fingerprint"
import { commitHash, commitUrl } from "@/lib/site/commit-hash"

afterEach(() => {
  cleanup()
})

describe("SiteFooter", () => {
  it("links the mail address", () => {
    render(<SiteFooter />)

    expect(screen.getByRole("link", { name: canary.email })).toHaveAttribute(
      "href",
      `mailto:${canary.email}`
    )
  })

  it("states the signing key's fingerprint in two rows", () => {
    render(<SiteFooter />)

    const { top, bottom } = fingerprintRows(canary.fingerprint)
    expect(screen.getByText(top)).toBeTruthy()
    expect(screen.getByText(bottom)).toBeTruthy()
    expect(screen.getByText("Fingerprint")).toBeTruthy()
  })

  it("links the privacy notice", () => {
    render(<SiteFooter />)

    expect(screen.getByRole("link", { name: "Privacy" })).toHaveAttribute(
      "href",
      "/privacy"
    )
  })

  it("links the build-time commit hash to its commit on GitHub, named for screen readers", () => {
    render(<SiteFooter />)

    const hash = commitHash()
    const link = screen.getByRole("link", { name: `Build ${hash} on GitHub` })
    expect(link).toHaveAttribute("href", commitUrl())
    expect(link.querySelector('[aria-hidden="true"]')?.textContent).toBe(hash)
  })

  it("hides the mark from assistive technology", () => {
    const { container } = render(<SiteFooter />)

    expect(container.querySelector("svg")).toHaveAttribute(
      "aria-hidden",
      "true"
    )
  })
})
