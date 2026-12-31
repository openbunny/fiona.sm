import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"

import { afterEach, describe, expect, it, vi } from "vitest"

import type { BlogPost } from "@/lib/blog/posts"
import type * as blogPosts from "@/lib/blog/posts"
import {
  articleProofHref,
  articleProofSignatureHref,
  articleProofStatement,
} from "@/lib/manifest/article-proof"
import { buildManifestText } from "@/lib/manifest/manifest-text"
import { planActivation } from "@/lib/pqc/ceremony"
import { type Evaluation, evaluate } from "@/lib/pqc/evaluate"
import { runGate } from "@/lib/pqc/gate"
import {
  type IdentityRole,
  type ParsedPolicy,
  type TrustPolicy,
  artifactSignaturePath,
  parsePolicy,
  policyPath,
  policySignaturePath,
  serializePolicy,
  sha256Hex,
} from "@/lib/pqc/policy"
import { lockState } from "@/lib/pqc/state"
import {
  type CertificateFacts,
  type Checker,
  type ClearsignedOutcome,
  type FindingCode,
  type SignatureOutcome,
  type SiteReader,
  type VerifierState,
  VerifierUnavailableError,
} from "@/lib/pqc/verifier-types"
import { buildCanaryPlaintext } from "@/lib/renew/canary-text"

const registry = vi.hoisted(() => ({
  listed: {
    slug: "a-post",
    title: "Listed fixture",
    description: "An article fixture.",
    date: "2026-12-01",
    href: "/blog/a-post",
  } satisfies BlogPost,
  hidden: undefined as BlogPost | undefined,
}))

vi.mock("@/lib/blog/posts", async (importOriginal) => ({
  ...(await importOriginal<typeof blogPosts>()),
  get posts() {
    return registry.hidden === undefined
      ? [registry.listed]
      : [registry.listed, registry.hidden]
  },
}))

const encoder = new TextEncoder()
const decoder = new TextDecoder()

const classical = "a".repeat(40)
const composite = "b".repeat(64)
const hashBased = "c".repeat(64)
const rogue = "d".repeat(64)
const replacement = "e".repeat(64)
const now = new Date("2026-12-10T00:00:00Z")
const userId = "fiona <mail@fiona.sm>"
const sha256Digest = 8
const sha512Digest = 10
const canaryBody = buildCanaryPlaintext({
  name: "fiona",
  email: "mail@fiona.sm",
  signedAt: "2026-12-04T10:00:00Z",
  renewBy: "2027-01-03",
  moneroBlockHeight: 1,
  moneroBlockHash: "f".repeat(64),
})
const postsBody = buildManifestText({
  fingerprint: classical,
  entries: [{ slug: "a-post", sha256: "9".repeat(64) }],
})
const bodies: Readonly<Record<string, string>> = {
  "/canary.asc": canaryBody,
  "/posts.asc": postsBody,
}

type Files = Map<string, Uint8Array>

function certificate(
  fingerprint: string,
  algorithmId: number,
  version: number,
  extra: CertificateFacts["keys"] = []
): Uint8Array {
  const facts: CertificateFacts = {
    fingerprint,
    version,
    userIds: [userId],
    uidBindingHashes: [sha512Digest],
    keys: [
      {
        fingerprint,
        algorithmId,
        signing: true,
        certification: true,
        encryption: false,
      },
      ...extra,
    ].map((key) => ({
      bindingHash: sha512Digest,
      backSignatureHashes: [],
      ...key,
    })),
  }
  return encoder.encode(JSON.stringify(facts))
}

function sign(
  signer: string,
  data: Uint8Array,
  createdAt = "2026-12-05T00:00:00Z",
  hashAlgorithm = sha512Digest
): Uint8Array {
  return encoder.encode(
    JSON.stringify({
      signer,
      sha256: sha256Hex(data),
      createdAt,
      hashAlgorithm,
    })
  )
}

function clearsigned(
  signer: string,
  body: string,
  createdAt: string,
  hashAlgorithm = sha512Digest
) {
  return encoder.encode(
    JSON.stringify({
      signer,
      body,
      createdAt,
      hashAlgorithm,
      sha256: sha256Hex(encoder.encode(body)),
    })
  )
}

type CheckerOptions = {
  unavailable?: IdentityRole[]
  disagree?: IdentityRole[]
  reportPrimary?: boolean
}

function checker(options: CheckerOptions = {}): Checker {
  const facts = (bytes: Uint8Array) =>
    JSON.parse(decoder.decode(bytes)) as CertificateFacts
  const fingerprints = (bytes: Uint8Array) =>
    facts(bytes).keys.map((key) => key.fingerprint)
  return {
    inspectCertificate(_role, bytes) {
      return Promise.resolve(facts(bytes))
    },
    verifyDetached(role, cert, data, signature): Promise<SignatureOutcome> {
      if (options.unavailable?.includes(role)) {
        return Promise.resolve({
          kind: "unavailable",
          detail: "verifier missing",
        })
      }
      if (options.disagree?.includes(role)) {
        return Promise.resolve({
          kind: "disagreement",
          detail: "one implementation rejected",
        })
      }
      const parsed = JSON.parse(decoder.decode(signature)) as {
        signer: string
        sha256: string
        createdAt: string
        hashAlgorithm: number
      }
      return Promise.resolve(
        fingerprints(cert).includes(parsed.signer) &&
          parsed.sha256 === sha256Hex(data)
          ? {
              kind: "valid",
              signers: options.reportPrimary
                ? [parsed.signer, facts(cert).fingerprint]
                : [parsed.signer],
              ...(role === "classical"
                ? { hashAlgorithm: parsed.hashAlgorithm }
                : {}),
              createdAt: parsed.createdAt,
            }
          : { kind: "invalid", detail: "signature does not verify" }
      )
    },
    verifyClearsigned(cert, artifact): Promise<ClearsignedOutcome> {
      const parsed = JSON.parse(decoder.decode(artifact)) as {
        signer: string
        body: string
        createdAt: string
        hashAlgorithm: number
        sha256: string
      }
      return Promise.resolve(
        fingerprints(cert).includes(parsed.signer) &&
          parsed.sha256 === sha256Hex(encoder.encode(parsed.body))
          ? {
              kind: "valid",
              signers: [parsed.signer],
              hashAlgorithm: parsed.hashAlgorithm,
              createdAt: parsed.createdAt,
            }
          : { kind: "invalid", detail: "clearsigned signature does not verify" }
      )
    },
    clearsignedText(artifact) {
      return Promise.resolve(
        (JSON.parse(decoder.decode(artifact)) as { body: string }).body
      )
    },
  }
}

