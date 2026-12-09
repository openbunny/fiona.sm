import { fail } from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { binaryFromPublicKey } from "@/lib/openpgp-armor"
import { buildManifestText } from "@/lib/manifest/manifest-text"
import {
  planClassicalRotation,
  type RotationRequest,
} from "@/lib/pqc/classical-rotation"
import { buildSecurityTxt } from "@/lib/publish/security-txt"
import { wkdKeyHref } from "@/lib/publish/wkd"
import { buildCanaryPlaintext } from "@/lib/renew/canary-text"

import {
  classicalProfileProblem,
  legacyMailSubkey,
} from "@/lib/pqc/classical-profile"
import { evaluate } from "@/lib/pqc/evaluate"
import { weakenings } from "@/lib/pqc/policy-transition"
import {
  type CertificateFacts,
  type Checker,
  VerifierUnavailableError,
} from "@/lib/pqc/verifier-types"
import {
  type ClassicalProfile,
  parsePolicy,
  serializePolicy,
  sha256Hex,
} from "@/lib/pqc/policy"

const primary = "1".repeat(40)
const signer = "2".repeat(40)
const expires = "2027-12-01T00:00:00Z"
const profile: ClassicalProfile = {
  curve: "nist-p521",
  keyVersion: 4,
  signingKeys: [signer],
}
const primaryFacts = {
  fingerprint: primary,
  primary: true,
  signing: false,
  certification: true,
  encryption: false,
  version: 4,
  algorithmId: 19,
  curveOid: "2B81040023",
  bindingHash: 10,
  backSignatureHashes: [],
  alive: true,
  revocation: "none",
  expires,
}
const signerFacts = {
  ...primaryFacts,
  fingerprint: signer,
  primary: false,
  signing: true,
  certification: false,
  backSignatureHashes: [10],
}
const certificate: CertificateFacts = {
  fingerprint: primary,
  version: 4,
  packetKeyCount: 2,
  unknownComponentCount: 0,
  uidBindingHashes: [10],
  keys: [primaryFacts, signerFacts],
}
const curves = ["nist-p521", "nist-p384"] as const

function onCurve(
  facts: CertificateFacts,
  curve: ClassicalProfile["curve"]
): CertificateFacts {
  const curveOid = curve === "nist-p521" ? "2B81040023" : "2B81040022"
  return { ...facts, keys: facts.keys.map((key) => ({ ...key, curveOid })) }
}

describe("classical rotation certificate admission", () => {
  it("admits a certification primary and its explicitly authorized signer", () => {
    expect(
      classicalProfileProblem(certificate, profile, expires)
    ).toBeUndefined()
  })

  it.each([
    { curveOid: "2B81040022" },
    { version: 6 },
    { algorithmId: 22 },
    { alive: false },
    { revocation: "revoked" },
    { revocation: "possible" },
    { expires: "2027-11-30T00:00:00Z" },
    { signing: false },
    { certification: true },
    { encryption: true },
    { bindingHash: 9 },
    { backSignatureHashes: [] },
    { backSignatureHashes: [9] },
    { fingerprint: "3".repeat(40) },
  ])("rejects a signing subkey with %j", (change) => {
    expect(
      classicalProfileProblem(
        { ...certificate, keys: [primaryFacts, { ...signerFacts, ...change }] },
        profile,
        expires
      )
    ).toBeDefined()
  })

  it.each([
    { keys: [{ ...primaryFacts, signing: true }, signerFacts] },
    { keys: [{ ...primaryFacts, bindingHash: 8 }, signerFacts] },
    { uidBindingHashes: [8] },
    { packetKeyCount: 3 },
    { unknownComponentCount: 1 },
    {
      keys: [
        primaryFacts,
        signerFacts,
        { ...signerFacts, fingerprint: "4".repeat(40) },
      ],
      packetKeyCount: 3,
    },
  ])("rejects an invalid or unexpected certificate component", (change) => {
    expect(
      classicalProfileProblem({ ...certificate, ...change }, profile, expires)
    ).toBeDefined()
  })

  it.each(curves)(
    "requires sha-512 on every binding of a %s certificate",
    (curve) => {
      const facts = onCurve(certificate, curve)
      const [primaryKey, signingKey] = facts.keys
      if (!primaryKey || !signingKey) throw new Error("fixture lacks keys")
      const curveProfile = { ...profile, curve }
      expect(
        classicalProfileProblem(facts, curveProfile, expires)
      ).toBeUndefined()
      for (const hash of [8, 9, 11]) {
        for (const [binding, change] of [
          ["a user id binding", { uidBindingHashes: [hash] }],
          [
            `the binding of key ${primary}`,
            { keys: [{ ...primaryKey, bindingHash: hash }, signingKey] },
          ],
          [
            `the cross-certification of key ${signer}`,
            {
              keys: [
                primaryKey,
                { ...signingKey, backSignatureHashes: [hash] },
              ],
            },
          ],
        ] as const) {
          expect(
            classicalProfileProblem(
              { ...facts, ...change },
              curveProfile,
              expires
            )
          ).toBe(
            `${binding} uses hash algorithm ${String(hash)} where the policy requires SHA-512 (hash algorithm 10)`
          )
        }
      }
    }
  )
})

