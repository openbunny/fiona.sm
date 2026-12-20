import { createHash } from "node:crypto"
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { basename, dirname, join } from "node:path"
import * as readline from "node:readline/promises"
import { PassThrough } from "node:stream"
import { createCleartextMessage, generateKey, sign, type Subkey } from "openpgp"
import * as profile from "@/lib/renew/signing-profile"
import { loadAnchor } from "@/lib/pqc/anchor"
import * as checker from "@/lib/pqc/checker"
import {
  binaryFromPublicKey,
  fingerprintFromPublicKey,
  verifyClearsignedBlock,
} from "@/lib/openpgp-armor"
import { sha256Hex } from "@/lib/pqc/policy"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { canary } from "@/lib/canary/canary"
import {
  type CanaryState,
  canaryStatePath,
  parseCanaryStateText,
  serializeCanaryState,
} from "@/lib/canary/canary-state"
import { fingerprintLine } from "@/lib/canary/fingerprint"
import { renewCanary, type RenewDeps } from "@/lib/renew/canary-renew"
import { confirmationDepth } from "@/lib/renew/monero"
import { signingLockName } from "@/lib/signing-lock"
import { addIsoDays, nowIsoUtc, todayIsoUtc } from "@/lib/iso-date"
import { wkdKeyHref, wkdPolicyHref } from "@/lib/publish/wkd"

const blockHash =
  "55e6d6a1c45bdcd1926b3253150b236d11e25bab4bc67b9fac18bc9ca04db2a8"

const renewedHeight = canary.moneroBlockHeight + 1

const rotatedFingerprint = "F39854405552A54D3503D0F65E86E684E851380C"
const outgoingStatement = "-----BEGIN PGP SIGNED MESSAGE-----\nouting\n"
const outgoingKey = "-----BEGIN PGP PUBLIC KEY BLOCK-----\nold\n"
const publicKeyArmor = "-----BEGIN PGP PUBLIC KEY BLOCK-----\nfresh\n"

const outgoingState: CanaryState = {
  fingerprint: canary.fingerprint,
  priorFingerprints: [],
  algorithm: "Ed25519",
  signedAt: "1999-01-01T00:00:00Z",
  renewBy: "1999-04-01",
  previousStatementHash:
    "138f57d7487d5f54e7f1b92733ead3a330b89721fa99925cb05840cf6642eb8e",
  moneroBlockHeight: 3700000,
  moneroBlockHash:
    "2852fc32d11b2811025102bb435a0f655fa92769f103d8c40ca5bd214f48b893",
}
const stateSource = serializeCanaryState(outgoingState)

const readmeSource = `# fiona.sm

[![Renew by 1 April 1999](https://img.shields.io/badge/x)](https://fiona.sm/canary.asc)

### Check the proof of date

The last line of the statement names a Monero block and its hash:

\`\`\`text
proof of date: monero block 3700000
2852fc32d11b2811025102bb435a0f655fa92769f103d8c40ca5bd214f48b893
\`\`\`

That block is independently checkable:

\`\`\`bash
curl -d '{"params":{"height":3700000}}'
\`\`\`

Explorer: <https://xmrchain.net/block/3700000>.

Substitute the height and hash from the statement you fetched.
`

const roots: string[] = []

beforeEach(() => {
  freezeAt("2026-08-26T12:00:00Z")
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true })
  }
})

function freezeAt(isoInstant: string): void {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(isoInstant))
}

function pinAnchor(root: string, epochs: readonly number[]): void {
  const directory = join(root, "lib/pqc/anchor")
  mkdirSync(directory, { recursive: true })
  for (const epoch of epochs) {
    copyFileSync(
      join("lib/pqc/anchor", `${String(epoch)}.json`),
      join(directory, `${String(epoch)}.json`)
    )
  }
  const pinned = epochs.at(-1) ?? 0
  writeFileSync(
    join(directory, "pin.json"),
    JSON.stringify({
      epoch: pinned,
      sha256: createHash("sha256")
        .update(readFileSync(join(directory, `${String(pinned)}.json`)))
        .digest("hex"),
    })
  )
}

function pinActivePolicy(root: string): void {
  pinAnchor(root, [0, 1])
  const classical = loadAnchor(
    join(root, "lib/pqc/anchor")
  ).policy.identities.find(({ role }) => role === "classical")
  if (!classical) throw new Error("epoch 1 names no classical identity")
  const certificate = join(root, "public", classical.certificate)
  mkdirSync(dirname(certificate), { recursive: true })
  copyFileSync(join("public", classical.certificate), certificate)
  stubClassicalInspector(classical.fingerprint)
}

function stubClassicalInspector(fingerprint: string): void {
  vi.spyOn(checker, "sopChecker").mockReturnValue({
    ...checker.sopChecker(),
    inspectCertificate: () =>
      Promise.resolve({
        fingerprint,
        version: 4,
        uidBindingHashes: [10],
        keys: [
          {
            fingerprint,
            primary: true,
            signing: true,
            certification: true,
            encryption: false,
            algorithmId: 22,
            bindingHash: 10,
            backSignatureHashes: [],
          },
        ],
      }),
  })
}

function fixtureRoot(state = stateSource, readme = readmeSource): string {
  const root = mkdtempSync(join(tmpdir(), "canary-renew-"))
  roots.push(root)
  mkdirSync(join(root, "public"), { recursive: true })
  mkdirSync(join(root, "lib/canary"), { recursive: true })
  pinAnchor(root, [0])
  writeFileSync(join(root, "public/canary.asc"), outgoingStatement)
  writeFileSync(join(root, "public/fiona.asc"), outgoingKey)
  writeFileSync(join(root, canaryStatePath), state)
  writeFileSync(join(root, "README.md"), readme)
  return root
}

function verification(
  clearsigned: string,
  signatureCreatedAt = nowIsoUtc()
): Awaited<ReturnType<typeof verifyClearsignedBlock>> {
  return {
    cleartext: clearsigned.slice(
      "-----BEGIN PGP SIGNED MESSAGE-----\n\n".length,
      clearsigned.indexOf("\n-----BEGIN PGP SIGNATURE-----")
    ),
    armored: clearsigned,
    signatureCreatedAt,
    primaryFingerprint: canary.fingerprint.toLowerCase(),
    signerFingerprint: canary.fingerprint.toLowerCase(),
    hashAlgorithm: 10,
  }
}

const rotatedCard: Partial<RenewDeps> = {
  cardSigningKey: () => Promise.resolve(rotatedFingerprint),
  fingerprintFromPublicKey: () => Promise.resolve(rotatedFingerprint),
  verifyClearsignedBlock: (clearsigned) =>
    Promise.resolve({
      ...verification(clearsigned),
      primaryFingerprint: rotatedFingerprint.toLowerCase(),
      signerFingerprint: rotatedFingerprint.toLowerCase(),
    }),
}

function storedState(root: string): CanaryState {
  return parseCanaryStateText(read(root, canaryStatePath))
}

