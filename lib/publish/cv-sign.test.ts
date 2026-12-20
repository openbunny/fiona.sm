import { createHash } from "node:crypto"
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import {
  createMessage,
  enums,
  generateKey,
  sign,
  type PrivateKey,
} from "openpgp"
import { afterEach, describe, expect, it } from "vitest"

import { cvSignatureFailures } from "@/lib/canary/asc-gate"
import { canonicalArmor, verifiedDetachedSignature } from "@/lib/openpgp-armor"
import { loadRoot } from "@/lib/pqc/anchor"
import { type CvStamp } from "@/lib/publish/cv-build"
import { signCv, type SignCvDeps } from "@/lib/publish/cv-sign"
import { signingLockName } from "@/lib/signing-lock"

const otherFingerprint = "1111111111111111111111111111111111111111"
const pdf = Buffer.from(
  "%PDF-1.7\r\n%\xe2\xe3\xcf\xd3\r\nfixture\r\n",
  "latin1"
)
const pair = await generateKey({
  type: "ecc",
  curve: "ed25519Legacy",
  userIDs: [{ name: "fiona", email: "mail@fiona.sm" }],
  format: "object",
})
const publicKey = await canonicalArmor(pair.publicKey.armor())
const fingerprint = pair.publicKey.getFingerprint().toUpperCase()
const stamp: CvStamp = {
  commit: "0123456789abcdef0123456789abcdef01234567",
  committedAt: 1_700_000_000,
  dirty: false,
}

const roots: string[] = []

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true })
  }
})

async function detached(
  data: Uint8Array,
  signingKeys: PrivateKey = pair.privateKey
): Promise<string> {
  const signature: unknown = await sign({
    message: await createMessage({ binary: data }),
    signingKeys,
    detached: true,
    config: { preferredHashAlgorithm: enums.hash.sha512 },
  })
  if (typeof signature !== "string")
    throw new Error("OpenPGP.js returned a non-armored detached signature")
  return canonicalArmor(signature)
}

function fixture(overrides: Partial<SignCvDeps> = {}) {
  const root = mkdtempSync(join(tmpdir(), "cv-sign-"))
  roots.push(root)
  mkdirSync(join(root, "public"))
  writeFileSync(join(root, "public/fiona.asc"), publicKey)
  const pdfPath = join(root, "public/cv.pdf")
  const cardQueries: string[] = []
  const signed: Uint8Array[] = []
  const deps: SignCvDeps = {
    root,
    canonicalArmor,
    buildCv: () => {
      writeFileSync(pdfPath, pdf)
      return Promise.resolve({ pdf, stamp })
    },
    loadSigningContext: () =>
      Promise.resolve({
        root,
        pinned: loadRoot(),
        selected: fingerprint,
        primary: fingerprint,
        certificate: undefined,
      }),
    cardSigningKey: () => {
      cardQueries.push(fingerprint)
      return Promise.resolve(fingerprint)
    },
    exportPublicKey: () => Promise.resolve(publicKey),
    fingerprintFromPublicKey: () => Promise.resolve(fingerprint),
    detachSignWithCard: (data) => {
      signed.push(data)
      return detached(data)
    },
    verifiedDetachedSignature,
    ...overrides,
  }
  const options = {
    signaturePath: join(root, "public/cv.pdf.asc"),
    publicKeyPath: join(root, "public/fiona.asc"),
    dryRun: false,
  }
  return { root, deps, options, pdfPath, cardQueries, signed }
}