const predecessor = parsePolicy(readFileSync("lib/pqc/anchor/1.json"))
const archived = predecessor.policy.identities.map((identity) => ({
  identity,
  bytes: readFileSync(join("public", identity.certificate)),
}))
const outgoing =
  archived.find(({ identity }) => identity.role === "classical") ??
  fail("epoch 1 lacks its classical certificate")

const encoding = new TextEncoder()
const decoding = new TextDecoder()
const uid = "fiona <mail@fiona.sm>"
const issued = "2026-12-05T00:00:00Z"
const mailKey = {
  fingerprint: "3".repeat(40),
  algorithmId: 18,
  curveOid: "2B060104019755010501",
  primary: false,
  signing: false,
  certification: false,
  encryption: true,
  bindingHash: 10,
  backSignatureHashes: [],
  revocation: "none",
  alive: true,
} as const
const mailFacts: CertificateFacts = {
  fingerprint: outgoing.identity.fingerprint,
  version: 4,
  userIds: [uid],
  uidBindingHashes: [10],
  keys: [
    {
      ...primaryFacts,
      fingerprint: outgoing.identity.fingerprint,
      signing: true,
      algorithmId: 22,
    },
    mailKey,
  ],
}

function fixture(curve: ClassicalProfile["curve"] = profile.curve) {
  const incoming = encoding.encode("disposable incoming certificate")
  const files = new Map<string, Uint8Array>(
    archived.map(({ identity, bytes }) => [identity.certificate, bytes])
  )
  files.set("/fiona.asc", outgoing.bytes)
  const facts = new Map<string, CertificateFacts>(
    archived.map(({ identity, bytes }) => [
      sha256Hex(bytes),
      identity.role === "classical"
        ? mailFacts
        : {
            fingerprint: identity.fingerprint,
            version: 6,
            keys: [
              {
                ...primaryFacts,
                algorithmId: identity.algorithm,
                fingerprint: identity.fingerprint,
                signing: true,
              },
            ],
          },
    ])
  )
  facts.set(sha256Hex(incoming), {
    ...onCurve(certificate, curve),
    userIds: [uid],
  })
  const inspect: Checker["inspectCertificate"] = (_role, bytes) => {
    const found = facts.get(sha256Hex(bytes))
    return found
      ? Promise.resolve(found)
      : Promise.reject(new Error("unknown fixture certificate"))
  }
  const verified = (fingerprint: string) => ({
    kind: "valid" as const,
    signers: [fingerprint],
    signingFingerprint: signer,
    hashAlgorithm: 10,
    createdAt: issued,
  })
  const checker: Checker = {
    inspectCertificate: inspect,
    async verifyDetached(role, bytes, data, signature) {
      if (!Buffer.from(data).equals(signature))
        return { kind: "invalid", detail: "different fixture bytes" }
      const id = await inspect(role, bytes)
      return verified(id.fingerprint)
    },
    verifyClearsigned(_bytes, data) {
      return Promise.resolve(
        decoding.decode(data).startsWith("wrapped\n")
          ? verified(primary)
          : { kind: "invalid", detail: "missing fixture wrapper" }
      )
    },
    clearsignedText(data) {
      return Promise.resolve(decoding.decode(data).slice("wrapped\n".length))
    },
  }
  const reader = { read: (path: string) => Promise.resolve(files.get(path)) }
  const request: RotationRequest = {
    anchor: predecessor,
    reader,
    checker,
    classicalCertificate: incoming,
    curve,
    signingKeys: [signer],
    issued,
    expires,
  }
  const mail = outgoing.identity
  const texts = new Map([
    [
      "/canary.asc",
      buildCanaryPlaintext({
        name: "fiona",
        email: "mail@fiona.sm",
        signedAt: issued,
        renewBy: "2027-01-03",
        moneroBlockHeight: 1,
        moneroBlockHash: "f".repeat(64),
      }),
    ],
    [
      "/posts.asc",
      buildManifestText({
        fingerprint: primary,
        entries: [{ slug: "test-post", sha256: "8".repeat(64) }],
      }),
    ],
    [
      "/.well-known/security.txt",
      buildSecurityTxt({
        email: "mail@fiona.sm",
        fingerprint: mail.fingerprint,
        siteOrigin: predecessor.policy.origin,
        publicKeyHref: mail.certificate,
        expires: "2027-01-03",
        policyUrl: "https://fiona.sm/security-policy.txt",
      }),
    ],
  ])
  const wrappers = new Map(
    [...texts].map(([path, text]) => [
      path,
      encoding.encode("wrapped\n" + text),
    ])
  )
  for (const path of texts.keys())
    files.set(path, encoding.encode("earlier fixture wrapper"))
  return {
    request,
    checker,
    files,
    facts,
    wrappers,
    candidate: { read: (path: string) => Promise.resolve(wrappers.get(path)) },
  }
}

