import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { createCleartextMessage, enums, generateKey, sign } from "openpgp"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

import type { BlogPost } from "@/lib/blog/posts"
import { writeArticleTexts } from "@/lib/manifest/article-archive"
import { hashArticleText } from "@/lib/manifest/article-hash"
import { articleProofStatement } from "@/lib/manifest/article-proof"
import { generateManifest } from "@/lib/manifest/manifest-generate"
import { manifestExitCode } from "@/lib/manifest/manifest-report"
import { runManifestGate } from "@/lib/manifest/manifest-run"
import {
  buildManifestText,
  parseManifestEntries,
} from "@/lib/manifest/manifest-text"
import { canonicalArmor } from "@/lib/openpgp-armor"

const hidden = {
  slug: "hidden-fixture",
  href: "/blog/hidden-fixture",
  title: "Hidden fixture",
  description: "An article fixture.",
  date: "2026-12-01",
  hidden: true,
} satisfies BlogPost
const visible = {
  ...hidden,
  slug: "listed-fixture",
  href: "/blog/listed-fixture",
  hidden: false,
}
const body = "Hidden fixture text."
const digest = hashArticleText(body)
const url = "https://fiona.sm/blog/hidden-fixture"
const owner = await generateKey({
  type: "ecc",
  curve: "nistP521",
  userIDs: [{ name: "Test article signer" }],
  format: "object",
})
const stranger = await generateKey({
  type: "ecc",
  curve: "nistP521",
  userIDs: [{ name: "Test stranger" }],
  format: "object",
})
const fingerprint = owner.publicKey.getFingerprint().toUpperCase()

async function clearsign(
  text: string,
  key = owner.privateKey
): Promise<string> {
  return canonicalArmor(
    await sign({
      message: await createCleartextMessage({ text }),
      signingKeys: key,
      config: { preferredHashAlgorithm: enums.hash.sha512 },
    })
  )
}

let root: string
let manifest: string
let textDir: string
let proof: string

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "article-proof-"))
  manifest = join(root, "posts.asc")
  textDir = join(root, "posts")
  proof = join(textDir, hidden.slug, "proof.asc")
  await writeFile(
    join(root, `${hidden.slug}.html`),
    `<article><p>${body}</p></article>`
  )
  await writeFile(
    join(root, `${visible.slug}.html`),
    "<article><p>Listed text.</p></article>"
  )
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

async function prepare(source: readonly BlogPost[]): Promise<void> {
  const { manifestText, articleTexts } = generateManifest({
    fingerprint,
    buildOutputDir: root,
    source,
  })
  await writeFile(manifest, await clearsign(manifestText))
  writeArticleTexts(textDir, articleTexts)
}

function gate(source: readonly BlogPost[] = [visible, hidden]) {
  return runManifestGate({
    manifestPath: manifest,
    publicKeyArmor: owner.publicKey.armor(),
    expectedFingerprint: fingerprint,
    buildOutputDir: root,
    articleTextDir: textDir,
    publishedSlugs: source.map(({ slug }) => slug),
    hiddenPosts: source.filter((post) => post.hidden),
    enforced: true,
  })
}