describe("signCv", () => {
  it("writes a detached signature over the exact bytes that verify-asc accepts", async () => {
    const { root, deps, options, signed } = fixture()

    const output = await signCv(options, deps)

    expect(signed.map((bytes) => Buffer.from(bytes))).toEqual([pdf])
    expect(await cvSignatureFailures(root)).toEqual([])
    expect(readdirSync(join(root, "public")).sort()).toEqual([
      "cv.pdf",
      "cv.pdf.asc",
      "fiona.asc",
    ])
    expect(existsSync(join(root, signingLockName))).toBe(false)
    expect(output).toContain(`Wrote ${options.signaturePath}`)
    expect(output).toContain(`Fingerprint ${fingerprint}`)
  })

  it("prints the file, size, SHA-512, stamp commit and signer without touching the card on a dry run", async () => {
    const { deps, options, cardQueries, signed } = fixture()

    const output = await signCv({ ...options, dryRun: true }, deps)

    expect(output).toBe(
      [
        "File    public/cv.pdf",
        `Size    ${String(pdf.length)} bytes`,
        `SHA-512 ${createHash("sha512").update(pdf).digest("hex")}`,
        `Commit  ${stamp.commit}`,
        `Signer  ${fingerprint}`,
        "",
      ].join("\n")
    )
    expect(cardQueries).toEqual([])
    expect(signed).toEqual([])
    expect(existsSync(options.signaturePath)).toBe(false)
  })

  it.each([true, false])(
    "refuses a cv/ with uncommitted changes before card access, dry run %s",
    async (dryRun) => {
      const { deps, options, cardQueries } = fixture({
        buildCv: () =>
          Promise.resolve({ pdf, stamp: { ...stamp, dirty: true } }),
      })

      await expect(signCv({ ...options, dryRun }, deps)).rejects.toThrow(
        /cv\/ has uncommitted changes/u
      )
      expect(cardQueries).toEqual([])
      expect(existsSync(options.signaturePath)).toBe(false)
    }
  )

  it("stops at a failed build before card access", async () => {
    const { deps, options, cardQueries } = fixture({
      buildCv: () => Promise.reject(new Error("typst compile failed")),
    })

    await expect(signCv(options, deps)).rejects.toThrow("typst compile failed")
    expect(cardQueries).toEqual([])
  })

  it("checks the selected key on the card before requesting a signature", async () => {
    const { deps, options, signed } = fixture({
      cardSigningKey: () => Promise.resolve(otherFingerprint),
    })

    await expect(signCv(options, deps)).rejects.toThrow(/selected fingerprint/u)
    expect(signed).toEqual([])
  })

  it("refuses a card whose certificate is not the policy's classical identity", async () => {
    const { deps, options, signed } = fixture({
      fingerprintFromPublicKey: () => Promise.resolve(otherFingerprint),
    })

    await expect(signCv(options, deps)).rejects.toThrow(
      /does not match the primary fingerprint selected for cv sign/u
    )
    expect(signed).toEqual([])
    expect(existsSync(options.signaturePath)).toBe(false)
  })

  it("writes nothing when the signature does not verify against the published key", async () => {
    const other = await generateKey({
      type: "ecc",
      curve: "ed25519Legacy",
      userIDs: [{ name: "other", email: "other@example.invalid" }],
      format: "object",
    })
    const { deps, options } = fixture({
      detachSignWithCard: (data) => detached(data, other.privateKey),
    })
    writeFileSync(options.signaturePath, "previous\n")

    await expect(signCv(options, deps)).rejects.toThrow(
      /does not verify against/u
    )
    expect(readFileSync(options.signaturePath, "utf8")).toBe("previous\n")
  })

  it("writes nothing when the verified digest is not SHA-512", async () => {
    const { deps, options } = fixture({
      verifiedDetachedSignature: async (...args) => ({
        ...(await verifiedDetachedSignature(...args)),
        hashAlgorithm: enums.hash.sha256,
      }),
    })

    await expect(signCv(options, deps)).rejects.toThrow(
      /differs from the selected signing key/u
    )
    expect(existsSync(options.signaturePath)).toBe(false)
  })

  it("writes nothing when gpg's armor is not canonical", async () => {
    const { deps, options } = fixture({
      detachSignWithCard: async (data) =>
        (await detached(data)).replace(
          "-----BEGIN PGP SIGNATURE-----\n",
          "-----BEGIN PGP SIGNATURE-----\nComment: header\n"
        ),
    })

    await expect(signCv(options, deps)).rejects.toThrow(/canonicalArmor/u)
    expect(existsSync(options.signaturePath)).toBe(false)
  })

  it("writes nothing when the PDF changes while it is signing", async () => {
    let pdfPath = ""
    const { deps, options, ...paths } = fixture({
      detachSignWithCard: (data) => {
        writeFileSync(pdfPath, "replaced")
        return detached(data)
      },
    })
    pdfPath = paths.pdfPath

    await expect(signCv(options, deps)).rejects.toThrow(
      /cv\.pdf changed while this run was signing/u
    )
    expect(existsSync(options.signaturePath)).toBe(false)
  })

  it("refuses to start while another signing holds the lock", async () => {
    const { root, deps, options, cardQueries } = fixture()
    writeFileSync(join(root, signingLockName), "123\n")

    await expect(signCv(options, deps)).rejects.toThrow(
      /is running, or one was interrupted/u
    )
    expect(cardQueries).toEqual([])
  })
})
