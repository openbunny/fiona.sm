import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"

import { execa } from "execa"
import {
  createMessage,
  createCleartextMessage,
  readPrivateKey,
  sign,
} from "openpgp"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { posts } from "@/lib/blog/posts"
import { loadAnchor } from "@/lib/pqc/anchor"
import { binaryFromPublicKey, verifyClearsigned } from "@/lib/openpgp-armor"
import {
  articleProofHref,
  articleProofSignatureHref,
  articleProofStatement,
  articleProofUrl,
} from "@/lib/manifest/article-proof"
import { buildManifestText } from "@/lib/manifest/manifest-text"
import {
  finalizeStaging,
  verifyStaging,
  planActivation,
  writeStaging,
} from "@/lib/pqc/ceremony"
import { wkdKeyHref } from "@/lib/publish/wkd"
import { planClassicalRotation } from "@/lib/pqc/classical-rotation"
import { classicalSignatureHash } from "@/lib/pqc/classical-profile"
import { sopChecker } from "@/lib/pqc/checker"
import { type Evaluation, evaluate } from "@/lib/pqc/evaluate"
import {
  type ParsedPolicy,
  type TrustPolicy,
  certificatePath,
  parsePolicy,
  serializePolicy,
} from "@/lib/pqc/policy"
import { localSite } from "@/lib/pqc/site"
import { buildSecurityTxt } from "@/lib/publish/security-txt"
import { buildCanaryPlaintext } from "@/lib/renew/canary-text"

let work: string
let site: string
let staging: string
let anchorDir: string
let anchor: ParsedPolicy
let classicalFingerprint: string
let signaturePaths: Record<"composite" | "hash-based", string>
const keys: Record<string, string> = {}
const now = new Date()
const renewBy = new Date(now.getTime() + 30 * 86_400_000)
  .toISOString()
  .slice(0, 10)

async function run(
  command: string,
  args: string[],
  input: string | Uint8Array = new Uint8Array()
): Promise<Uint8Array> {
  const result = await execa(command, args, {
    input,
    encoding: "buffer",
    timeout: 120_000,
  })
  return result.stdout
}

function armored(signature: unknown): string {
  if (typeof signature !== "string")
    throw new Error("OpenPGP.js returned a non-armored detached signature")
  return signature
}

async function put(root: string, path: string, bytes: Uint8Array | string) {
  await mkdir(dirname(join(root, path)), { recursive: true })
  await writeFile(join(root, path), bytes)
}

function fixtureKey(role: string) {
  const key = keys[role]
  if (!key) throw new Error(`missing fixture key for ${role}`)
  return key
}

async function signFile(tool: string, key: string, file: string) {
  return run(tool, ["sign", key], await readFile(file))
}

async function signHiddenProofs(
  root: string,
  clearsign: (statement: string) => Promise<string | Uint8Array>
) {
  for (const post of posts.filter((entry) => entry.hidden)) {
    const wrapper = await clearsign(
      articleProofStatement(articleProofUrl(post), "a".repeat(64))
    )
    await put(root, articleProofHref(post), wrapper)
    for (const role of ["composite", "hash-based"] as const) {
      await put(
        root,
        articleProofSignatureHref(post, role),
        await run("sqop", ["sign", fixtureKey(role)], wrapper)
      )
    }
  }
}

function codes(evaluation: Evaluation) {
  return evaluation.findings
    .filter((f) => f.severity === "error")
    .map((f) => f.code)
}

function unarmor(armored: string): Buffer {
  const base64 = armored
    .split("\n")
    .filter(
      (line) =>
        line.length > 0 &&
        !line.startsWith("-----") &&
        !line.startsWith("=") &&
        !line.includes(": ")
    )
  return Buffer.from(base64.join(""), "base64")
}