describe("individual article proofs", () => {
  it("publishes hidden text without listing its slug or digest in the signed manifest", () => {
    const generated = generateManifest({
      fingerprint,
      buildOutputDir: root,
      source: [visible, hidden],
    })
    expect(generated.manifestText).not.toContain(hidden.slug)
    expect(generated.manifestText).not.toContain(digest)
    expect(generated.manifestText).not.toContain(body)
    expect(
      parseManifestEntries(generated.manifestText).map(({ slug }) => slug)
    ).toEqual([visible.slug])
    expect(generated.articleTexts).toContainEqual({
      slug: hidden.slug,
      text: body,
    })
  })

  it("accepts the signed proof for the current URL, built text, and both companions", async () => {
    await prepare([visible, hidden])
    await writeFile(proof, await clearsign(articleProofStatement(url, digest)))
    expect(await gate()).toMatchObject({ exitCode: 0, messages: [] })
  })

  it("refuses valid signatures written in CRLF armor", async () => {
    await prepare([visible, hidden])
    const signed = await clearsign(articleProofStatement(url, digest))
    await writeFile(proof, signed.replaceAll("\n", "\r\n"))
    expect(await gate()).toMatchObject({
      exitCode: manifestExitCode.hiddenArticleProofInvalid,
      messages: [expect.stringContaining("not in canonical OpenPGP armor")],
    })
  })

  it("accepts a signed empty public manifest when all articles have individual proofs", async () => {
    await prepare([hidden])
    await writeFile(proof, await clearsign(articleProofStatement(url, digest)))
    expect(await gate([hidden])).toMatchObject({ exitCode: 0, messages: [] })
  })

  it("fails deployment when a proof goes missing", async () => {
    await prepare([visible, hidden])
    expect(await gate()).toMatchObject({
      exitCode: manifestExitCode.hiddenArticleProofInvalid,
      messages: [expect.stringContaining("The signed proof is missing")],
    })
  })

  it.each([
    [
      "another URL",
      (): Promise<string> =>
        clearsign(
          articleProofStatement("https://fiona.sm/blog/another", digest)
        ),
      /must bind/u,
    ],
    [
      "an older version",
      (): Promise<string> =>
        clearsign(
          articleProofStatement(url, hashArticleText("An older version."))
        ),
      /differs from the built article/u,
    ],
    [
      "another key",
      (): Promise<string> =>
        clearsign(articleProofStatement(url, digest), stranger.privateKey),
      /signature|signing key/iu,
    ],
    [
      "extra unsigned bytes",
      async (): Promise<string> =>
        `extra\n${await clearsign(articleProofStatement(url, digest))}`,
      /clearsign|armor/iu,
    ],
  ])("rejects a proof for %s", async (_name, signed, failure) => {
    await prepare([visible, hidden])
    await writeFile(proof, await signed())
    expect(await gate()).toMatchObject({
      exitCode: manifestExitCode.hiddenArticleProofInvalid,
      messages: [expect.stringMatching(failure)],
    })
  })

  it("rejects a matching proof beside the wrong plain text", async () => {
    await prepare([visible, hidden])
    await writeFile(proof, await clearsign(articleProofStatement(url, digest)))
    await writeFile(join(textDir, `${hidden.slug}.txt`), "Altered export.")
    expect(await gate()).toMatchObject({
      exitCode: manifestExitCode.hiddenArticleProofInvalid,
      messages: [
        expect.stringContaining(
          "differs from the built article text or is missing"
        ),
      ],
    })
  })

  it("rejects extra material in the signed public manifest when any article is hidden", async () => {
    await prepare([visible, hidden])
    const publicBody = buildManifestText({
      fingerprint,
      entries: [
        { slug: visible.slug, sha256: hashArticleText("Listed text.") },
      ],
    })
    await writeFile(
      manifest,
      await clearsign(`${publicBody}Unlisted fixture: ${hidden.slug}.`)
    )
    expect((await gate()).messages).toContainEqual(
      expect.stringContaining(
        "must contain only the generated listed-post entries"
      )
    )
  })

  it("requires a replacement public manifest when visibility changes in either direction", async () => {
    const unhidden = { ...hidden, hidden: false }
    await prepare([visible, unhidden])
    await writeFile(proof, await clearsign(articleProofStatement(url, digest)))
    expect((await gate()).messages).toContainEqual(
      expect.stringContaining("no longer publishes")
    )

    await prepare([visible, hidden])
    await rm(proof)
    expect((await gate([visible, unhidden])).messages).toContainEqual(
      expect.stringContaining("has no entry")
    )
    await prepare([visible, unhidden])
    expect(await gate([visible, unhidden])).toMatchObject({
      exitCode: 0,
      messages: [],
    })
  })
})
