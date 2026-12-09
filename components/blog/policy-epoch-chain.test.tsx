/** @vitest-environment jsdom */

import { cleanup, render } from "@testing-library/react"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, describe, expect, it } from "vitest"

import { PolicyEpochChain } from "@/components/blog/policy-epoch-chain"
import { extractArticleText } from "@/lib/manifest/article-text"
import { type AnchorPin, readPin } from "@/lib/pqc/anchor"
import type { ParsedPolicy } from "@/lib/pqc/policy"
import { readPolicyChain } from "@/lib/pqc/policy-chain"

afterEach(() => {
  cleanup()
})

const chain = readPolicyChain(1)
const activationPin: AnchorPin = {
  epoch: 1,
  sha256: chain[1]?.sha256 ?? "",
}

function figure(links: readonly ParsedPolicy[], pin = activationPin) {
  const { container } = render(<PolicyEpochChain chain={links} pin={pin} />)
  for (const formula of container.querySelectorAll(".math")) formula.remove()
  return container
}

function text(container: Element | undefined): string {
  if (!container) throw new Error("the figure has no such step")
  return (container.textContent ?? "").replaceAll(/\s+/gu, " ")
}

describe("PolicyEpochChain", () => {
  it("draws one box per epoch and no box for the pin", () => {
    const steps = figure(chain).querySelectorAll("figure > ol > li")
    expect(steps).toHaveLength(chain.length)
    expect(
      [...steps].map((step) => step.querySelector(".border p")?.textContent)
    ).toEqual(["epoch 0, legacy phase", "epoch 1, dual phase"])
  })

  it("attaches the pin to the epoch it names as a labelled reference", () => {
    const [root, activation] =
      figure(chain).querySelectorAll("figure > ol > li")
    expect(text(activation)).toContain(
      "repository build pin: lib/pqc/anchor/pin.json names this policy by its sha-256"
    )
    expect(text(root)).not.toContain("pin")
  })

  it("says a digest from the same origin is not an independent anchor", () => {
    expect(text(figure(chain))).toContain("is not an independent trust anchor")
  })

  it("gives every full digest, fingerprint and validity date in its details", () => {
    const details = figure(chain).querySelector("figure details")
    if (details === null) throw new Error("no full-values disclosure")
    const shown = text(details)
    for (const link of chain) {
      expect(shown).toContain(link.sha256)
      expect(shown).toContain(link.policy.issued.slice(0, 4))
      for (const identity of link.policy.identities) {
        expect(shown).toContain(identity.fingerprint)
      }
    }
    expect(shown).toContain("/crypto/policy/1.json")
  })

  it("names the transition rule and the signers the gate requires", () => {
    const shown = text(figure(chain))
    expect(shown).toContain("authenticated transition")
    expect(shown).toContain("it names epoch 0 by its sha-256")
    expect(shown).toContain("it weakens nothing")
    expect(shown).toContain("legacy to dual")
    expect(shown).toContain(
      "the old policy signers and every newly introduced key sign it, : classical, composite and hash-based"
    )
  })

  it("separates every box title from the text after it in the signed article text", () => {
    const signed = extractArticleText(
      `<article>${renderToStaticMarkup(<PolicyEpochChain chain={chain} pin={activationPin} />)}</article>`
    )
    expect(signed.split("\n")).toContain("epoch 1, dual phase")
    expect(
      signed.split("\n").filter((line) => line.includes("pin.json"))
    ).toEqual([
      "repository build pin: lib/pqc/anchor/pin.json names this policy by its sha-256. it is a reference to epoch 1, not a further epoch.",
      "lib/pqc/anchor/pin.json",
    ])
  })

  it("says when the pin has moved past the epochs drawn", () => {
    expect(
      text(figure(chain.slice(0, 1), { epoch: 1, sha256: "c".repeat(64) }))
    ).toContain("the repository build pin has since moved to epoch 1")
  })

  it("refuses a pin whose digest disagrees with the drawn epoch", () => {
    expect(() => figure(chain, { epoch: 1, sha256: "c".repeat(64) })).toThrow(
      /digest the drawn policy does not have/u
    )
  })

  it("matches the repository pin while the pin still names epoch 1", () => {
    const pin = readPin()
    if (pin.epoch === 1) expect(pin.sha256).toBe(activationPin.sha256)
  })

  it("never styles the pin or an epoch as a live result", () => {
    const container = figure(chain)
    expect(container.querySelector("[data-state]")).toBeNull()
    expect(container.querySelector('[class*="sprout"]')).toBeNull()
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
    expect(() => figure([root, weakened])).toThrow(/weakens epoch 0/u)
  })
})