function stubDeps(
  root: string,
  overrides: Partial<RenewDeps> = {}
): {
  deps: RenewDeps
  signed: string[]
  cardQueries: string[]
  sleeps: number[]
} {
  const signed: string[] = []
  const cardQueries: string[] = []
  const sleeps: number[] = []
  const deps: RenewDeps = {
    root,
    sleep: (milliseconds) => {
      sleeps.push(milliseconds)
      return Promise.resolve()
    },
    fetchConfirmedBlock: () =>
      Promise.resolve({ hash: blockHash, height: renewedHeight }),
    cardSigningKey: () => {
      cardQueries.push(canary.fingerprint)
      return Promise.resolve(canary.fingerprint)
    },
    exportPublicKey: () => Promise.resolve(publicKeyArmor),
    clearsignWithCard: (plaintext, _key, label, _logger) => {
      signed.push(label)
      return Promise.resolve(
        `-----BEGIN PGP SIGNED MESSAGE-----\n\n${plaintext}\n-----BEGIN PGP SIGNATURE-----\nstub\n-----END PGP SIGNATURE-----\n`
      )
    },
    verifyClearsignedBlock: (clearsigned) =>
      Promise.resolve(verification(clearsigned)),
    canonicalArmor: (armored) => Promise.resolve(armored),
    fingerprintFromPublicKey: () => Promise.resolve(canary.fingerprint),
    algorithmFromPublicKey: () => Promise.resolve("Ed25519"),
    binaryFromPublicKey: () =>
      Promise.resolve(new Uint8Array([0x98, 0x33, 0x16])),
    primaryUserIdFromPublicKey: () =>
      Promise.resolve(`${canary.name} <${canary.email}>`),
    loadedCanarySignedAt: "1999-01-01T00:00:00Z",
    ...overrides,
  }

  return { deps, signed, cardQueries, sleeps }
}

function stagedFiles(root: string): string[] {
  return readdirSync(root, { recursive: true })
    .map((entry) => String(entry))
    .filter((entry) => entry.endsWith(".tmp"))
}

function backupFiles(root: string): string[] {
  return readdirSync(root, { recursive: true })
    .map((entry) => String(entry))
    .filter((entry) => entry.endsWith(".prev"))
}

function read(root: string, relative: string): string {
  return readFileSync(join(root, relative), "utf8")
}

async function rejectionMessage(promise: Promise<unknown>): Promise<string> {
  try {
    await promise
  } catch (error) {
    return error instanceof Error ? error.message : "Not an error"
  }

  throw new Error("Expected the renewal to reject")
}

const live = { days: 90, dryRun: false, rotate: false }

function stubPublishedClassicalInspector(): void {
  const classical = loadAnchor().policy.identities.find(
    ({ role }) => role === "classical"
  )
  if (!classical)
    throw new Error("the pinned policy names no classical identity")
  stubClassicalInspector(classical.fingerprint)
}

