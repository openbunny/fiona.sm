import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import {
  type TrustPolicy,
  PolicyFormatError,
  algorithmLabel,
  certificatePath,
  maxPolicyBytes,
  parsePolicy,
  serializePolicy,
  succeeds,
} from "@/lib/pqc/policy"

const encoder = new TextEncoder()
const classical = "a".repeat(40)
const composite = "b".repeat(64)
const hashBased = "c".repeat(64)

const classicalIdentity: TrustPolicy["identities"][number] = {
  role: "classical",
  fingerprint: classical,
  algorithm: 22,
  certificate: "/fiona.asc",
  certificateSha256: null,
}
const compositeIdentity: TrustPolicy["identities"][number] = {
  role: "composite",
  fingerprint: composite,
  algorithm: 31,
  certificate: certificatePath(composite, "1".repeat(64)),
  certificateSha256: "1".repeat(64),
}

const legacy: TrustPolicy = {
  type: "fiona.sm/crypto-policy",
  version: 1,
  origin: "https://fiona.sm",
  epoch: 0,
  phase: "legacy",
  predecessor: null,
  issued: "2026-12-04T00:00:00Z",
  expires: "2027-12-04T00:00:00Z",
  identities: [
    {
      role: "classical",
      fingerprint: classical,
      algorithm: 22,
      certificate: "/fiona.asc",
      certificateSha256: null,
    },
  ],
  artifacts: [{ path: "/canary.asc", signers: ["classical"], signatures: {} }],
  policySigners: ["classical"],
}

const dual: TrustPolicy = {
  ...legacy,
  epoch: 1,
  phase: "dual",
  predecessor: { epoch: 0, sha256: "0".repeat(64) },
  identities: [
    {
      ...classicalIdentity,
      certificate: certificatePath(classical, "3".repeat(64)),
      certificateSha256: "3".repeat(64),
    },
    {
      role: "composite",
      fingerprint: composite,
      algorithm: 31,
      certificate: certificatePath(composite, "1".repeat(64)),
      certificateSha256: "1".repeat(64),
    },
    {
      role: "hash-based",
      fingerprint: hashBased,
      algorithm: 34,
      certificate: certificatePath(hashBased, "2".repeat(64)),
      certificateSha256: "2".repeat(64),
    },
  ],
  artifacts: [
    {
      path: "/canary.asc",
      signers: ["classical", "composite", "hash-based"],
      signatures: {
        composite: `/crypto/signatures/canary.asc.${composite}.sig`,
        "hash-based": `/crypto/signatures/canary.asc.${hashBased}.sig`,
      },
    },
  ],
  policySigners: ["classical", "composite", "hash-based"],
}

function parse(policy: unknown) {
  return parsePolicy(encoder.encode(serializePolicy(policy as TrustPolicy)))
}

function rejects(policy: unknown, message: RegExp) {
  expect(() => parse(policy)).toThrow(message)
}