beforeAll(async () => {
  work = await mkdtemp(join(tmpdir(), "pqc-integration-"))
  site = join(work, "site")
  staging = join(work, "staging")
  anchorDir = join(work, "anchor")
  await mkdir(site, { mode: 0o700 })
  await mkdir(anchorDir)
  keys["classical"] = join(work, "classical.key")
  await writeFile(
    keys["classical"],
    await run("sqop", [
      "generate-key",
      "--profile",
      "default",
      "TEST-ONLY classical <mail@fiona.sm>",
    ]),
    { mode: 0o600 }
  )
  const classicalCert = await run(
    "sqop",
    ["extract-cert"],
    await readFile(keys["classical"])
  )
  await put(site, "/fiona.asc", classicalCert)
  await put(
    site,
    wkdKeyHref("mail@fiona.sm"),
    await binaryFromPublicKey(new TextDecoder().decode(classicalCert))
  )
  await writeFile(join(work, "classical.cert"), classicalCert)
  const inspected = JSON.parse(
    new TextDecoder().decode(
      await run("pqc-openpgp", ["inspect", join(work, "classical.cert")])
    )
  ) as { fingerprint: string }
  classicalFingerprint = inspected.fingerprint.toLowerCase()
  const userId = "TEST-ONLY classical <mail@fiona.sm>"
  for (const [name, body] of [
    [
      "/canary.asc",
      buildCanaryPlaintext({
        name: "TEST-ONLY classical",
        email: "mail@fiona.sm",
        signedAt: now.toISOString().slice(0, 19) + "Z",
        renewBy,
        moneroBlockHeight: 1,
        moneroBlockHash: "f".repeat(64),
      }),
    ],
    [
      "/posts.asc",
      buildManifestText({
        fingerprint: classicalFingerprint,
        entries: [{ slug: "a-post", sha256: "9".repeat(64) }],
      }).replace("fiona <mail@fiona.sm>", userId),
    ],
    [
      "/.well-known/security.txt",
      buildSecurityTxt({
        email: "mail@fiona.sm",
        fingerprint: classicalFingerprint,
        siteOrigin: "https://fiona.sm",
        publicKeyHref: "/fiona.asc",
        expires: renewBy,
        policyUrl: "https://fiona.sm/security-policy.txt",
      }),
    ],
  ] as const) {
    await put(
      site,
      name,
      await run(
        "sqop",
        ["inline-sign", "--as", "clearsigned", keys["classical"]],
        body
      )
    )
  }
  for (const [role, profile] of [
    ["composite", "mldsa87-ed448"],
    ["hash-based", "slhdsa-shake256s"],
  ] as const) {
    keys[role] = join(work, `${role}.key`)
    await run("pqc-openpgp", [
      "generate",
      "--profile",
      profile,
      "--userid",
      `TEST-ONLY ${role} <test@invalid>`,
      "--key-out",
      keys[role],
      "--cert-out",
      join(work, `${role}.cert`),
      "--test-only",
    ])
  }
  await signHiddenProofs(site, (statement) =>
    run(
      "sqop",
      ["inline-sign", "--as", "clearsigned", fixtureKey("classical")],
      statement
    )
  )
  const legacy: TrustPolicy = {
    type: "fiona.sm/crypto-policy",
    version: 1,
    origin: "https://fiona.sm",
    epoch: 0,
    phase: "legacy",
    predecessor: null,
    issued:
      new Date(now.getTime() - 86_400_000).toISOString().slice(0, 19) + "Z",
    expires:
      new Date(now.getTime() + 100 * 86_400_000).toISOString().slice(0, 19) +
      "Z",
    identities: [
      {
        role: "classical",
        fingerprint: classicalFingerprint,
        algorithm: 22,
        certificate: "/fiona.asc",
        certificateSha256: null,
      },
    ],
    artifacts: [
      { path: "/canary.asc", signers: ["classical"], signatures: {} },
      { path: "/posts.asc", signers: ["classical"], signatures: {} },
      {
        path: "/.well-known/security.txt",
        signers: ["classical"],
        signatures: {},
      },
    ],
    policySigners: ["classical"],
  }
  anchor = parsePolicy(new TextEncoder().encode(serializePolicy(legacy)))
  await writeFile(join(anchorDir, "0.json"), anchor.bytes)
  await writeFile(
    join(anchorDir, "pin.json"),
    JSON.stringify({ epoch: 0, sha256: anchor.sha256 })
  )

  const plan = await planActivation({
    anchor,
    identities: [
      {
        role: "composite",
        certificate: await readFile(join(work, "composite.cert")),
      },
      {
        role: "hash-based",
        certificate: await readFile(join(work, "hash-based.cert")),
      },
    ],
    phase: "dual",
    issued: legacy.issued,
    expires: legacy.expires,
    checker: sopChecker(),
    allowTestOnly: true,
    classicalCertificate: await readFile(join(site, "fiona.asc")),
  })
  const canary = plan.policy.policy.artifacts.find(
    (artifact) => artifact.path === "/canary.asc"
  )
  signaturePaths = {
    composite: canary?.signatures.composite ?? "",
    "hash-based": canary?.signatures["hash-based"] ?? "",
  }
  await mkdir(staging, { mode: 0o700 })
  await writeStaging(staging, plan)
  for (const step of plan.steps) {
    const source = step.input.startsWith("/crypto/")
      ? join(staging, step.input)
      : join(site, step.input)
    const key = keys[step.signer.role]
    if (!key) throw new Error(`no TEST-ONLY key for ${step.signer.role}`)
    await put(staging, step.output, await signFile("sqop", key, source))
  }
}, 300_000)

