import { describe, expect, it } from "vitest"

import { requiresPublishedClassicalCertificate } from "@/lib/pqc/evaluate"
import { weakenings } from "@/lib/pqc/policy-transition"
import {
  type TrustPolicy,
  artifactSignaturePath,
  certificatePath,
} from "@/lib/pqc/policy"

const classical = "a".repeat(64)
const composite = "b".repeat(64)
const hashBased = "c".repeat(64)
const subkey = "d".repeat(64)

const current: TrustPolicy = {
  type: "fiona.sm/crypto-policy",
  version: 2,
  origin: "https://fiona.sm",
  epoch: 2,
  phase: "dual",
  predecessor: { epoch: 1, sha256: "0".repeat(64) },
  issued: "2026-12-04T00:00:00Z",
  expires: "2027-06-01T00:00:00Z",
  identities: [
    {
      role: "classical",
      fingerprint: classical,
      algorithm: 19,
      classicalProfile: {
        curve: "nist-p521",
        keyVersion: 6,
        signingKeys: [subkey],
      },
      certificate: certificatePath(classical, "1".repeat(64)),
      certificateSha256: "1".repeat(64),
    },
    {
      role: "composite",
      fingerprint: composite,
      algorithm: 31,
      certificate: certificatePath(composite, "2".repeat(64)),
      certificateSha256: "2".repeat(64),
    },
    {
      role: "hash-based",
      fingerprint: hashBased,
      algorithm: 34,
      certificate: certificatePath(hashBased, "3".repeat(64)),
      certificateSha256: "3".repeat(64),
    },
  ],
  artifacts: [
    {
      path: "/canary.asc",
      signers: ["classical", "composite", "hash-based"],
      signatures: {
        composite: artifactSignaturePath("/canary.asc", composite),
        "hash-based": artifactSignaturePath("/canary.asc", hashBased),
      },
    },
  ],
  policySigners: ["classical", "composite", "hash-based"],
}

function successor(change: Partial<TrustPolicy>): TrustPolicy {
  return {
    ...current,
    epoch: current.epoch + 1,
    predecessor: { epoch: current.epoch, sha256: "4".repeat(64) },
    issued: "2026-12-06T00:00:00Z",
    ...change,
  }
}

describe("weakenings", () => {
  it("accepts a faithful successor", () => {
    expect(weakenings(current, successor({}))).toEqual([])
  })

  it("rejects a successor issued before its predecessor", () => {
    expect(
      weakenings(current, successor({ issued: "2026-12-03T00:00:00Z" }))
    ).toEqual(["policy issue time moves backwards"])
  })

  it("rejects a classical curve downgrade", () => {
    expect(
      weakenings(
        current,
        successor({
          identities: current.identities.map((identity) =>
            identity.role === "classical"
              ? {
                  ...identity,
                  classicalProfile: {
                    curve: "nist-p384",
                    keyVersion: 6,
                    signingKeys: [subkey],
                  },
                }
              : identity
          ),
        })
      )
    ).toEqual(["classical curve downgrade"])
  })
})

describe("requiresPublishedClassicalCertificate", () => {
  it("requires the published certificate for any version-2 policy", () => {
    expect(
      requiresPublishedClassicalCertificate({
        ...current,
        identities: current.identities.map((identity) => ({
          ...identity,
          certificateSha256: "9".repeat(64),
        })),
      })
    ).toBe(true)
  })

  it("requires it for a version-1 policy whose classical identity is pinned", () => {
    expect(
      requiresPublishedClassicalCertificate({
        ...current,
        version: 1,
        phase: "dual",
        identities: current.identities.map((identity) => ({
          ...identity,
          certificateSha256: "9".repeat(64),
        })),
      })
    ).toBe(true)
  })

  it("does not require it for a version-1 policy whose pin is absent", () => {
    expect(
      requiresPublishedClassicalCertificate({
        ...current,
        version: 1,
        phase: "legacy",
        identities: current.identities.map((identity) => ({
          ...identity,
          certificateSha256: null,
        })),
      })
    ).toBe(false)
  })
})
