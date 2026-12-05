/** @vitest-environment jsdom */

import { cleanup, render } from "@testing-library/react"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, describe, expect, it } from "vitest"

import { SignerVerifierMap } from "@/components/blog/signer-verifier-map"
import { extractArticleText } from "@/lib/manifest/article-text"
import { formatVersion, verifierFloors } from "@/lib/pqc/checker"
import { type TrustPolicy, artifactSignaturePath } from "@/lib/pqc/policy"
import { readPolicyChain } from "@/lib/pqc/policy-chain"

afterEach(() => {
  cleanup()
})

const activation = readPolicyChain(1)[1]?.policy as TrustPolicy

function figure(policy: TrustPolicy): HTMLElement {
  return render(<SignerVerifierMap policy={policy} />).container
}

function text(element: Element): string {
  return (element.textContent ?? "").replaceAll(/\s+/gu, " ")
}

function rows(container: HTMLElement): readonly HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>("figure > ol > li")]
}

describe("SignerVerifierMap", () => {
  it("lists every protected file and every signer's full fingerprint from the policy", () => {
    const shown = text(figure(activation))
    for (const artifact of activation.artifacts) {
      expect(shown).toContain(artifact.path)
    }
    for (const identity of activation.identities) {
      expect(shown).toContain(identity.fingerprint)
    }
  })

  it("draws one row per signature, in the policy's signer order", () => {
    const drawn = rows(figure(activation)).map(
      (row) => row.querySelector("p")?.textContent
    )
    expect(drawn).toEqual([
      "1. original identity",
      "2. composite sidecar",
      "3. hash-based sidecar",
    ])
  })

  it("derives the signature and verifier-run counts from the policy", () => {
    const shown = text(figure(activation))
    expect(shown).toContain("per file: 3 signatures · 5 verifier runs")
    expect(shown).toContain("only if all 5 verifier runs accept")
    const [first] = activation.artifacts
    if (first === undefined) throw new Error("the policy protects no file")
    const classicalOnly: TrustPolicy = {
      ...activation,
      artifacts: activation.artifacts.map((artifact) => ({
        ...artifact,
        signers: ["classical"],
        signatures: {},
      })),
    }
    expect(text(figure(classicalOnly))).toContain(
      "per file: 1 signatures · 1 verifier runs"
    )
  })

  it("shows the composite as one signature whose two components must both verify", () => {
    const [, composite] = rows(figure(activation))
    if (composite === undefined) throw new Error("no composite row")
    const shown = text(composite)
    expect(shown).toContain(
      "one signature carrying 2 component signatures; each must verify"
    )
    expect(
      [...composite.querySelectorAll("dd ul")][0]?.textContent?.replaceAll(
        /\s+/gu,
        ""
      )
    ).toBe("ml-dsa-87ed448")
    expect(shown).not.toMatch(/independent signatures/u)
  })

  it("requires rpgp and sequoia for each sidecar and openpgp.js for the clearsignature", () => {
    const [classical, composite, hashBased] = rows(figure(activation))
    expect(text(classical as HTMLElement)).toContain("openpgp.js")
    expect(text(classical as HTMLElement)).not.toContain("rpgp")
    for (const row of [composite, hashBased]) {
      const shown = text(row as HTMLElement)
      expect(shown).toContain("rpgp")
      expect(shown).toContain("sequoia")
      expect(shown).toContain("the exact published bytes")
    }
  })

  it("names the verifier floors the gate enforces", () => {
    const shown = text(figure(activation))
    expect(shown).toContain(
      `rpgp ${formatVersion(verifierFloors.rpgp)} or later`
    )
    expect(shown).toContain(
      `sequoia ${formatVersion(verifierFloors.sequoia)} or later`
    )
  })

  it("lists the conditions that fail a file", () => {
    const shown = text(figure(activation))
    for (const failure of [
      "a verifier rejects a signature",
      "rpgp and sequoia disagree",
      "a verifier is missing",
      "a backend other than openssl",
    ]) {
      expect(shown).toContain(failure)
    }
  })

  it("describes a requirement and never styles it as a live result", () => {
    const container = figure(activation)
    expect(container.querySelector("[data-state]")).toBeNull()
    expect(container.querySelector('[class*="sprout"]')).toBeNull()
    expect(text(container)).toContain("not a result")
  })

  it("separates every verifier and label in the signed article text", () => {
    const lines = extractArticleText(
      `<article>${renderToStaticMarkup(<SignerVerifierMap policy={activation} />)}</article>`
    ).split("\n")
    expect(lines).toContain("rpgp")
    expect(lines).toContain("sequoia")
    expect(lines).toContain(
      "each must accept it, reporting the same key and signing time"
    )
    expect(lines).toContain("2. composite sidecar")
  })

  it("follows a changed policy rather than typed-in values", () => {
    const fingerprint = "ab".repeat(32)
    const rotated: TrustPolicy = {
      ...activation,
      identities: activation.identities.map((identity) =>
        identity.role === "composite" ? { ...identity, fingerprint } : identity
      ),
      artifacts: activation.artifacts.map((artifact) => ({
        ...artifact,
        signatures: {
          ...artifact.signatures,
          composite: artifactSignaturePath(artifact.path, fingerprint),
        },
      })),
    }
    expect(text(figure(rotated))).toContain(
      artifactSignaturePath("/<file>", fingerprint)
    )
  })

  it("refuses a sidecar stored somewhere other than the path it states", () => {
    const moved: TrustPolicy = {
      ...activation,
      artifacts: activation.artifacts.map((artifact) => ({
        ...artifact,
        signatures: { ...artifact.signatures, composite: "/elsewhere.sig" },
      })),
    }
    expect(() => figure(moved)).toThrow(/not at the path/u)
  })

  it("refuses files that carry different signers", () => {
    const [first, ...rest] = activation.artifacts
    if (first === undefined) throw new Error("the policy protects no file")
    const mixed: TrustPolicy = {
      ...activation,
      artifacts: [
        { ...first, signers: ["classical"], signatures: {} },
        ...rest,
      ],
    }
    expect(() => figure(mixed)).toThrow(/differ in signers/u)
  })
})
