import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"

import { afterEach, describe, expect, it } from "vitest"

import {
  alreadyFinalized,
  resignCommands,
  certificatePath,
  finalize,
  overlaySite,
  planActivation,
  requireClassicallySigned,
  signingCommands,
  writeStaging,
} from "@/lib/pqc/ceremony"
import type { CertificateFacts, Checker, Evaluation } from "@/lib/pqc/evaluate"
import { loadAnchor } from "@/lib/pqc/anchor"
import { artifactSignaturePath } from "@/lib/pqc/policy"

const encoder = new TextEncoder()
const composite = "b".repeat(64)
const hashBased = "c".repeat(64)

function cert(
  fingerprint: string,
  algorithmId: number,
  expires: string | null = null
) {
  const facts: CertificateFacts = {
    fingerprint,
    version: 6,
    keys: [
      {
        fingerprint,
        algorithmId,
        signing: true,
        certification: true,
        encryption: false,
        expires,
      },
    ],
  }
  return encoder.encode(JSON.stringify(facts))
}

const classicalCert = encoder.encode(
  JSON.stringify({
    fingerprint: "4820fa938ba2573de08e4fad45b4b5460d72a034",
    version: 4,
    keys: [
      {
        fingerprint: "4820fa938ba2573de08e4fad45b4b5460d72a034",
        algorithmId: 22,
        signing: true,
        certification: true,
        encryption: false,
      },
    ],
  })
)
const now = new Date("2026-12-10T00:00:00Z")

const checker: Checker = {
  async inspectCertificate(_role, bytes) {
    return JSON.parse(new TextDecoder().decode(bytes)) as CertificateFacts
  },
  async verifyDetached() {
    return { kind: "invalid", detail: "unused" }
  },
  async verifyClearsigned() {
    return { kind: "invalid", detail: "unused" }
  },
}

async function plan() {
  return planActivation({
    anchor: loadAnchor(),
    identities: [
      { role: "composite", certificate: cert(composite, 31) },
      { role: "hash-based", certificate: cert(hashBased, 34) },
    ],
    phase: "dual",
    issued: "2026-12-05T00:00:00Z",
    expires: "2027-06-01T00:00:00Z",
    checker,
    classicalCertificate: classicalCert,
    now,
  })
}

const dirs: string[] = []
afterEach(async () => {
  for (const dir of dirs.splice(0))
    await rm(dir, { recursive: true, force: true })
})
async function scratch() {
  const dir = await mkdtemp(join(tmpdir(), "pqc-ceremony-"))
  dirs.push(dir)
  return dir
}

const authenticated = (epoch: number, sha256: string): Evaluation => ({
  status: "authenticated",
  epoch,
  phase: "dual",
  policySha256: sha256,
  witnessed: false,
  findings: [],
  nextState: undefined,
})

describe("planActivation", () => {
  it("chains the next epoch to the pinned anchor and lists every signature", async () => {
    const result = await plan()
    const anchor = loadAnchor()
    expect(result.policy.policy.epoch).toBe(anchor.policy.epoch + 1)
    expect(result.policy.policy.predecessor).toEqual({
      epoch: 0,
      sha256: anchor.sha256,
    })
    expect(
      [...result.files.keys()].some((path) =>
        path.startsWith(`/crypto/keys/${composite}/`)
      )
    ).toBe(true)
    expect(certificatePath(composite, "a".repeat(64))).toBe(
      `/crypto/keys/${composite}/${"a".repeat(64)}.asc`
    )
    const outputs = result.steps.map((step) => step.output)
    expect(outputs).toContain(artifactSignaturePath("/canary.asc", hashBased))
    expect(
      outputs.filter((o) => o.startsWith("/crypto/policy/1.json."))
    ).toHaveLength(3)
  })

  it("rejects a certificate without its primary key", async () => {
    const broken = encoder.encode(
      JSON.stringify({ fingerprint: composite, version: 6, keys: [] })
    )
    await expect(
      planActivation({
        anchor: loadAnchor(),
        identities: [{ role: "composite", certificate: broken }],
        phase: "dual",
        issued: "2026-12-05T00:00:00Z",
        expires: "2027-06-01T00:00:00Z",
        checker,
        classicalCertificate: classicalCert,
        now,
      })
    ).rejects.toThrow(/primary key/u)
  })
})

