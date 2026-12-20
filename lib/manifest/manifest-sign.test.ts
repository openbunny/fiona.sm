import { createHash } from "node:crypto"
import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  realpathSync,
  symlinkSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { afterEach, describe, expect, it } from "vitest"

import { canary } from "@/lib/canary/canary"
import { loadAnchor, loadRoot } from "@/lib/pqc/anchor"
import { signingLockName } from "@/lib/signing-lock"
import type { GenerateManifestOptions } from "@/lib/manifest/manifest-generate"
import {
  signManifest,
  type SignManifestDeps,
} from "@/lib/manifest/manifest-sign"

const publishedPublicKey = "-----BEGIN PGP PUBLIC KEY BLOCK-----\npublished\n"
const cardPublicKey = "-----BEGIN PGP PUBLIC KEY BLOCK-----\ncard\n"
const plaintext = "post content manifest for fiona\nkey fingerprint: ...\n"
const otherFingerprint = "1111111111111111111111111111111111111111"

const roots: string[] = []

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true })
  }
})

function fixtureRoot(): { manifestPath: string; publicKeyPath: string } {
  const root = mkdtempSync(join(tmpdir(), "manifest-sign-"))
  roots.push(root)
  const publicKeyPath = join(root, "fiona.asc")
  writeFileSync(publicKeyPath, publishedPublicKey, "utf8")
  return { manifestPath: join(root, "posts.asc"), publicKeyPath }
}

const verification = (cleartext: string) => ({
  cleartext,
  armored: "verified",
  signatureCreatedAt: "2026-12-05T05:30:00Z",
  primaryFingerprint: canary.fingerprint.toLowerCase(),
  signerFingerprint: canary.fingerprint.toLowerCase(),
  hashAlgorithm: 10,
})

function stubDeps(overrides: Partial<SignManifestDeps> = {}): {
  deps: SignManifestDeps
  signed: string[]
  cardQueries: string[]
  generateCalls: GenerateManifestOptions[]
} {
  const signed: string[] = []
  const cardQueries: string[] = []
  const generateCalls: GenerateManifestOptions[] = []

  const lockRoot = mkdtempSync(join(tmpdir(), "manifest-sign-lock-"))
  roots.push(lockRoot)
  const deps: SignManifestDeps = {
    root: lockRoot,
    loadSigningContext: () =>
      Promise.resolve({
        root: lockRoot,
        pinned: loadRoot(),
        selected: canary.fingerprint,
        primary: canary.fingerprint,
        certificate: undefined,
      }),
    generateManifestText: (options) => {
      generateCalls.push(options)
      return plaintext
    },
    cardSigningKey: () => {
      cardQueries.push(canary.fingerprint)
      return Promise.resolve(canary.fingerprint)
    },
    exportPublicKey: () => Promise.resolve(cardPublicKey),
    clearsignWithCard: (text, _key, label) => {
      signed.push(label)
      return Promise.resolve(`signed:${text}`)
    },
    canonicalArmor: (armored) => Promise.resolve(armored),
    fingerprintFromPublicKey: () => Promise.resolve(canary.fingerprint),
    verifyClearsignedBlock: (clearsigned, publicKey) => {
      if (publicKey !== publishedPublicKey) {
        return Promise.reject(
          new Error("verified against the wrong public key")
        )
      }
      if (!clearsigned.startsWith("signed:")) {
        return Promise.reject(new Error("not a signature this stub recognizes"))
      }
      return Promise.resolve(verification(clearsigned.slice("signed:".length)))
    },
    ...overrides,
  }

  return { deps, signed, cardQueries, generateCalls }
}

