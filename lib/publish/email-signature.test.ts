/** @vitest-environment jsdom */
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import {
  buildEmailSignatureHtml,
  buildEmailSignatureText,
  emailSignatureHtmlPath,
  emailSignatureTextPath,
  signaturePolicy,
  writeEmailSignatures,
} from "@/lib/publish/email-signature"
import { parsePolicy, serializePolicy } from "@/lib/pqc/policy"

const input = {
  mailFingerprint: "4820FA938BA2573DE08E4FAD45B4B5460D72A034",
  signingFingerprint: "4820FA938BA2573DE08E4FAD45B4B5460D72A034",
  siteOrigin: "https://fiona.sm",
}

const rotated = {
  mailFingerprint: "1a2b3c4d5e6f708192a3b4c5d6e7f80912233445",
  signingFingerprint: "9".repeat(64),
  siteOrigin: "https://fiona.sm",
}

const approved = [
  "---",
  "",
  "Please find my PGP key attached. Other attachments may include signatures for transmitted files.",
  "Mail encryption and site signing fingerprint: 4820 FA93 8BA2 573D E08E  4FAD 45B4 B546 0D72 A034",
  "Key and signed canary: https://fiona.sm/canary",
  "",
  "This email contains confidential information. Unauthorized disclosure or distribution is prohibited. Opinions expressed are for informational purposes only and do not constitute investment, financial, tax, legal, or medical advice.",
  "",
].join("\n")

function parsed(html: string): Document {
  return new DOMParser().parseFromString(html, "text/html")
}

describe("buildEmailSignatureText", () => {
  it("reproduces the approved wording exactly", () => {
    expect(buildEmailSignatureText(input)).toBe(approved)
  })

  it("opens with the approved three-hyphen separator", () => {
    const lines = buildEmailSignatureText(input).split("\n")

    expect(lines[0]).toBe("---")
    expect(lines[1]).toBe("")
  })

  it("ends with a single trailing newline", () => {
    const text = buildEmailSignatureText(input)

    expect(text.endsWith("\n")).toBe(true)
    expect(text.endsWith("\n\n")).toBe(false)
  })

  it("groups the fingerprint five and five with a double space", () => {
    expect(buildEmailSignatureText(rotated)).toContain(
      "Mail encryption fingerprint: 1A2B 3C4D 5E6F 7081 92A3  B4C5 D6E7 F809 1223 3445"
    )
  })

  it("carries no fingerprint the input did not give it", () => {
    expect(buildEmailSignatureText(rotated)).not.toContain("4820")
  })

  it("rejects a truncated fingerprint", () => {
    expect(() =>
      buildEmailSignatureText({ ...input, mailFingerprint: "4820FA93" })
    ).toThrow(/40 hex/)
  })
})

describe("the post-quantum policy line", () => {
  const policy = { epoch: 1, sha256: "d".repeat(64) }

  it("adds the epoch and digest under the canary link in both forms", () => {
    const lines = buildEmailSignatureText({ ...input, policy }).split("\n")
    expect(lines[4]).toBe("Key and signed canary: https://fiona.sm/canary")
    expect(lines[5]).toBe("")
    expect(lines[6]).toBe(
      `Post-quantum trust policy, epoch 1 (fiona.sm/crypto/policy/1.json): sha256 ${"d".repeat(64)}`
    )
    expect(lines[7]).toBe("")
    const read =
      parsed(buildEmailSignatureHtml({ ...input, policy })).body.textContent ??
      ""
    expect(read).toContain(
      `post-quantum trust policy, epoch 1 (fiona.sm/crypto/policy/1.json): sha256 ${"d".repeat(64)}`
    )
  })

  it("prints no policy line before a policy is active", () => {
    expect(buildEmailSignatureText(input)).not.toContain("trust policy")
    expect(
      signaturePolicy(parsePolicy(readFileSync("lib/pqc/anchor/0.json")))
    ).toBeUndefined()
  })

  it("names the pinned policy's own epoch and digest", () => {
    const pinned = parsePolicy(readFileSync("lib/pqc/anchor/1.json"))
    expect(signaturePolicy(pinned)).toEqual({
      epoch: 1,
      sha256: pinned.sha256,
    })
  })

  it("rejects a digest that is not 64 lowercase hex characters", () => {
    expect(() =>
      buildEmailSignatureText({
        ...input,
        policy: { epoch: 1, sha256: "D".repeat(64) },
      })
    ).toThrow(/64 lowercase hex/u)
  })
})

