/** @vitest-environment jsdom */

import { cleanup, render, screen, within } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { Fingerprint } from "@/components/canary/fingerprint"
import { canary } from "@/lib/canary/canary"
import {
  fingerprintLine,
  fingerprintRows,
  fingerprintSpoken,
} from "@/lib/canary/fingerprint"
import { loadAnchor } from "@/lib/pqc/anchor"
import { signingKeys } from "@/lib/pqc/signing-keys"

afterEach(() => {
  cleanup()
})

const keys = signingKeys(loadAnchor().policy)

function fingerprintParagraphs(container: HTMLElement): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>("p[tabindex]")]
}

describe("Fingerprint", () => {
  it("shows one fingerprint per key the pinned policy names, classical first", () => {
    const { container } = render(<Fingerprint />)
    const shown = fingerprintParagraphs(container).map(
      (paragraph) =>
        paragraph.querySelector('[aria-hidden="true"]')?.textContent
    )

    expect(shown).toEqual(keys.map((key) => fingerprintLine(key.fingerprint)))
    expect(shown[0]).toBe(fingerprintLine(canary.fingerprint))
  })

  it("labels each fingerprint with its role and algorithm", () => {
    render(<Fingerprint />)

    for (const key of keys) {
      expect(
        screen.getByText(`${key.role} · ${key.algorithmName} ·`, {
          exact: false,
        })
      ).toBeInTheDocument()
    }
  })

  it("links each key's certificate, the classical one as fiona.asc", () => {
    render(<Fingerprint />)

    for (const key of keys) {
      const name =
        key.role === "classical"
          ? "fiona.asc"
          : `Certificate of the ${key.role} key`
      expect(screen.getByRole("link", { name })).toHaveAttribute(
        "href",
        key.role === "classical" ? canary.publicKeyHref : key.certificate
      )
    }
  })

  it("names each fingerprint with hidden text rather than aria-label", () => {
    const { container } = render(<Fingerprint />)

    for (const [index, paragraph] of fingerprintParagraphs(
      container
    ).entries()) {
      const key = keys[index]
      if (key === undefined) throw new Error("more fingerprints than keys")
      expect(paragraph.getAttribute("aria-label")).toBeNull()
      expect(
        within(paragraph).getByText(
          `OpenPGP fingerprint, ${fingerprintSpoken(key.fingerprint)}`
        ).className
      ).toMatch(/sr-only/)
    }
  })

  it("wraps each fingerprint only between its two halves", () => {
    const { container } = render(<Fingerprint />)

    for (const [index, paragraph] of fingerprintParagraphs(
      container
    ).entries()) {
      const key = keys[index]
      if (key === undefined) throw new Error("more fingerprints than keys")
      const rows = fingerprintRows(key.fingerprint)
      const halves = [
        ...paragraph.querySelectorAll('[aria-hidden="true"] > span'),
      ].map((half) => ({
        text: half.textContent,
        nowrap: half.className.includes("whitespace-nowrap"),
      }))
      expect(halves).toEqual([
        { text: rows.top, nowrap: true },
        { text: rows.bottom, nowrap: true },
      ])
    }
  })

  it("scrolls and left-aligns each fingerprint rather than pushing the page sideways", () => {
    const { container } = render(<Fingerprint />)

    for (const paragraph of fingerprintParagraphs(container)) {
      expect(paragraph.className).toMatch(/overflow-x-auto/)
      expect(paragraph.className).not.toMatch(/text-center/)
      expect(paragraph.getAttribute("tabindex")).toBe("0")
    }
  })
})