afterAll(async () => {
  await rm(work, { recursive: true, force: true })
})

describe("RFC 9980 activation with two independent implementations", () => {
  it("requires both policy signatures over the individual article proof", async () => {
    const { overlaySite } = await import("@/lib/pqc/ceremony")
    const post = {
      slug: "fixture-hidden",
      href: "/blog/fixture-hidden",
      title: "Fixture hidden article",
      description: "An article fixture.",
      date: "2026-12-01",
      hidden: true,
    }
    const proofPath = articleProofHref(post)
    const wrapper = await run(
      "sqop",
      ["inline-sign", "--as", "clearsigned", fixtureKey("classical")],
      articleProofStatement(
        "https://fiona.sm/blog/fixture-hidden",
        "a".repeat(64)
      )
    )
    const extras = new Map([[proofPath, wrapper]])
    const inputs = overlaySite(staging, site)
    const verify = () =>
      evaluate({
        anchor,
        reader: {
          async read(path) {
            return extras.get(path) ?? (await inputs.read(path))
          },
        },
        checker: sopChecker(),
        now,
        hiddenArticles: [post],
      })
    const compositeProof = articleProofSignatureHref(post, "composite")
    const hashBasedProof = articleProofSignatureHref(post, "hash-based")
    extras.set(
      compositeProof,
      await run("sqop", ["sign", fixtureKey("composite")], wrapper)
    )
    expect((await verify()).findings).toContainEqual(
      expect.objectContaining({
        code: "MISSING_SIGNATURE",
        subject: hashBasedProof,
      })
    )
    extras.set(
      hashBasedProof,
      await run("sqop", ["sign", fixtureKey("hash-based")], wrapper)
    )
    expect((await verify()).artifactChecks[proofPath]).toMatchObject({
      signatures: "verified",
      statement: "valid",
    })
    extras.set(
      compositeProof,
      (await inputs.read(signaturePaths.composite)) ?? new Uint8Array()
    )
    expect((await verify()).findings).toContainEqual(
      expect.objectContaining({
        code: "INVALID_SIGNATURE",
        subject: compositeProof,
      })
    )
  })

  it("rejects an individual article proof signed for another URL", async () => {
    const { overlaySite } = await import("@/lib/pqc/ceremony")
    const post = {
      slug: "fixture-hidden",
      href: "/blog/fixture-hidden",
      title: "Fixture hidden article",
      description: "An article fixture.",
      date: "2026-12-01",
      hidden: true,
    }
    const proofPath = articleProofHref(post)
    const wrapper = await run(
      "sqop",
      ["inline-sign", "--as", "clearsigned", fixtureKey("classical")],
      articleProofStatement(
        "https://fiona.sm/blog/another-post",
        "a".repeat(64)
      )
    )
    const files = new Map([[proofPath, wrapper]])
    for (const role of ["composite", "hash-based"] as const) {
      files.set(
        articleProofSignatureHref(post, role),
        await run("sqop", ["sign", fixtureKey(role)], wrapper)
      )
    }
    const inputs = overlaySite(staging, site)
    const result = await evaluate({
      anchor,
      reader: {
        async read(path) {
          return files.get(path) ?? (await inputs.read(path))
        },
      },
      checker: sopChecker(),
      now,
      hiddenArticles: [post],
    })
    expect(result.artifactChecks[proofPath]).toMatchObject({
      signatures: "verified",
      statement: "invalid",
    })
    expect(result.findings).toContainEqual(
      expect.objectContaining({
        code: "WRONG_SUBJECT",
        subject: proofPath,
      })
    )
  })

  it("authenticates the staged dual-phase policy and finalizes it", async () => {
    const { overlaySite } = await import("@/lib/pqc/ceremony")
    const evaluation = await evaluate({
      anchor,
      reader: overlaySite(staging, site),
      checker: sopChecker(),
      now,
    })
    expect(codes(evaluation)).toEqual([])
    expect(evaluation.status).toBe("authenticated")
    expect(evaluation.epoch).toBe(1)
    const outcome = await finalizeStaging({
      staging,
      site,
      anchorDir,
      lockRoot: work,
      checker: sopChecker(),
      now,
    })
    expect(outcome.kind).toBe("promoted")
    expect(outcome.files.length).toBeGreaterThanOrEqual(9)
    const pin = JSON.parse(
      await readFile(join(anchorDir, "pin.json"), "utf8")
    ) as { epoch: number }
    expect(pin.epoch).toBe(1)
    const published = await evaluate({
      anchor,
      reader: localSite(site),
      checker: sopChecker(),
      now,
    })
    expect(published.status).toBe("authenticated")
  }, 300_000)

  it("renews sidecars over a new classical wrapper even when its cleartext and PQ keys stay the same", async () => {
    const renewedSite = join(work, "renewed-site")
    const anchors = join(work, "renewed-anchor")
    const stage = join(work, "renewal")
    await cp(site, renewedSite, { recursive: true })
    await cp(anchorDir, anchors, { recursive: true })
    const previous = loadAnchor(anchors)
    const classicalCertificate = await readFile(join(renewedSite, "fiona.asc"))
    const old = await readFile(join(renewedSite, "canary.asc"), "utf8")
    const text = await verifyClearsigned(
      old,
      classicalCertificate.toString("utf8")
    )
    const wrapper = await run(
      "sqop",
      ["inline-sign", "--as", "clearsigned", fixtureKey("classical")],
      text
    )
    expect(Buffer.from(wrapper).equals(Buffer.from(old))).toBe(false)
    await put(renewedSite, "/canary.asc", wrapper)
    const checker = sopChecker()
    const reader = localSite(renewedSite)
    const planned = await planActivation({
      anchor: previous,
      classicalCertificate,
      identities: [
        {
          role: "composite",
          certificate: await readFile(join(work, "composite.cert")),
        },
        {
          role: "hash-based",
          certificate: await readFile(join(work, "hash-based.cert")),
        },
      ],
      reader,
      phase: "dual",
      issued: previous.policy.issued,
      expires: previous.policy.expires,
      checker,
      allowTestOnly: true,
    })
    expect(
      planned.steps
        .filter((step) => !step.input.startsWith("/crypto/"))
        .map((step) => step.output)
        .sort()
    ).toEqual(Object.values(signaturePaths).sort())
    await mkdir(stage, { mode: 0o700 })
    await writeStaging(stage, planned)
    for (const step of planned.steps) {
      const file = join(
        step.input.startsWith("/crypto/") ? stage : renewedSite,
        step.input
      )
      await put(
        stage,
        step.output,
        await signFile("sqop", fixtureKey(step.signer.role), file)
      )
    }
    const sig = signaturePaths.composite
    const saved = await readFile(join(renewedSite, sig))
    await put(renewedSite, sig, "a concurrent write")
    const finalize = () =>
      finalizeStaging({
        staging: stage,
        site: renewedSite,
        anchorDir: anchors,
        lockRoot: work,
        checker,
        now,
      })
    await expect(finalize()).rejects.toThrow(/changed since planning/u)
    expect(loadAnchor(anchors).sha256).toBe(previous.sha256)
    await put(renewedSite, sig, saved)
    expect((await finalize()).epoch).toBe(2)
    expect((await evaluate({ anchor, reader, checker, now })).status).toBe(
      "authenticated"
    )
  }, 300_000)

  it.each([
    ["p521", "v4"],
    ["p521", "v6"],
    ["p384", "v4"],
    ["p384", "v6"],
  ] as const)(
    "rotates the classical role to %s %s with two authorized subkeys",
    async (curve, version) => {
      const runDir = join(work, curve + version)
      const replacement = join(runDir, "wrapper")
      const release = join(runDir, "site")
      const stage = join(runDir, "stage")
      const anchors = join(runDir, "anchor")
      await mkdir(runDir, { mode: 0o700 })
      await cp(site, release, { recursive: true })
      await cp(anchorDir, anchors, { recursive: true })
      const keyPath = join(runDir, "fixture.key")
      const certPath = join(runDir, "fixture.asc")
      await run("pqc-openpgp", [
        "classical-fixture",
        "--curve",
        curve,
        "--version",
        version,
        "--key-out",
        keyPath,
        "--cert-out",
        certPath,
      ])
      const classicalCertificate = await readFile(certPath)
      const privateKey = await readPrivateKey({
        armoredKey: await readFile(keyPath, "utf8"),
      })
      const checker = sopChecker()
      const facts = await checker.inspectCertificate(
        "classical",
        classicalCertificate
      )
      const signingKeys = facts.keys
        .filter((key) => key.signing)
        .map((key) => key.fingerprint)
      expect(signingKeys).toHaveLength(2)
      const signer = (index: number) => {
        const key = privateKey
          .getSubkeys()
          .find((key) => key.getFingerprint() === signingKeys[index])
        if (!key) throw new Error("no matching fixture signer")
        return key.getKeyID()
      }
      const previous = loadAnchor(anchors)
      const request = {
        anchor: previous,
        reader: localSite(release),
        checker,
        classicalCertificate,
        curve:
          curve === "p521" ? ("nist-p521" as const) : ("nist-p384" as const),
        signingKeys,
        issued: new Date().toISOString().slice(0, 19) + "Z",
        expires: previous.policy.expires,
        allowTestOnly: true,
      }
      const proposal = await planClassicalRotation(request)
      expect(
        proposal.policy.policy.identities.filter((i) => i.role !== "classical")
      ).toEqual(
        previous.policy.identities.filter((i) => i.role !== "classical")
      )
      const old = await readFile(join(release, "fiona.asc"), "utf8")
      const mail = proposal.policy.policy.correspondence
      if (!mail)
        throw new Error("the rotation lacks a correspondence certificate")
      const config = { preferredHashAlgorithm: classicalSignatureHash }
      await put(replacement, "/fiona.asc", classicalCertificate)
      for (const artifact of previous.policy.artifacts) {
        let cleartext = await verifyClearsigned(
          await readFile(join(release, artifact.path), "utf8"),
          old
        )
        if (artifact.path === "/posts.asc")
          cleartext = buildManifestText({
            fingerprint: facts.fingerprint,
            entries: [{ slug: "a-post", sha256: "9".repeat(64) }],
          }).replace(
            "fiona <mail@fiona.sm>",
            "TEST-ONLY classical <mail@fiona.sm>"
          )
        if (artifact.path === "/.well-known/security.txt")
          cleartext = buildSecurityTxt({
            email: "mail@fiona.sm",
            fingerprint: mail.fingerprint,
            siteOrigin: previous.policy.origin,
            publicKeyHref: mail.certificate,
            expires: renewBy,
            policyUrl: "https://fiona.sm/security-policy.txt",
          })
        const wrapper = await sign({
          message: await createCleartextMessage({ text: cleartext }),
          signingKeys: privateKey,
          signingKeyIDs: signer(artifact.path === "/canary.asc" ? 1 : 0),
          config,
        })
        await put(replacement, artifact.path, wrapper)
      }
      await signHiddenProofs(release, async (text) =>
        sign({
          message: await createCleartextMessage({ text }),
          signingKeys: privateKey,
          signingKeyIDs: signer(0),
          config,
        })
      )
      const plan = await planClassicalRotation({
        ...request,
        candidate: localSite(replacement),
      })
      expect(plan.policy.sha256).toBe(proposal.policy.sha256)
      await mkdir(stage, { mode: 0o700 })
      await writeStaging(stage, plan)
      for (const step of plan.steps) {
        const source = await readFile(join(stage, step.input))
        const signed =
          step.signer.fingerprint === facts.fingerprint
            ? armored(
                await sign({
                  message: await createMessage({ binary: source }),
                  signingKeys: privateKey,
                  signingKeyIDs: signer(0),
                  config,
                  detached: true,
                })
              )
            : await run("sqop", ["sign", fixtureKey(step.signer.role)], source)
        await put(stage, step.output, signed)
      }
      const verify = () =>
        verifyStaging(stage, release, anchor, checker, new Date())
      for (const fp of [
        facts.fingerprint,
        ...previous.policy.identities.map((i) => i.fingerprint),
      ]) {
        const path = plan.steps.find(
          (step) =>
            step.signer.fingerprint === fp &&
            step.input === "/crypto/policy/2.json"
        )?.output
        if (!path) throw new Error(`missing policy signature step for ${fp}`)
        const signed = await readFile(join(stage, path))
        await rm(join(stage, path))
        expect(codes(await verify())).toContain("MISSING_SIGNATURE")
        await put(stage, path, signed)
      }
      const checked = await verify()
      expect(checked.findings.filter((f) => f.severity === "error")).toEqual([])
      expect(
        (
          await finalizeStaging({
            staging: stage,
            site: release,
            anchorDir: anchors,
            lockRoot: runDir,
            checker,
            now: new Date(),
          })
        ).epoch
      ).toBe(2)
      const renewed = await planActivation({
        ...request,
        anchor: plan.policy,
        reader: localSite(release),
        phase: "dual",
        identities: [
          {
            role: "composite",
            certificate: await readFile(join(work, "composite.cert")),
          },
          {
            role: "hash-based",
            certificate: await readFile(join(work, "hash-based.cert")),
          },
        ],
      })
      expect(renewed.policy.policy.epoch).toBe(3)
      expect(renewed.policy.policy.correspondence).toEqual(mail)
      expect(renewed.policy.policy.identities).toEqual(
        plan.policy.policy.identities
      )
      const transient = new Error("WKD unavailable during propagation")
      const published = localSite(release)
      const shortLived = await evaluate({
        anchor: plan.policy,
        reader: published,
        now: new Date(),
        checker: {
          ...checker,
          async inspectCertificate(...args) {
            const facts = await checker.inspectCertificate(...args)
            if (facts.fingerprint !== privateKey.getFingerprint()) return facts
            return {
              ...facts,
              keys: facts.keys.map((key) =>
                key.signing
                  ? {
                      ...key,
                      expires: new Date(
                        Date.parse(plan.policy.policy.expires) - 1000
                      ).toISOString(),
                    }
                  : key
              ),
            }
          },
        },
      })
      expect(codes(shortLived)).toContain("CERTIFICATE_MISMATCH")
      await expect(
        evaluate({
          anchor: plan.policy,
          now: new Date(),
          checker,
          reader: {
            async read(path) {
              if (path === wkdKeyHref("mail@fiona.sm")) throw transient
              return published.read(path)
            },
          },
        })
      ).rejects.toBe(transient)
      expect(
        await readFile(join(release, wkdKeyHref("mail@fiona.sm")))
      ).toEqual(await readFile(join(site, wkdKeyHref("mail@fiona.sm"))))
    },
    300_000
  )

  it("rejects a stripped SLH-DSA signature", async () => {
    const path = join(site, signaturePaths["hash-based"])
    const saved = await readFile(path)
    await rm(path)
    try {
      const evaluation = await evaluate({
        anchor,
        reader: localSite(site),
        checker: sopChecker(),
        now,
      })
      expect(codes(evaluation)).toEqual(["MISSING_SIGNATURE"])
    } finally {
      await writeFile(path, saved)
    }
  }, 300_000)

  it("authenticates the exact signed release delivered under raw and markdown Accept headers", async () => {
    const { awaitRelease, verifyRelease } = await import("@/lib/pqc/release")
    const expected = localSite(site)
    let attempts = 0
    const result = await awaitRelease(
      () => {
        attempts++
        return verifyRelease({
          expected,
          checker: sopChecker(),
          pin: loadAnchor(anchorDir),
          root: anchor,
          now,
          async request(path) {
            if (attempts === 1 && path === "/crypto/policy/1.json")
              return new Response(null, { status: 503 })
            const bytes = await expected.read(path)
            if (!bytes) return new Response(null, { status: 404 })
            let type = "text/plain"
            if (path.endsWith(".json")) type = "application/json"
            if (path.endsWith(".sig")) type = "application/pgp-signature"
            if (path.startsWith("/crypto/keys/") || path === "/fiona.asc") {
              type = "application/pgp-keys"
            }
            return new Response(Buffer.from(bytes), {
              headers: {
                "content-type": type,
                "cache-control": "public, max-age=0, must-revalidate",
              },
            })
          },
        })
      },
      async () => {},
      () => true
    )
    expect(attempts).toBe(2)
    expect(result.policySha256).toBe(loadAnchor(anchorDir).sha256)
    expect(result.paths).toBeGreaterThan(12)
  })

  it("rejects a canary changed after signing", async () => {
    const path = join(site, "/canary.asc")
    const saved = await readFile(path)
    await writeFile(
      path,
      new TextDecoder()
        .decode(saved)
        .replace("i am not under duress.", "i am under duress.")
    )
    try {
      const evaluation = await evaluate({
        anchor,
        reader: localSite(site),
        checker: sopChecker(),
        now,
      })
      expect(codes(evaluation)).toEqual(
        expect.arrayContaining(["INVALID_SIGNATURE"])
      )
      expect(evaluation.status).toBe("failed")
    } finally {
      await writeFile(path, saved)
    }
  }, 300_000)

  it("rejects a correctly signed manifest served as the canary", async () => {
    const path = join(site, "/canary.asc")
    const saved = await readFile(path)
    const signatures = await Promise.all(
      Object.values(signaturePaths).map(async (signature) => ({
        path: join(site, signature),
        bytes: await readFile(join(site, signature)),
      }))
    )
    await writeFile(path, await readFile(join(site, "/posts.asc")))
    for (const role of ["composite", "hash-based"] as const) {
      await writeFile(
        join(site, signaturePaths[role]),
        await signFile("sqop", keys[role] ?? "", path)
      )
    }
    try {
      const evaluation = await evaluate({
        anchor,
        reader: localSite(site),
        checker: sopChecker(),
        now,
      })
      expect(codes(evaluation)).toEqual(["WRONG_SUBJECT"])
      expect(evaluation.nextState).toBeUndefined()
    } finally {
      await writeFile(path, saved)
      for (const signature of signatures) {
        await writeFile(signature.path, signature.bytes)
      }
    }
  }, 300_000)

  it("rejects a composite signature from a key outside the policy", async () => {
    const rogueKey = join(work, "rogue.key")
    await run("pqc-openpgp", [
      "generate",
      "--profile",
      "mldsa87-ed448",
      "--userid",
      "TEST-ONLY rogue <test@invalid>",
      "--key-out",
      rogueKey,
      "--cert-out",
      join(work, "rogue.cert"),
      "--test-only",
    ])
    const path = join(site, signaturePaths.composite)
    const saved = await readFile(path)
    await writeFile(
      path,
      await signFile("sqop", rogueKey, join(site, "/canary.asc"))
    )
    try {
      const evaluation = await evaluate({
        anchor,
        reader: localSite(site),
        checker: sopChecker(),
        now,
      })
      expect(codes(evaluation)).toEqual(["INVALID_SIGNATURE"])
    } finally {
      await writeFile(path, saved)
    }
    const published = await evaluate({
      anchor,
      reader: localSite(site),
      checker: sopChecker(),
      now,
    })
    expect(published.status).toBe("authenticated")
    expect(certificatePath("x", "y")).toBe("/crypto/keys/x/y.asc")
  }, 300_000)

  it("rejects a composite signature with a byte flipped at an early and at a late packet-body offset (component regions approximated, not parsed)", async () => {
    const path = join(site, signaturePaths.composite)
    const saved = await readFile(path)
    const packet = unarmor(new TextDecoder().decode(saved))
    const mlDsa87SignatureOctets = 4627
    const ed448SignatureOctets = 114
    const insideMlDsa87InEitherOrder = 600
    const insideTrailingComponent = 20
    expect(packet.length).toBeGreaterThan(
      mlDsa87SignatureOctets + ed448SignatureOctets
    )
    try {
      await writeFile(path, packet)
      const intact = await evaluate({
        anchor,
        reader: localSite(site),
        checker: sopChecker(),
        now,
      })
      expect(intact.status).toBe("authenticated")
      for (const fromEnd of [
        insideMlDsa87InEitherOrder,
        insideTrailingComponent,
      ]) {
        const corrupted = Buffer.from(packet)
        const offset = packet.length - fromEnd
        corrupted[offset] = (packet[offset] ?? 0) ^ 0x01
        await writeFile(path, corrupted)
        const evaluation = await evaluate({
          anchor,
          reader: localSite(site),
          checker: sopChecker(),
          now,
        })
        expect(codes(evaluation)).toEqual(["INVALID_SIGNATURE"])
        expect(evaluation.status).toBe("failed")
      }
    } finally {
      await writeFile(path, saved)
    }
  }, 300_000)

  it("accepts a composite .sig sidecar with garbage bytes appended after the signature packet (DEC26-009)", async () => {
    const path = join(site, signaturePaths.composite)
    const saved = await readFile(path)
    try {
      await writeFile(path, Buffer.concat([saved, Buffer.from("XX")]))
      const evaluation = await evaluate({
        anchor,
        reader: localSite(site),
        checker: sopChecker(),
        now,
      })
      expect(codes(evaluation)).toEqual([])
      expect(evaluation.status).toBe("authenticated")
    } finally {
      await writeFile(path, saved)
    }
  }, 300_000)
})