function site(files: Files): SiteReader {
  return {
    read(path) {
      return Promise.resolve(files.get(path))
    },
  }
}

function must<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`missing ${what}`)
  return value
}

function certificateOf(
  plan: { policy: ParsedPolicy },
  fingerprint: string
): string {
  const identity = plan.policy.policy.identities.find(
    (candidate) => candidate.fingerprint === fingerprint
  )
  return must(identity, fingerprint).certificate
}

function policyBytes(policy: TrustPolicy): Uint8Array {
  return encoder.encode(serializePolicy(policy))
}

const anchorPolicy: TrustPolicy = {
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
  artifacts: [
    { path: "/canary.asc", signers: ["classical"], signatures: {} },
    { path: "/posts.asc", signers: ["classical"], signatures: {} },
  ],
  policySigners: ["classical"],
}
const anchor: ParsedPolicy = parsePolicy(policyBytes(anchorPolicy))

function baseSite(): Files {
  return new Map([
    ["/fiona.asc", certificate(classical, 22, 4)],
    ["/canary.asc", clearsigned(classical, canaryBody, "2026-12-04T10:00:00Z")],
    ["/posts.asc", clearsigned(classical, postsBody, "2026-12-04T10:00:00Z")],
  ])
}

function signPlan(
  files: Files,
  steps: Awaited<ReturnType<typeof planActivation>>["steps"]
) {
  for (const step of steps) {
    const data = files.get(step.input)
    if (!data) throw new Error(`missing ${step.input}`)
    files.set(step.output, sign(step.signer.fingerprint, data))
  }
}

async function activatedSite(
  certificates: { composite?: Uint8Array; hash?: Uint8Array } = {}
) {
  const files = baseSite()
  const plan = await planActivation({
    anchor,
    identities: [
      {
        role: "composite",
        certificate: certificates.composite ?? certificate(composite, 31, 6),
      },
      {
        role: "hash-based",
        certificate: certificates.hash ?? certificate(hashBased, 34, 6),
      },
    ],
    phase: "dual",
    issued: "2026-12-05T00:00:00Z",
    expires: "2027-06-01T00:00:00Z",
    checker: checker(),
    classicalCertificate: must(
      files.get("/fiona.asc"),
      "classical certificate"
    ),
    now,
  })
  for (const [path, bytes] of plan.files) files.set(path, bytes)
  signPlan(files, plan.steps)
  return { files, plan }
}

function codes(evaluation: Evaluation): FindingCode[] {
  return evaluation.findings
    .filter((finding) => finding.severity === "error")
    .map((finding) => finding.code)
}

async function run(
  files: Files,
  options: { state?: VerifierState; at?: Date; checker?: Checker } = {}
) {
  return evaluate({
    anchor,
    reader: site(files),
    checker: options.checker ?? checker(),
    now: options.at ?? now,
    state: options.state,
  })
}

function nextPolicy(previous: ParsedPolicy, change: Partial<TrustPolicy>) {
  const policy: TrustPolicy = {
    ...previous.policy,
    epoch: previous.policy.epoch + 1,
    predecessor: { epoch: previous.policy.epoch, sha256: previous.sha256 },
    issued: "2026-12-06T00:00:00Z",
    expires: "2027-06-01T00:00:00Z",
    ...change,
  }
  return policyBytes(policy)
}

function publishSigned(
  files: Files,
  bytes: Uint8Array,
  epoch: number,
  signers: readonly string[]
) {
  files.set(policyPath(epoch), bytes)
  for (const signer of signers) {
    files.set(policySignaturePath(epoch, signer), sign(signer, bytes))
  }
}

describe("before activation", () => {
  it("reports the legacy anchor as not activated and unwitnessed", async () => {
    const evaluation = await run(baseSite())
    expect(evaluation.status).toBe("not-activated")
    expect(evaluation.findings.map((f) => f.code)).toEqual([
      "NO_LOCAL_HISTORY",
      "NOT_YET_ACTIVE",
    ])
    expect(evaluation.nextState).toBeUndefined()
  })
})

