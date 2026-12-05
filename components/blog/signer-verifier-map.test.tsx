/** @vitest-environment jsdom */

import { cleanup, render } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { SignerVerifierMap } from "@/components/blog/signer-verifier-map"
import { formatVersion, verifierFloors } from "@/lib/pqc/checker"
import type { TrustPolicy } from "@/lib/pqc/policy"
import { readPolicyChain } from "@/lib/pqc/policy-chain"

afterEach(() => {
  cleanup()
})

const activation = readPolicyChain(1)[1]?.policy as TrustPolicy

function text(policy: TrustPolicy): string {
  const { container } = render(<SignerVerifierMap policy={policy} />)
  return (container.textContent ?? "").replaceAll(/\s+/gu, " ")
}

describe("SignerVerifierMap", () => {
  it("lists every protected file and every signer's key from the policy", () => {
    const shown = text(activation)
    for (const artifact of activation.artifacts) {
      expect(shown).toContain(artifact.path)
    }
    for (const identity of activation.identities) {
      expect(shown).toContain(identity.fingerprint.slice(0, 8))
    }
  })

  it("counts one check per classical and two per post-quantum signature", () => {
    expect(text(activation)).toContain("all 5 checks accept")
  })

  it("names the verifier floors the gate enforces", () => {
    const shown = text(activation)
    expect(shown).toContain(`rpgp ${formatVersion(verifierFloors.rpgp)}+`)
    expect(shown).toContain(`sequoia ${formatVersion(verifierFloors.sequoia)}+`)
  })

  it("follows a changed policy rather than typed-in values", () => {
    const rotated: TrustPolicy = {
      ...activation,
      identities: activation.identities.map((identity) =>
        identity.role === "composite"
          ? { ...identity, fingerprint: "ab".repeat(32) }
          : identity
      ),
    }
    expect(text(rotated)).toContain("abababab…")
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
    expect(() => text(mixed)).toThrow(/differ in signers/u)
  })
})