describe("renewCanary", () => {
  it.each([
    ["a decade, which is #225's recorded mutation", 3650],
    ["one more than the bound", 367],
    ["zero", 0],
    ["negative", -1],
    ["fractional", 90.5],
    ["not a number at all", Number.NaN],
    ["infinite", Number.POSITIVE_INFINITY],
  ])("refuses %s before anything is signed", async (_label, days) => {
    const root = fixtureRoot()
    const { deps, signed } = stubDeps(root)

    await expect(renewCanary({ ...live, days }, deps)).rejects.toThrow(
      /Days must be a whole number from 1 to 366/
    )
    expect(signed).toEqual([])
    expect(read(root, "public/canary.asc")).toBe(outgoingStatement)
  })

  it("refuses an unchecked window on the dry run too", async () => {
    const root = fixtureRoot()
    const { deps } = stubDeps(root)

    await expect(
      renewCanary({ days: 3650, dryRun: true, rotate: false }, deps)
    ).rejects.toThrow(/Days must be a whole number from 1 to 366/)
  })

  it("accepts the bound itself, and the CLI's default", async () => {
    const root = fixtureRoot()
    const { deps } = stubDeps(root)

    for (const days of [1, 90, 366]) {
      await expect(
        renewCanary({ days, dryRun: true, rotate: false }, deps)
      ).resolves.toContain("renew")
    }
  })

  it("aborts after the statement touch when its signature time is not the signed minute", async () => {
    const root = fixtureRoot()
    const { deps, signed } = stubDeps(root, {
      verifyClearsignedBlock: (clearsigned) =>
        Promise.resolve(verification(clearsigned, "1999-01-01T00:00:00Z")),
    })

    await expect(renewCanary(live, deps)).rejects.toThrow(
      /is outside the signed minute/
    )
    expect(signed).toEqual(["public/canary.asc"])
    expect(read(root, "public/canary.asc")).toBe(outgoingStatement)
    expect(existsSync(join(root, "public/.well-known/security.txt"))).toBe(
      false
    )
  })

  it("waits for the next utc minute when the run starts too late in the minute", async () => {
    freezeAt("2026-08-26T12:00:55Z")
    const root = fixtureRoot()
    const order: string[] = []
    const { deps, signed } = stubDeps(root, {
      sleep: (milliseconds) => {
        order.push(`sleep ${milliseconds}`)
        vi.setSystemTime(new Date(Date.now() + milliseconds))
        return Promise.resolve()
      },
      cardSigningKey: () => {
        order.push("card")
        return Promise.resolve(canary.fingerprint)
      },
    })

    const output = await renewCanary(live, deps)

    expect(order).toEqual(["card", "sleep 5000"])
    expect(signed).toEqual([
      "public/canary.asc",
      "public/.well-known/security.txt",
    ])
    expect(read(root, "public/canary.asc")).toContain(
      "as of 26 august 2026 12:01 utc"
    )
    expect(storedState(root).signedAt).toBe("2026-08-26T12:01:00Z")
    expect(output).toContain("signedAt 2026-08-26T12:01:00Z")
  })

  it("measures the minute after the card query and rehearsal, immediately before the statement is built", async () => {
    freezeAt("2026-08-26T12:00:00Z")
    const root = fixtureRoot()
    const sleeps: number[] = []
    const { deps } = stubDeps(root, {
      sleep: (milliseconds) => {
        sleeps.push(milliseconds)
        vi.setSystemTime(new Date(Date.now() + milliseconds))
        return Promise.resolve()
      },
      cardSigningKey: () => {
        vi.setSystemTime(new Date("2026-08-26T12:00:50Z"))
        return Promise.resolve(canary.fingerprint)
      },
    })

    const output = await renewCanary(live, deps)

    expect(sleeps).toEqual([10_000])
    expect(output).toContain("signedAt 2026-08-26T12:01:00Z")
  })

  it("does not wait when the utc minute still has room for the signing latency", async () => {
    freezeAt("2026-08-26T12:00:05Z")
    const root = fixtureRoot()
    const { deps, sleeps } = stubDeps(root)

    const output = await renewCanary(live, deps)

    expect(sleeps).toEqual([])
    expect(read(root, "public/canary.asc")).toContain(
      "as of 26 august 2026 12:00 utc"
    )
    expect(storedState(root).signedAt).toBe("2026-08-26T12:00:05Z")
    expect(output).toContain("signedAt 2026-08-26T12:00:05Z")
  })

  it("holds the wait threshold at second 40, leaving twenty seconds for the touch", async () => {
    const root = fixtureRoot()
    freezeAt("2026-08-26T12:00:39Z")
    const early = stubDeps(root)

    await renewCanary(live, early.deps)

    expect(early.sleeps).toEqual([])

    const lateRoot = fixtureRoot()
    freezeAt("2026-08-26T12:00:40Z")
    const late = stubDeps(lateRoot)

    await renewCanary(live, late.deps)

    expect(late.sleeps).toEqual([20_000])
  })

  it("captures the signing instant after the monero fetch and the card query", async () => {
    freezeAt("2026-08-26T12:00:00Z")
    const root = fixtureRoot()
    const fetchInstants: string[] = []
    const { deps, signed } = stubDeps(root, {
      fetchConfirmedBlock: (checkedAt) => {
        fetchInstants.push(String(checkedAt))
        vi.setSystemTime(new Date("2026-08-26T12:01:00Z"))
        return Promise.resolve({ hash: blockHash, height: renewedHeight })
      },
      cardSigningKey: () => {
        vi.setSystemTime(new Date("2026-08-26T12:02:00Z"))
        return Promise.resolve(canary.fingerprint)
      },
    })

    const output = await renewCanary(live, deps)

    expect(fetchInstants).toEqual(["2026-08-26T12:00:00Z"])
    expect(signed).toEqual([
      "public/canary.asc",
      "public/.well-known/security.txt",
    ])
    expect(read(root, "public/canary.asc")).toContain(
      "as of 26 august 2026 12:02 utc"
    )
    expect(storedState(root).signedAt).toBe("2026-08-26T12:02:00Z")
    expect(output).toContain("signedAt 2026-08-26T12:02:00Z")
  })

  it("records the signature packet creation time when the touch lands inside the signed minute", async () => {
    freezeAt("2026-08-26T12:00:00Z")
    const packetSignedAt = "2026-08-26T12:00:11Z"
    const root = fixtureRoot()
    const { deps, signed } = stubDeps(root, {
      verifyClearsignedBlock: (clearsigned) =>
        Promise.resolve(verification(clearsigned, packetSignedAt)),
    })

    const output = await renewCanary(live, deps)

    expect(signed).toEqual([
      "public/canary.asc",
      "public/.well-known/security.txt",
    ])
    expect(storedState(root).signedAt).toBe(packetSignedAt)
    expect(read(root, "public/canary.asc")).toContain(
      "as of 26 august 2026 12:00 utc"
    )
    expect(output).toContain(`signedAt ${packetSignedAt}`)
  })

  it("aborts before the security.txt touch when the signature packet crosses the signed minute", async () => {
    freezeAt("2026-08-26T12:00:59Z")
    const root = fixtureRoot()
    const { deps, signed } = stubDeps(root, {
      verifyClearsignedBlock: (clearsigned) =>
        Promise.resolve(verification(clearsigned, "2026-08-26T12:01:00Z")),
    })

    await expect(renewCanary(live, deps)).rejects.toThrow(
      /is outside the signed minute[\s\S]*Re-run the renewal/
    )
    expect(signed).toEqual(["public/canary.asc"])
    expect(read(root, canaryStatePath)).toBe(stateSource)
    expect(existsSync(join(root, "public/.well-known/security.txt"))).toBe(
      false
    )
  })

  it("returns plaintext on dry-run with the confirmed monero block hash", async () => {
    stubPublishedClassicalInspector()
    const block = {
      hash: blockHash,
      height: renewedHeight,
      timestamp: Math.floor(Date.now() / 1000) - 20 * 60,
    }
    vi.stubGlobal("fetch", (input: string | URL) => {
      const url = String(input)
      const body = url.includes("json_rpc")
        ? { result: { block_header: block } }
        : url.includes("/blocks/")
          ? [block]
          : { height: renewedHeight + 1 + confirmationDepth }
      return Promise.resolve(
        new Response(JSON.stringify(body), {
          status: 200,
          headers: { "content-type": "application/json" },
        })
      )
    })

    const text = await renewCanary({
      days: 90,
      dryRun: true,
      rotate: false,
    })

    expect(text).toContain("i am fiona <mail@fiona.sm>.")
    expect(text).toContain(`proof of date: monero block ${renewedHeight}`)
    expect(text).toContain(blockHash)
    expect(text).not.toContain("BEGIN PGP SIGNATURE")
    expect(text).not.toContain("headline")
  })

  it("names the pinned policy's keys on a dry run only when custody is chosen", async () => {
    const root = fixtureRoot()
    pinActivePolicy(root)
    const { deps, cardQueries } = stubDeps(root)
    const pinned = loadAnchor(join(root, "lib/pqc/anchor"))

    const unnamed = await renewCanary({ ...live, dryRun: true }, deps)
    const named = await renewCanary(
      { ...live, dryRun: true, custody: "classical" },
      deps
    )

    expect(unnamed).not.toContain("signing keys named by")
    expect(named).toContain(
      `signing keys named by trust policy epoch 1, sha256:${pinned.sha256}:`
    )
    for (const identity of pinned.policy.identities) {
      expect(named).toContain(`${identity.role}: ${identity.fingerprint}`)
    }
    expect(named).toContain(
      "1. i have sole control of the private key matching the classical fingerprint listed above."
    )
    expect(cardQueries).toEqual([])
  })

  it("fails dry-run when monerospace is unavailable", async () => {
    stubPublishedClassicalInspector()
    vi.stubGlobal("fetch", () =>
      Promise.resolve(
        new Response(null, { status: 503, statusText: "Unavailable" })
      )
    )

    await expect(
      renewCanary({ days: 90, dryRun: true, rotate: false })
    ).rejects.toThrow(/Failed to fetch the chain tip/)
  })

  it("writes every published file, archives the outgoing pair, and leaves no staged file", async () => {
    const root = fixtureRoot()
    const { deps, signed } = stubDeps(root)

    const output = await renewCanary(live, deps)

    expect(signed).toEqual([
      "public/canary.asc",
      "public/.well-known/security.txt",
    ])
    expect(read(root, "public/fiona.asc")).toBe(publicKeyArmor)
    expect(read(root, "public/canary.asc")).toContain("i am fiona")
    expect(read(root, "public/.well-known/security.txt")).toContain("Expires:")
    expect(read(root, "public/security-policy.txt")).toContain(canary.email)
    expect(existsSync(join(root, `public${wkdKeyHref(canary.email)}`))).toBe(
      true
    )
    expect(read(root, `public${wkdPolicyHref}`)).toBeTruthy()
    expect(existsSync(join(root, "public/llms.txt"))).toBe(false)
    expect(read(root, `public/canary/${canary.signedOn}.asc`)).toBe(
      outgoingStatement
    )
    expect(read(root, `public/canary/${canary.signedOn}.key.asc`)).toBe(
      outgoingKey
    )
    expect(storedState(root)).toEqual({
      fingerprint: canary.fingerprint,
      priorFingerprints: [],
      algorithm: "Ed25519",
      signedAt: nowIsoUtc(),
      renewBy: addIsoDays(todayIsoUtc(), live.days),
      previousStatementHash: sha256Hex(Buffer.from(outgoingStatement)),
      moneroBlockHeight: renewedHeight,
      moneroBlockHash: blockHash,
    })
    expect(read(root, "public/canary.asc")).toContain(
      "previous statement: sha256:"
    )
    expect(read(root, "README.md")).toContain("[![Renew by ")
    expect(read(root, "README.md")).not.toContain("1 April 1999")
    expect(read(root, "README.md")).toContain(
      `proof of date: monero block ${renewedHeight}`
    )
    expect(read(root, "README.md")).toContain(blockHash)
    expect(read(root, "README.md")).toContain(`"height":${renewedHeight}`)
    expect(read(root, "README.md")).toContain(
      `https://xmrchain.net/block/${renewedHeight}`
    )
    expect(stagedFiles(root)).toEqual([])
    expect(backupFiles(root)).toEqual([])
    expect(output).toContain(`Archived public/canary/${canary.signedOn}.asc`)
    expect(output).not.toContain("resign-pqc")
    expect(output).toContain(
      "Next: run the justfile recipes check-merge and test-e2e\n"
    )
    expect(read(root, "signature.txt")).not.toContain("Post-quantum")
  })

  it("prints the pinned post-quantum policy digest in the email signature once a policy is active", async () => {
    const root = fixtureRoot()
    pinActivePolicy(root)
    const { deps } = stubDeps(root)
    const digest = createHash("sha256")
      .update(readFileSync("lib/pqc/anchor/1.json"))
      .digest("hex")

    const output = await renewCanary(live, deps)

    expect(output).toMatch(
      /Next: run the justfile recipe resign-pqc;[^\n]*\nThen: run the justfile recipes check-merge and test-e2e\n/u
    )
    expect(read(root, "signature.txt")).toContain(
      `Post-quantum trust policy, epoch 1 (fiona.sm/crypto/policy/1.json): sha256 ${digest}`
    )
    expect(read(root, "signature.html")).toContain(digest)
  })

  it("treats a missing public/canary.asc as the first statement of a fresh chain on a dry run", async () => {
    const root = fixtureRoot()
    rmSync(join(root, "public/canary.asc"))
    const { deps } = stubDeps(root)

    const text = await renewCanary({ ...live, dryRun: true }, deps)

    expect(text).not.toMatch(/previous statement/i)
    expect(text).toContain("proof of date: monero block")
  })

  it("archives nothing and still produces the new pair on a fresh chain", async () => {
    const root = fixtureRoot()
    rmSync(join(root, "public/canary.asc"))
    const { deps, signed } = stubDeps(root)

    const output = await renewCanary(live, deps)

    expect(signed).toEqual([
      "public/canary.asc",
      "public/.well-known/security.txt",
    ])
    expect(read(root, "public/fiona.asc")).toBe(publicKeyArmor)
    expect(read(root, "public/canary.asc")).toContain("i am fiona")
    expect(read(root, "public/canary.asc")).not.toContain("previous statement:")
    expect(existsSync(join(root, "public/canary"))).toBe(false)
    expect(storedState(root).signedAt.slice(0, 10)).toBe(todayIsoUtc())
    expect(storedState(root)).not.toHaveProperty("previousStatementHash")
    expect(stagedFiles(root)).toEqual([])
    expect(backupFiles(root)).toEqual([])
    expect(output).not.toContain("Archived public/canary")
    expect(output).toContain("nothing archived")
  })

  it("propagates a real failure reading the outgoing statement instead of treating it as absent", async () => {
    const root = fixtureRoot()
    rmSync(join(root, "public/canary.asc"))
    mkdirSync(join(root, "public/canary.asc"))
    const { deps, signed, cardQueries } = stubDeps(root)

    await expect(renewCanary(live, deps)).rejects.toThrow()

    expect(cardQueries).toEqual([])
    expect(signed).toEqual([])
  })

  it("refuses a signing key that does not match the published canary, before any touch", async () => {
    const root = fixtureRoot()
    const { deps, signed } = stubDeps(root, {
      fingerprintFromPublicKey: () => Promise.resolve(rotatedFingerprint),
    })

    await expect(renewCanary(live, deps)).rejects.toThrow(
      /legacy, re-run with --rotate;\nonce it is active, --rotate is refused/u
    )

    expect(signed).toEqual([])
    expect(read(root, "public/canary.asc")).toBe(outgoingStatement)
    expect(existsSync(join(root, "public/canary"))).toBe(false)
  })

  it("refuses to start while another renewal or manifest signing holds the lock", async () => {
    const root = fixtureRoot()
    writeFileSync(join(root, signingLockName), "123\n")
    const { deps, signed, cardQueries } = stubDeps(root)

    await expect(renewCanary(live, deps)).rejects.toThrow(
      /is running, or one was interrupted/u
    )
    expect(cardQueries).toEqual([])
    expect(signed).toEqual([])
    expect(read(root, signingLockName)).toBe("123\n")
  })

  it("releases the lock after a renewal, so the next one can start", async () => {
    const root = fixtureRoot()
    const { deps } = stubDeps(root)

    await renewCanary(live, deps)
    expect(existsSync(join(root, signingLockName))).toBe(false)
  })

  it("refuses when the canary state file is not the one this process loaded", async () => {
    const root = fixtureRoot()
    const { deps, cardQueries } = stubDeps(root, {
      loadedCanarySignedAt: "1998-01-01T00:00:00Z",
    })

    await expect(renewCanary(live, deps)).rejects.toThrow(
      /changed after this renewal loaded it/u
    )
    expect(cardQueries).toEqual([])
    expect(existsSync(join(root, signingLockName))).toBe(false)
  })

  it("spends no touch when the new canary state would not validate", async () => {
    const root = fixtureRoot()
    const { deps, signed } = stubDeps(root, {
      algorithmFromPublicKey: () => Promise.resolve(""),
    })

    await expect(renewCanary(live, deps)).rejects.toThrow(
      new RegExp(`before the first touch: Invalid ${canaryStatePath}`, "u")
    )
    expect(signed).toEqual([])
    expect(read(root, canaryStatePath)).toBe(stateSource)
  })

  it.each([
    ["a digest other than sha-512", { hashAlgorithm: 8 }, /hash algorithm 8/u],
    [
      "another signing key",
      { signerFingerprint: rotatedFingerprint.toLowerCase() },
      new RegExp(`signer ${rotatedFingerprint}`, "u"),
    ],
  ])(
    "writes nothing when the statement signature carries %s",
    async (_label, facts, reason) => {
      const root = fixtureRoot()
      const { deps, signed } = stubDeps(root, {
        verifyClearsignedBlock: (clearsigned) =>
          Promise.resolve({ ...verification(clearsigned), ...facts }),
      })

      await expect(renewCanary(live, deps)).rejects.toThrow(reason)
      expect(signed).toEqual(["public/canary.asc"])
      expect(read(root, "public/canary.asc")).toBe(outgoingStatement)
      expect(read(root, canaryStatePath)).toBe(stateSource)
    }
  )

  it("writes nothing when the statement changes while it is signing", async () => {
    const root = fixtureRoot()
    const { deps } = stubDeps(root, {
      clearsignWithCard: (plaintext) => {
        writeFileSync(join(root, "public/canary.asc"), "concurrent statement")
        return Promise.resolve(
          `-----BEGIN PGP SIGNED MESSAGE-----\n\n${plaintext}\n-----BEGIN PGP SIGNATURE-----\nstub\n-----END PGP SIGNATURE-----\n`
        )
      },
    })

    await expect(renewCanary(live, deps)).rejects.toThrow(
      /changed while this renewal was signing/u
    )
    expect(read(root, "public/canary.asc")).toBe("concurrent statement")
    expect(read(root, canaryStatePath)).toBe(stateSource)
    expect(existsSync(join(root, "public/canary"))).toBe(false)
  })

  it("refuses --rotate while the post-quantum policy is active, before reading the card", async () => {
    const root = fixtureRoot()
    pinActivePolicy(root)
    const { deps, signed, cardQueries } = stubDeps(root, {
      fingerprintFromPublicKey: () => Promise.resolve(rotatedFingerprint),
    })

    const message = await rejectionMessage(
      renewCanary({ ...live, rotate: true }, deps)
    )

    expect(message).toContain("Refusing --rotate")
    expect(message).toContain("Epoch 1 (dual)")
    expect(cardQueries).toEqual([])
    expect(signed).toEqual([])
    expect(read(root, "public/canary.asc")).toBe(outgoingStatement)
    expect(read(root, canaryStatePath)).toBe(stateSource)
    expect(existsSync(join(root, "public/canary"))).toBe(false)
  })

  it.each([true, false])(
    "refuses a renewal (rotate %s) when the pinned policy cannot be read, before the card",
    async (rotate) => {
      const root = fixtureRoot()
      writeFileSync(join(root, "lib/pqc/anchor/pin.json"), "not json")
      const { deps, cardQueries, signed } = stubDeps(root)

      await expect(renewCanary({ ...live, rotate }, deps)).rejects.toThrow(
        /JSON/u
      )
      expect(cardQueries).toEqual([])
      expect(signed).toEqual([])
    }
  )

  it("refuses a rotation to a key that certifies another address, before any touch", async () => {
    const root = fixtureRoot()
    const { deps, signed } = stubDeps(root, {
      fingerprintFromPublicKey: () => Promise.resolve(rotatedFingerprint),
      primaryUserIdFromPublicKey: () =>
        Promise.resolve(`${canary.name} <src@fiona.sm>`),
    })

    const message = await rejectionMessage(
      renewCanary({ ...live, rotate: true }, deps)
    )

    expect(message).toContain("does not certify the canary identity")
    expect(message).toContain(`${canary.name} <${canary.email}>`)
    expect(message).toContain(`${canary.name} <src@fiona.sm>`)
    expect(signed).toEqual([])
    expect(read(root, "public/canary.asc")).toBe(outgoingStatement)
    expect(read(root, "public/fiona.asc")).toBe(outgoingKey)
    expect(read(root, canaryStatePath)).toBe(stateSource)
    expect(existsSync(join(root, "public/canary"))).toBe(false)
  })

  it("checks the key identity even when the fingerprint is unchanged", async () => {
    const root = fixtureRoot()
    const { deps, signed } = stubDeps(root, {
      primaryUserIdFromPublicKey: () =>
        Promise.resolve("Someone Else <x@example.com>"),
    })

    await expect(renewCanary(live, deps)).rejects.toThrow(
      /does not certify the canary identity/
    )
    expect(signed).toEqual([])
    expect(read(root, "public/fiona.asc")).toBe(outgoingKey)
  })

  it("rejects a stale monero block before the card is queried", async () => {
    const root = fixtureRoot()
    const { deps, cardQueries } = stubDeps(root, {
      fetchConfirmedBlock: () =>
        Promise.resolve({ hash: blockHash, height: canary.moneroBlockHeight }),
    })

    await expect(renewCanary(live, deps)).rejects.toThrow(/does not advance/)
    expect(cardQueries).toEqual([])
  })

  it("rejects an implausible monero advance before the card is queried", async () => {
    const root = fixtureRoot()
    const { deps, cardQueries, signed } = stubDeps(root, {
      fetchConfirmedBlock: () =>
        Promise.resolve({
          hash: blockHash,
          height: canary.moneroBlockHeight + 10_000_000,
        }),
    })

    await expect(renewCanary(live, deps)).rejects.toThrow(
      /Monero block advance 10000000 is implausible/
    )
    expect(cardQueries).toEqual([])
    expect(signed).toEqual([])
  })

  it("accepts a monero advance that sits on the plausible ceiling", async () => {
    freezeAt("2026-08-26T12:00:00Z")
    const height = canary.moneroBlockHeight + 1020
    const root = fixtureRoot()
    const { deps } = stubDeps(root, {
      fetchConfirmedBlock: () => Promise.resolve({ hash: blockHash, height }),
    })

    await renewCanary(live, deps)

    expect(storedState(root).moneroBlockHeight).toBe(height)
  })

  it("accepts a different signing key when --rotate is given", async () => {
    const root = fixtureRoot()
    const { deps } = stubDeps(root, rotatedCard)

    const output = await renewCanary({ ...live, rotate: true }, deps)

    expect(output).toContain(`Key rotated from ${canary.fingerprint}`)
    expect(storedState(root).fingerprint).toBe(rotatedFingerprint)
    expect(storedState(root).priorFingerprints).toEqual([canary.fingerprint])
    expect(read(root, canaryStatePath)).toBe(
      serializeCanaryState(storedState(root))
    )
  })

  it("retains prior fingerprints and appends the outgoing fingerprint once on rotation", async () => {
    const prior = "1111111111111111111111111111111111111111"
    const root = fixtureRoot(
      serializeCanaryState({ ...outgoingState, priorFingerprints: [prior] })
    )
    const { deps } = stubDeps(root, rotatedCard)

    await renewCanary({ ...live, rotate: true }, deps)

    expect(storedState(root).priorFingerprints).toEqual([
      prior,
      canary.fingerprint,
    ])
  })

  it("leaves prior fingerprints unchanged without rotation", async () => {
    const prior = "1111111111111111111111111111111111111111"
    const root = fixtureRoot(
      serializeCanaryState({ ...outgoingState, priorFingerprints: [prior] })
    )
    const { deps } = stubDeps(root)

    await renewCanary(live, deps)

    expect(storedState(root).priorFingerprints).toEqual([prior])
  })

  it("rejects invalid existing prior fingerprints before the card is queried", async () => {
    const root = fixtureRoot(
      JSON.stringify({
        ...outgoingState,
        priorFingerprints: [canary.fingerprint],
      })
    )
    const { deps, cardQueries } = stubDeps(root)

    await expect(renewCanary(live, deps)).rejects.toThrow(
      /Rotation is one-way.*retired fingerprint.*current/i
    )
    expect(cardQueries).toEqual([])
  })

  it("rejects duplicate existing prior fingerprints before the card is queried", async () => {
    const prior = "1111111111111111111111111111111111111111"
    const root = fixtureRoot(
      JSON.stringify({ ...outgoingState, priorFingerprints: [prior, prior] })
    )
    const { deps, cardQueries } = stubDeps(root)

    await expect(renewCanary(live, deps)).rejects.toThrow(
      /Duplicate prior fingerprint/
    )
    expect(cardQueries).toEqual([])
  })

  it("refuses to overwrite a same-day archive that holds a different statement", async () => {
    const root = fixtureRoot()
    mkdirSync(join(root, "public/canary"), { recursive: true })
    writeFileSync(
      join(root, `public/canary/${canary.signedOn}.asc`),
      "a different statement"
    )
    const { deps, signed, cardQueries } = stubDeps(root)

    await expect(renewCanary(live, deps)).rejects.toThrow(
      /already holds different content; refusing to overwrite archived history/
    )

    expect(cardQueries).toEqual([])
    expect(signed).toEqual([])
    expect(read(root, `public/canary/${canary.signedOn}.asc`)).toBe(
      "a different statement"
    )
    expect(read(root, "public/canary.asc")).toBe(outgoingStatement)
  })

  it("refuses to overwrite a same-day archived key that holds a different key", async () => {
    const root = fixtureRoot()
    mkdirSync(join(root, "public/canary"), { recursive: true })
    writeFileSync(
      join(root, `public/canary/${canary.signedOn}.asc`),
      outgoingStatement
    )
    writeFileSync(
      join(root, `public/canary/${canary.signedOn}.key.asc`),
      "a different key"
    )
    const { deps, signed, cardQueries } = stubDeps(root)

    await expect(renewCanary(live, deps)).rejects.toThrow(
      `${canary.signedOn}.key.asc already holds different`
    )
    expect(cardQueries).toEqual([])
    expect(signed).toEqual([])
  })

  it("rejects a stray archive filename before the card is queried", async () => {
    const root = fixtureRoot()
    mkdirSync(join(root, "public/canary"), { recursive: true })
    writeFileSync(join(root, "public/canary/2026-13-45.asc"), "impossible")
    const { deps, cardQueries } = stubDeps(root)

    await expect(renewCanary(live, deps)).rejects.toThrow(
      "Invalid archive date 2026-13-45"
    )
    expect(cardQueries).toEqual([])
  })

  it.each([
    ["is not JSON", `${stateSource}}`],
    [
      "carries an unknown field",
      JSON.stringify({ ...outgoingState, signedOn: "1999-01-01" }),
    ],
    [
      "lacks a field",
      JSON.stringify({ ...outgoingState, algorithm: undefined }),
    ],
  ])(
    "refuses before the card query when the canary state file %s",
    async (_label, state) => {
      const root = fixtureRoot(state)
      const { deps, signed, cardQueries } = stubDeps(root)

      const message = await rejectionMessage(renewCanary(live, deps))

      expect(message).toContain(`Invalid ${canaryStatePath}`)
      expect(signed).toEqual([])
      expect(cardQueries).toEqual([])
      expect(read(root, "public/canary.asc")).toBe(outgoingStatement)
      expect(read(root, "public/fiona.asc")).toBe(outgoingKey)
      expect(existsSync(join(root, "public/canary"))).toBe(false)
      expect(existsSync(join(root, "signature.txt"))).toBe(false)
      expect(stagedFiles(root)).toEqual([])
    }
  )

  it("spends no touch when the readme has lost its renew-by badge", async () => {
    const root = fixtureRoot(stateSource, "# fiona.sm\n\nprose\n")
    const { deps, signed } = stubDeps(root)

    const message = await rejectionMessage(renewCanary(live, deps))

    expect(message).toContain("Missing renew-by badge in README")
    expect(signed).toEqual([])
    expect(read(root, "public/canary.asc")).toBe(outgoingStatement)
    expect(existsSync(join(root, "public/canary"))).toBe(false)
  })

  it("spends no touch when the readme badge line is unterminated", async () => {
    const root = fixtureRoot(
      stateSource,
      "# fiona.sm\n\n[![Renew by 1 April 1999](https://img.shields.io/badge/x)](https://fiona.sm/canary.asc)"
    )
    const { deps, signed } = stubDeps(root)

    const message = await rejectionMessage(renewCanary(live, deps))

    expect(message).toContain("Unterminated renew-by badge in README")
    expect(signed).toEqual([])
    expect(read(root, "public/canary.asc")).toBe(outgoingStatement)
  })

  it("spends no touch when the algorithm cannot be read from the exported key", async () => {
    const root = fixtureRoot()
    const { deps, signed, cardQueries } = stubDeps(root, {
      algorithmFromPublicKey: () =>
        Promise.reject(
          new Error("Public key is not exactly one armored block")
        ),
    })

    const message = await rejectionMessage(renewCanary(live, deps))

    expect(message).toContain("Public key is not exactly one armored block")
    expect(cardQueries).toEqual([canary.fingerprint])
    expect(signed).toEqual([])
    expect(read(root, "public/canary.asc")).toBe(outgoingStatement)
  })

  it("spends no touch when the binary wkd key cannot be derived", async () => {
    const root = fixtureRoot()
    const { deps, signed } = stubDeps(root, {
      binaryFromPublicKey: () =>
        Promise.reject(
          new Error("Public key carries text outside the armored block")
        ),
    })

    const message = await rejectionMessage(renewCanary(live, deps))

    expect(message).toContain("carries text outside the armored block")
    expect(signed).toEqual([])
    expect(existsSync(join(root, `public${wkdKeyHref(canary.email)}`))).toBe(
      false
    )
  })

  it("rolls every replaced file back when a write fails midway", async () => {
    const root = fixtureRoot()
    mkdirSync(join(root, "signature.txt"), { recursive: true })
    const { deps } = stubDeps(root)

    const message = await rejectionMessage(renewCanary(live, deps))

    expect(message).toContain("Renewal failed while replacing")
    expect(message).toContain("signature.txt")
    expect(message).toContain("public/canary.asc")
    expect(message).toContain("Nothing is half-published")
    expect(read(root, "public/canary.asc")).toBe(outgoingStatement)
    expect(read(root, "public/fiona.asc")).toBe(outgoingKey)
    expect(read(root, canaryStatePath)).toBe(stateSource)
    expect(read(root, "README.md")).toBe(readmeSource)
    expect(existsSync(join(root, "public/.well-known/security.txt"))).toBe(
      false
    )
    expect(existsSync(join(root, `public/canary/${canary.signedOn}.asc`))).toBe(
      false
    )
    expect(stagedFiles(root)).toEqual([])
    expect(backupFiles(root)).toEqual([])
  })

  it("renews cleanly on the next run once the failed write is fixed", async () => {
    const root = fixtureRoot()
    mkdirSync(join(root, "signature.txt"), { recursive: true })
    const first = stubDeps(root)

    await expect(renewCanary(live, first.deps)).rejects.toThrow(
      /Renewal failed while replacing/
    )

    rmSync(join(root, "signature.txt"), { recursive: true })
    const second = stubDeps(root)

    const output = await renewCanary(live, second.deps)

    expect(output).toContain(`Archived public/canary/${canary.signedOn}.asc`)
    expect(read(root, `public/canary/${canary.signedOn}.asc`)).toBe(
      outgoingStatement
    )
    expect(read(root, `public/canary/${canary.signedOn}.key.asc`)).toBe(
      outgoingKey
    )
    expect(storedState(root).signedAt.slice(0, 10)).toBe(todayIsoUtc())
    expect(backupFiles(root)).toEqual([])
  })

  it("names the same failure on a re-run instead of refusing the archive", async () => {
    const root = fixtureRoot()
    mkdirSync(join(root, "signature.txt"), { recursive: true })
    const first = stubDeps(root)

    await expect(renewCanary(live, first.deps)).rejects.toThrow(
      /Renewal failed while replacing/
    )

    const second = stubDeps(root)
    const message = await rejectionMessage(renewCanary(live, second.deps))

    expect(message).toContain("Renewal failed while replacing")
    expect(message).toContain("signature.txt")
    expect(message).not.toContain("refusing to overwrite archived history")
  })

  it("refuses before the block fetch and the card query on the published statement's own utc day", async () => {
    freezeAt(`${canary.signedOn}T23:30:00Z`)
    const root = fixtureRoot()
    const { deps, signed, cardQueries } = stubDeps(root)
    const fetchConfirmedBlock = vi.fn(deps.fetchConfirmedBlock)

    const message = await rejectionMessage(
      renewCanary(live, { ...deps, fetchConfirmedBlock })
    )

    expect(message).toContain(
      `public/canary/${canary.signedOn}.asc can archive only one statement`
    )
    expect(fetchConfirmedBlock).not.toHaveBeenCalled()
    expect(cardQueries).toEqual([])
    expect(signed).toEqual([])
    expect(read(root, "public/canary.asc")).toBe(outgoingStatement)
  })

  it("refuses before the card query when a previous renewal left an original behind", async () => {
    const root = fixtureRoot()
    writeFileSync(join(root, "public/canary.asc.prev"), outgoingStatement)
    const { deps, signed, cardQueries } = stubDeps(root)

    const message = await rejectionMessage(renewCanary(live, deps))

    expect(message).toContain("A previous renewal left")
    expect(message).toContain("public/canary.asc.prev")
    expect(cardQueries).toEqual([])
    expect(signed).toEqual([])
    expect(read(root, "public/canary.asc")).toBe(outgoingStatement)
  })

  it("keeps a .prev file that appeared after the stranded-file check instead of replacing it", async () => {
    const root = fixtureRoot()
    const intruder = "a copy someone else placed mid-run"
    const { deps } = stubDeps(root, {
      cardSigningKey: () => {
        writeFileSync(join(root, "public/canary.asc.prev"), intruder)
        return Promise.resolve(canary.fingerprint)
      },
    })

    const message = await rejectionMessage(renewCanary(live, deps))

    expect(message).toContain("public/canary.asc.prev")
    expect(read(root, "public/canary.asc.prev")).toBe(intruder)
    expect(read(root, "public/canary.asc")).toBe(outgoingStatement)
  })

  it("refuses before the card query when an interrupted renewal left a staged file", async () => {
    const root = fixtureRoot()
    writeFileSync(join(root, "README.md.tmp"), "staged by an interrupted run")
    const { deps, signed, cardQueries } = stubDeps(root)

    const message = await rejectionMessage(renewCanary(live, deps))

    expect(message).toContain("A previous renewal was interrupted")
    expect(message).toContain(join(root, "README.md.tmp"))
    expect(message).toContain("Delete each file above")
    expect(cardQueries).toEqual([])
    expect(signed).toEqual([])
    expect(read(root, "README.md.tmp")).toBe("staged by an interrupted run")
  })

  it("refuses before either touch when the certificate is not in gpg's armor", async () => {
    const root = fixtureRoot()
    const { deps, signed } = stubDeps(root, {
      canonicalArmor: (armored) =>
        Promise.resolve(
          armored === publicKeyArmor ? `${armored}canonical\n` : armored
        ),
    })

    const message = await rejectionMessage(renewCanary(live, deps))

    expect(message).toContain(
      "public/fiona.asc would not be in the canonical armor"
    )
    expect(message).toContain("Nothing has been signed.")
    expect(signed).toEqual([])
    expect(read(root, "public/fiona.asc")).toBe(outgoingKey)
  })

  it("writes nothing and asks for no second touch when a signature comes back outside gpg's armor", async () => {
    const root = fixtureRoot()
    const { deps, signed } = stubDeps(root, {
      canonicalArmor: (armored) =>
        Promise.resolve(armored.replace("\nstub\n", "\n")),
    })

    const message = await rejectionMessage(renewCanary(live, deps))

    expect(message).toContain(
      "public/canary.asc would not be in the canonical armor"
    )
    expect(message).toContain("Nothing was written.")
    expect(signed).toEqual(["public/canary.asc"])
    expect(read(root, "public/canary.asc")).toBe(outgoingStatement)
    expect(stagedFiles(root)).toEqual([])
  })
})

