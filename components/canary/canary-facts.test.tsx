/** @vitest-environment jsdom */

import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { CanaryFacts } from "@/components/canary/canary-facts"
import type * as AnchorModule from "@/lib/pqc/anchor"
import type { ParsedPolicy } from "@/lib/pqc/policy"

const pinned = vi.hoisted(() => ({
  override: undefined as ParsedPolicy | undefined,
}))

vi.mock("@/lib/pqc/anchor", async (original) => {
  const actual = await original<typeof AnchorModule>()
  return {
    ...actual,
    loadAnchor: () => pinned.override ?? actual.loadRoot(),
  }
})

afterEach(() => {
  cleanup()
  pinned.override = undefined
})

describe("CanaryFacts", () => {
  it("pairs every label with a value when a statement is signed", () => {
    const { container } = render(
      <CanaryFacts signedAt="2024-01-02T03:04:05Z" renewBy="2024-04-02" />
    )
    const dl = container.querySelector("dl")

    expect(dl?.querySelectorAll("dt")).toHaveLength(4)
    expect(dl?.querySelectorAll("dd")).toHaveLength(4)
  })

  it("sets each label back from its value rather than boxing it", () => {
    render(<CanaryFacts signedAt="2024-01-02T03:04:05Z" renewBy="2024-04-02" />)
    const label = screen.getByText("classical key")

    expect(label.className).toMatch(/text-muted/)
    expect(label.className).not.toMatch(/\bbg-/)
  })

  it("names the classical key by the algorithm the policy pins", () => {
    render(<CanaryFacts signedAt="2024-01-02T03:04:05Z" renewBy="2024-04-02" />)
    expect(
      screen.getByText("eddsalegacy (ed25519), openpgp algorithm 22")
    ).toBeDefined()
  })

  it("summarises the activated policy from the validated model", async () => {
    const actual =
      await vi.importActual<typeof AnchorModule>("@/lib/pqc/anchor")
    pinned.override = actual.loadAnchor()
    const { policy, sha256 } = pinned.override
    expect(policy.phase).not.toBe("legacy")
    const { container } = render(
      <CanaryFacts signedAt="2024-01-02T03:04:05Z" renewBy="2024-04-02" />
    )
    expect(
      screen.getByText(
        (_, element) =>
          element?.tagName === "DD" &&
          (element.textContent ?? "").startsWith(
            `epoch ${String(policy.epoch)}, ${policy.phase} phase, valid`
          )
      )
    ).toBeDefined()
    const link = screen.getByRole("link", {
      name: `/crypto/policy/${String(policy.epoch)}.json`,
    })
    expect(link.getAttribute("href")).toBe(
      `/crypto/policy/${String(policy.epoch)}.json`
    )
    expect(screen.getByText(sha256)).toBeDefined()
    expect(
      screen.getByRole("button", { name: "copy policy sha-256" })
    ).toBeDefined()
    expect(
      [...container.querySelectorAll("dd ul a")].map((a) =>
        a.getAttribute("href")
      )
    ).toEqual(policy.artifacts.map((artifact) => artifact.path))
    expect(container.textContent).not.toMatch(/\bcurrent\b|\bverified\b/)
  })

  it("refuses to name an algorithm the model does not know", () => {
    pinned.override = {
      sha256: "a".repeat(64),
      bytes: new Uint8Array(),
      policy: {
        type: "fiona.sm/crypto-policy",
        version: 1,
        origin: "https://fiona.sm",
        epoch: 1,
        phase: "dual",
        predecessor: { epoch: 0, sha256: "0".repeat(64) },
        issued: "2026-12-05T00:00:00Z",
        expires: "2027-06-01T00:00:00Z",
        identities: [
          {
            role: "composite",
            fingerprint: "b".repeat(64),
            algorithm: 99,
            certificate: "/k",
            certificateSha256: "1".repeat(64),
          },
        ],
        artifacts: [],
        policySigners: ["classical", "composite", "hash-based"],
      },
    }
    expect(() =>
      render(
        <CanaryFacts signedAt="2024-01-02T03:04:05Z" renewBy="2024-04-02" />
      )
    ).toThrow(/algorithm 99/)
  })
})
