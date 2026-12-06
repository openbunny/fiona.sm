/** @vitest-environment jsdom */

import { cleanup, render } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import {
  PostQuantumLimitations,
  postQuantumLimitations,
} from "@/components/canary/post-quantum-limitations"
import { loadAnchor } from "@/lib/pqc/anchor"

const { policy } = loadAnchor()

afterEach(() => {
  cleanup()
})

describe("postQuantumLimitations", () => {
  const items = postQuantumLimitations(policy).join("\n")

  it.each([
    [
      "same-origin trust needs an independently authenticated digest",
      "authenticated over a channel you already trust",
    ],
    ["a first check cannot detect rollback", "pqc verify --state"],
    [
      "diverse verification is not independent key generation",
      "key generation",
    ],
    ["only the named files are signed", "nothing signs this page"],
    ["no witness or transparency log", "transparency log"],
  ])("states that %s", (_, phrase) => {
    expect(items).toContain(phrase)
  })

  it("names the signed files from the policy", () => {
    for (const artifact of policy.artifacts) {
      expect(items).toContain(artifact.path.split("/").at(-1) ?? "")
    }
  })

  it("renders every item visibly, not behind a disclosure", () => {
    const { container } = render(<PostQuantumLimitations policy={policy} />)
    expect(container.querySelectorAll("li")).toHaveLength(5)
    expect(container.querySelector("details")).toBeNull()
  })
})