describe("buildEmailSignatureHtml", () => {
  it("carries the approved sentences unedited", () => {
    const html = parsed(buildEmailSignatureHtml(input))
    const read = html.body.textContent ?? ""

    expect(read).toContain(
      "please find my pgp key attached. other attachments may include signatures for transmitted files."
    )
    expect(read).toContain(
      "this email contains confidential information. unauthorised disclosure or distribution is prohibited. opinions expressed are for informational purposes only and do not constitute investment, financial, tax, legal, or medical advice."
    )
    expect(read.trimStart().startsWith("--")).toBe(true)
  })

  it("prints the same grouped fingerprint the text form prints", () => {
    const read = parsed(buildEmailSignatureHtml(rotated)).body.textContent ?? ""

    expect(read.replaceAll("\u00a0", " ")).toContain(
      "1A2B 3C4D 5E6F 7081 92A3  B4C5 D6E7 F809 1223 3445"
    )
  })

  it("survives a parse unchanged, so no tag is malformed or badly nested", () => {
    const html = buildEmailSignatureHtml(input)

    expect(parsed(html).body.innerHTML).toBe(html)
  })

  it("styles every element inline, with no stylesheet to strip", () => {
    const html = buildEmailSignatureHtml(input)
    const elements = [...parsed(html).body.querySelectorAll("*")]

    expect(elements.length).toBeGreaterThan(0)
    expect(html).not.toContain("<style")
    expect(html).not.toContain("<link")
    expect(html).not.toContain("<script")
    expect(html).not.toContain("class=")
    expect(html).not.toContain("id=")
    for (const element of elements) {
      if (element.tagName === "A") {
        continue
      }
      expect(element.getAttribute("style")).toBeTruthy()
    }
  })

  it("asks for no font, image, or origin it cannot be sure of", () => {
    const html = buildEmailSignatureHtml(input)

    expect(html).not.toContain("@font-face")
    expect(html).not.toContain("url(")
    expect(html).not.toContain("<img")
    expect(html).not.toContain("Playfair")
    expect(html).not.toContain("JetBrains")
    expect(html.match(/https?:\/\/[^\s"<]+/g)).toStrictEqual([
      `${input.siteOrigin}/canary`,
      `${input.siteOrigin}/canary`,
    ])
  })

  it("links the same canary route as the plain-text form", () => {
    const link = parsed(buildEmailSignatureHtml(input)).body.querySelector("a")

    expect(link?.getAttribute("href")).toBe(`${input.siteOrigin}/canary`)
    expect(link?.textContent).toBe(`${input.siteOrigin}/canary`)
  })

  it("keeps each half of the fingerprint unbreakable", () => {
    const halves = [
      ...parsed(buildEmailSignatureHtml(input)).body.querySelectorAll("span"),
    ]

    expect(halves).toHaveLength(2)
    for (const half of halves) {
      const style = half.getAttribute("style") ?? ""
      expect(style).toContain("white-space: nowrap")
      expect(style).toContain("ui-monospace, SFMono-Regular, Menlo, monospace")
    }
    expect(halves[0]?.textContent).toBe("4820 FA93 8BA2 573D E08E")
    expect(halves[1]?.textContent).toBe("4FAD 45B4 B546 0D72 A034")
  })

  it("sets no colour, so a client that inverts for dark mode stays readable", () => {
    expect(buildEmailSignatureHtml(input)).not.toMatch(/(?:^|[^-])color:/)
  })

  it("ends with a single trailing newline", () => {
    const html = buildEmailSignatureHtml(input)

    expect(html.endsWith(">\n")).toBe(true)
  })

  it("refuses an origin that is not a plain https origin", () => {
    expect(() =>
      buildEmailSignatureHtml({
        ...input,
        siteOrigin: 'https://fiona.sm/"><script>',
      })
    ).toThrow(/https/)
    expect(() =>
      buildEmailSignatureText({ ...input, siteOrigin: "http://fiona.sm" })
    ).toThrow(/https/)
  })
})

describe("the disclaimer", () => {
  it("preserves the approved US spelling in plain text", () => {
    expect(buildEmailSignatureText(input)).toContain("Unauthorized disclosure")
    expect(buildEmailSignatureText(input)).not.toContain(
      "unauthorised disclosure"
    )
  })

  it("preserves the original British spelling in HTML", () => {
    expect(parsed(buildEmailSignatureHtml(input)).body.textContent).toContain(
      "unauthorised disclosure"
    )
    expect(buildEmailSignatureHtml(input)).not.toContain("Unauthorized")
  })
})

describe("the signature files", () => {
  it("prints a shared primary once when its input casing and spacing differ", () => {
    const shared = {
      ...input,
      mailFingerprint: "4820 fa93 8ba2 573d e08e 4fad 45b4 b546 0d72 a034",
    }
    const html = parsed(buildEmailSignatureHtml(shared)).body.textContent ?? ""
    for (const form of [
      buildEmailSignatureText(shared),
      html.replaceAll("\u00a0", " "),
    ]) {
      expect(
        form.match(/4820 FA93 8BA2 573D E08E {2}4FAD 45B4 B546 0D72 A034/g)
      ).toHaveLength(1)
      expect(form).toContain(
        "Mail encryption and site signing fingerprint: 4820 FA93"
      )
    }
  })

  it("writes the distinct correspondence and site-signing primaries of a successor policy", async () => {
    const active = parsePolicy(readFileSync("lib/pqc/anchor/1.json"))
    const old = active.policy.identities.find(
      (identity) => identity.role === "classical"
    )
    if (!old?.certificateSha256)
      throw new Error("Missing classical certificate in epoch 1")
    const signingFingerprint = rotated.signingFingerprint
    const next = parsePolicy(
      Buffer.from(
        serializePolicy({
          ...active.policy,
          version: 2,
          epoch: 2,
          predecessor: { epoch: 1, sha256: active.sha256 },
          identities: active.policy.identities.map((identity) =>
            identity === old
              ? {
                  ...old,
                  algorithm: 19,
                  fingerprint: signingFingerprint,
                  certificate: `/crypto/keys/${signingFingerprint}/${old.certificateSha256}.asc`,
                  classicalProfile: {
                    curve: "nist-p521",
                    keyVersion: 6,
                    signingKeys: ["8".repeat(64)],
                  },
                }
              : identity
          ),
          correspondence: {
            fingerprint: old.fingerprint,
            encryptionKey: "7".repeat(40),
            algorithm: 18,
            certificate: old.certificate,
            certificateSha256: old.certificateSha256,
          },
        })
      )
    )
    const dir = mkdtempSync(join(tmpdir(), "email-signature-"))
    try {
      await writeEmailSignatures(dir, next)
      const text = readFileSync(join(dir, emailSignatureTextPath), "utf8")
      const html =
        parsed(readFileSync(join(dir, emailSignatureHtmlPath), "utf8")).body
          .textContent ?? ""
      for (const form of [text, html.replaceAll("\u00a0", " ")]) {
        expect(form).toContain(
          "Mail encryption fingerprint: 4820 FA93 8BA2 573D E08E  4FAD 45B4 B546 0D72 A034"
        )
        const half = Array<string>(8).fill("9999").join(" ")
        expect(form).toContain(`Site signing fingerprint: ${half}  ${half}`)
        expect(form).toContain(next.sha256)
      }
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it("sit at the repository root, not under public/", () => {
    expect(emailSignatureTextPath).toBe("signature.txt")
    expect(emailSignatureHtmlPath).toBe("signature.html")
  })
})
