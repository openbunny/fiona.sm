import { describe, expect, it } from "vitest"

import { loadRoot } from "@/lib/pqc/anchor"
import type { TrustPolicy } from "@/lib/pqc/policy"
import { postQuantumSummary } from "@/lib/pqc/summary"

describe("postQuantumSummary", () => {
  it("states plainly that the pinned legacy policy is not activated", () => {
    const summary = postQuantumSummary(loadRoot().policy, loadRoot().sha256)
    expect(summary.state).toBe("not activated")
    expect(summary.note).toContain(
      "nothing on this page is post-quantum authenticated"
    )
    expect(summary.policyHref).toBeUndefined()
    expect(summary.note).toBe(summary.note.toLowerCase())
  })

  it("names the algorithms and the same-origin limit once activated", () => {
    const policy = {
      ...loadRoot().policy,
      epoch: 1,
      phase: "dual",
      identities: [
        {
          role: "composite",
          fingerprint: "b".repeat(64),
          algorithm: 31,
          certificate: "/k",
          certificateSha256: "1".repeat(64),
        },
        {
          role: "hash-based",
          fingerprint: "c".repeat(64),
          algorithm: 34,
          certificate: "/h",
          certificateSha256: "2".repeat(64),
        },
      ],
    } as TrustPolicy
    const summary = postQuantumSummary(policy, "f".repeat(64))
    expect(summary.state).toBe("dual policy, epoch 1")
    expect(summary.note).toContain(
      "ml-dsa-87+ed448 (composite) and slh-dsa-shake-256s (hash-based)"
    )
    expect(summary.note).toContain("requires a classical signature")
    expect(summary.note).not.toMatch(/\bcarries\b|\bverified\b|quantum-safe/)
    expect(summary.note).toContain("prove nothing on their own")
    expect(summary.policyHref).toBe("/crypto/policy/1.json")
    expect(summary.policySha256).toBe("f".repeat(64))
    expect(summary.note).toContain("policy sha-256 above")
  })
})
