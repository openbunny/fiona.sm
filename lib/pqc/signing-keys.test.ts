import { describe, expect, it } from "vitest"

import { loadAnchor, loadRoot } from "@/lib/pqc/anchor"
import { algorithmLabel } from "@/lib/pqc/policy"
import { signingKeys } from "@/lib/pqc/signing-keys"

describe("signingKeys", () => {
  it("lists every identity of the pinned policy in policy order", () => {
    const { policy } = loadAnchor()
    expect(signingKeys(policy)).toEqual(
      policy.identities.map((identity) => ({
        role: identity.role,
        algorithm: identity.algorithm,
        algorithmName: algorithmLabel(identity.algorithm),
        fingerprint: identity.fingerprint,
        certificate: identity.certificate,
      }))
    )
  })

  it("lists only the classical key under the legacy root", () => {
    expect(signingKeys(loadRoot().policy).map((key) => key.role)).toEqual([
      "classical",
    ])
  })
})