describe("the printed ceremony commands", () => {
  it("run verbatim at a terminal and produce signatures both implementations accept", async () => {
    const { freezeInputs, signingCommands } = await import("@/lib/pqc/ceremony")
    const password = "correct horse battery staple"
    const encrypted: Partial<Record<"composite" | "hash-based", string>> = {}
    for (const [role, profile] of [
      ["composite", "mldsa87-ed448"],
      ["hash-based", "slhdsa-shake256s"],
    ] as const) {
      encrypted[role] = join(work, `${role}.encrypted.key`)
      await execa(
        "bash",
        [
          "-c",
          `pqc-openpgp generate --profile ${profile} --userid "fixture ${role} <fixture@invalid>" --key-out ${encrypted[role]} --cert-out ${join(work, `${role}.encrypted.asc`)} --password-file /dev/fd/3 3< <(printf %s "${password}")`,
        ],
        { timeout: 120_000 }
      )
    }
    const freshStaging = join(work, "printed-staging")
    await mkdir(freshStaging, { mode: 0o700 })
    const plan = await planActivation({
      anchor,
      identities: [
        {
          role: "composite",
          certificate: await readFile(join(work, "composite.encrypted.asc")),
        },
        {
          role: "hash-based",
          certificate: await readFile(join(work, "hash-based.encrypted.asc")),
        },
      ],
      phase: "dual",
      issued: anchor.policy.issued,
      expires: anchor.policy.expires,
      checker: sopChecker(),
      classicalCertificate: await readFile(join(site, "fiona.asc")),
      allowTestOnly: true,
    })
    await writeStaging(freshStaging, plan)
    const pqSteps = plan.steps.filter(
      (step) => step.signer.role !== "classical"
    )
    const signingWork = join(work, "printed-staging.work")
    await mkdir(signingWork, { mode: 0o700 })
    const siteInputs = new Map<string, Uint8Array>()
    for (const step of pqSteps) {
      if (!step.input.startsWith("/crypto/")) {
        siteInputs.set(
          step.input,
          new Uint8Array(await readFile(join(site, step.input)))
        )
      }
    }
    const commands = signingCommands(
      { ...plan, steps: pqSteps },
      freshStaging,
      site,
      { incoming: encrypted },
      signingWork,
      await freezeInputs(signingWork, siteInputs, plan.policy),
      undefined,
      { lockRoot: work }
    )
    expect(commands.some((command) => /\bgpg\b/u.test(command))).toBe(false)
    const prompts = commands.filter((c) => c.startsWith("IFS= read -rs -p "))
    expect(prompts).toHaveLength(2)
    expect(
      commands.filter((command) => command.startsWith("sqop sign"))
    ).toHaveLength(pqSteps.length)
    const script = [
      "set timeout 600",
      `spawn bash -euo pipefail -c {${commands.join("\n")}}`,
      ...prompts.flatMap(() => [
        'expect "password: "',
        `send -- "${password}\\r"`,
      ]),
      "expect eof",
      "lassign [wait] pid spawnid os_error value",
      "exit $value",
    ].join("\n")
    await execa("expect", ["-c", script], { timeout: 600_000 })
    const failures: string[] = []
    for (const step of pqSteps) {
      const certificate = await readFile(
        join(work, `${step.signer.role}.encrypted.asc`)
      )
      const data = await readFile(
        step.input.startsWith("/crypto/")
          ? join(freshStaging, step.input)
          : join(site, step.input)
      )
      const signature = await readFile(join(freshStaging, step.output))
      const outcome = await sopChecker().verifyDetached(
        step.signer.role,
        certificate,
        data,
        signature
      )
      if (outcome.kind !== "valid")
        failures.push(`${step.output}: ${outcome.kind}`)
    }
    expect(failures).toEqual([])
  }, 600_000)
})