describe("activation", () => {
  it("authenticates a correctly signed dual-phase site", async () => {
    const { files, plan } = await activatedSite()
    const evaluation = await run(files)
    expect(codes(evaluation)).toEqual([])
    expect(evaluation.status).toBe("authenticated")
    expect(evaluation.epoch).toBe(1)
    expect(evaluation.policySha256).toBe(plan.policy.sha256)
    expect(evaluation.nextState?.artifacts["/canary.asc"]?.signedAt).toEqual({
      classical: "2026-12-04T10:00:00Z",
      composite: "2026-12-05T00:00:00Z",
      "hash-based": "2026-12-05T00:00:00Z",
    })
  })

  it("rejects state bound to another policy origin and a regressed observer clock", async () => {
    const { files } = await activatedSite()
    const first = (await run(files)).nextState
    if (first?.version !== 2) throw new Error("expected bound monitoring state")
    const foreign = await run(files, {
      state: { ...first, origin: "https://other.invalid" },
    })
    expect(codes(foreign)).toContain("STATE_ORIGIN")
    const regressed = await run(files, {
      state: first,
      at: new Date(Date.parse(first.observedAt) - 600_000),
    })
    expect(codes(regressed)).toContain("CLOCK_REGRESSION")
    expect(regressed.nextState).toBeUndefined()
  })

  it("reports a canary past its renew-by date without failing authentication", async () => {
    const { files } = await activatedSite()
    const evaluation = await run(files, {
      at: new Date("2027-01-04T00:00:00Z"),
    })
    expect(codes(evaluation)).toEqual([])
    expect(evaluation.status).toBe("authenticated")
    expect(
      evaluation.findings.filter(
        (finding) => finding.code === "STATEMENT_ENDED"
      )
    ).toEqual([
      expect.objectContaining({ severity: "notice", subject: "/canary.asc" }),
    ])
    const onTheDay = await run(files, { at: new Date("2027-01-03T23:59:00Z") })
    expect(
      onTheDay.findings.some((finding) => finding.code === "STATEMENT_ENDED")
    ).toBe(false)
  })

  it("requires the classical anchor to authorize the new policy", async () => {
    const { files } = await activatedSite()
    files.delete(policySignaturePath(1, classical))
    const evaluation = await run(files)
    expect(evaluation.status).toBe("failed")
    expect(codes(evaluation)).toContain("MISSING_SIGNATURE")
  })

  it.each([composite, hashBased])(
    "requires proof of possession from new identity %s",
    async (fingerprint) => {
      const { files } = await activatedSite()
      files.delete(policySignaturePath(1, fingerprint))
      expect(codes(await run(files))).toContain("MISSING_SIGNATURE")
    }
  )

  it.each([composite, hashBased])(
    "rejects a site stripped of the artifact signature by %s",
    async (fingerprint) => {
      const { files } = await activatedSite()
      files.delete(artifactSignaturePath("/canary.asc", fingerprint))
      const evaluation = await run(files)
      expect(evaluation.status).toBe("failed")
      expect(codes(evaluation)).toEqual(["MISSING_SIGNATURE"])
    }
  )

  it("rejects an artifact altered after signing", async () => {
    const { files } = await activatedSite()
    files.set(
      "/canary.asc",
      clearsigned(classical, canaryBody, "2026-12-04T10:00:00Z").map((b, i) =>
        i === 20 ? b ^ 1 : b
      )
    )
    expect(codes(await run(files))).toContain("INVALID_SIGNATURE")
  })

  it("rejects an artifact signature made by a key outside the policy", async () => {
    const { files } = await activatedSite()
    const canary = must(files.get("/canary.asc"), "canary")
    files.set(
      artifactSignaturePath("/canary.asc", composite),
      sign(rogue, canary)
    )
    expect(codes(await run(files))).toEqual(["INVALID_SIGNATURE"])
  })

  it("rejects a substituted certificate", async () => {
    const { files, plan } = await activatedSite()
    files.set(certificateOf(plan, composite), certificate(rogue, 31, 6))
    expect(codes(await run(files))).toContain("CERTIFICATE_MISMATCH")
  })

  it("rejects a PQ signing identity that carries an encryption key", async () => {
    const { files } = await activatedSite({
      composite: certificate(composite, 31, 6, [
        {
          fingerprint: rogue,
          algorithmId: 35,
          signing: false,
          certification: false,
          encryption: true,
        },
      ]),
    })
    expect(codes(await run(files))).toContain("UNSUPPORTED_ALGORITHM")
  })

  it("rejects a signing-capable subkey with a non-policy algorithm", async () => {
    const { files } = await activatedSite({
      hash: certificate(hashBased, 34, 6, [
        {
          fingerprint: rogue,
          algorithmId: 27,
          signing: true,
          certification: false,
          encryption: false,
        },
      ]),
    })
    expect(codes(await run(files))).toContain("UNSUPPORTED_ALGORITHM")
  })

  it("rejects a certificate whose version does not fit its role", async () => {
    await expect(
      activatedSite({ composite: certificate(composite.slice(0, 40), 31, 4) })
    ).rejects.toThrow(/wrong key version/u)
    const pq = await activatedSite({
      composite: certificate(composite, 31, 4),
    })
    const pqRun = await run(pq.files)
    expect(codes(pqRun)).toContain("UNSUPPORTED_ALGORITHM")
    expect(pqRun.findings.map((f) => f.detail).join()).toMatch(
      /v4 key where v6 is required/u
    )
  })

  it("fails closed when an independent verifier is unavailable", async () => {
    const { files } = await activatedSite()
    const evaluation = await run(files, {
      checker: checker({ unavailable: ["hash-based"] }),
    })
    expect(evaluation.status).toBe("failed")
    expect(codes(evaluation)).toContain("VERIFIER_UNAVAILABLE")
  })

  it("fails closed when the two implementations disagree", async () => {
    const { files } = await activatedSite()
    const evaluation = await run(files, {
      checker: checker({ disagree: ["composite"] }),
    })
    expect(codes(evaluation)).toContain("IMPLEMENTATION_DISAGREEMENT")
  })

  it("rejects a policy whose bytes are not canonical", async () => {
    const { files } = await activatedSite()
    const text = decoder.decode(must(files.get(policyPath(1)), "policy 1"))
    files.set(
      policyPath(1),
      encoder.encode(text.replace('{"artifacts"', '{ "artifacts"'))
    )
    expect(codes(await run(files))).toEqual(["MALFORMED_POLICY"])
  })

  it.each([
    ["expired", new Date("2027-06-01T00:00:00Z"), "EXPIRED"],
    ["not yet valid", new Date("2026-12-04T12:00:00Z"), "NOT_YET_VALID"],
  ] as const)("rejects a policy that is %s", async (_label, at, code) => {
    const { files } = await activatedSite()
    expect(new Set(codes(await run(files, { at })))).toEqual(new Set([code]))
  })
})

