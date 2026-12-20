import { beforeEach, describe, expect, it, vi } from "vitest"

import {
  cardSigningKey,
  clearsignWithCard,
  detachSignWithCard,
} from "@/lib/renew/gpg-card"

const fingerprint = "4820FA938BA2573DE08E4FAD45B4B5460D72A034"

const cardStatus = [
  "Reader:Yubico YubiKey OTP FIDO CCID:",
  "serial:16522006:",
  `fpr:${fingerprint}:74F2020BA7EA89248771C428EAD13FC738EA655C::`,
].join("\n")

const cardBackedSecret = [
  "sec:-:255:22:45B4B5460D72A034:1784563728:::-:::scESC:::D2760001240100000006165220060000::ed25519:::0:",
  `fpr:::::::::${fingerprint}:`,
].join("\n")

const onDiskSecret = [
  "sec:u:255:22:45B4B5460D72A034:1784563728:::u:::scESC:::::ed25519:::0:",
  `fpr:::::::::${fingerprint}:`,
].join("\n")

const gpg = vi.hoisted(() => {
  const calls: string[] = []
  const stdout = new Map<string, string>()
  const failing = new Set<string>()
  const inputs: Uint8Array[] = []
  return { calls, stdout, failing, inputs, installed: true }
})

const gpgPath = "/nix/store/gnupg/bin/gpg"

vi.mock("@/lib/executable-path", () => ({
  executablePath: (name: string) => {
    if (!gpg.installed) throw new Error(`${name} is not on PATH`)
    return `/nix/store/gnupg/bin/${name}`
  },
}))

vi.mock("execa", () => ({
  execa: async (file: string, args: readonly string[]) => {
    gpg.calls.push(`${file} ${args.join(" ")}`)
    const mode =
      [
        "--card-status",
        "--list-secret-keys",
        "--clearsign",
        "--detach-sign",
      ].find((flag) => args.includes(flag)) ?? "other"

    if (gpg.failing.has(mode)) {
      throw new Error("gpg: selecting card failed")
    }

    const output = args[args.indexOf("--output") + 1]
    const input = args.at(-1)
    if (
      (mode === "--clearsign" || mode === "--detach-sign") &&
      output !== undefined &&
      input !== undefined
    ) {
      const { readFile, writeFile } = await import("node:fs/promises")
      gpg.inputs.push(await readFile(input))
      await writeFile(
        output,
        mode === "--clearsign"
          ? "-----BEGIN PGP SIGNED MESSAGE-----\n"
          : "-----BEGIN PGP SIGNATURE-----\n",
        "utf8"
      )
    }

    return { stdout: gpg.stdout.get(mode) ?? "" }
  },
}))

beforeEach(() => {
  gpg.calls.length = 0
  gpg.stdout.clear()
  gpg.failing.clear()
  gpg.inputs.length = 0
  gpg.installed = true
})

describe("cardSigningKey", () => {
  it("reads the signature slot of the inserted card", async () => {
    gpg.stdout.set("--card-status", cardStatus)

    await expect(cardSigningKey()).resolves.toBe(fingerprint)
    expect(gpg.calls).toStrictEqual([`${gpgPath} --with-colons --card-status`])
  })

  it("tells the operator to insert the card when gpg finds none", async () => {
    gpg.failing.add("--card-status")

    await expect(cardSigningKey()).rejects.toThrow(/insert the canary YubiKey/i)
  })

  it("names a missing gpg rather than a missing card", async () => {
    gpg.installed = false

    await expect(cardSigningKey()).rejects.toThrow("gpg is not on PATH")
    expect(gpg.calls).toStrictEqual([])
  })

  it("tells the operator to insert the card when gpg reports no card", async () => {
    gpg.stdout.set("--card-status", "AID:::")

    await expect(cardSigningKey()).rejects.toThrow(/YubiKey/i)
  })
})

describe("clearsignWithCard", () => {
  it("signs when gpg holds the key as a card stub", async () => {
    gpg.stdout.set("--list-secret-keys", cardBackedSecret)

    const signed = await clearsignWithCard(
      "statement",
      fingerprint,
      "public/canary.asc"
    )

    expect(signed).toContain("BEGIN PGP SIGNED MESSAGE")
    expect(gpg.calls[0]).toBe(
      `${gpgPath} --with-colons --list-secret-keys ${fingerprint}`
    )
    expect(
      gpg.calls.some((call) =>
        call.includes("--clearsign --armor --digest-algo SHA512 ")
      )
    ).toBe(true)
  })

  it("refuses to sign with a secret key that is not on a card", async () => {
    gpg.stdout.set("--list-secret-keys", onDiskSecret)

    await expect(
      clearsignWithCard("statement", fingerprint, "public/canary.asc")
    ).rejects.toThrow(/not held on an OpenPGP card/)
    expect(gpg.calls.some((call) => call.includes("--clearsign"))).toBe(false)
  })

  it("names a missing gpg rather than a missing secret key", async () => {
    gpg.installed = false

    await expect(
      clearsignWithCard("statement", fingerprint, "public/canary.asc")
    ).rejects.toThrow("gpg is not on PATH")
    expect(gpg.calls).toStrictEqual([])
  })

  it("refuses to sign when gpg has no secret key at all", async () => {
    gpg.stdout.set("--list-secret-keys", "")

    await expect(
      clearsignWithCard("statement", fingerprint, "public/canary.asc")
    ).rejects.toThrow(/no secret key/)
    expect(gpg.calls.some((call) => call.includes("--clearsign"))).toBe(false)
  })

  it("reports a broken gpg as a gpg failure, not as a missing secret key", async () => {
    gpg.failing.add("--list-secret-keys")

    await expect(
      clearsignWithCard("statement", fingerprint, "public/canary.asc")
    ).rejects.toThrow(/could not list the secret keys/)
  })
})

describe("detachSignWithCard", () => {
  it("signs the exact bytes as a binary detached signature with SHA-512", async () => {
    gpg.stdout.set("--list-secret-keys", cardBackedSecret)
    const data = Uint8Array.of(0x25, 0x50, 0x44, 0x46, 0x0d, 0x0a, 0xff, 0x00)

    const signed = await detachSignWithCard(data, fingerprint, "public/cv.pdf")

    expect(signed).toBe("-----BEGIN PGP SIGNATURE-----\n")
    expect(gpg.inputs).toStrictEqual([Buffer.from(data)])
    expect(gpg.calls.at(-1)).toContain(
      `--no-textmode --detach-sign --armor --digest-algo SHA512 --local-user ${fingerprint}! --output `
    )
  })

  it("refuses to sign with a secret key that is not on a card", async () => {
    gpg.stdout.set("--list-secret-keys", onDiskSecret)

    await expect(
      detachSignWithCard(Uint8Array.of(1), fingerprint, "public/cv.pdf")
    ).rejects.toThrow(/not held on an OpenPGP card/)
    expect(gpg.calls.some((call) => call.includes("--detach-sign"))).toBe(false)
  })
})