describe("signManifest", () => {
  it("generates and clearsigns the manifest with a fake signer", async () => {
    const { manifestPath, publicKeyPath } = fixtureRoot()
    const { deps, signed, cardQueries, generateCalls } = stubDeps()

    const output = await signManifest(
      {
        manifestPath,
        buildOutputDir: ".next/server/app/blog",
        publicKeyPath,
        expectedSha256: createHash("sha256").update(plaintext).digest("hex"),
        dryRun: false,
      },
      deps
    )

    expect(cardQueries).toEqual([canary.fingerprint])
    expect(signed).toEqual(["public/posts.asc"])
    expect(generateCalls).toEqual([
      {
        fingerprint: canary.fingerprint,
        buildOutputDir: ".next/server/app/blog",
      },
    ])
    expect(readFileSync(manifestPath, "utf8")).toBe(`signed:${plaintext}`)
    expect(
      readdirSync(dirname(manifestPath)).filter((name) => name.endsWith(".tmp"))
    ).toEqual([])
    expect(existsSync(join(deps.root, signingLockName))).toBe(false)
    expect(output).toContain(`Wrote ${manifestPath}`)
    expect(output).toContain(`Fingerprint ${canary.fingerprint}`)
    expect(output).toContain("bun run manifest verify")
  })

  it("rejects a changed reviewed manifest before card access", async () => {
    const { manifestPath, publicKeyPath } = fixtureRoot()
    const { deps, cardQueries, signed } = stubDeps()
    await expect(
      signManifest(
        {
          manifestPath,
          buildOutputDir: "frozen",
          publicKeyPath,
          dryRun: false,
          expectedSha256: "00".repeat(32),
        },
        deps
      )
    ).rejects.toThrow(/reviewed manifest/u)
    expect(cardQueries).toEqual([])
    expect(signed).toEqual([])
    expect(existsSync(manifestPath)).toBe(false)
  })

  it.each([
    { signerFingerprint: canary.fingerprint, hashAlgorithm: 10 },
    { signerFingerprint: otherFingerprint, hashAlgorithm: 8 },
    { signerFingerprint: otherFingerprint, hashAlgorithm: 9 },
    {
      primaryFingerprint: otherFingerprint,
      signerFingerprint: otherFingerprint,
    },
  ])(
    "rejects verified output with unexpected profile facts %j",
    async (facts) => {
      const { manifestPath, publicKeyPath } = fixtureRoot()
      const base = loadAnchor()
      const pinned = {
        ...base,
        policy: {
          ...base.policy,
          identities: base.policy.identities.map((identity) =>
            identity.role === "classical"
              ? {
                  ...identity,
                  classicalProfile: {
                    curve: "nist-p521" as const,
                    keyVersion: 4 as const,
                    signingKeys: [otherFingerprint.toLowerCase()],
                  },
                }
              : identity
          ),
        },
      }
      const { deps, signed } = stubDeps({
        loadSigningContext: (root) =>
          Promise.resolve({
            root,
            pinned,
            selected: otherFingerprint,
            primary: canary.fingerprint,
            certificate: publishedPublicKey,
          }),
        cardSigningKey: () => Promise.resolve(otherFingerprint),
        verifyClearsignedBlock: () =>
          Promise.resolve({ ...verification(plaintext), ...facts }),
      })
      await expect(
        signManifest(
          {
            manifestPath,
            buildOutputDir: "frozen",
            publicKeyPath,
            dryRun: false,
          },
          deps
        )
      ).rejects.toThrow(/differs from the selected signing key/u)
      expect(signed).toHaveLength(1)
      expect(existsSync(manifestPath)).toBe(false)
    }
  )

  it("requires sha-512 from an identity without a classical profile", async () => {
    const { manifestPath, publicKeyPath } = fixtureRoot()
    const { deps, signed } = stubDeps({
      verifyClearsignedBlock: () =>
        Promise.resolve({ ...verification(plaintext), hashAlgorithm: 8 }),
    })
    await expect(
      signManifest(
        {
          manifestPath,
          buildOutputDir: "frozen",
          publicKeyPath,
          dryRun: false,
        },
        deps
      )
    ).rejects.toThrow(/hash algorithm 8/u)
    expect(signed).toHaveLength(1)
    expect(existsSync(manifestPath)).toBe(false)
  })

  it("names the incoming primary in a candidate and signs with the selected subkey", async () => {
    const paths = fixtureRoot()
    const root = realpathSync(dirname(paths.publicKeyPath))
    mkdirSync(join(root, "public"))
    const selected = "AA".repeat(20)
    const pinned = loadAnchor()
    const { deps, generateCalls } = stubDeps({
      loadSigningContext: () =>
        Promise.resolve({
          root,
          pinned,
          selected,
          primary: otherFingerprint,
          certificate: publishedPublicKey,
        }),
      fingerprintFromPublicKey: () => Promise.resolve(otherFingerprint),
      cardSigningKey: () => Promise.resolve(selected),
      verifyClearsignedBlock: () =>
        Promise.resolve({
          ...verification(plaintext),
          signerFingerprint: selected.toLowerCase(),
          primaryFingerprint: otherFingerprint,
        }),
    })
    const manifestPath = join(root, "public", "posts.asc")
    await signManifest(
      {
        ...paths,
        manifestPath,
        candidateRoot: root,
        expectedSha256: createHash("sha256").update(plaintext).digest("hex"),
        dryRun: false,
        buildOutputDir: "frozen",
      },
      deps
    )
    expect(generateCalls).toEqual([
      { fingerprint: otherFingerprint, buildOutputDir: "frozen" },
    ])
    expect(readFileSync(manifestPath, "utf8")).toBe(`signed:${plaintext}`)
  })

  it("checks the selected subkey on the card before requesting a signature", async () => {
    const paths = fixtureRoot()
    const { deps, signed } = stubDeps({
      cardSigningKey: () => Promise.resolve(otherFingerprint),
    })
    await expect(
      signManifest({ ...paths, buildOutputDir: "frozen", dryRun: false }, deps)
    ).rejects.toThrow(/selected fingerprint/u)
    expect(signed).toEqual([])
  })

  it("requires a reviewed plaintext digest for candidate signing and refuses a redirected output", async () => {
    const incoming = fixtureRoot()
    const root = realpathSync(dirname(incoming.manifestPath))
    const destination = join(root, "public")
    mkdirSync(destination)
    const pinned = loadAnchor()
    const { deps, cardQueries } = stubDeps({
      loadSigningContext: () =>
        Promise.resolve({
          root,
          pinned,
          selected: canary.fingerprint,
          primary: canary.fingerprint,
          certificate: publishedPublicKey,
        }),
    })
    const options = {
      ...incoming,
      manifestPath: join(destination, "posts.asc"),
      candidateRoot: root,
      buildOutputDir: "frozen",
      dryRun: false,
    }
    await expect(signManifest(options, deps)).rejects.toThrow(
      /requires the SHA-256/u
    )
    await expect(
      signManifest({ ...options, manifestPath: incoming.manifestPath }, deps)
    ).rejects.toThrow(/private candidate root/u)
    symlinkSync(incoming.publicKeyPath, options.manifestPath)
    await expect(signManifest(options, deps)).rejects.toThrow(
      /private candidate root/u
    )
    expect(cardQueries).toEqual([])
  })

  it("returns the generated text without touching the card on a dry run", async () => {
    const { manifestPath, publicKeyPath } = fixtureRoot()
    const { deps, signed, cardQueries } = stubDeps()

    const output = await signManifest(
      {
        manifestPath,
        buildOutputDir: ".next/server/app/blog",
        publicKeyPath,
        dryRun: true,
      },
      deps
    )

    expect(output).toBe(plaintext)
    expect(cardQueries).toEqual([])
    expect(signed).toEqual([])
    expect(existsSync(manifestPath)).toBe(false)
  })

  it("refuses to sign when the card's key does not match the canary's fingerprint", async () => {
    const { manifestPath, publicKeyPath } = fixtureRoot()
    const { deps, signed, cardQueries } = stubDeps({
      fingerprintFromPublicKey: () => Promise.resolve(otherFingerprint),
    })

    await expect(
      signManifest(
        {
          manifestPath,
          buildOutputDir: ".next/server/app/blog",
          publicKeyPath,
          dryRun: false,
        },
        deps
      )
    ).rejects.toThrow(
      /does not match the primary fingerprint selected for manifest sign/
    )

    expect(cardQueries).toEqual([canary.fingerprint])
    expect(signed).toEqual([])
    expect(existsSync(manifestPath)).toBe(false)
  })

  it("names the expected and actual fingerprint and refuses before any write", async () => {
    const { manifestPath, publicKeyPath } = fixtureRoot()
    const { deps } = stubDeps({
      fingerprintFromPublicKey: () => Promise.resolve(otherFingerprint),
    })

    let message = ""
    try {
      await signManifest(
        {
          manifestPath,
          buildOutputDir: ".next/server/app/blog",
          publicKeyPath,
          dryRun: false,
        },
        deps
      )
    } catch (error) {
      message = error instanceof Error ? error.message : String(error)
    }

    expect(message).toContain(`Expected ${canary.fingerprint}`)
    expect(message).toContain(`Card     ${otherFingerprint}`)
    expect(message).toContain("--rotate")
    expect(message).toContain("Nothing has been signed.")
  })

  it("does not suggest --rotate while the post-quantum policy pins the key", async () => {
    const { manifestPath, publicKeyPath } = fixtureRoot()
    const { deps } = stubDeps({
      fingerprintFromPublicKey: () => Promise.resolve(otherFingerprint),
      loadSigningContext: (root) =>
        Promise.resolve({
          root,
          pinned: loadAnchor(),
          selected: canary.fingerprint,
          primary: canary.fingerprint,
          certificate: undefined,
        }),
    })

    await expect(
      signManifest(
        {
          manifestPath,
          buildOutputDir: ".next/server/app/blog",
          publicKeyPath,
          dryRun: false,
        },
        deps
      )
    ).rejects.toThrow(/needs a new policy epoch, not `canary renew --rotate`/u)
  })

  it("propagates a signer failure and writes nothing", async () => {
    const { manifestPath, publicKeyPath } = fixtureRoot()
    const { deps, cardQueries } = stubDeps({
      clearsignWithCard: () =>
        Promise.reject(new Error("card removed mid-signature")),
    })

    await expect(
      signManifest(
        {
          manifestPath,
          buildOutputDir: ".next/server/app/blog",
          publicKeyPath,
          dryRun: false,
        },
        deps
      )
    ).rejects.toThrow(/card removed mid-signature/)

    expect(cardQueries).toEqual([canary.fingerprint])
    expect(existsSync(manifestPath)).toBe(false)
  })

  it("refuses to write when the signed file fails to verify against the published key", async () => {
    const { manifestPath, publicKeyPath } = fixtureRoot()
    writeFileSync(manifestPath, "existing signed manifest\n", "utf8")
    const { deps, signed } = stubDeps({
      verifyClearsignedBlock: () =>
        Promise.reject(new Error("signature does not verify")),
    })

    await expect(
      signManifest(
        {
          manifestPath,
          buildOutputDir: ".next/server/app/blog",
          publicKeyPath,
          dryRun: false,
        },
        deps
      )
    ).rejects.toThrow(/does not verify against/)

    expect(signed).toEqual(["public/posts.asc"])
    expect(readFileSync(manifestPath, "utf8")).toBe(
      "existing signed manifest\n"
    )
    expect(existsSync(`${manifestPath}.tmp`)).toBe(false)
  })

  it("writes nothing when gpg's armor is not canonical", async () => {
    const { manifestPath, publicKeyPath } = fixtureRoot()
    const { deps, signed } = stubDeps({
      canonicalArmor: (armored) => Promise.resolve(`${armored}canonical\n`),
    })

    await expect(
      signManifest(
        {
          manifestPath,
          buildOutputDir: ".next/server/app/blog",
          publicKeyPath,
          dryRun: false,
        },
        deps
      )
    ).rejects.toThrow(/posts\.asc would not be in the canonical armor/u)

    expect(signed).toEqual(["public/posts.asc"])
    expect(existsSync(manifestPath)).toBe(false)
  })

  it("refuses to write when the verified body is not the manifest that was generated", async () => {
    const { manifestPath, publicKeyPath } = fixtureRoot()
    const { deps } = stubDeps({
      verifyClearsignedBlock: () =>
        Promise.resolve(verification("a different body entirely\n")),
    })

    await expect(
      signManifest(
        {
          manifestPath,
          buildOutputDir: ".next/server/app/blog",
          publicKeyPath,
          dryRun: false,
        },
        deps
      )
    ).rejects.toThrow(/is not the manifest that was generated/)

    expect(existsSync(manifestPath)).toBe(false)
    expect(existsSync(`${manifestPath}.tmp`)).toBe(false)
  })

  it("refuses before touching the card when the published public key is unreadable", async () => {
    const root = mkdtempSync(join(tmpdir(), "manifest-sign-"))
    roots.push(root)
    const manifestPath = join(root, "posts.asc")
    const publicKeyPath = join(root, "missing.asc")
    const { deps, cardQueries, signed } = stubDeps()

    await expect(
      signManifest(
        {
          manifestPath,
          buildOutputDir: ".next/server/app/blog",
          publicKeyPath,
          dryRun: false,
        },
        deps
      )
    ).rejects.toThrow(/Cannot read the published public key/)

    expect(cardQueries).toEqual([])
    expect(signed).toEqual([])
  })
})