describe("after activation", () => {
  async function epochOne() {
    const { files, plan } = await activatedSite()
    return { files, one: plan.policy }
  }

  it("rejects a properly signed downgrade back to the legacy phase", async () => {
    const { files, one } = await epochOne()
    const downgrade = nextPolicy(one, {
      phase: "legacy",
      identities: anchorPolicy.identities,
      artifacts: anchorPolicy.artifacts,
      policySigners: ["classical"],
    })
    publishSigned(files, downgrade, 2, [classical, composite, hashBased])
    expect(codes(await run(files))).toEqual(["POLICY_DOWNGRADE"])
  })

  it("rejects a policy that stops covering an artifact", async () => {
    const { files, one } = await epochOne()
    const fewer = nextPolicy(one, {
      artifacts: one.policy.artifacts.filter((a) => a.path !== "/posts.asc"),
    })
    publishSigned(files, fewer, 2, [classical, composite, hashBased])
    expect(codes(await run(files))).toEqual(["POLICY_DOWNGRADE"])
  })

  it("rejects a policy that does not chain to its predecessor", async () => {
    const { files, one } = await epochOne()
    const forged = nextPolicy(one, {
      predecessor: { epoch: 1, sha256: "f".repeat(64) },
    })
    publishSigned(files, forged, 2, [classical, composite, hashBased])
    expect(codes(await run(files))).toEqual(["POLICY_CHAIN_BROKEN"])
  })

  it("rejects a policy update signed by the classical key alone", async () => {
    const { files, one } = await epochOne()
    publishSigned(files, nextPolicy(one, {}), 2, [classical])
    const evaluation = await run(files)
    expect(evaluation.status).toBe("failed")
    expect(codes(evaluation)).toEqual([
      "MISSING_SIGNATURE",
      "MISSING_SIGNATURE",
    ])
  })

  it("requires both the outgoing and incoming key to sign a rotation", async () => {
    const { files, one } = await epochOne()
    const replacementCert = certificate(replacement, 31, 6)
    const path = `/crypto/keys/${replacement}/${sha256Hex(replacementCert)}.asc`
    files.set(path, replacementCert)
    const rotated = nextPolicy(one, {
      identities: one.policy.identities.map((identity) =>
        identity.role === "composite"
          ? {
              ...identity,
              fingerprint: replacement,
              certificate: path,
              certificateSha256: sha256Hex(replacementCert),
            }
          : identity
      ),
      artifacts: one.policy.artifacts.map((artifact) => ({
        ...artifact,
        signatures: {
          ...artifact.signatures,
          composite: artifactSignaturePath(artifact.path, replacement),
        },
      })),
    })
    publishSigned(files, rotated, 2, [classical, composite, hashBased])
    expect(codes(await run(files))).toEqual(["MISSING_SIGNATURE"])
    files.set(policySignaturePath(2, replacement), sign(replacement, rotated))
    for (const artifact of ["/canary.asc", "/posts.asc"]) {
      files.set(
        artifactSignaturePath(artifact, replacement),
        sign(replacement, must(files.get(artifact), artifact))
      )
    }
    const evaluation = await run(files)
    expect(codes(evaluation)).toEqual([])
    expect(evaluation.epoch).toBe(2)
  })

  it("detects a rollback to an older policy epoch with remembered state", async () => {
    const { files, one } = await epochOne()
    const two = nextPolicy(one, {})
    publishSigned(files, two, 2, [classical, composite, hashBased])
    const first = await run(files)
    expect(first.epoch).toBe(2)
    files.delete(policyPath(2))
    expect(
      codes(await run(files, { state: must(first.nextState, "state") }))
    ).toEqual(["POLICY_ROLLBACK"])
  })

  it("detects a fork against remembered state", async () => {
    const { files } = await epochOne()
    const state: VerifierState = {
      version: 1,
      epoch: 1,
      policySha256: "0".repeat(64),
      artifacts: {},
    }
    expect(codes(await run(files, { state }))).toEqual(["POLICY_FORK"])
  })

  it("detects a replayed older canary with remembered state", async () => {
    const { files } = await epochOne()
    const state: VerifierState = {
      ...must((await run(files)).nextState, "state"),
      artifacts: {
        "/canary.asc": {
          sha256: "0".repeat(64),
          signedAt: { composite: "2026-12-09T00:00:00Z" },
        },
      },
    }
    const evaluation = await run(files, { state })
    expect(codes(evaluation)).toEqual(["ARTIFACT_ROLLBACK"])
    expect(evaluation.localHistory).toBe("retained")
    expect(evaluation.externalWitness).toBeNull()
  })

  it("detects one replayed signature even when another signer is newer", async () => {
    const { files } = await activatedSite()
    const canary = must(files.get("/canary.asc"), "canary")
    files.set(
      artifactSignaturePath("/canary.asc", composite),
      sign(composite, canary, "2026-12-09T00:00:00Z")
    )
    const state: VerifierState = {
      ...must((await run(files)).nextState, "state"),
      artifacts: {
        "/canary.asc": {
          sha256: sha256Hex(canary),
          signedAt: {
            classical: "2026-12-04T10:00:00Z",
            composite: "2026-12-05T00:00:00Z",
            "hash-based": "2026-12-07T00:00:00Z",
          },
        },
      },
    }
    const evaluation = await run(files, { state })
    expect(codes(evaluation)).toEqual(["ARTIFACT_ROLLBACK"])
    expect(evaluation.findings[0]?.detail).toMatch(/hash-based/u)
  })

  it("rejects a signature dated after the verification time", async () => {
    const { files } = await activatedSite()
    const canary = must(files.get("/canary.asc"), "canary")
    files.set(
      artifactSignaturePath("/canary.asc", composite),
      sign(composite, canary, "2026-12-10T00:06:00Z")
    )
    const evaluation = await run(files)
    expect(codes(evaluation)).toEqual(["NOT_YET_VALID"])
    expect(evaluation.nextState).toBeUndefined()
  })

  it("accepts a version 1 successor authorized at a time outside the version 2 window (DEC26-006)", async () => {
    const { files, one } = await epochOne()
    const two = nextPolicy(one, {})
    files.set(policyPath(2), two)
    for (const signer of [classical, composite, hashBased]) {
      files.set(
        policySignaturePath(2, signer),
        sign(signer, two, "2027-07-01T00:00:00Z")
      )
    }
    const evaluation = await run(files)
    expect(codes(evaluation)).toEqual([])
    expect(evaluation.status).toBe("authenticated")
    expect(evaluation.epoch).toBe(2)
  })

  it("fails closed when state behind the anchor remembers a withdrawn epoch", async () => {
    const { files, one } = await epochOne()
    files.set(policyPath(0), anchor.bytes)
    const state: VerifierState = {
      version: 1,
      epoch: 0,
      policySha256: anchor.sha256,
      artifacts: {},
    }
    const fromRoot = () =>
      evaluate({
        anchor: one,
        reader: site(files),
        checker: checker(),
        now,
        state,
      })
    expect(codes(await fromRoot())).toEqual([])
    files.delete(policyPath(0))
    const evaluation = await fromRoot()
    expect(evaluation.status).toBe("failed")
    expect(codes(evaluation)).toEqual(["POLICY_ROLLBACK"])
    expect(evaluation.nextState).toBeUndefined()
  })
})

describe("verification limits", () => {
  it("throws when remembered state sits more than 16 epochs past the anchor", async () => {
    const { files, plan } = await activatedSite()
    const far = policyBytes({
      ...plan.policy.policy,
      epoch: 18,
      predecessor: { epoch: 17, sha256: "f".repeat(64) },
    })
    files.set(policyPath(18), far)
    const state: VerifierState = {
      version: 1,
      epoch: 18,
      policySha256: sha256Hex(far),
      artifacts: {},
    }
    await expect(run(files, { state })).rejects.toThrow(
      /policy hop limit exceeded/u
    )
  })

  it("throws when the published chain outgrows the hop limit", async () => {
    const { files, plan } = await activatedSite()
    let cursor = plan.policy
    for (let epoch = 2; epoch <= 17; epoch += 1) {
      const bytes = nextPolicy(cursor, {})
      publishSigned(files, bytes, epoch, [classical, composite, hashBased])
      cursor = parsePolicy(bytes)
    }
    await expect(run(files)).rejects.toThrow(/policy hop limit exceeded/u)
  })

  it("throws when verification exceeds its read budget", async () => {
    const { files, plan } = await activatedSite()
    const paths = Array.from({ length: 100 }, (_, i) => `/notes/${i}.asc`)
    const two = nextPolicy(plan.policy, {
      artifacts: [
        ...plan.policy.policy.artifacts,
        ...paths.map((path) => ({
          path,
          signers: ["classical", "composite", "hash-based"] as IdentityRole[],
          signatures: {
            composite: artifactSignaturePath(path, composite),
            "hash-based": artifactSignaturePath(path, hashBased),
          },
        })),
      ],
    })
    publishSigned(files, two, 2, [classical, composite, hashBased])
    for (const path of paths) {
      const bytes = clearsigned(classical, canaryBody, "2026-12-04T10:00:00Z")
      files.set(path, bytes)
      files.set(artifactSignaturePath(path, composite), sign(composite, bytes))
      files.set(artifactSignaturePath(path, hashBased), sign(hashBased, bytes))
    }
    await expect(run(files)).rejects.toThrow(/request or time limit exceeded/u)
  })

  it("throws when verification exceeds its byte budget", async () => {
    const { files } = await activatedSite()
    files.set(policyPath(2), new Uint8Array(16 * 1024 * 1024 + 1))
    await expect(run(files)).rejects.toThrow(/byte limit exceeded/u)
  })
})