describe("parsePolicy", () => {
  it("accepts the legacy and dual shapes", () => {
    expect(parse(legacy).policy.phase).toBe("legacy")
    expect(parse(dual).sha256).toMatch(/^[0-9a-f]{64}$/u)
  })

  it.each(
    ["lib/pqc/anchor", "public/crypto/policy"].flatMap((directory) =>
      readdirSync(join(process.cwd(), directory))
        .filter((name) => /^\d+\.json$/u.test(name))
        .map((name) => join(directory, name))
    )
  )("accepts the committed policy %s", (path) => {
    expect(() =>
      parsePolicy(readFileSync(join(process.cwd(), path)))
    ).not.toThrow()
  })

  it("rejects bytes that are not the canonical serialization", () => {
    const pretty = encoder.encode(`${JSON.stringify(legacy, null, 2)}\n`)
    expect(() => parsePolicy(pretty)).toThrow(/canonical/u)
    const duplicated = serializePolicy(legacy).replace(
      '{"artifacts"',
      '{"epoch":7,"artifacts"'
    )
    expect(() => parsePolicy(encoder.encode(duplicated))).toThrow(
      PolicyFormatError
    )
  })

  it("rejects oversized, non-UTF-8 and non-JSON input", () => {
    expect(() => parsePolicy(new Uint8Array(maxPolicyBytes + 1))).toThrow(
      /exceeds/u
    )
    expect(() => parsePolicy(new Uint8Array([0xff, 0xfe]))).toThrow(/UTF-8/u)
    expect(() => parsePolicy(encoder.encode("{"))).toThrow(/not JSON/u)
  })

  it("rejects unknown fields and wrong constants", () => {
    rejects({ ...legacy, extra: true }, /Unrecognized|unrecognized/u)
    rejects({ ...legacy, origin: "https://evil.example" }, /Invalid/u)
    rejects({ ...legacy, version: 3 }, /Invalid/u)
    rejects({ ...legacy, version: 2 }, /correspondence/u)
  })

  it.each([
    [
      "an algorithm outside the role's allow-list",
      {
        ...dual,
        identities: dual.identities.map((i) =>
          i.role === "composite" ? { ...i, algorithm: 34 } : i
        ),
      },
      /not allowed/u,
    ],
    [
      "composite algorithm 30 (ML-DSA-65+Ed25519)",
      {
        ...dual,
        identities: dual.identities.map((i) =>
          i.role === "composite" ? { ...i, algorithm: 30 } : i
        ),
      },
      /algorithm 30 not allowed for composite/u,
    ],
    [
      "hash-based algorithm 32 (SLH-DSA-SHAKE-128s)",
      {
        ...dual,
        identities: dual.identities.map((i) =>
          i.role === "hash-based" ? { ...i, algorithm: 32 } : i
        ),
      },
      /algorithm 32 not allowed for hash-based/u,
    ],
    [
      "a v6 classical identity",
      {
        ...legacy,
        identities: [{ ...classicalIdentity, fingerprint: composite }],
      },
      /wrong key version/u,
    ],
    [
      "a PQ identity without a certificate pin",
      {
        ...dual,
        identities: dual.identities.map((i) =>
          i.role === "hash-based" ? { ...i, certificateSha256: null } : i
        ),
      },
      /pin is missing/u,
    ],
    [
      "a pinned certificate at a path a renewal rewrites",
      {
        ...dual,
        identities: dual.identities.map((i) =>
          i.role === "classical" ? { ...i, certificate: "/fiona.asc" } : i
        ),
      },
      /classical identity certificate path must name its primary fingerprint and digest/u,
    ],
    [
      "a pinned certificate filed under another digest",
      {
        ...dual,
        identities: dual.identities.map((i) =>
          i.role === "composite"
            ? { ...i, certificate: certificatePath(composite, "9".repeat(64)) }
            : i
        ),
      },
      /composite identity certificate path must name/u,
    ],
    [
      "a pinned certificate filed under another fingerprint",
      {
        ...dual,
        identities: dual.identities.map((i) =>
          i.role === "hash-based"
            ? { ...i, certificate: certificatePath(composite, "2".repeat(64)) }
            : i
        ),
      },
      /hash-based identity certificate path must name/u,
    ],
    [
      "a duplicate role",
      { ...dual, identities: [...dual.identities, compositeIdentity] },
      /duplicate identity/u,
    ],
    [
      "a legacy policy with a PQ identity",
      { ...legacy, identities: dual.identities },
      /legacy phase/u,
    ],
    [
      "a dual artifact without the hash-based signer",
      {
        ...dual,
        artifacts: [
          {
            path: "/canary.asc",
            signers: ["classical", "composite"],
            signatures: {
              composite: `/crypto/signatures/canary.asc.${composite}.sig`,
            },
          },
        ],
      },
      /requires hash-based/u,
    ],
    [
      "a signer without a signature path",
      {
        ...dual,
        artifacts: [
          {
            path: "/canary.asc",
            signers: ["classical", "composite", "hash-based"],
            signatures: {
              composite: `/crypto/signatures/canary.asc.${composite}.sig`,
            },
          },
        ],
      },
      /no signature path/u,
    ],
    [
      "a signature path that does not name the signer's fingerprint",
      {
        ...dual,
        artifacts: [
          {
            path: "/canary.asc",
            signers: ["classical", "composite", "hash-based"],
            signatures: {
              composite: "/crypto/signatures/canary.asc.composite.sig",
              "hash-based": `/crypto/signatures/canary.asc.${hashBased}.sig`,
            },
          },
        ],
      },
      /must name its fingerprint/u,
    ],
    [
      "a pq policy that the hardware key no longer co-signs",
      { ...dual, phase: "pq", policySigners: ["composite", "hash-based"] },
      /pq phase requires classical to sign the policy/u,
    ],
    [
      "a signature path for a non-signer",
      {
        ...legacy,
        artifacts: [
          {
            path: "/canary.asc",
            signers: ["classical"],
            signatures: { composite: "/x.sig" },
          },
        ],
      },
      /non-signer/u,
    ],
    [
      "a traversal path",
      {
        ...legacy,
        artifacts: [
          { path: "/../canary.asc", signers: ["classical"], signatures: {} },
        ],
      },
      /normalised/u,
    ],
    [
      "a duplicate artifact",
      { ...legacy, artifacts: [...legacy.artifacts, ...legacy.artifacts] },
      /duplicate artifact/u,
    ],
    [
      "epoch 0 with a predecessor",
      { ...legacy, predecessor: { epoch: 0, sha256: "0".repeat(64) } },
      /only epoch 0/u,
    ],
    [
      "a predecessor that skips an epoch",
      { ...dual, epoch: 3 },
      /previous epoch/u,
    ],
    [
      "validity over 400 days",
      { ...legacy, expires: "2028-12-04T00:00:00Z" },
      /at most 400 days/u,
    ],
    [
      "expiry before issue",
      { ...legacy, expires: "2026-12-03T00:00:00Z" },
      /positive/u,
    ],
    [
      "an unknown policy signer",
      { ...legacy, policySigners: ["composite"] },
      /unknown policy signer/u,
    ],
  ])("rejects %s", (_label, policy, message) => {
    rejects(policy, message)
  })
})

