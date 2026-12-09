import {
  chmodSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { loadAnchor } from "@/lib/pqc/anchor"
import * as checker from "@/lib/pqc/checker"
import * as rotation from "@/lib/pqc/classical-rotation"
import {
  certificatePath,
  parsePolicy,
  serializePolicy,
  sha256Hex,
  type TrustPolicy,
} from "@/lib/pqc/policy"
import type { CertificateFacts } from "@/lib/pqc/verifier-types"
import {
  assertSignedBySelection,
  hasSigningSelection,
  loadSigningContext,
} from "./signing-profile"

const primary = "a".repeat(40)
const signer = "b".repeat(40)
const armor = "fixture certificate"
const hash = sha256Hex(Buffer.from(armor))
const path = certificatePath(primary, hash)
const profile = {
  curve: "nist-p521",
  keyVersion: 4,
  signingKeys: [signer],
} as const
const predecessor = parsePolicy(readFileSync("lib/pqc/anchor/1.json"))
const old = predecessor.policy.identities.find(
  ({ role }) => role === "classical"
)
if (!old?.certificateSha256)
  throw new Error("Missing classical certificate in epoch 1")
const successor: TrustPolicy = {
  ...predecessor.policy,
  version: 2,
  epoch: 2,
  predecessor: { epoch: 1, sha256: predecessor.sha256 },
  issued: "2026-12-05T00:00:00Z",
  expires: "2027-12-05T00:00:00Z",
  correspondence: {
    fingerprint: old.fingerprint,
    encryptionKey: "c".repeat(40),
    algorithm: 18,
    certificate: old.certificate,
    certificateSha256: old.certificateSha256,
  },
  identities: predecessor.policy.identities.map((identity) =>
    identity.role === "classical"
      ? {
          ...identity,
          algorithm: 19,
          certificate: path,
          certificateSha256: hash,
          fingerprint: primary,
          classicalProfile: { ...profile, signingKeys: [signer] },
        }
      : identity
  ),
}
const facts: CertificateFacts = {
  fingerprint: primary,
  version: 4,
  packetKeyCount: 2,
  unknownComponentCount: 0,
  uidBindingHashes: [10],
  keys: [primary, signer].map((fingerprint) => ({
    fingerprint,
    primary: fingerprint === primary,
    signing: fingerprint === signer,
    certification: fingerprint === primary,
    encryption: false,
    version: 4,
    algorithmId: 19,
    curveOid: "2B81040023",
    bindingHash: 10,
    backSignatureHashes: fingerprint === signer ? [10] : [],
    alive: true,
    revocation: "none",
    expires: null,
  })),
}

const activeFacts: CertificateFacts = {
  fingerprint: old.fingerprint,
  version: 4,
  uidBindingHashes: [10],
  keys: [old.fingerprint, "d".repeat(40)].map((fingerprint) => ({
    fingerprint,
    primary: fingerprint === old.fingerprint,
    signing: true,
    certification: fingerprint === old.fingerprint,
    encryption: false,
    algorithmId: 22,
    bindingHash: 10,
    backSignatureHashes: fingerprint === old.fingerprint ? [] : [10],
  })),
}

let parent: string
let source: string
let candidate: string

function writeCandidate(policy = successor) {
  const bytes = Buffer.from(serializePolicy(policy))
  const candidatePolicy = join(candidate, "proposal.json")
  writeFileSync(candidatePolicy, bytes)
  return {
    candidateRoot: candidate,
    candidatePolicy,
    candidateSha256: sha256Hex(bytes),
    signingSubkey: signer,
  }
}

function inspect(result = facts) {
  const backend = checker.sopChecker()
  return vi.spyOn(checker, "sopChecker").mockReturnValue({
    ...backend,
    inspectCertificate: vi.fn().mockResolvedValue(result),
  })
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date("2026-12-05T12:00:00Z"))
  parent = realpathSync(mkdtempSync(join(tmpdir(), "signing-profile-")))
  source = join(parent, "source")
  candidate = join(parent, "candidate")
  for (const root of [source, candidate]) {
    mkdirSync(root, { mode: 0o700 })
    cpSync("lib/pqc/anchor", join(root, "lib/pqc/anchor"), { recursive: true })
    writeFileSync(
      join(root, "lib/pqc/anchor/pin.json"),
      JSON.stringify({ epoch: 1, sha256: predecessor.sha256 })
    )
    const active = join(root, "public", old.certificate)
    mkdirSync(dirname(active), { recursive: true })
    cpSync(join("public", old.certificate), active)
  }
  const certificate = join(candidate, "public", path)
  mkdirSync(dirname(certificate), { recursive: true })
  writeFileSync(certificate, armor)
})