describe("build gate", () => {
  const dirs: string[] = []
  afterEach(async () => {
    registry.hidden = undefined
    for (const dir of dirs.splice(0))
      await rm(dir, { recursive: true, force: true })
  })

  async function materialize(files: Files): Promise<string> {
    const dir = await mkdtemp(join(tmpdir(), "pqc-gate-"))
    dirs.push(dir)
    for (const [path, bytes] of files) {
      await mkdir(dirname(join(dir, path)), { recursive: true })
      await writeFile(join(dir, path), bytes)
    }
    return dir
  }

  it("passes a legacy site without /crypto and fails one with it", async () => {
    expect(
      (await runGate(await materialize(baseSite()), anchor, checker(), now)).ok
    ).toBe(true)
    const { files } = await activatedSite()
    const result = await runGate(
      await materialize(files),
      anchor,
      checker(),
      now
    )
    expect(result.ok).toBe(false)
    expect(result.findings.map((f) => f.code)).toEqual(["NOT_YET_ACTIVE"])
  })

  it("verifies an activated site against the pinned epoch", async () => {
    const { files, plan } = await activatedSite()
    const result = await runGate(
      await materialize(files),
      plan.policy,
      checker(),
      now
    )
    expect(result.ok).toBe(true)
    expect(result.epoch).toBe(1)
  })

  it("refuses an unsigned hidden fixture and accepts its complete proof", async () => {
    const post: BlogPost = {
      slug: "hidden-fixture",
      title: "Hidden fixture",
      description: "An article fixture.",
      date: "2026-12-01",
      href: "/blog/hidden-fixture",
      hidden: true,
    }
    registry.hidden = post
    const { files, plan } = await activatedSite()
    const proof = articleProofHref(post)

    const missing = await runGate(
      await materialize(files),
      plan.policy,
      checker(),
      now
    )
    expect(missing.ok).toBe(false)
    expect(missing.findings).toContainEqual(
      expect.objectContaining({ code: "ARTIFACT_MISSING", subject: proof })
    )

    const wrapper = clearsigned(
      classical,
      articleProofStatement(
        "https://fiona.sm/blog/hidden-fixture",
        "1".repeat(64)
      ),
      plan.policy.policy.issued
    )
    files.set(proof, wrapper)
    files.set(
      articleProofSignatureHref(post, "composite"),
      sign(composite, wrapper)
    )
    files.set(
      articleProofSignatureHref(post, "hash-based"),
      sign(hashBased, wrapper)
    )

    const signed = await runGate(
      await materialize(files),
      plan.policy,
      checker(),
      now
    )
    expect(signed.ok).toBe(true)
    expect(
      signed.findings.filter(({ severity }) => severity === "error")
    ).toEqual([])
  })

  it("fails when the site publishes a policy beyond the pinned epoch", async () => {
    const { files, plan } = await activatedSite()
    publishSigned(files, nextPolicy(plan.policy, {}), 2, [
      classical,
      composite,
      hashBased,
    ])
    const result = await runGate(
      await materialize(files),
      plan.policy,
      checker(),
      now
    )
    expect(result.ok).toBe(false)
  })

  it("fails when the published policy differs from the pinned bytes", async () => {
    const { files, plan } = await activatedSite()
    files.delete(policyPath(1))
    const result = await runGate(
      await materialize(files),
      plan.policy,
      checker(),
      now
    )
    expect(result.ok).toBe(false)
    expect(result.findings.map((f) => f.code)).toContain("POLICY_FORK")
  })
})

