/** @vitest-environment jsdom */

import { cleanup, render } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { PolicyEpochChain } from "@/components/blog/policy-epoch-chain"
import { readPin } from "@/lib/pqc/anchor"
import type { ParsedPolicy } from "@/lib/pqc/policy"
import { readPolicyChain } from "@/lib/pqc/policy-chain"

afterEach(() => {
  cleanup()
})

const chain = readPolicyChain(1)

function text(links: readonly ParsedPolicy[], pin = readPin()): string {
  const { container } = render(<PolicyEpochChain chain={links} pin={pin} />)
  for (const formula of container.querySelectorAll(".math")) formula.remove()
  return (container.textContent ?? "").replaceAll(/\s+/gu, " ")
}

describe("PolicyEpochChain", () => {
  it("shows each epoch's digest and its successor naming it", () => {
    const shown = text(chain)
    for (const link of chain) {
      const prefix = link.sha256.slice(0, 16)
      expect(shown.split(prefix).length - 1).toBe(2)
    }
  })

  it("names the signers the gate requires for each step", () => {
    expect(text(chain)).toContain(
      "signed by : classical, composite and hash-based"
    )
  })

  it("says when the pin has moved past the epochs drawn", () => {
    expect(
      text(chain.slice(0, 1), { epoch: 1, sha256: "c".repeat(64) })
    ).toContain("the pin now names epoch 1")
  })

  it("refuses a step that weakens its predecessor", () => {
    const [root, activation] = chain
    if (root === undefined || activation === undefined) {
      throw new Error("the chain has no activation step to weaken")
    }
    const weakened: ParsedPolicy = {
      ...activation,
      policy: { ...activation.policy, artifacts: [] },
    }
    expect(() => text([root, weakened])).toThrow(/weakens epoch 0/u)
  })
})