afterEach(() => {
  vi.useRealTimers()
  rmSync(parent, { recursive: true, force: true })
})

describe("the signing context", () => {
  it("uses the active primary and accepts its full fingerprint in lowercase", async () => {
    inspect(activeFacts)
    const pinned = await loadSigningContext(source, {
      signingSubkey: old.fingerprint,
    })
    expect(pinned).toMatchObject({
      root: source,
      selected: old.fingerprint.toUpperCase(),
      primary: old.fingerprint.toUpperCase(),
      certificate: undefined,
    })
    await expect(
      loadSigningContext(source, { signingSubkey: signer })
    ).rejects.toThrow("primary signing key")
  })

  it.each([
    ["user id binding", { uidBindingHashes: [10, 8] }],
    [
      "subkey binding",
      {
        keys: activeFacts.keys.map((key) =>
          key.primary ? key : { ...key, bindingHash: 9 }
        ),
      },
    ],
    [
      "cross-certification",
      {
        keys: activeFacts.keys.map((key) =>
          key.primary ? key : { ...key, backSignatureHashes: [9] }
        ),
      },
    ],
  ] as const)(
    "refuses an active certificate without a profile whose %s is not SHA-512",
    async (_binding, change) => {
      inspect({ ...activeFacts, ...change })
      await expect(loadSigningContext(source, {})).rejects.toThrow(
        /requires SHA-512/u
      )
    }
  )

  it("refuses an active certificate without a profile that differs from its pin", async () => {
    inspect(activeFacts)
    writeFileSync(join(source, "public", old.certificate), "changed")
    await expect(loadSigningContext(source, {})).rejects.toThrow(
      "differs from its pin"
    )
  })

  it.each(["candidateRoot", "candidatePolicy", "candidateSha256"] as const)(
    "requires %s when selecting a candidate",
    async (key) => {
      await expect(
        loadSigningContext(source, { ...writeCandidate(), [key]: undefined })
      ).rejects.toThrow("candidate preparation needs")
    }
  )

  it("requires a separate private directory outside the checkout", async () => {
    const options = writeCandidate()
    const child = join(source, "child")
    mkdirSync(child, { mode: 0o700 })
    for (const root of [source, child, parent, options.candidatePolicy]) {
      await expect(
        loadSigningContext(source, { ...options, candidateRoot: root })
      ).rejects.toThrow("separate owner-only private")
    }
    chmodSync(candidate, 0o750)
    await expect(loadSigningContext(source, options)).rejects.toThrow(
      "separate owner-only private"
    )
  })

  it("rejects a missing or changed policy before certificate inspection", async () => {
    const options = writeCandidate()
    writeFileSync(options.candidatePolicy, "changed")
    await expect(loadSigningContext(source, options)).rejects.toThrow(
      "reviewed sha-256"
    )
    rmSync(options.candidatePolicy)
    await expect(loadSigningContext(source, options)).rejects.toThrow(
      "reviewed sha-256"
    )
  })

  it("requires the candidate to name the current anchor in both trees", async () => {
    const options = writeCandidate()
    const previous = loadAnchor(join(source, "lib/pqc/anchor"))
    writeFileSync(
      join(candidate, "lib/pqc/anchor/pin.json"),
      JSON.stringify(previous.policy.predecessor)
    )
    await expect(loadSigningContext(source, options)).rejects.toThrow(
      "immediate successor"
    )
  })

  it.each([
    predecessor.policy,
    { ...successor, predecessor: { epoch: 1, sha256: "f".repeat(64) } },
    {
      ...successor,
      epoch: 3,
      predecessor: { epoch: 2, sha256: predecessor.sha256 },
    },
  ])("requires an immediate version-two successor", async (policy) => {
    await expect(
      loadSigningContext(source, writeCandidate(policy))
    ).rejects.toThrow("immediate successor")
  })

  it("requires the reviewed document-signing subkey rather than the primary or an undeclared fingerprint", async () => {
    const options = writeCandidate()
    for (const key of [undefined, primary, "c".repeat(40)]) {
      await expect(
        loadSigningContext(source, { ...options, signingSubkey: key })
      ).rejects.toThrow("explicitly authorized")
    }
  })

  it("rejects a v6 card selection before trying to shorten a fingerprint", async () => {
    const key = "b".repeat(64),
      owner = "a".repeat(64)
    const policy = {
      ...successor,
      identities: successor.identities.map((i) =>
        i.classicalProfile
          ? {
              ...i,
              fingerprint: owner,
              certificate: certificatePath(owner, hash),
              classicalProfile: {
                ...i.classicalProfile,
                keyVersion: 6 as const,
                signingKeys: [key],
              },
            }
          : i
      ),
    }
    await expect(
      loadSigningContext(source, {
        ...writeCandidate(policy),
        signingSubkey: key,
      })
    ).rejects.toThrow("full v4 fingerprint")
  })

  it("reads only the pinned candidate certificate", async () => {
    const options = writeCandidate()
    const file = join(candidate, "public", path)
    writeFileSync(file, "changed")
    await expect(loadSigningContext(source, options)).rejects.toThrow(
      "differs from its pin"
    )
    rmSync(file)
    await expect(loadSigningContext(source, options)).rejects.toThrow(
      "differs from its pin"
    )
  })

  it("checks inspector facts and the primary against the candidate", async () => {
    const options = writeCandidate()
    inspect({ ...facts, packetKeyCount: 1 })
    await expect(loadSigningContext(source, options)).rejects.toThrow(
      "bound key count"
    )
    vi.restoreAllMocks()
    const other = "d".repeat(40)
    inspect({
      ...facts,
      fingerprint: other,
      keys: facts.keys.map((k) =>
        k.primary ? { ...k, fingerprint: other } : k
      ),
    })
    await expect(loadSigningContext(source, options)).rejects.toThrow(
      "primary fingerprint mismatch"
    )
  })

  it.each(["2026-12-04T23:59:59Z", "2027-12-05T00:00:00Z"])(
    "rejects the proposed policy at %s",
    async (time) => {
      vi.setSystemTime(new Date(time))
      inspect()
      await expect(
        loadSigningContext(source, writeCandidate())
      ).rejects.toThrow("validity interval")
    }
  )

  it("uses the active v2 certificate and approved subkey without a candidate", async () => {
    const { candidatePolicy, candidateSha256 } = writeCandidate()
    cpSync(join(candidate, "public"), join(source, "public"), {
      recursive: true,
    })
    const anchors = join(source, "lib/pqc/anchor")
    cpSync(candidatePolicy, join(anchors, "2.json"))
    writeFileSync(
      join(anchors, "pin.json"),
      JSON.stringify({ epoch: 2, sha256: candidateSha256 })
    )
    inspect()
    await expect(
      loadSigningContext(source, { signingSubkey: signer })
    ).resolves.toMatchObject({
      root: source,
      selected: signer.toUpperCase(),
      certificate: armor,
      pinned: { sha256: candidateSha256 },
    })
  })

  it("accepts only the independently reproduced rotation", async () => {
    const options = writeCandidate()
    const parsed = parsePolicy(Buffer.from(serializePolicy(successor)))
    inspect()
    const reproduce = vi.spyOn(rotation, "planClassicalRotation")
    const plan = {
      policy: parsed,
      files: new Map(),
      previousFiles: new Map(),
      steps: [],
    }
    reproduce
      .mockResolvedValueOnce({ ...plan, policy: predecessor })
      .mockResolvedValueOnce(plan)
    await expect(loadSigningContext(source, options)).rejects.toThrow(
      "authorized routine rotation"
    )
    await expect(loadSigningContext(source, options)).resolves.toMatchObject({
      root: candidate,
      primary: primary.toUpperCase(),
      selected: signer.toUpperCase(),
      certificate: armor,
      pinned: { sha256: parsed.sha256 },
    })
    expect(reproduce).toHaveBeenLastCalledWith(
      expect.objectContaining({
        anchor: predecessor,
        curve: "nist-p521",
        signingKeys: [signer],
        classicalCertificate: new Uint8Array(Buffer.from(armor)),
      })
    )
  })
})