describe("signingCommands", () => {
  it("uses the YubiKey for classical steps and passes passwords by descriptor", async () => {
    const commands = signingCommands(await plan(), "/s", "/site", {
      incoming: { composite: "/k/c" },
    })
    const classical = commands.filter((c) => c.startsWith("gpg "))
    expect(classical).toHaveLength(1)
    expect(classical[0]).toContain(
      "--local-user 4820FA938BA2573DE08E4FAD45B4B5460D72A034! --no-textmode --detach-sign"
    )
    expect(commands.every((c) => /^(?:gpg|sqop) /u.test(c))).toBe(true)
    expect(commands.some((c) => /\brsopv?\b/u.test(c))).toBe(false)
    const pq = commands.filter((c) => c.startsWith("sqop sign"))
    expect(pq.every((c) => c.includes("--with-key-password=@FD:3"))).toBe(true)
    expect(
      pq.some((c) => c.includes("/k/c") && c.includes("/site/canary.asc"))
    ).toBe(true)
    expect(pq.some((c) => c.includes("/path/to/hash-based.key"))).toBe(true)
    expect(
      pq.some((c) =>
        c.includes(`'composite key ${composite.slice(0, 16)} password: '`)
      )
    ).toBe(true)
    for (const command of commands) {
      expect(command).toMatch(
        /> '([^']+)\.partial' .* && mv '\1\.partial' '\1'$|--output '([^']+)\.partial' .* && mv '\2\.partial' '\2'$/u
      )
    }
    expect(commands.join("\n")).not.toMatch(
      /password[^:=]*=[^\s:]*(?:\s[^:=]*=[^\s:]*)*(?::\S*)?[A-Za-z0-9]{8}/u
    )
  })
})

describe("staging and finalize", () => {
  it("stages without overwriting, overlays and promotes atomically", async () => {
    const staging = await scratch()
    const site = await scratch()
    const anchors = await scratch()
    const result = await plan()
    await writeStaging(staging, result)
    await expect(writeStaging(staging, result)).rejects.toThrow()
    await writeFile(join(site, "canary.asc"), "base")
    const overlay = overlaySite(staging, site)
    expect(await overlay.read("/canary.asc")).toEqual(
      new Uint8Array(Buffer.from("base"))
    )
    expect(await overlay.read("/crypto/policy/1.json")).toEqual(
      result.policy.bytes
    )

    await expect(
      finalize(staging, site, anchors, {
        ...authenticated(1, result.policy.sha256),
        status: "failed",
      })
    ).rejects.toThrow(/nothing was promoted/u)

    const promoted = await finalize(
      staging,
      site,
      anchors,
      authenticated(1, result.policy.sha256)
    )
    expect(promoted).toContain("/crypto/policy/1.json")
    const { readdir } = await import("node:fs/promises")
    expect((await readdir(anchors)).sort()).toEqual(["1.json", "pin.json"])
    expect(await readFile(join(anchors, "1.json"))).toEqual(
      Buffer.from(result.policy.bytes)
    )
    expect(
      JSON.parse(await readFile(join(anchors, "pin.json"), "utf8"))
    ).toEqual({
      epoch: 1,
      sha256: result.policy.sha256,
    })
  })

  it("refuses to promote files the policy does not name, or over different content", async () => {
    const result = await plan()
    const staging = await scratch()
    await writeStaging(staging, result)
    await mkdir(join(staging, "crypto", "keys"), { recursive: true })
    await writeFile(join(staging, "crypto", "keys", ".DS_Store"), "stray")
    const verified = authenticated(1, result.policy.sha256)
    await expect(
      finalize(staging, await scratch(), await scratch(), verified)
    ).rejects.toThrow(/does not name it/u)

    const clean = await scratch()
    await writeStaging(clean, result)
    const site = await scratch()
    const policyFile = join(site, "crypto", "policy", "1.json")
    await mkdir(dirname(policyFile), { recursive: true })
    await writeFile(policyFile, "old")
    await expect(
      finalize(clean, site, await scratch(), verified)
    ).rejects.toThrow(/different content/u)
  })
})