describe("coverage of the remaining codes", () => {
  it("refuses a signed successor that names composite algorithm 30", async () => {
    const { files, plan } = await activatedSite()
    const one = plan.policy
    const weaker = certificate(replacement, 30, 6)
    const path = `/crypto/keys/${replacement}/${sha256Hex(weaker)}.asc`
    files.set(path, weaker)
    const downgraded = nextPolicy(one, {
      identities: one.policy.identities.map((identity) =>
        identity.role === "composite"
          ? {
              ...identity,
              fingerprint: replacement,
              algorithm: 30,
              certificate: path,
              certificateSha256: sha256Hex(weaker),
            }
          : identity
      ),
      artifacts: one.policy.artifacts.map((artifact) => ({
        ...artifact,
        signatures: {
          ...artifact.signatures,
          composite: artifactSignaturePath(artifact.path, replacement),
        },
      })),
    })
    publishSigned(files, downgraded, 2, [
      classical,
      composite,
      hashBased,
      replacement,
    ])
    expect(codes(await run(files))).toEqual(["MALFORMED_POLICY"])
  })

  it("detects a replayed artifact in the pq phase from post-quantum signature times", async () => {
    const { files, plan } = await activatedSite()
    const pq = nextPolicy(plan.policy, {
      phase: "pq",
      artifacts: plan.policy.policy.artifacts.map((artifact) => ({
        ...artifact,
        signers: ["composite", "hash-based"],
      })),
    })
    publishSigned(files, pq, 2, [classical, composite, hashBased])
    expect(codes(await run(files))).toEqual(["POLICY_DOWNGRADE"])
    const historical = parsePolicy(pq)
    const verifyHistorical = (state?: VerifierState) =>
      evaluate({
        anchor: historical,
        reader: site(files),
        checker: checker(),
        now,
        state,
      })
    const first = await verifyHistorical()
    expect(codes(first)).toEqual([])
    expect(first.nextState?.artifacts["/canary.asc"]?.signedAt).toEqual({
      composite: "2026-12-05T00:00:00Z",
      "hash-based": "2026-12-05T00:00:00Z",
    })
    const state: VerifierState = {
      ...must(first.nextState, "state"),
      artifacts: {
        "/canary.asc": {
          sha256: "0".repeat(64),
          signedAt: { composite: "2026-12-08T00:00:00Z" },
        },
      },
    }
    expect(codes(await verifyHistorical(state))).toEqual(["ARTIFACT_ROLLBACK"])
  })

  it("keeps the hardware key as a policy signer in the pq phase", async () => {
    const { files, plan } = await activatedSite()
    const pq = nextPolicy(plan.policy, {
      phase: "pq",
      policySigners: ["composite", "hash-based"],
    })
    publishSigned(files, pq, 2, [composite, hashBased])
    expect(codes(await run(files))).toEqual(["MALFORMED_POLICY"])
  })

  it("reports a valid signature from a key that is not the identity", async () => {
    const subkey = "f".repeat(64)
    const { files } = await activatedSite({
      composite: certificate(composite, 31, 6, [
        {
          fingerprint: subkey,
          algorithmId: 31,
          signing: true,
          certification: false,
          encryption: false,
        },
      ]),
    })
    const canary = must(files.get("/canary.asc"), "canary")
    files.set(
      artifactSignaturePath("/canary.asc", composite),
      sign(subkey, canary)
    )
    expect(codes(await run(files))).toEqual(["UNKNOWN_KEY"])
  })

  it("reports a missing artifact, a missing certificate and a malformed one", async () => {
    const missing = await activatedSite()
    missing.files.delete("/posts.asc")
    expect(codes(await run(missing.files))).toEqual(["ARTIFACT_MISSING"])

    const noCert = await activatedSite()
    noCert.files.delete(certificateOf(noCert.plan, hashBased))
    expect(codes(await run(noCert.files))).toContain("CERTIFICATE_MISSING")

    const malformed = encoder.encode("not a certificate")
    const bad = await activatedSite()
    const sha = sha256Hex(malformed)
    bad.files.set(certificateOf(bad.plan, hashBased), malformed)
    const policyText = decoder.decode(
      must(bad.files.get(policyPath(1)), "policy")
    )
    expect(policyText).toContain(sha256Hex(certificate(hashBased, 34, 6)))
    const swapped = encoder.encode(
      policyText.replaceAll(sha256Hex(certificate(hashBased, 34, 6)), sha)
    )
    bad.files.set(
      certificateOf(bad.plan, hashBased).replace(
        sha256Hex(certificate(hashBased, 34, 6)),
        sha
      ),
      malformed
    )
    publishSigned(bad.files, swapped, 1, [classical, composite, hashBased])
    expect(codes(await run(bad.files))).toContain("MALFORMED_CERTIFICATE")
  })

  it("fails when remembered state has a time the site no longer provides", async () => {
    const { files } = await activatedSite()
    const timeless = (await activatedSite()).files
    for (const artifact of ["/canary.asc", "/posts.asc"]) {
      for (const fingerprint of [composite, hashBased]) {
        const path = artifactSignaturePath(artifact, fingerprint)
        const parsed = JSON.parse(
          decoder.decode(must(timeless.get(path), path))
        ) as Record<string, unknown>
        delete parsed["createdAt"]
        files.set(path, encoder.encode(JSON.stringify(parsed)))
      }
      files.set(
        artifact,
        clearsigned(classical, must(bodies[artifact], artifact), "")
      )
    }
    const state: VerifierState = {
      version: 1,
      epoch: 1,
      policySha256: must(
        (await run((await activatedSite()).files)).nextState,
        "state"
      ).policySha256,
      artifacts: {
        "/canary.asc": {
          sha256: "0".repeat(64),
          signedAt: { composite: "2026-12-01T00:00:00Z" },
        },
      },
    }
    expect(codes(await run(files, { state }))).toContain("ARTIFACT_ROLLBACK")
  })

  it("gate fails when an intermediate epoch is missing from the export", async () => {
    const { files, plan } = await activatedSite()
    const two = nextPolicy(plan.policy, {})
    publishSigned(files, two, 2, [classical, composite, hashBased])
    const pinned = parsePolicy(two)
    const dir = await mkdtemp(join(tmpdir(), "pqc-chain-"))
    try {
      for (const [path, bytes] of files) {
        if (path === policyPath(1)) continue
        await mkdir(dirname(join(dir, path)), { recursive: true })
        await writeFile(join(dir, path), bytes)
      }
      const result = await runGate(dir, pinned, checker(), now, anchor)
      expect(result.ok).toBe(false)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it("keeps verifying the chain after a same-fingerprint certificate refresh", async () => {
    const { files, plan } = await activatedSite()
    const refreshed = encoder.encode(
      JSON.stringify({
        ...JSON.parse(decoder.decode(certificate(composite, 31, 6))),
        userIds: ["renewed"],
      })
    )
    const refreshedPath = `/crypto/keys/${composite}/${sha256Hex(refreshed)}.asc`
    files.set(refreshedPath, refreshed)
    const renewal = nextPolicy(plan.policy, {
      identities: plan.policy.policy.identities.map((identity) =>
        identity.role === "composite"
          ? {
              ...identity,
              certificate: refreshedPath,
              certificateSha256: sha256Hex(refreshed),
            }
          : identity
      ),
    })
    publishSigned(files, renewal, 2, [classical, composite, hashBased])
    const evaluation = await run(files)
    expect(codes(evaluation)).toEqual([])
    expect(evaluation.epoch).toBe(2)
    files.delete(certificateOf(plan, composite))
    expect(codes(await run(files))).toContain("CERTIFICATE_MISSING")
  })

  it("authorizes an epoch with the certificates its predecessor pinned", async () => {
    const { files, plan } = await activatedSite()
    const swapped = certificate(composite, 31, 6, [
      {
        fingerprint: rogue,
        algorithmId: 31,
        signing: true,
        certification: false,
        encryption: false,
      },
    ])
    const swappedPath = `/crypto/keys/${composite}/${sha256Hex(swapped)}.asc`
    files.set(swappedPath, swapped)
    const takeover = nextPolicy(plan.policy, {
      identities: plan.policy.policy.identities.map((identity) =>
        identity.role === "composite"
          ? {
              ...identity,
              certificate: swappedPath,
              certificateSha256: sha256Hex(swapped),
            }
          : identity
      ),
    })
    publishSigned(files, takeover, 2, [classical, hashBased])
    files.set(policySignaturePath(2, composite), sign(rogue, takeover))
    const sop = checker({ reportPrimary: true })
    expect(codes(await run(files, { checker: sop }))).toEqual([
      "INVALID_SIGNATURE",
    ])
  })

  it("verifies a remembered epoch's chain up to a newer anchor", async () => {
    const { files, plan } = await activatedSite()
    const witnessed = must((await run(files)).nextState, "state")
    const two = nextPolicy(plan.policy, {})
    publishSigned(files, two, 2, [classical, composite, hashBased])
    const pinned = parsePolicy(two)
    const fromState = (state: VerifierState) =>
      evaluate({
        anchor: pinned,
        reader: site(files),
        checker: checker(),
        now,
        state,
      })
    expect(codes(await fromState(witnessed))).toEqual([])
    const forked = { ...witnessed, policySha256: "1".repeat(64) }
    expect(codes(await fromState(forked))).toEqual(["POLICY_FORK"])
    files.delete(policySignaturePath(2, hashBased))
    expect(codes(await fromState(witnessed))).toContain("MISSING_SIGNATURE")
  })

  it("refuses remembered state that does not descend from the anchor", async () => {
    const genuineOne = (await activatedSite()).plan.policy
    const forged = await activatedSite()
    const forgedTwo = nextPolicy(forged.plan.policy, {})
    publishSigned(forged.files, forgedTwo, 2, [classical, composite, hashBased])
    const state: VerifierState = {
      version: 1,
      epoch: 2,
      policySha256: parsePolicy(forgedTwo).sha256,
      artifacts: {},
    }
    const independent = parsePolicy(
      encoder.encode(
        serializePolicy({
          ...genuineOne.policy,
          issued: "2026-12-05T00:00:01Z",
        })
      )
    )
    const evaluation = await evaluate({
      anchor: independent,
      reader: site(forged.files),
      checker: checker(),
      now,
      state,
    })
    expect(evaluation.status).toBe("failed")
    expect(codes(evaluation)).toContain("POLICY_CHAIN_BROKEN")
  })

  it("refuses epoch 1 when /fiona.asc is not the certificate the policy pins", async () => {
    const { files } = await activatedSite()
    files.set("/fiona.asc", certificate("9".repeat(40), 22, 4))
    const evaluation = await run(files)
    expect(codes(evaluation)).toEqual(["CERTIFICATE_MISMATCH"])
    expect(evaluation.status).toBe("failed")
  })

  it("verifies epoch 1 from the root while /fiona.asc is the pinned certificate", async () => {
    const { files } = await activatedSite()
    const evaluation = await run(files)
    expect(codes(evaluation)).toEqual([])
    expect(evaluation.status).toBe("authenticated")
  })
})

describe("artifact subject and revision order", () => {
  function publishArtifact(
    files: Files,
    path: string,
    body: string,
    createdAt = "2026-12-04T10:00:00Z"
  ) {
    const bytes = clearsigned(classical, body, createdAt)
    files.set(path, bytes)
    for (const fingerprint of [composite, hashBased]) {
      files.set(
        artifactSignaturePath(path, fingerprint),
        sign(fingerprint, bytes)
      )
    }
  }

  it("rejects a correctly signed manifest served as the canary", async () => {
    const { files } = await activatedSite()
    publishArtifact(files, "/canary.asc", postsBody)
    const evaluation = await run(files)
    expect(codes(evaluation)).toEqual(["WRONG_SUBJECT"])
    expect(evaluation.findings.at(-1)?.subject).toBe("/canary.asc")
    expect(evaluation.status).toBe("failed")
    expect(evaluation.nextState).toBeUndefined()
  })

  it("rejects a manifest that declares a key other than the classical identity", async () => {
    const { files } = await activatedSite()
    publishArtifact(
      files,
      "/posts.asc",
      buildManifestText({ fingerprint: "e".repeat(40), entries: [] })
    )
    const evaluation = await run(files)
    expect(codes(evaluation)).toEqual(["WRONG_SUBJECT"])
    expect(evaluation.findings.at(-1)?.detail).toMatch(/declares key e{40}/u)
  })

  it("rejects a canary naming an identity the classical certificate does not certify", async () => {
    const { files } = await activatedSite()
    publishArtifact(
      files,
      "/canary.asc",
      canaryBody.replace(userId, "mallory <mail@fiona.sm>")
    )
    expect(codes(await run(files))).toEqual(["WRONG_SUBJECT"])
  })

  it("fails closed on an artifact path with no subject check", async () => {
    const { files, plan } = await activatedSite()
    const extra = {
      path: "/extra.txt",
      signers: ["classical", "composite", "hash-based"] as IdentityRole[],
      signatures: {
        composite: artifactSignaturePath("/extra.txt", composite),
        "hash-based": artifactSignaturePath("/extra.txt", hashBased),
      },
    }
    const two = nextPolicy(plan.policy, {
      artifacts: [...plan.policy.policy.artifacts, extra],
    })
    publishSigned(files, two, 2, [classical, composite, hashBased])
    publishArtifact(files, "/extra.txt", canaryBody)
    const evaluation = await run(files)
    expect(evaluation.epoch).toBe(2)
    expect(codes(evaluation)).toEqual(["UNSUPPORTED_ARTIFACT"])
    expect(evaluation.nextState).toBeUndefined()
  })

  it("refuses different bytes signed at the remembered time and accepts an exact repeat", async () => {
    const { files } = await activatedSite()
    const state = must((await run(files)).nextState, "state")
    expect(codes(await run(files, { state }))).toEqual([])
    publishArtifact(
      files,
      "/canary.asc",
      canaryBody.replace("block 1", "block 2")
    )
    const evaluation = await run(files, { state })
    expect(codes(evaluation)).toEqual([
      "AMBIGUOUS_REVISION",
      "AMBIGUOUS_REVISION",
      "AMBIGUOUS_REVISION",
    ])
    expect(evaluation.nextState).toBeUndefined()
  })

  it("accepts a later revision of the same artifact", async () => {
    const { files } = await activatedSite()
    const state = must((await run(files)).nextState, "state")
    const bytes = clearsigned(
      classical,
      canaryBody.replace("block 1", "block 2"),
      "2026-12-08T00:00:00Z"
    )
    files.set("/canary.asc", bytes)
    for (const fingerprint of [composite, hashBased]) {
      files.set(
        artifactSignaturePath("/canary.asc", fingerprint),
        sign(fingerprint, bytes, "2026-12-08T00:00:00Z")
      )
    }
    const evaluation = await run(files, { state })
    expect(codes(evaluation)).toEqual([])
    expect(evaluation.nextState?.artifacts["/canary.asc"]?.sha256).toBe(
      sha256Hex(bytes)
    )
  })
})

describe("remembered state under concurrent verification", () => {
  const dirs: string[] = []
  afterEach(async () => {
    for (const dir of dirs.splice(0))
      await rm(dir, { recursive: true, force: true })
  })

  async function revisions() {
    const older = (await activatedSite()).files
    const newer = new Map(older)
    const bytes = clearsigned(
      classical,
      canaryBody.replace("block 1", "block 2"),
      "2026-12-08T00:00:00Z"
    )
    newer.set("/canary.asc", bytes)
    for (const fingerprint of [composite, hashBased]) {
      newer.set(
        artifactSignaturePath("/canary.asc", fingerprint),
        sign(fingerprint, bytes, "2026-12-08T00:00:00Z")
      )
    }
    return { older, newer, newest: sha256Hex(bytes) }
  }

  function gated(
    files: Files,
    entered: () => void,
    gate: Promise<void>
  ): SiteReader {
    return {
      async read(path) {
        entered()
        await gate
        return files.get(path)
      },
    }
  }

  async function verifyInto(statePath: string, reader: SiteReader) {
    const lock = await lockState(statePath, { attempts: 5000, delayMs: 1 })
    try {
      const evaluation = await evaluate({
        anchor,
        reader,
        checker: checker(),
        now,
        state: lock.state,
      })
      if (evaluation.nextState) await lock.commit(evaluation.nextState)
      return evaluation
    } finally {
      await lock.release()
    }
  }

  async function rememberedCanary(statePath: string) {
    const lock = await lockState(statePath)
    await lock.release()
    return lock.state?.artifacts["/canary.asc"]?.sha256
  }

  it.each([
    ["the older revision first", true],
    ["the newer revision first", false],
  ])(
    "keeps the newest revision when %s holds the state",
    async (_label, olderFirst) => {
      const dir = await mkdtemp(join(tmpdir(), "pqc-state-race-"))
      dirs.push(dir)
      const statePath = join(dir, "state.json")
      const { older, newer, newest } = await revisions()
      const [first, second] = olderFirst ? [older, newer] : [newer, older]
      let open = () => {}
      const gate = new Promise<void>((resolve) => {
        open = resolve
      })
      let entered = () => {}
      const holding = new Promise<void>((resolve) => {
        entered = resolve
      })
      const holder = verifyInto(statePath, gated(first, entered, gate))
      await holding
      const waiter = verifyInto(statePath, site(second))
      await new Promise((resolve) => setTimeout(resolve, 20))
      open()
      const [held, waited] = await Promise.all([holder, waiter])
      expect(held.status).toBe("authenticated")
      expect(waited.localHistory).toBe("retained")
      expect([...new Set(codes(waited))]).toEqual(
        olderFirst ? [] : ["ARTIFACT_ROLLBACK"]
      )
      expect(await rememberedCanary(statePath)).toBe(newest)
    }
  )
})

describe("certificate inspector availability", () => {
  it("reports a missing inspector as an unavailable verifier, not a malformed certificate", async () => {
    const { files } = await activatedSite()
    const missing: Checker = {
      ...checker(),
      inspectCertificate: () =>
        Promise.reject(
          new VerifierUnavailableError("pqc-openpgp is not installed")
        ),
    }
    const evaluation = await run(files, { checker: missing })
    expect(evaluation.status).toBe("failed")
    expect(new Set(codes(evaluation))).toEqual(
      new Set(["VERIFIER_UNAVAILABLE"])
    )
    expect(evaluation.nextState).toBeUndefined()
  })
})

describe("the SHA-512 rule for the version 1 Ed25519 identity", () => {
  const refusal = (subject: string, detail: string) => ({
    code: "UNSUPPORTED_ALGORITHM",
    severity: "error",
    subject,
    detail: `${detail} where the policy requires SHA-512 (hash algorithm ${String(sha512Digest)})`,
  })

  async function siteWithoutProfile() {
    const site = await activatedSite()
    const identity = site.plan.policy.policy.identities.find(
      (candidate) => candidate.role === "classical"
    )
    expect(site.plan.policy.policy.version).toBe(1)
    expect(identity).toMatchObject({ algorithm: 22 })
    expect(identity?.classicalProfile).toBeUndefined()
    return site
  }

  it("authenticates SHA-512 classical signatures beside post-quantum ones that report no digest", async () => {
    const { files } = await siteWithoutProfile()
    expect((await run(files)).status).toBe("authenticated")
  })

  it("refuses a SHA-256 classical signature on an artifact", async () => {
    const { files } = await siteWithoutProfile()
    files.set(
      "/canary.asc",
      clearsigned(classical, canaryBody, "2026-12-04T10:00:00Z", sha256Digest)
    )
    const evaluation = await run(files)
    expect(evaluation.status).toBe("failed")
    expect(evaluation.findings).toContainEqual(
      refusal("/canary.asc", "the classical signature uses hash algorithm 8")
    )
  })

  it("refuses a SHA-256 classical signature authorizing the policy", async () => {
    const { files } = await siteWithoutProfile()
    const path = policySignaturePath(1, classical)
    files.set(
      path,
      sign(
        classical,
        must(files.get(policyPath(1)), "policy"),
        undefined,
        sha256Digest
      )
    )
    const evaluation = await run(files)
    expect(evaluation.status).toBe("failed")
    expect(evaluation.findings).toContainEqual(
      refusal(path, "the classical signature uses hash algorithm 8")
    )
  })

  type CertificateKey = CertificateFacts["keys"][number]
  it.each<[string, Partial<CertificateFacts>, Partial<CertificateKey>, string]>(
    [
      [
        "a SHA-256 user id binding",
        { uidBindingHashes: [sha256Digest] },
        {},
        "a user id binding uses hash algorithm 8",
      ],
      [
        "an unreported user id binding digest",
        { uidBindingHashes: undefined },
        {},
        "a user id binding uses hash algorithm undefined",
      ],
      [
        "a SHA-256 key binding",
        {},
        { bindingHash: sha256Digest },
        `the binding of key ${classical} uses hash algorithm 8`,
      ],
      [
        "a SHA-256 cross-certification",
        {},
        { backSignatureHashes: [sha256Digest] },
        `the cross-certification of key ${classical} uses hash algorithm 8`,
      ],
    ]
  )(
    "refuses a classical certificate with %s",
    async (_name, factsChange, keyChange, detail) => {
      const { files, plan } = await siteWithoutProfile()
      const fake = checker()
      const weakened: Checker = {
        ...fake,
        async inspectCertificate(role, bytes, at) {
          const facts = await fake.inspectCertificate(role, bytes, at)
          return role === "classical"
            ? {
                ...facts,
                ...factsChange,
                keys: facts.keys.map((key) => ({ ...key, ...keyChange })),
              }
            : facts
        },
      }
      const evaluation = await run(files, { checker: weakened })
      expect(evaluation.status).toBe("failed")
      expect(evaluation.findings).toContainEqual(
        refusal(certificateOf(plan, classical), detail)
      )
    }
  )
})
