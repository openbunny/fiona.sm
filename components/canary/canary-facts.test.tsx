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

  it("names every key of the pinned policy by role and algorithm", async () => {
    const actual =
      await vi.importActual<typeof AnchorModule>("@/lib/pqc/anchor")
    pinned.override = actual.loadAnchor()
    const { policy } = pinned.override
    expect(policy.phase).not.toBe("legacy")
    render(<CanaryFacts signedAt="2024-01-02T03:04:05Z" renewBy="2024-04-02" />)
    for (const identity of policy.identities) {
      expect(screen.getByText(`${identity.role} key`)).toBeDefined()
    }
    expect(
      screen.getByText("ml-dsa-87+ed448, openpgp algorithm 31")
    ).toBeDefined()
    expect(
      screen.getByText("slh-dsa-shake-256s, openpgp algorithm 34")
    ).toBeDefined()
  })

  it("reports a legacy policy as not activated", () => {
    render(<CanaryFacts signedAt="2024-01-02T03:04:05Z" renewBy="2024-04-02" />)
    expect(screen.getByText("post-quantum")).toBeDefined()
    expect(screen.getByText("not activated")).toBeDefined()
  })

  it("links the activated policy next to its digest", () => {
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
        identities: [],
        artifacts: [],
        policySigners: ["classical", "composite", "hash-based"],
      },
    }
    render(<CanaryFacts signedAt="2024-01-02T03:04:05Z" renewBy="2024-04-02" />)
    const link = screen.getByRole("link", { name: "/crypto/policy/1.json" })
    expect(link.getAttribute("href")).toBe("/crypto/policy/1.json")
    expect(screen.getByText("a".repeat(64))).toBeDefined()
  })
})