describe("hasSigningSelection", () => {
  it("is false when no selection option is given", () => {
    expect(hasSigningSelection({})).toBe(false)
  })

  it.each([
    { candidateRoot: "/candidate" },
    { candidatePolicy: "policy.json" },
    { candidateSha256: hash },
    { signingSubkey: signer },
  ])("is true for %j alone", (options) => {
    expect(hasSigningSelection(options)).toBe(true)
  })
})

describe("assertSignedBySelection", () => {
  const verified = {
    primaryFingerprint: primary,
    signerFingerprint: signer,
    hashAlgorithm: 10,
  }
  const expected = {
    primary: primary.toUpperCase(),
    signer: signer.toUpperCase(),
  }

  it("accepts the selected primary and signer over sha-512 in either case", () => {
    expect(() => assertSignedBySelection(verified, expected)).not.toThrow()
  })

  it.each([
    ["another primary", { primaryFingerprint: "c".repeat(40) }],
    ["another signer", { signerFingerprint: primary }],
    ["sha-256", { hashAlgorithm: 8 }],
    ["sha-384", { hashAlgorithm: 9 }],
  ])("rejects %s", (_label, change) => {
    expect(() =>
      assertSignedBySelection({ ...verified, ...change }, expected)
    ).toThrow("verified signer or digest differs from the selected signing key")
  })
})
