/** @vitest-environment jsdom */

import { cleanup, render } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { TrustSummary } from "@/components/canary/trust-summary"
import { loadAnchor } from "@/lib/pqc/anchor"
import { type ParsedPolicy, policyPath } from "@/lib/pqc/policy"

const anchor = loadAnchor()

afterEach(() => {
  cleanup()
})

function renderSummary(parsed: ParsedPolicy = anchor): HTMLElement {
  return render(<TrustSummary parsed={parsed} email="mail@fiona.sm" />)
    .container
}

function terms(container: HTMLElement, index: number): string[] {
  return [
    ...(container.querySelectorAll("dl")[index]?.querySelectorAll("dt") ?? []),
  ].map((term) => term.textContent)
}

describe("TrustSummary", () => {
  it("separates the five claims a reader might conflate", () => {
    expect(terms(renderSummary(), 0)).toEqual([
      "Published requirements",
      "Cryptographic verification",
      "Date currentness",
      "Observation history",
      "Signed scope",
    ])
  })

  it("names website signing, email encryption, tls and ssh as separate systems", () => {
    expect(terms(renderSummary(), 1)).toEqual([
      "Website signing",
      "Email encryption",
      "TLS",
      "SSH",
    ])
  })

  it("lists the signed files and the signed policy from the policy, not from a copy", () => {
    const container = renderSummary()
    const signedScope = [...container.querySelectorAll("dl div")].find(
      (row) => row.querySelector("dt")?.textContent === "Signed scope"
    )
    expect(
      [...(signedScope?.querySelectorAll("code") ?? [])].map(
        (code) => code.textContent
      )
    ).toEqual([
      ...anchor.policy.artifacts.map((artifact) => artifact.path),
      policyPath(anchor.policy.epoch),
    ])
  })

  it("points to the signed renew-by date and states the acceptance rule without claiming a result", () => {
    const text = renderSummary().textContent
    expect(text).toContain(
      "The signed renew-by date is the one in canary.asc.signed.txt"
    )
    expect(text).toContain("which no signature covers")
    expect(text).toContain("without JavaScript the comparison does not run")
    expect(text).toContain("This page runs no verifier")
    expect(text).toContain("does not authenticate the copy you receive")
    expect(text).not.toMatch(/\bsecure\b|\bis current\b|\bverified\b/i)
  })

  it("keeps assessed changes apart from the deployed policy", () => {
    const container = renderSummary()
    const note = container.querySelector('[data-deployment="not-deployed"]')
    expect(note?.textContent).toContain("Assessed, not deployed")
    expect(note?.textContent).toContain(
      "The policy above still names EdDSALegacy (Ed25519)"
    )
    expect(note?.closest("dl")).toBeNull()
  })

  it("drops the p-521 note once the classical role is ecdsa", () => {
    const parsed = {
      ...anchor,
      policy: {
        ...anchor.policy,
        identities: anchor.policy.identities.map((identity) =>
          identity.role === "classical"
            ? { ...identity, algorithm: 19 }
            : identity
        ),
      },
    }
    expect(
      renderSummary(parsed).querySelector('[data-deployment="not-deployed"]')
    ).toBeNull()
  })

  it("puts no accent on any element", () => {
    expect(
      renderSummary().querySelectorAll(".bg-accent, .text-accent")
    ).toHaveLength(0)
  })
})
