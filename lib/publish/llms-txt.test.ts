import { describe, expect, it } from "vitest"

import { buildLlmsTxt } from "@/lib/publish/llms-txt"

const input = {
  name: "Fiona",
  email: "mail@fiona.sm",
  fingerprint: "4820FA938BA2573DE08E4FAD45B4B5460D72A034",
  algorithm: "Ed25519",
  siteOrigin: "https://fiona.sm",
  publicKeyHref: "/fiona.asc",
  statementHref: "/canary.asc",
  archiveHrefs: [],
  posts: [
    {
      slug: "older",
      title: "the older post",
      description: "what the older post covers.",
      date: "2026-08-01",
      href: "/blog/older",
    },
    {
      slug: "newer",
      title: "the newer post",
      description: "what the newer post covers.",
      date: "2026-09-30",
      href: "/blog/newer",
    },
  ],
}

function pages(text: string): string {
  const start = text.indexOf("## Pages")
  return text.slice(start)
}

describe("buildLlmsTxt", () => {
  it("lists every document the site publishes", () => {
    const listed = pages(buildLlmsTxt(input))

    expect(listed).toContain("https://fiona.sm/")
    expect(listed).toContain("https://fiona.sm/fiona.asc")
    expect(listed).toContain("https://fiona.sm/canary.asc")
    expect(listed).toContain("https://fiona.sm/security-policy.txt")
    expect(listed).toContain("https://fiona.sm/.well-known/security.txt")
    expect(listed).toContain(
      "https://fiona.sm/.well-known/openpgpkey/hu/dizb37aqa5h4skgu7jf1xjr4q71w4paq"
    )
    expect(listed).toContain("https://fiona.sm/.well-known/openpgpkey/policy")
    expect(listed).toContain("https://fiona.sm/feed.xml")
    expect(listed).toContain("https://fiona.sm/posts.asc")
  })

  it("points a machine reader at the post manifest and its verification page", () => {
    const listed = pages(buildLlmsTxt(input))

    expect(listed).toContain("https://fiona.sm/blog/verify-posts")
    expect(listed).toContain("https://fiona.sm/posts.asc")
  })

  it("tells a machine reader that the policy is where a disclosure goes", () => {
    const policyLine = buildLlmsTxt(input)
      .split("\n")
      .find((line) => line.includes("/security-policy.txt"))

    expect(policyLine).toMatch(/disclosure/i)
  })

  it("derives the web key directory path from the canary address", () => {
    const listed = buildLlmsTxt({ ...input, email: "joe.doe@example.test" })

    expect(listed).toContain(
      "/.well-known/openpgpkey/hu/iy9q119eutrkn8s1mk4r39qejnbu3n5q"
    )
  })

  it("lists previous statements when the archive is not empty", () => {
    const listed = buildLlmsTxt({
      ...input,
      archiveHrefs: ["/canary/2026-05-27.asc"],
    })

    expect(listed).toContain("## Previous statements")
    expect(listed).toContain(
      "- [2026-05-27](https://fiona.sm/canary/2026-05-27.asc): statement signed on 2026-05-27"
    )
  })

  it("lists the post content manifest once", () => {
    const listed = buildLlmsTxt(input)

    expect(listed.split("(https://fiona.sm/posts.asc)")).toHaveLength(2)
  })

  it("lists the cv beside the other pages", () => {
    expect(pages(buildLlmsTxt(input))).toContain(
      "- [CV](https://fiona.sm/cv): "
    )
  })

  it("capitalizes the identity labels and keeps the fingerprint value as published", () => {
    const listed = buildLlmsTxt(input)

    expect(listed).toContain(
      "- Fingerprint: 4820FA938BA2573DE08E4FAD45B4B5460D72A034"
    )
    expect(listed).toContain("- Name: Fiona")
    expect(listed).toContain("- Email: mail@fiona.sm")
    expect(listed).toContain("- Key: Ed25519")
    expect(listed).not.toMatch(/^- (?:name|email|fingerprint|key):/m)
  })

  it("lists each signing key with its algorithm, fingerprint and certificate", () => {
    const composite = {
      role: "composite" as const,
      algorithm: 31,
      algorithmName: "ML-DSA-87+Ed448",
      fingerprint: "e".repeat(64),
      certificate: `/crypto/keys/${"e".repeat(64)}/${"1".repeat(64)}.asc`,
    }
    const listed = buildLlmsTxt({ ...input, signingKeys: [composite] })

    expect(listed).toContain(
      `- Composite key: ML-DSA-87+Ed448, OpenPGP algorithm 31, fingerprint ${"e".repeat(64)}, certificate https://fiona.sm${composite.certificate}\n`
    )
    expect(buildLlmsTxt(input)).not.toContain("Composite key")
  })

  it("lists each post latest first, with its description, date and plain text", () => {
    const listed = buildLlmsTxt(input)
    const section = listed.slice(listed.indexOf("## Posts"))

    expect(
      section.split("\n").filter((line) => line.startsWith("- ["))
    ).toEqual([
      "- [the newer post](https://fiona.sm/blog/newer): what the newer post covers. Published 2026-09-30; plain text at https://fiona.sm/posts/newer.txt",
      "- [the older post](https://fiona.sm/blog/older): what the older post covers. Published 2026-08-01; plain text at https://fiona.sm/posts/older.txt",
    ])
  })

  it("omits the posts section and every post link when nothing is published", () => {
    const listed = buildLlmsTxt({ ...input, posts: [] })

    expect(listed).not.toContain("## Posts")
    expect(listed).not.toContain("/posts.asc")
    expect(listed).not.toContain("/feed.xml")
  })

  it("lists previous statements newest first", () => {
    const listed = buildLlmsTxt({
      ...input,
      archiveHrefs: ["/canary/2026-05-27.asc", "/canary/2026-06-26.asc"],
    })

    expect(listed.indexOf("2026-06-26")).toBeLessThan(
      listed.indexOf("2026-05-27")
    )
  })

  it("gives each manifested post its digest and archived revision", () => {
    const sha256 = "b".repeat(64)
    const listed = buildLlmsTxt({
      ...input,
      digests: new Map([["newer", sha256]]),
    })

    expect(listed).toContain(
      `plain text at https://fiona.sm/posts/newer.txt; SHA-256 ${sha256}, archived revision at https://fiona.sm/posts/newer/${sha256}.txt`
    )
    expect(listed).toContain("plain text at https://fiona.sm/posts/older.txt\n")
  })

  it("links the post-quantum policy only when one is active", () => {
    expect(buildLlmsTxt(input)).not.toContain("/crypto/policy/")
    expect(
      buildLlmsTxt({ ...input, policyHref: "/crypto/policy/1.json" })
    ).toContain("(https://fiona.sm/crypto/policy/1.json)")
  })

  it("identifies the mail certificate separately from the classical site signer", () => {
    const fingerprint = "b".repeat(40)
    const certificate = `/crypto/keys/${fingerprint}/${"a".repeat(64)}.asc`
    const listed = buildLlmsTxt({
      ...input,
      correspondence: { fingerprint, certificate },
    })
    expect(listed).toContain(
      `[Correspondence certificate](https://fiona.sm${certificate}): encryption for mail@fiona.sm, primary fingerprint ${fingerprint}`
    )
    expect(listed).toContain(
      "[Public key](https://fiona.sm/fiona.asc): classical site-signing certificate"
    )
    expect(listed).toContain("correspondence certificate in binary form")
  })

  it("ends with a single trailing newline", () => {
    const listed = buildLlmsTxt(input)

    expect(listed.endsWith("\n")).toBe(true)
    expect(listed.endsWith("\n\n")).toBe(false)
  })
})