describe("signManifest serialization", () => {
  const options = (manifestPath: string, publicKeyPath: string) => ({
    manifestPath,
    buildOutputDir: ".next/server/app/blog",
    publicKeyPath,
    dryRun: false,
  })

  it("refuses to start while a renewal or another signing holds the lock", async () => {
    const { manifestPath, publicKeyPath } = fixtureRoot()
    const { deps, cardQueries, signed, generateCalls } = stubDeps()
    writeFileSync(join(deps.root, signingLockName), "123\n")

    await expect(
      signManifest(options(manifestPath, publicKeyPath), deps)
    ).rejects.toThrow(/is running, or one was interrupted/u)
    expect(cardQueries).toEqual([])
    expect(signed).toEqual([])
    expect(generateCalls).toEqual([])
    expect(existsSync(manifestPath)).toBe(false)
  })

  it("writes nothing when the manifest changes while it is signing", async () => {
    const { manifestPath, publicKeyPath } = fixtureRoot()
    writeFileSync(manifestPath, "previous manifest")
    const { deps } = stubDeps({
      clearsignWithCard: (text) => {
        writeFileSync(manifestPath, "newer manifest")
        return Promise.resolve(`signed:${text}`)
      },
    })

    await expect(
      signManifest(options(manifestPath, publicKeyPath), deps)
    ).rejects.toThrow(/changed while this run was signing/u)
    expect(readFileSync(manifestPath, "utf8")).toBe("newer manifest")
    expect(existsSync(join(deps.root, signingLockName))).toBe(false)
  })
})