describe("candidate canary renewal", () => {
  async function prepare() {
    const source = fixtureRoot()
    const candidate = fixtureRoot()
    const userIDs = [{ name: "TEST-ONLY", email: "fixture@example.invalid" }]
    const { publicKey: mailArmor } = await generateKey({
      type: "curve25519",
      userIDs,
    })
    const mail = await fingerprintFromPublicKey(mailArmor)
    const mailPath = "/retained-mail.asc"
    writeFileSync(join(candidate, "public", mailPath), mailArmor)
    const key = await generateKey({
      type: "ecc",
      curve: "nistP521",
      userIDs,
      subkeys: [{ sign: true }, { sign: true }],
      format: "object",
    })
    const [subkey, spare] = key.publicKey.getSubkeys()
    if (!subkey || !spare) throw new Error("Missing fixture signing subkey")
    const primary = key.publicKey.getFingerprint().toUpperCase()
    const selected = subkey.getFingerprint().toUpperCase()
    const anchor = loadAnchor()
    const pinned = {
      ...anchor,
      policy: {
        ...anchor.policy,
        correspondence: {
          fingerprint: mail.toLowerCase(),
          certificate: mailPath,
          certificateSha256: sha256Hex(Buffer.from(mailArmor)),
          encryptionKey: "c".repeat(40),
          algorithm: 18 as const,
        },
      },
    }
    const context = {
      root: candidate,
      pinned,
      primary,
      selected,
      certificate: key.publicKey.armor(),
    }
    const load = vi
      .spyOn(profile, "loadSigningContext")
      .mockResolvedValue(context)
    const signFixture = vi.fn(async (text: string, signer: Subkey = subkey) =>
      sign({
        message: await createCleartextMessage({ text }),
        signingKeys: key.privateKey,
        signingKeyIDs: [signer.getKeyID()],
      })
    )
    const { deps } = stubDeps(source, {
      cardSigningKey: () => Promise.resolve(selected),
      exportPublicKey: () => Promise.resolve(key.publicKey.armor()),
      fingerprintFromPublicKey,
      binaryFromPublicKey,
      verifyClearsignedBlock,
      clearsignWithCard: (text) => signFixture(text),
    })
    return {
      options: { ...live, candidateRoot: candidate },
      source,
      candidate,
      context,
      load,
      signFixture,
      spare,
      deps,
      mailArmor,
      mailPath,
    }
  }

  function terminal(answer: (question: string) => string) {
    const io = new PassThrough()
    Object.defineProperty(io, "isTTY", { value: true })
    vi.spyOn(process, "stdin", "get").mockReturnValue(
      io as unknown as typeof process.stdin
    )
    vi.spyOn(process, "stderr", "get").mockReturnValue(
      io as unknown as typeof process.stderr
    )
    vi.spyOn(readline.Interface.prototype, "question").mockImplementation(
      (question) => Promise.resolve(answer(question))
    )
  }

  function reviewedDigest(question: string) {
    const digest = /SHA-256 ([0-9a-f]{64})/u.exec(question)?.[1]
    if (!digest) throw new Error("Missing review digest")
    return digest
  }

  it("rejects a plain rotation flag or a pin change before contacting a signer", async () => {
    const f = await prepare()
    await expect(
      renewCanary({ ...f.options, rotate: true }, f.deps)
    ).rejects.toThrow("without --rotate")
    expect(f.load).not.toHaveBeenCalled()
    f.load.mockResolvedValueOnce(f.context).mockResolvedValueOnce({
      ...f.context,
      pinned: { ...f.context.pinned, sha256: "f".repeat(64) },
    })
    await expect(renewCanary(f.options, f.deps)).rejects.toThrow(
      "policy changed"
    )
    expect(f.signFixture).not.toHaveBeenCalled()
  })

  it.each([
    "slot",
    "primary",
    "mail bytes",
    "missing mail",
    "mail fingerprint",
  ] as const)("rejects an incorrect %s before signing", async (detail) => {
    const f = await prepare()
    const fingerprint =
      detail === "primary"
        ? () => Promise.resolve(canary.fingerprint)
        : async (armor: string) =>
            detail === "mail fingerprint" && armor === f.mailArmor
              ? f.context.primary
              : fingerprintFromPublicKey(armor)
    if (detail === "mail bytes")
      writeFileSync(join(f.candidate, "public", f.mailPath), "changed")
    if (detail === "missing mail")
      rmSync(join(f.candidate, "public", f.mailPath))
    const deps = {
      ...f.deps,
      fingerprintFromPublicKey: fingerprint,
      ...(detail === "slot"
        ? { cardSigningKey: () => Promise.resolve(f.context.primary) }
        : {}),
    }
    await expect(renewCanary(f.options, deps)).rejects.toThrow(
      /card signing slot and primary|correspondence certificate differs|correspondence primary differs/u
    )
    expect(f.signFixture).not.toHaveBeenCalled()
    expect(read(f.source, "public/canary.asc")).toBe(outgoingStatement)
  })

  it.each(["no terminal", "wrong digest", "changed input"] as const)(
    "preserves the candidate and source on %s",
    async (cause) => {
      const f = await prepare()
      if (cause === "no terminal") {
        vi.spyOn(process, "stdin", "get").mockReturnValue(
          new PassThrough() as unknown as typeof process.stdin
        )
      } else {
        terminal((question) => {
          if (cause === "wrong digest") return "unreviewed"
          const file = /Review (.+) with an independent viewer/u.exec(
            question
          )?.[1]
          if (!file) throw new Error("Missing frozen input path")
          rmSync(file)
          writeFileSync(file, "changed")
          return reviewedDigest(question)
        })
      }
      await expect(renewCanary(f.options, f.deps)).rejects.toThrow(
        /interactive owner terminal|reviewed digest differs|frozen input changed/u
      )
      expect(f.signFixture).not.toHaveBeenCalled()
      for (const root of [f.source, f.candidate])
        expect(read(root, "public/canary.asc")).toBe(outgoingStatement)
    }
  )

  it("writes the exact reviewed inputs, signed wrappers and digests only to the candidate while retaining mail discovery", async () => {
    const f = await prepare()
    terminal(reviewedDigest)
    await renewCanary(f.options, f.deps)
    expect(f.signFixture).toHaveBeenCalledTimes(2)
    const review = readdirSync(f.candidate).find((path) =>
      path.startsWith("canary-review-")
    )
    if (!review) throw new Error("Missing candidate review files")
    for (const [index, path] of [
      "public/canary.asc",
      "public/.well-known/security.txt",
    ].entries()) {
      const frozen = join(review, basename(path))
      const wrapper = read(f.candidate, path)
      expect(read(f.candidate, frozen + ".unsigned")).toBe(
        f.signFixture.mock.calls[index]?.[0]
      )
      expect(read(f.candidate, frozen + ".signed")).toBe(wrapper)
      expect(read(f.candidate, frozen + ".sha256")).toBe(
        sha256Hex(Buffer.from(wrapper)) + "\n"
      )
    }
    const signature = read(f.candidate, "signature.txt").replaceAll("  ", " ")
    expect(signature).toContain(
      `Mail encryption fingerprint: ${fingerprintLine(await fingerprintFromPublicKey(f.mailArmor))}`
    )
    expect(signature).toContain(
      `Site signing fingerprint: ${fingerprintLine(f.context.primary)}`
    )
    expect(read(f.candidate, "public/fiona.asc")).toBe(f.context.certificate)
    expect(read(f.candidate, "public/.well-known/security.txt")).toContain(
      f.mailPath
    )
    expect(
      readFileSync(join(f.candidate, "public", wkdKeyHref(canary.email)))
    ).toEqual(Buffer.from(await binaryFromPublicKey(f.mailArmor)))
    expect(read(f.source, "public/canary.asc")).toBe(outgoingStatement)
    expect(read(f.source, "public/fiona.asc")).toBe(outgoingKey)
  })

  it("rejects a valid signature from the spare when the daily subkey was selected", async () => {
    const f = await prepare()
    terminal(reviewedDigest)
    const deps = {
      ...f.deps,
      clearsignWithCard: (text: string) => f.signFixture(text, f.spare),
    }
    await expect(renewCanary(f.options, deps)).rejects.toThrow(
      "verified signer or digest differs"
    )
    expect(read(f.candidate, "public/canary.asc")).toBe(outgoingStatement)
  })

  it.each([
    ["primary", { primaryFingerprint: "f".repeat(40) }],
    ["hash algorithm", { hashAlgorithm: 9 }],
  ])(
    "rejects a verified signature whose %s differs from the selection",
    async (_label, facts) => {
      const f = await prepare()
      terminal(reviewedDigest)
      const deps: RenewDeps = {
        ...f.deps,
        verifyClearsignedBlock: async (clearsigned, key) => ({
          ...(await verifyClearsignedBlock(clearsigned, key)),
          ...facts,
        }),
      }
      await expect(renewCanary(f.options, deps)).rejects.toThrow(
        "verified signer or digest differs"
      )
      expect(read(f.candidate, "public/canary.asc")).toBe(outgoingStatement)
    }
  )

  it("rejects a valid signature over different plaintext before publication", async () => {
    const f = await prepare()
    terminal(reviewedDigest)
    const deps = {
      ...f.deps,
      clearsignWithCard: () => f.signFixture("different text"),
    }
    await expect(renewCanary(f.options, deps)).rejects.toThrow(
      "signed text differs"
    )
    expect(read(f.candidate, "public/canary.asc")).toBe(outgoingStatement)
  })
})
