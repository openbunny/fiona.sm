/** @vitest-environment jsdom */

import { cleanup, render } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import {
  SignatureRequirements,
  signatureRequirements,
} from "@/components/canary/signature-requirements"
import { loadAnchor, loadRoot } from "@/lib/pqc/anchor"

const anchor = loadAnchor()
const { policy } = anchor

afterEach(() => {
  cleanup()
})

describe("signatureRequirements", () => {
  it("lists the three signatures the pinned policy requires on canary.asc", () => {
    const requirements = signatureRequirements(anchor, "/canary.asc")
    expect(requirements.map((requirement) => requirement.role)).toEqual([
      "classical",
      "composite",
      "hash-based",
    ])
    expect(
      requirements.flatMap((requirement) => requirement.verifiers)
    ).toEqual(["gpg", "sqop", "rsopv", "sqop", "rsopv"])
  })

  it("takes each fingerprint and signature path from the policy", () => {
    for (const requirement of signatureRequirements(anchor, "/canary.asc")) {
      const identity = policy.identities.find(
        (candidate) => candidate.role === requirement.role
      )
      expect(requirement.fingerprint).toBe(identity?.fingerprint)
      expect(requirement.algorithmId).toBe(identity?.algorithm)
      expect(requirement.signaturePath).toBe(
        policy.artifacts.find((artifact) => artifact.path === "/canary.asc")
          ?.signatures[requirement.role]
      )
    }
  })

  it("describes the composite as one signature whose two parts must both verify", () => {
    const composite = signatureRequirements(anchor, "/canary.asc").find(
      (requirement) => requirement.role === "composite"
    )
    expect(composite?.form).toBe(
      "One detached signature with 2 parts, ML-DSA-87 and Ed448; every part must verify"
    )
  })

  it("refuses a path the policy does not name", () => {
    expect(() => signatureRequirements(anchor, "/nope.asc")).toThrow(
      /no artifact/
    )
  })
})

describe("SignatureRequirements", () => {
  it("counts signatures and verifier runs, and rules out a threshold", () => {
    const { container } = render(
      <SignatureRequirements policy={anchor} statementHref="/canary.asc" />
    )
    const text = container.textContent
    expect(text).toContain("3 signatures")
    expect(text).toContain("5 verifier runs")
    expect(text).toContain("this is not a threshold")
    expect(text).toContain("both sqop and rsopv accept it")
    expect(text).toContain("These are not independent checks")
    expect(text).not.toMatch(/three independent checks|quantum-safe|verified/i)
  })

  it("shows every full fingerprint and names the bytes each signature covers", () => {
    const { container } = render(
      <SignatureRequirements policy={anchor} statementHref="/canary.asc" />
    )
    const text = container.textContent
    for (const identity of policy.identities) {
      expect(text).toContain(identity.fingerprint)
    }
    expect(text).toContain("The armor headers are not signed")
    expect(
      text.split("It covers every byte of canary.asc as published")
    ).toHaveLength(3)
  })

  it("links the certificates, the detached signatures and both checks", () => {
    const { container } = render(
      <SignatureRequirements policy={anchor} statementHref="/canary.asc" />
    )
    const hrefs = [...container.querySelectorAll("a")].map((link) =>
      link.getAttribute("href")
    )
    const canaryArtifact = policy.artifacts.find(
      (artifact) => artifact.path === "/canary.asc"
    )
    expect(hrefs).toEqual(
      expect.arrayContaining([
        ...policy.identities.map((identity) => identity.certificate),
        ...Object.values(canaryArtifact?.signatures ?? {}),
        "#verify",
        "#post-quantum",
      ])
    )
  })

  it("refuses a legacy policy", () => {
    expect(() =>
      render(
        <SignatureRequirements
          policy={loadRoot()}
          statementHref="/canary.asc"
        />
      )
    ).toThrow(/legacy/)
  })
})
