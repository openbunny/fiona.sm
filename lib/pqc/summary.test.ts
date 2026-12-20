import { describe, expect, it } from "vitest"

import { loadAnchor, loadRoot } from "@/lib/pqc/anchor"
import type { TrustPolicy } from "@/lib/pqc/policy"
import {
  postQuantumSummary,
  sameOriginLimit,
  securitySummary,
  trustAnchorDistribution,
  trustAnchorRequirement,
} from "@/lib/pqc/summary"

describe("postQuantumSummary", () => {
  it("states plainly that the pinned legacy policy is not activated", () => {
    const summary = postQuantumSummary(loadRoot().policy, loadRoot().sha256)
    expect(summary.state).toBe("Not activated")
    expect(summary.note).toContain(
      "nothing on this page is post-quantum authenticated"
    )
    expect(summary.policyHref).toBeUndefined()
    expect(summary.note).toContain(
      "RFC 9980: ML-DSA-87+Ed448 and SLH-DSA-SHAKE-256s"
    )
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
    expect(summary.state).toBe("Epoch 1, dual phase")
    expect(summary.note).toContain(
      "ML-DSA-87+Ed448 (composite) and SLH-DSA-SHAKE-256s (hash-based)"
    )
    expect(summary.note).toContain("requires a classical signature")
    expect(summary.note).not.toMatch(/\bcarries\b|\bverified\b|quantum-safe/)
    expect(summary.note).toContain("prove nothing on their own")
    expect(summary.policyHref).toBe("/crypto/policy/1.json")
    expect(summary.policySha256).toBe("f".repeat(64))
    expect(summary.note).toContain("policy SHA-256 above")
    expect(summary.note).toContain("authenticated independently of this site")
    expect(summary.note).not.toMatch(/outside this site|every email/)
  })
})

describe("trust-anchor wording", () => {
  const all = [trustAnchorRequirement, trustAnchorDistribution, sameOriginLimit]

  it("requires a channel whose binding to fiona is already trusted", () => {
    expect(trustAnchorRequirement).toContain(
      "a channel whose binding to fiona you already trust independently"
    )
    expect(trustAnchorRequirement).toContain(
      "A digest copied from an unverified email, this website, its repository or a keyserver does not establish that trust by itself"
    )
  })

  it("separates distributing the digest from authenticating it", () => {
    expect(trustAnchorDistribution).toContain("distributes the digest")
    expect(trustAnchorDistribution).toContain(
      "Another origin controlled by the same accounts adds nothing"
    )
    expect(trustAnchorDistribution).toContain(
      "A policy you pinned earlier still helps while the way you first authenticated it holds"
    )
  })

  it("keeps the same-origin self-consistency limit", () => {
    expect(sameOriginLimit).toContain("this site agrees with itself")
  })

  it("never says any channel outside the site suffices", () => {
    for (const text of all) {
      expect(text).toMatch(/^[A-Z]/u)
      expect(text).not.toMatch(/any other channel|will do|every email/)
    }
  })
})

describe("securitySummary", () => {
  const anchor = loadAnchor()

  it("takes epoch, digest, roles and artifacts from the validated policy", () => {
    const summary = securitySummary(anchor)
    expect(summary.epoch).toBe(anchor.policy.epoch)
    expect(summary.policySha256).toBe(anchor.sha256)
    expect(summary.policyHref).toBe(
      `/crypto/policy/${String(anchor.policy.epoch)}.json`
    )
    expect(summary.roles.map((role) => role.fingerprint)).toEqual(
      anchor.policy.identities.map((identity) => identity.fingerprint)
    )
    expect(summary.artifacts.map((artifact) => artifact.path)).toEqual(
      anchor.policy.artifacts.map((artifact) => artifact.path)
    )
  })

  it("marks the classical signature as embedded and the others as detached", () => {
    for (const artifact of securitySummary(anchor).artifacts) {
      expect(
        artifact.signatures.map(({ role, form }) => `${role}:${form}`)
      ).toEqual([
        "classical:clearsignature",
        "composite:detached",
        "hash-based:detached",
      ])
    }
  })

  it("refuses a legacy policy", () => {
    expect(() => securitySummary(loadRoot())).toThrow(/legacy/)
  })

  it("refuses an algorithm it has no name for instead of guessing", () => {
    const policy = {
      ...anchor.policy,
      identities: anchor.policy.identities.map((identity) =>
        identity.role === "hash-based"
          ? { ...identity, algorithm: 99 }
          : identity
      ),
    }
    expect(() => securitySummary({ ...anchor, policy })).toThrow(/algorithm 99/)
  })

  it("refuses an artifact signer the policy does not define", () => {
    const policy = {
      ...anchor.policy,
      identities: anchor.policy.identities.filter(
        (identity) => identity.role !== "composite"
      ),
    }
    expect(() => securitySummary({ ...anchor, policy })).toThrow(
      /does not define/
    )
  })
})