describe("parsePolicy after review", () => {
  it("requires the phase's signers on the policy itself", () => {
    rejects(
      { ...dual, policySigners: ["classical"] },
      /requires composite to sign the policy/u
    )
    rejects(
      {
        ...dual,
        phase: "pq",
        artifacts: [
          {
            path: "/canary.asc",
            signers: ["composite", "hash-based"],
            signatures: {
              composite: `/crypto/signatures/canary.asc.${composite}.sig`,
              "hash-based": `/crypto/signatures/canary.asc.${hashBased}.sig`,
            },
          },
        ],
        policySigners: ["composite"],
      },
      /requires hash-based to sign the policy/u
    )
  })

  it("rejects an instant that does not exist", () => {
    rejects({ ...legacy, issued: "2026-02-30T00:00:00Z" }, /invalid instant/u)
  })

  it("rejects a byte-order mark in front of canonical bytes", () => {
    const canonical = encoder.encode(serializePolicy(legacy))
    const withBom = new Uint8Array([0xef, 0xbb, 0xbf, ...canonical])
    expect(() => parsePolicy(withBom)).toThrow(/canonical/u)
  })
})

describe("algorithmLabel", () => {
  it("returns the registered name in its established case", () => {
    expect(algorithmLabel(31)).toBe("ML-DSA-87+Ed448")
    expect(algorithmLabel(22)).toBe("EdDSALegacy (Ed25519)")
  })

  it("refuses an algorithm it has no name for instead of guessing", () => {
    expect(() => algorithmLabel(99)).toThrow(/algorithm 99/u)
  })
})

describe("succeeds", () => {
  const read = (epoch: number) =>
    parsePolicy(readFileSync(join("lib/pqc/anchor", `${epoch}.json`)))
  const root = read(0)
  const first = read(1)

  it("accepts the policy that names its predecessor's epoch and digest", () => {
    expect(succeeds(first, root)).toBe(true)
  })

  it("refuses the reverse order and a predecessor with other bytes", () => {
    expect(succeeds(root, first)).toBe(false)
    expect(succeeds(first, { ...root, sha256: "0".repeat(64) })).toBe(false)
  })
})