async function rotated(curve: ClassicalProfile["curve"] = profile.curve) {
  const rotation = fixture(curve)
  const plan = await planClassicalRotation({
    ...rotation.request,
    candidate: rotation.candidate,
  })
  for (const [path, bytes] of plan.files) rotation.files.set(path, bytes)
  for (const step of plan.steps) {
    const bytes = rotation.files.get(step.input)
    if (!bytes) throw new Error("missing fixture signature input")
    rotation.files.set(step.output, bytes)
  }
  rotation.files.set(
    wkdKeyHref("mail@fiona.sm"),
    await binaryFromPublicKey(decoding.decode(outgoing.bytes))
  )
  const check = (checker = rotation.checker, anchor = predecessor) =>
    evaluate({
      anchor,
      reader: rotation.request.reader,
      checker,
      now: new Date(issued),
    })
  return { ...rotation, plan, check }
}

describe("routine classical rotation", () => {
  beforeEach(() =>
    vi.useFakeTimers({ toFake: ["Date"] }).setSystemTime(new Date(issued))
  )
  afterEach(() => vi.useRealTimers())

  it("authenticates the successor from epoch 1 and preserves correspondence across subsequent plans", async () => {
    const rotation = await rotated()
    expect((await rotation.check()).status).toBe("authenticated")
    const mail = rotation.plan.policy.policy.correspondence
    expect(mail).toMatchObject({
      fingerprint: mailFacts.fingerprint,
      encryptionKey: mailKey.fingerprint,
      certificate: outgoing.identity.certificate,
    })
    const renewal = await planClassicalRotation({
      ...rotation.request,
      anchor: rotation.plan.policy,
    })
    expect(renewal.policy.policy.correspondence).toEqual(mail)
    expect(renewal.policy.policy.identities).toEqual(
      rotation.plan.policy.policy.identities
    )
  })

  it.each([
    ["primary version", { version: 5 }, /key version/u],
    [
      "signing subkey expiry",
      { keys: [primaryFacts, { ...signerFacts, expires: issued }] },
      /validity/u,
    ],
    [
      "certified mail identity",
      { userIds: ["someone <fixture@invalid>"] },
      /signing identity/u,
    ],
    ["missing user identity", { userIds: undefined }, /signing identity/u],
  ] as const)(
    "rejects an incorrect candidate %s",
    async (_name, change, reason) => {
      const rotation = fixture()
      rotation.facts.set(sha256Hex(rotation.request.classicalCertificate), {
        ...certificate,
        ...change,
      })
      await expect(planClassicalRotation(rotation.request)).rejects.toThrow(
        reason
      )
    }
  )

  it("refuses a signing subkey that was unbound at issuance", async () => {
    const rotation = fixture()
    const checker: Checker = {
      ...rotation.checker,
      inspectCertificate: async (role, bytes, at) =>
        at
          ? { ...certificate, keys: [primaryFacts] }
          : rotation.checker.inspectCertificate(role, bytes),
    }
    await expect(
      planClassicalRotation({ ...rotation.request, checker })
    ).rejects.toThrow(/key count/u)
  })

  it("allows disposable identities only in fixture mode", async () => {
    const rotation = fixture()
    rotation.facts.set(sha256Hex(rotation.request.classicalCertificate), {
      ...certificate,
      userIds: ["TEST-ONLY fixture"],
    })
    await expect(planClassicalRotation(rotation.request)).rejects.toThrow(
      /signing identity/u
    )
    expect(
      (
        await planClassicalRotation({
          ...rotation.request,
          allowTestOnly: true,
        })
      ).policy.policy.version
    ).toBe(2)
  })

  it.each(["absent", "changed"] as const)(
    "rejects an %s predecessor correspondence certificate",
    async (condition) => {
      const rotation = fixture()
      const path = outgoing.identity.certificate
      if (condition === "absent") rotation.files.delete(path)
      else rotation.files.set(path, new Uint8Array([0]))
      await expect(planClassicalRotation(rotation.request)).rejects.toThrow(
        `${path} differs from its pin`
      )
    }
  )

  it("refuses a candidate wrapper naming the old signing primary", async () => {
    const rotation = fixture()
    rotation.wrappers.set(
      "/posts.asc",
      encoding.encode(
        "wrapped\n" +
          buildManifestText({
            fingerprint: mailFacts.fingerprint,
            entries: [{ slug: "test-post", sha256: "8".repeat(64) }],
          })
      )
    )
    await expect(
      planClassicalRotation({
        ...rotation.request,
        candidate: rotation.candidate,
      })
    ).rejects.toThrow(/posts.asc.*declares key/u)
  })

  it.each([
    ["primary key", { primary: true }],
    ["unbound subkey", { alive: false }],
    ["signing usage", { signing: true }],
    ["certification usage", { certification: true }],
    ["wrong algorithm", { algorithmId: 19 }],
    ["wrong curve", { curveOid: primaryFacts.curveOid }],
    ["revocation", { revocation: "revoked" }],
  ] as const)("refuses %s as the retained encryption key", (_name, change) => {
    expect(() =>
      legacyMailSubkey({ ...mailFacts, keys: [{ ...mailKey, ...change }] })
    ).toThrow(/correspondence subkey/u)
  })
  it.each([
    ["future", "2026-12-05T00:05:01Z"],
    ["before issuance", "2026-12-04T23:54:59Z"],
    ["without a time", undefined],
  ] as const)("rejects policy authorization %s", async (_name, time) => {
    const rotation = await rotated()
    const checker: Checker = {
      ...rotation.checker,
      async verifyDetached(...args) {
        const verified = await rotation.checker.verifyDetached(...args)
        return verified.kind === "valid"
          ? { ...verified, createdAt: time }
          : verified
      },
    }
    expect((await rotation.check(checker)).findings).toContainEqual(
      expect.objectContaining({
        code: "NOT_YET_VALID",
        subject: "/crypto/policy/2.json",
      })
    )
  })

  it.each([
    ["nist-p521", "subkey", { signingFingerprint: "a".repeat(40) }],
    ["nist-p521", "sha-256 digest", { hashAlgorithm: 8 }],
    ["nist-p521", "sha-384 digest", { hashAlgorithm: 9 }],
    ["nist-p384", "sha-384 digest", { hashAlgorithm: 9 }],
  ] as const)(
    "rejects a valid %s wrapper with an unauthorized %s",
    async (curve, _name, change) => {
      const rotation = await rotated(curve)
      const checker: Checker = {
        ...rotation.checker,
        async verifyClearsigned(...args) {
          const verified = await rotation.checker.verifyClearsigned(...args)
          return verified.kind === "valid"
            ? { ...verified, ...change }
            : verified
        },
      }
      const result = await rotation.check(checker)
      expect(result.status).toBe("failed")
      expect(result.findings).toContainEqual(
        "hashAlgorithm" in change
          ? {
              code: "UNSUPPORTED_ALGORITHM",
              severity: "error",
              subject: "/posts.asc",
              detail: `the classical signature uses hash algorithm ${String(change.hashAlgorithm)} where the policy requires SHA-512 (hash algorithm 10)`,
            }
          : expect.objectContaining({
              code: "INVALID_SIGNATURE",
              subject: "/posts.asc",
            })
      )
    }
  )

  it.each(curves)(
    "refuses a published %s certificate with a sha-384 subkey binding",
    async (curve) => {
      const rotation = await rotated(curve)
      const classical = rotation.plan.policy.policy.identities.find(
        (identity) => identity.role === "classical"
      )
      if (!classical) throw new Error("fixture rotation lacks a classical key")
      const facts = onCurve(certificate, curve)
      const checker: Checker = {
        ...rotation.checker,
        async inspectCertificate(role, bytes, at) {
          const found = await rotation.checker.inspectCertificate(
            role,
            bytes,
            at
          )
          return found.fingerprint === primary
            ? {
                ...found,
                keys: facts.keys.map((key) =>
                  key.fingerprint === signer ? { ...key, bindingHash: 9 } : key
                ),
              }
            : found
        },
      }
      const result = await rotation.check(checker, rotation.plan.policy)
      expect(result.status).toBe("failed")
      expect(result.findings).toContainEqual({
        code: "UNSUPPORTED_ALGORITHM",
        severity: "error",
        subject: classical.certificate,
        detail: `the binding of key ${signer} uses hash algorithm 9 where the policy requires SHA-512 (hash algorithm 10)`,
      })
    }
  )

  it.each([
    outgoing.identity.certificate,
    "/fiona.asc",
    wkdKeyHref("mail@fiona.sm"),
  ])("refuses substituted bytes at %s in the successor", async (path) => {
    const rotation = await rotated()
    rotation.files.set(path, new Uint8Array([0]))
    const result = await rotation.check(rotation.checker, rotation.plan.policy)
    expect(result.findings).toContainEqual(
      expect.objectContaining({ code: "CERTIFICATE_MISMATCH", subject: path })
    )
    expect(result.nextState).toBeUndefined()
  })
  it("reports unavailable correspondence inspection separately from a mismatched identity", async () => {
    const rotation = await rotated()
    const observed = async (problem: CertificateFacts | Error) => {
      const checker: Checker = {
        ...rotation.checker,
        async inspectCertificate(role, bytes, at) {
          if (Buffer.from(bytes).equals(outgoing.bytes)) {
            if (problem instanceof Error) throw problem
            return problem
          }
          return rotation.checker.inspectCertificate(role, bytes, at)
        },
      }
      return (await rotation.check(checker, rotation.plan.policy)).findings
    }
    expect(
      await observed(new VerifierUnavailableError("inspector unavailable"))
    ).toContainEqual(
      expect.objectContaining({
        code: "VERIFIER_UNAVAILABLE",
        subject: outgoing.identity.certificate,
      })
    )
    expect(
      await observed({ ...mailFacts, fingerprint: signer })
    ).toContainEqual(
      expect.objectContaining({
        code: "CERTIFICATE_MISMATCH",
        subject: outgoing.identity.certificate,
      })
    )
  })

  it.each([
    ["user id binding", { uidBindingHashes: [10, 9] }],
    [
      "mail subkey binding",
      {
        keys: mailFacts.keys.map((key) =>
          key.encryption ? { ...key, bindingHash: 8 } : key
        ),
      },
    ],
    [
      "primary key binding",
      {
        keys: mailFacts.keys.map((key) =>
          key.primary ? { ...key, bindingHash: 9 } : key
        ),
      },
    ],
  ] as const)(
    "refuses a correspondence certificate whose %s is not SHA-512",
    async (_binding, change) => {
      const rotation = await rotated()
      const checker: Checker = {
        ...rotation.checker,
        inspectCertificate: (role, bytes, at) =>
          Buffer.from(bytes).equals(outgoing.bytes)
            ? Promise.resolve({ ...mailFacts, ...change })
            : rotation.checker.inspectCertificate(role, bytes, at),
      }
      const result = await rotation.check(checker, rotation.plan.policy)
      expect(result.findings).toContainEqual(
        expect.objectContaining({
          code: "UNSUPPORTED_ALGORITHM",
          subject: outgoing.identity.certificate,
        })
      )
      expect(result.status).not.toBe("authenticated")
    }
  )

  it("requires a retained correspondence subkey and the same two PQ identities on classical rotation", async () => {
    const rotation = await rotated()
    const policy = rotation.plan.policy.policy
    const mail = policy.correspondence
    if (!mail) throw new Error("fixture rotation lacks correspondence")
    const changed = {
      ...policy,
      correspondence: { ...mail, encryptionKey: signer },
    }
    await expect(
      planClassicalRotation({
        ...rotation.request,
        anchor: parsePolicy(encoding.encode(serializePolicy(changed))),
      })
    ).rejects.toThrow(/differs from its predecessor/u)
    const changedPQ = {
      ...policy,
      identities: policy.identities.map((id) =>
        id.role === "composite"
          ? { ...id, certificateSha256: "f".repeat(64) }
          : id
      ),
    }
    expect(weakenings(predecessor.policy, changedPQ)).toContain(
      "classical rotation must retain both PQ identities and certificates"
    )
    expect(weakenings(policy, predecessor.policy)).toContain(
      "policy version downgrade"
    )
    const changedCurve = {
      ...policy,
      identities: policy.identities.map((id) =>
        id.classicalProfile
          ? {
              ...id,
              classicalProfile: {
                ...id.classicalProfile,
                curve: "nist-p384" as const,
              },
            }
          : id
      ),
    }
    expect(weakenings(policy, changedCurve)).toContain(
      "classical curve downgrade"
    )
  })

  it.each([
    ["primary used as subkey", { signingKeys: [primary] }],
    ["repeated signer", { signingKeys: [signer, signer] }],
    ["short v6 primary", { keyVersion: 6 }],
    ["long v4 subkey", { signingKeys: ["f".repeat(64)] }],
  ] as const)(
    "rejects an inconsistent policy profile: %s",
    async (_name, change) => {
      const plan = await planClassicalRotation(fixture().request)
      const policy = {
        ...plan.policy.policy,
        identities: plan.policy.policy.identities.map((id) =>
          id.classicalProfile
            ? {
                ...id,
                classicalProfile: {
                  ...id.classicalProfile,
                  ...change,
                  signingKeys: [
                    ...("signingKeys" in change
                      ? change.signingKeys
                      : id.classicalProfile.signingKeys),
                  ],
                },
              }
            : id
        ),
      }
      expect(() =>
        parsePolicy(encoding.encode(serializePolicy(policy)))
      ).toThrow(/invalid classical profile/u)
    }
  )

  it("rejects a detached classical wrapper or mutable correspondence path in a version 2 policy", async () => {
    const { policy: parsed } = await planClassicalRotation(fixture().request)
    const { correspondence, ...policy } = parsed.policy
    if (!correspondence)
      throw new Error("fixture rotation lacks correspondence")
    const invalidMail = {
      ...policy,
      correspondence: { ...correspondence, certificate: "/fiona.asc" },
    }
    expect(() =>
      parsePolicy(encoding.encode(serializePolicy(invalidMail)))
    ).toThrow(/correspondence certificate path/u)
    const artifacts = policy.artifacts.map((a) => ({
      ...a,
      signatures: {
        ...a.signatures,
        classical: `/crypto/signatures${a.path}.${primary}.sig`,
      },
    }))
    expect(() =>
      parsePolicy(
        encoding.encode(serializePolicy({ ...parsed.policy, artifacts }))
      )
    ).toThrow(/clearsignature/u)
  })
})
