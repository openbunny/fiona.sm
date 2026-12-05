/** @vitest-environment jsdom */

import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { CanaryChecksMap } from "@/components/canary/canary-checks-map"
import { blockHashPrefix } from "@/lib/canary/block-hash"
import { canary } from "@/lib/canary/canary"
import { formatBlockHeight } from "@/lib/canary/proof-of-date"
import { loadAnchor } from "@/lib/pqc/anchor"
import type { TrustPolicy } from "@/lib/pqc/policy"

afterEach(() => {
  cleanup()
})

const anchor = loadAnchor()

function renderMap(policy: TrustPolicy = anchor.policy) {
  return render(
    <CanaryChecksMap
      statementHref={canary.statementHref}
      signedAt={canary.signedAt}
      algorithm={canary.algorithm}
      fingerprint={canary.fingerprint}
      previousStatementHash={canary.previousStatementHash}
      moneroBlockHeight={canary.moneroBlockHeight}
      moneroBlockHash={canary.moneroBlockHash}
      policy={policy}
      policySha256={anchor.sha256}
      sections={{
        verify: { number: "3", title: "verify" },
        postQuantum: { number: "4", title: "post-quantum" },
        proofOfDate: { number: "5", title: "proof of date" },
      }}
      historyHref="#history"
    />
  )
}

describe("CanaryChecksMap", () => {
  it("shows the live statement's block, policy and chain values", () => {
    const { container } = renderMap()
    const text = container.textContent ?? ""
    expect(text).toContain(formatBlockHeight(canary.moneroBlockHeight))
    expect(text).toContain(blockHashPrefix(canary.moneroBlockHash))
    expect(text).toContain(anchor.sha256.slice(0, 8))
    expect(text).toContain(canary.previousStatementHash.slice(0, 8))
    expect(text).toContain(`policy epoch ${String(anchor.policy.epoch)}`)
  })

  it("links each check to its section by the number and title it is given", () => {
    renderMap()
    for (const [href, name] of [
      ["#verify", "§3 verify"],
      ["#post-quantum", "§4 post-quantum"],
      ["#proof-of-date", "§5 proof of date"],
    ] as const) {
      expect(screen.getByRole("link", { name }).getAttribute("href")).toBe(href)
    }
  })

  it("keeps the accent off a static figure", () => {
    const { container } = renderMap()
    expect(container.innerHTML).not.toMatch(/\bbg-sprout\b|\btext-sprout\b/u)
  })

  it("refuses a legacy policy, which has no post-quantum check", () => {
    expect(() => renderMap({ ...anchor.policy, phase: "legacy" })).toThrow(
      /legacy policy/u
    )
  })
})
