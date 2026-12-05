/** @vitest-environment jsdom */

import { cleanup, render } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import {
  SignatureRequirements,
  signatureRequirements,
} from "@/components/canary/signature-requirements"
import { loadAnchor, loadRoot } from "@/lib/pqc/anchor"

const { policy } = loadAnchor()

afterEach(() => {
  cleanup()
})

describe("signatureRequirements", () => {
  it("lists the three signatures the pinned policy requires on canary.asc", () => {
    const requirements = signatureRequirements(policy, "/canary.asc")
    expect(requirements.map((requirement) => requirement.role)).toEqual([
      "classical",
      "composite",
      "hash-based",
    ])
    expect(
      requirements.flatMap((requirement) => requirement.verifiers)
    ).toEqual(["gpg", "sqop", "rsopv", "sqop", "rsopv"])
  })

  it("describes the composite as one signature whose two parts must both verify", () => {
    const composite = signatureRequirements(policy, "/canary.asc").find(
      (requirement) => requirement.role === "composite"
    )
    expect(composite?.form).toBe(
      "one detached signature with 2 parts, ml-dsa-87 and ed448; every part must verify"
    )
  })

  it("refuses a path the policy does not name", () => {
    expect(() => signatureRequirements(policy, "/nope.asc")).toThrow(
      /no artifact/
    )
  })
})

describe("SignatureRequirements", () => {
  it("counts signatures and verifier runs, and disclaims independence", () => {
    const { container } = render(
      <SignatureRequirements policy={policy} statementHref="/canary.asc" />
    )
    const text = container.textContent
    expect(text).toContain("3 signatures")
    expect(text).toContain("5 verifier runs")
    expect(text).toContain("these are not independent checks")
    expect(text).not.toMatch(/three independent checks|quantum-safe|verified/)
  })

  it("links to the classical and post-quantum checks", () => {
    const { container } = render(
      <SignatureRequirements policy={policy} statementHref="/canary.asc" />
    )
    const hrefs = [...container.querySelectorAll("a")].map((link) =>
      link.getAttribute("href")
    )
    expect(hrefs).toEqual(["#verify", "#post-quantum"])
  })

  it("refuses a legacy policy", () => {
    expect(() =>
      render(
        <SignatureRequirements
          policy={loadRoot().policy}
          statementHref="/canary.asc"
        />
      )
    ).toThrow(/legacy/)
  })
})