describe("ceremony hardening", () => {
  it("creates every signature output directory in staging", async () => {
    const staging = await scratch()
    const result = await plan()
    await writeStaging(staging, result)
    for (const step of result.steps) {
      const { stat } = await import("node:fs/promises")
      expect(
        (await stat(dirname(join(staging, step.output)))).isDirectory()
      ).toBe(true)
    }
  })

  it("refuses a TEST-ONLY certificate", async () => {
    const testOnly = encoder.encode(
      JSON.stringify({
        fingerprint: composite,
        version: 6,
        userIds: ["TEST-ONLY x"],
        keys: [
          {
            fingerprint: composite,
            algorithmId: 31,
            signing: true,
            certification: true,
            encryption: false,
          },
        ],
      })
    )
    await expect(
      planActivation({
        anchor: loadAnchor(),
        identities: [{ role: "composite", certificate: testOnly }],
        phase: "dual",
        issued: "2026-12-05T00:00:00Z",
        expires: "2027-06-01T00:00:00Z",
        checker,
        classicalCertificate: classicalCert,
        now,
      })
    ).rejects.toThrow(/TEST-ONLY/u)
  })

  it("refuses a policy changed after verification and a symlinked site directory", async () => {
    const staging = await scratch()
    const site = await scratch()
    const result = await plan()
    await writeStaging(staging, result)
    await expect(
      finalize(staging, site, await scratch(), authenticated(1, "0".repeat(64)))
    ).rejects.toThrow(/changed after verification/u)
    const elsewhere = await scratch()
    const { symlink } = await import("node:fs/promises")
    await symlink(elsewhere, join(site, "crypto"))
    await expect(
      finalize(
        staging,
        site,
        await scratch(),
        authenticated(1, result.policy.sha256)
      )
    ).rejects.toThrow(/symbolic link/u)
  })

  it("refuses a validity window that starts in the future or has ended", async () => {
    const base = {
      anchor: loadAnchor(),
      identities: [
        { role: "composite" as const, certificate: cert(composite, 31) },
      ],
      phase: "dual" as const,
      checker,
      classicalCertificate: classicalCert,
      now,
    }
    await expect(
      planActivation({
        ...base,
        issued: "2026-12-11T00:00:00Z",
        expires: "2027-06-01T00:00:00Z",
      })
    ).rejects.toThrow(/future/u)
    await expect(
      planActivation({
        ...base,
        issued: "2026-12-01T00:00:00Z",
        expires: "2026-12-09T00:00:00Z",
      })
    ).rejects.toThrow(/already passed/u)
  })

  it("refuses a classical certificate for a different key", async () => {
    const other = encoder.encode(
      JSON.stringify({
        fingerprint: "1".repeat(40),
        version: 4,
        keys: [
          {
            fingerprint: "1".repeat(40),
            algorithmId: 22,
            signing: true,
            certification: true,
            encryption: false,
          },
        ],
      })
    )
    await expect(
      planActivation({
        anchor: loadAnchor(),
        identities: [],
        phase: "dual",
        issued: "2026-12-05T00:00:00Z",
        expires: "2027-06-01T00:00:00Z",
        checker,
        classicalCertificate: other,
        now,
      })
    ).rejects.toThrow(/classical certificate is/u)
  })

  it("plans no artifact signatures for a renewal with the same keys", async () => {
    const first = await plan()
    const renewal = await planActivation({
      anchor: first.policy,
      identities: [
        { role: "composite", certificate: cert(composite, 31) },
        { role: "hash-based", certificate: cert(hashBased, 34) },
      ],
      phase: "dual",
      issued: "2026-12-05T00:00:00Z",
      expires: "2027-06-01T00:00:00Z",
      checker,
      classicalCertificate: classicalCert,
      now,
    })
    expect(
      renewal.steps.every((step) => step.input === "/crypto/policy/2.json")
    ).toBe(true)
    expect(renewal.steps).toHaveLength(3)
  })

  it("prints quoted re-signing commands that write into the site", async () => {
    const result = await plan()
    const commands = resignCommands(
      result.policy.policy,
      "/srv/it's",
      { incoming: { composite: "/k/c.key" } },
      "/canary.asc"
    )
    expect(commands).toHaveLength(2)
    expect(commands[0]).toContain(
      `> '/srv/it'\\''s/crypto/signatures/canary.asc.${composite}.sig.partial'`
    )
    expect(commands[0]).toContain(
      `&& mv '/srv/it'\\''s/crypto/signatures/canary.asc.${composite}.sig.partial' '/srv/it'\\''s/crypto/signatures/canary.asc.${composite}.sig'`
    )
    expect(commands[0]).toContain("< /dev/tty")
    expect(commands[1]).toContain("'/path/to/hash-based.key'")
  })

  it("refuses a plan that weakens the pinned policy", async () => {
    await expect(
      planActivation({
        anchor: loadAnchor(),
        identities: [
          { role: "composite", certificate: cert(composite, 31) },
          { role: "hash-based", certificate: cert(hashBased, 34) },
        ],
        phase: "pq",
        issued: "2026-12-05T00:00:00Z",
        expires: "2027-06-01T00:00:00Z",
        checker,
        classicalCertificate: classicalCert,
        now,
      })
    ).rejects.toThrow(/weakens the pinned one: .*drops signer classical/u)
  })

  it("refuses a policy that outlives one of its keys", async () => {
    await expect(
      planActivation({
        anchor: loadAnchor(),
        identities: [
          {
            role: "composite",
            certificate: cert(composite, 31, "2027-01-01T00:00:00Z"),
          },
          { role: "hash-based", certificate: cert(hashBased, 34) },
        ],
        phase: "dual",
        issued: "2026-12-05T00:00:00Z",
        expires: "2027-06-01T00:00:00Z",
        checker,
        classicalCertificate: classicalCert,
        now,
      })
    ).rejects.toThrow(/expires 2027-01-01T00:00:00Z, before the policy/u)
  })

  it("names the outgoing key for a rotation's policy signature", async () => {
    const first = await plan()
    const incoming = "e".repeat(64)
    const rotation = await planActivation({
      anchor: first.policy,
      identities: [
        { role: "composite", certificate: cert(incoming, 31) },
        { role: "hash-based", certificate: cert(hashBased, 34) },
      ],
      phase: "dual",
      issued: "2026-12-05T00:00:00Z",
      expires: "2027-06-01T00:00:00Z",
      checker,
      classicalCertificate: classicalCert,
      now,
    })
    const commands = signingCommands(
      rotation,
      "/s",
      "/site",
      {
        incoming: { composite: "/k/new" },
        outgoing: { composite: "/k/old" },
      },
      first.policy.policy
    )
    const policyCommands = commands.filter((c) =>
      c.includes("/s/crypto/policy/2.json'")
    )
    expect(
      policyCommands.some(
        (c) => c.includes("'/k/old'") && c.includes(composite.slice(0, 16))
      )
    ).toBe(true)
    expect(
      policyCommands.some(
        (c) => c.includes("'/k/new'") && c.includes(incoming.slice(0, 16))
      )
    ).toBe(true)
    expect(
      rotation.steps.some(
        (step) => step.output === artifactSignaturePath("/canary.asc", incoming)
      )
    ).toBe(true)
  })

  it("refuses to sign an artifact that does not verify classically", async () => {
    const files = new Map([["/canary.asc", encoder.encode("statement")]])
    const reader = { read: async (path: string) => files.get(path) }
    const accepting: Checker = {
      ...checker,
      async verifyClearsigned() {
        return {
          kind: "valid",
          signers: ["x"],
          createdAt: "2026-12-04T00:00:00Z",
        }
      },
    }
    await expect(
      requireClassicallySigned(["/canary.asc"], reader, classicalCert, checker)
    ).rejects.toThrow(/does not verify against fiona.asc|not a clearsigned/u)
    await expect(
      requireClassicallySigned(["/posts.asc"], reader, classicalCert, accepting)
    ).rejects.toThrow(/missing/u)
    await requireClassicallySigned(
      ["/canary.asc"],
      reader,
      classicalCert,
      accepting
    )
  })

  it("refuses leftovers from an interrupted run and recognizes a finished one", async () => {
    const result = await plan()
    const staging = await scratch()
    await writeStaging(staging, result)
    const verified = authenticated(1, result.policy.sha256)
    const partial = join(staging, `${result.steps[0]?.output ?? ""}.partial`)
    await writeFile(partial, "half")
    await expect(
      finalize(staging, await scratch(), await scratch(), verified)
    ).rejects.toThrow(/interrupted run: .*\.partial/u)
    await rm(partial)
    const anchors = await scratch()
    await writeFile(join(anchors, "pin.json.tmp-123"), "{}")
    await expect(
      finalize(staging, await scratch(), anchors, verified)
    ).rejects.toThrow(/pin\.json\.tmp-123/u)
    expect(await alreadyFinalized(staging, loadAnchor())).toBe(false)
    expect(await alreadyFinalized(staging, result.policy)).toBe(true)
  })
})
