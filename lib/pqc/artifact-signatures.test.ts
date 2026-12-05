import { describe, expect, it } from "vitest"

import { loadAnchor, loadRoot } from "@/lib/pqc/anchor"
import {
  postQuantumSigners,
  postQuantumVerifySteps,
} from "@/lib/pqc/artifact-signatures"
import type { TrustPolicy } from "@/lib/pqc/policy"

const origin = "https://fiona.sm"
const classical = "4820FA938BA2573DE08E4FAD45B4B5460D72A034"

const dual = {
  ...loadRoot().policy,
  epoch: 1,
  phase: "dual",
  identities: [
    loadRoot().policy.identities[0],
    {
      role: "composite",
      fingerprint: "b".repeat(64),
      algorithm: 31,
      certificate: `/crypto/keys/${"b".repeat(64)}/${"1".repeat(64)}.asc`,
      certificateSha256: "1".repeat(64),
    },
    {
      role: "hash-based",
      fingerprint: "c".repeat(64),
      algorithm: 34,
      certificate: `/crypto/keys/${"c".repeat(64)}/${"2".repeat(64)}.asc`,
      certificateSha256: "2".repeat(64),
    },
  ],
  artifacts: [
    {
      path: "/posts.asc",
      signers: ["classical", "composite", "hash-based"],
      signatures: {
        composite: `/crypto/signatures/posts.asc.${"b".repeat(64)}.sig`,
        "hash-based": `/crypto/signatures/posts.asc.${"c".repeat(64)}.sig`,
      },
    },
  ],
} as TrustPolicy

describe("postQuantumSigners", () => {
  it("lists no post-quantum signer under the legacy root", () => {
    expect(postQuantumSigners(loadRoot().policy, "/posts.asc")).toEqual([])
  })

  it("lists each post-quantum signer with the paths and pin the policy names", () => {
    expect(postQuantumSigners(dual, "/posts.asc")).toEqual([
      {
        role: "composite",
        algorithm: "ml-dsa-87+ed448",
        fingerprint: "b".repeat(64),
        certificate: `/crypto/keys/${"b".repeat(64)}/${"1".repeat(64)}.asc`,
        certificateSha256: "1".repeat(64),
        signature: `/crypto/signatures/posts.asc.${"b".repeat(64)}.sig`,
      },
      {
        role: "hash-based",
        algorithm: "slh-dsa-shake-256s",
        fingerprint: "c".repeat(64),
        certificate: `/crypto/keys/${"c".repeat(64)}/${"2".repeat(64)}.asc`,
        certificateSha256: "2".repeat(64),
        signature: `/crypto/signatures/posts.asc.${"c".repeat(64)}.sig`,
      },
    ])
  })

  it("refuses an artifact the policy does not list", () => {
    expect(() => postQuantumSigners(dual, "/canary.asc")).toThrow(
      "lists no artifact /canary.asc"
    )
  })

  it("reads the pinned policy without error", () => {
    const { policy } = loadAnchor()
    const signers = postQuantumSigners(policy, "/posts.asc")
    expect(signers.length).toBe(policy.phase === "legacy" ? 0 : 2)
  })
})

describe("postQuantumVerifySteps", () => {
  const steps = postQuantumVerifySteps(
    origin,
    classical,
    "/posts.asc",
    postQuantumSigners(dual, "/posts.asc")
  )

  it("fetches, pins and verifies each signature with both implementations", () => {
    expect(steps.map((step) => step.command)).toEqual([
      `curl -fsS -o composite.sig ${origin}/crypto/signatures/posts.asc.${"b".repeat(64)}.sig`,
      `curl -fsS -o composite.asc ${origin}/crypto/keys/${"b".repeat(64)}/${"1".repeat(64)}.asc`,
      `echo "${"1".repeat(64)}  composite.asc" | shasum -a 256 -c`,
      "sqop verify composite.sig composite.asc < posts.asc",
      "rsopv verify composite.sig composite.asc < posts.asc",
      `curl -fsS -o hash-based.sig ${origin}/crypto/signatures/posts.asc.${"c".repeat(64)}.sig`,
      `curl -fsS -o hash-based.asc ${origin}/crypto/keys/${"c".repeat(64)}/${"2".repeat(64)}.asc`,
      `echo "${"2".repeat(64)}  hash-based.asc" | shasum -a 256 -c`,
      "sqop verify hash-based.sig hash-based.asc < posts.asc",
      "rsopv verify hash-based.sig hash-based.asc < posts.asc",
    ])
  })

  it("names the expected fingerprint and binary mode for each verifier", () => {
    for (const fingerprint of ["b".repeat(64), "c".repeat(64)]) {
      const verifying = steps.filter((step) =>
        step.comment.includes(fingerprint)
      )
      expect(verifying).toHaveLength(1)
      expect(verifying[0]?.comment).toContain("mode:binary")
    }
  })

  it("refuses a non-https origin", () => {
    expect(() =>
      postQuantumVerifySteps("http://fiona.sm", classical, "/posts.asc", [])
    ).toThrow("Invalid origin")
  })
})
