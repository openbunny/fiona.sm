import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { createCleartextMessage, generateKey, sign } from "openpgp"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

import { hashArticleText } from "@/lib/manifest/article-hash"
import { evaluateManifestGate } from "@/lib/manifest/manifest-gate"
import {
  buildManifestText,
  type ManifestEntry,
} from "@/lib/manifest/manifest-text"

const signer = await generateKey({
  type: "curve25519",
  userIDs: [{ name: "fiona", email: "mail@fiona.sm" }],
  format: "object",
})
const signerPublicKey = signer.publicKey.armor()
const fingerprint = signer.publicKey.getFingerprint().toUpperCase()

const impostor = await generateKey({
  type: "curve25519",
  userIDs: [{ name: "impostor", email: "impostor@example.invalid" }],
  format: "object",
})
const impostorPublicKey = impostor.publicKey.armor()

async function clearsign(text: string): Promise<string> {
  return sign({
    message: await createCleartextMessage({ text }),
    signingKeys: signer.privateKey,
  })
}

async function signedManifest(
  entries: readonly ManifestEntry[]
): Promise<string> {
  return clearsign(buildManifestText({ fingerprint, entries }))
}

function page(text: string): string {
  return `<!DOCTYPE html><html><body><article><p>${text}</p></article></body></html>`
}

const alphaText = "alpha content"
const betaText = "beta content"
const alphaHash = hashArticleText(alphaText)
const betaHash = hashArticleText(betaText)

describe("evaluateManifestGate", () => {
  let dir: string
  let manifestPath: string
  let articleTextDir: string

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "fiona-manifest-test-"))
    manifestPath = join(dir, "posts.asc")
    articleTextDir = join(dir, "posts")
    await writeFile(join(dir, "alpha.html"), page(alphaText), {
      encoding: "utf8",
    })
    await writeFile(join(dir, "beta.html"), page(betaText), {
      encoding: "utf8",
    })
  })

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true })
  })

  it("reports manifestMissing when the manifest file does not exist", async () => {
    const state = await evaluateManifestGate({
      manifestPath,
      publicKeyArmor: signerPublicKey,
      expectedFingerprint: fingerprint,
      buildOutputDir: dir,
      articleTextDir,
      publishedSlugs: ["alpha"],
      hiddenPosts: [],
    })

    expect(state).toEqual({ kind: "manifestMissing" })
  })

  it("reports manifestUnsigned when the file is plain, unsigned manifest text", async () => {
    const entries = [{ slug: "alpha", sha256: alphaHash }]
    await writeFile(manifestPath, buildManifestText({ fingerprint, entries }), {
      encoding: "utf8",
    })

    const state = await evaluateManifestGate({
      manifestPath,
      publicKeyArmor: signerPublicKey,
      expectedFingerprint: fingerprint,
      buildOutputDir: dir,
      articleTextDir,
      publishedSlugs: ["alpha"],
      hiddenPosts: [],
    })

    expect(state).toEqual({ kind: "manifestUnsigned" })
  })

  it("reports signatureInvalid when a different key signed the manifest", async () => {
    const entries = [{ slug: "alpha", sha256: alphaHash }]
    await writeFile(manifestPath, await signedManifest(entries), {
      encoding: "utf8",
    })

    const state = await evaluateManifestGate({
      manifestPath,
      publicKeyArmor: impostorPublicKey,
      expectedFingerprint: fingerprint,
      buildOutputDir: dir,
      articleTextDir,
      publishedSlugs: ["alpha"],
      hiddenPosts: [],
    })

    expect(state.kind).toBe("signatureInvalid")
  })

  it("refuses a certificate whose fingerprint is not the expected one, even when it verifies the manifest", async () => {
    const impostorFingerprint = impostor.publicKey
      .getFingerprint()
      .toUpperCase()
    const forged = await sign({
      message: await createCleartextMessage({
        text: buildManifestText({
          fingerprint,
          entries: [{ slug: "alpha", sha256: alphaHash }],
        }),
      }),
      signingKeys: impostor.privateKey,
    })
    await writeFile(manifestPath, forged, { encoding: "utf8" })

    const state = await evaluateManifestGate({
      manifestPath,
      publicKeyArmor: impostorPublicKey,
      expectedFingerprint: fingerprint,
      buildOutputDir: dir,
      articleTextDir,
      publishedSlugs: ["alpha"],
      hiddenPosts: [],
    })

    expect(state).toEqual({
      kind: "signatureInvalid",
      detail: `The supplied public key has fingerprint ${impostorFingerprint}, lib/canary/canary.ts declares ${fingerprint}`,
    })
  })

  it("reports signatureInvalid when the signed body was altered after signing", async () => {
    const entries = [{ slug: "alpha", sha256: alphaHash }]
    const signed = await signedManifest(entries)
    const tampered = signed.replace(
      "post content manifest",
      "post CONTENT manifest"
    )
    expect(tampered).not.toBe(signed)
    await writeFile(manifestPath, tampered, { encoding: "utf8" })

    const state = await evaluateManifestGate({
      manifestPath,
      publicKeyArmor: signerPublicKey,
      expectedFingerprint: fingerprint,
      buildOutputDir: dir,
      articleTextDir,
      publishedSlugs: ["alpha"],
      hiddenPosts: [],
    })

    expect(state.kind).toBe("signatureInvalid")
  })

  it("reports signatureInvalid when the manifest's declared fingerprint is not the expected one", async () => {
    const entries = [{ slug: "alpha", sha256: alphaHash }]
    await writeFile(
      manifestPath,
      await clearsign(
        buildManifestText({ fingerprint: "0".repeat(40), entries })
      ),
      { encoding: "utf8" }
    )

    const state = await evaluateManifestGate({
      manifestPath,
      publicKeyArmor: signerPublicKey,
      expectedFingerprint: fingerprint,
      buildOutputDir: dir,
      articleTextDir,
      publishedSlugs: ["alpha"],
      hiddenPosts: [],
    })

    expect(state.kind).toBe("signatureInvalid")
    if (state.kind === "signatureInvalid") {
      expect(state.detail).toContain("declares fingerprint")
    }
  })

  it("reports signatureInvalid when the manifest carries a second key fingerprint line", async () => {
    const text = buildManifestText({
      fingerprint,
      entries: [{ slug: "alpha", sha256: alphaHash }],
    })
    const duplicated = text.replace(/^(key fingerprint: .*)$/mu, "$1\n$1")
    expect(duplicated).not.toBe(text)
    await writeFile(manifestPath, await clearsign(duplicated), {
      encoding: "utf8",
    })

    const state = await evaluateManifestGate({
      manifestPath,
      publicKeyArmor: signerPublicKey,
      expectedFingerprint: fingerprint,
      buildOutputDir: dir,
      articleTextDir,
      publishedSlugs: ["alpha"],
      hiddenPosts: [],
    })

    expect(state).toEqual({
      kind: "signatureInvalid",
      detail:
        'Manifest carries 2 "key fingerprint:" lines, expected exactly one',
    })
  })

  it("reports noPublishedPosts, not a vacuous pass, when the published post set is empty", async () => {
    await writeFile(manifestPath, await signedManifest([]), {
      encoding: "utf8",
    })

    const state = await evaluateManifestGate({
      manifestPath,
      publicKeyArmor: signerPublicKey,
      expectedFingerprint: fingerprint,
      buildOutputDir: dir,
      articleTextDir,
      publishedSlugs: [],
      hiddenPosts: [],
    })

    expect(state).toEqual({ kind: "noPublishedPosts" })
  })

  it("reports matching for every post whose built hash agrees with the manifest", async () => {
    const entries = [
      { slug: "alpha", sha256: alphaHash },
      { slug: "beta", sha256: betaHash },
    ]
    await writeFile(manifestPath, await signedManifest(entries), {
      encoding: "utf8",
    })

    const state = await evaluateManifestGate({
      manifestPath,
      publicKeyArmor: signerPublicKey,
      expectedFingerprint: fingerprint,
      buildOutputDir: dir,
      articleTextDir,
      publishedSlugs: ["alpha", "beta"],
      hiddenPosts: [],
    })

    expect(state).toEqual({
      kind: "verified",
      drift: [
        {
          slug: "alpha",
          state: "matching",
          manifestHash: alphaHash,
          builtHash: alphaHash,
          articleText: "missing",
          archive: "missing",
        },
        {
          slug: "beta",
          state: "matching",
          manifestHash: betaHash,
          builtHash: betaHash,
          articleText: "missing",
          archive: "missing",
        },
      ],
      strayArticleTextEntries: [],
      corruptArchiveFiles: [],
    })
  })

  it("reports differing when the manifest hash does not match the built hash", async () => {
    const wrongHash = "0".repeat(64)
    const entries = [{ slug: "alpha", sha256: wrongHash }]
    await writeFile(manifestPath, await signedManifest(entries), {
      encoding: "utf8",
    })

    const state = await evaluateManifestGate({
      manifestPath,
      publicKeyArmor: signerPublicKey,
      expectedFingerprint: fingerprint,
      buildOutputDir: dir,
      articleTextDir,
      publishedSlugs: ["alpha"],
      hiddenPosts: [],
    })

    expect(state).toEqual({
      kind: "verified",
      drift: [
        {
          slug: "alpha",
          state: "differing",
          manifestHash: wrongHash,
          builtHash: alphaHash,
          articleText: "missing",
          archive: "missing",
        },
      ],
      strayArticleTextEntries: [],
      corruptArchiveFiles: [],
    })
  })

  it("reports missingFromManifest for a published post with no manifest entry", async () => {
    const entries = [{ slug: "alpha", sha256: alphaHash }]
    await writeFile(manifestPath, await signedManifest(entries), {
      encoding: "utf8",
    })

    const state = await evaluateManifestGate({
      manifestPath,
      publicKeyArmor: signerPublicKey,
      expectedFingerprint: fingerprint,
      buildOutputDir: dir,
      articleTextDir,
      publishedSlugs: ["alpha", "beta"],
      hiddenPosts: [],
    })

    expect(state).toEqual({
      kind: "verified",
      drift: [
        {
          slug: "alpha",
          state: "matching",
          manifestHash: alphaHash,
          builtHash: alphaHash,
          articleText: "missing",
          archive: "missing",
        },
        { slug: "beta", state: "missingFromManifest" },
      ],
      strayArticleTextEntries: [],
      corruptArchiveFiles: [],
    })
  })

  it("reports orphanInManifest for a manifest entry no longer published", async () => {
    const entries = [
      { slug: "alpha", sha256: alphaHash },
      { slug: "beta", sha256: betaHash },
    ]
    await writeFile(manifestPath, await signedManifest(entries), {
      encoding: "utf8",
    })

    const state = await evaluateManifestGate({
      manifestPath,
      publicKeyArmor: signerPublicKey,
      expectedFingerprint: fingerprint,
      buildOutputDir: dir,
      articleTextDir,
      publishedSlugs: ["alpha"],
      hiddenPosts: [],
    })

    expect(state).toEqual({
      kind: "verified",
      drift: [
        {
          slug: "alpha",
          state: "matching",
          manifestHash: alphaHash,
          builtHash: alphaHash,
          articleText: "missing",
          archive: "missing",
        },
        { slug: "beta", state: "orphanInManifest", manifestHash: betaHash },
      ],
      strayArticleTextEntries: [],
      corruptArchiveFiles: [],
    })
  })

  describe("the committed article text file", () => {
    async function writeSignedAlpha(): Promise<void> {
      const entries = [{ slug: "alpha", sha256: alphaHash }]
      await writeFile(manifestPath, await signedManifest(entries), {
        encoding: "utf8",
      })
    }

    it("reports ok when the committed .txt is byte-identical to the fresh build and hashes to the manifest entry", async () => {
      await writeSignedAlpha()
      await mkdir(articleTextDir, { recursive: true })
      await writeFile(join(articleTextDir, "alpha.txt"), alphaText, {
        encoding: "utf8",
      })

      const state = await evaluateManifestGate({
        manifestPath,
        publicKeyArmor: signerPublicKey,
        expectedFingerprint: fingerprint,
        buildOutputDir: dir,
        articleTextDir,
        publishedSlugs: ["alpha"],
        hiddenPosts: [],
      })

      if (state.kind !== "verified") {
        throw new Error(`expected a verified state, got "${state.kind}"`)
      }
      expect(state.drift[0]?.articleText).toBe("ok")
    })

    it("reports missing when no .txt file is committed for a published, manifested post", async () => {
      await writeSignedAlpha()

      const state = await evaluateManifestGate({
        manifestPath,
        publicKeyArmor: signerPublicKey,
        expectedFingerprint: fingerprint,
        buildOutputDir: dir,
        articleTextDir,
        publishedSlugs: ["alpha"],
        hiddenPosts: [],
      })

      if (state.kind !== "verified") {
        throw new Error(`expected a verified state, got "${state.kind}"`)
      }
      expect(state.drift[0]?.articleText).toBe("missing")
    })

    it("reports stale when the committed .txt was mutated after being written", async () => {
      await writeSignedAlpha()
      await mkdir(articleTextDir, { recursive: true })
      await writeFile(
        join(articleTextDir, "alpha.txt"),
        `${alphaText} tampered`,
        { encoding: "utf8" }
      )

      const state = await evaluateManifestGate({
        manifestPath,
        publicKeyArmor: signerPublicKey,
        expectedFingerprint: fingerprint,
        buildOutputDir: dir,
        articleTextDir,
        publishedSlugs: ["alpha"],
        hiddenPosts: [],
      })

      if (state.kind !== "verified") {
        throw new Error(`expected a verified state, got "${state.kind}"`)
      }
      expect(state.drift[0]?.articleText).toBe("stale")
    })

    it("reports stale when the committed .txt no longer matches the freshly built page", async () => {
      await writeSignedAlpha()
      await mkdir(articleTextDir, { recursive: true })
      await writeFile(join(articleTextDir, "alpha.txt"), alphaText, {
        encoding: "utf8",
      })

      await writeFile(join(dir, "alpha.html"), page("alpha content, edited"), {
        encoding: "utf8",
      })

      const state = await evaluateManifestGate({
        manifestPath,
        publicKeyArmor: signerPublicKey,
        expectedFingerprint: fingerprint,
        buildOutputDir: dir,
        articleTextDir,
        publishedSlugs: ["alpha"],
        hiddenPosts: [],
      })

      if (state.kind !== "verified") {
        throw new Error(`expected a verified state, got "${state.kind}"`)
      }
      expect(state.drift[0]?.state).toBe("differing")
      expect(state.drift[0]?.articleText).toBe("stale")
    })

    it("names the current text file of a post that is no longer published as a stray entry", async () => {
      await writeSignedAlpha()
      await mkdir(articleTextDir, { recursive: true })
      await writeFile(join(articleTextDir, "alpha.txt"), alphaText, {
        encoding: "utf8",
      })
      await writeFile(join(articleTextDir, "gamma.txt"), "orphan content", {
        encoding: "utf8",
      })

      const state = await evaluateManifestGate({
        manifestPath,
        publicKeyArmor: signerPublicKey,
        expectedFingerprint: fingerprint,
        buildOutputDir: dir,
        articleTextDir,
        publishedSlugs: ["alpha"],
        hiddenPosts: [],
      })

      if (state.kind !== "verified") {
        throw new Error(`expected a verified state, got "${state.kind}"`)
      }
      expect(state.strayArticleTextEntries).toEqual([
        join(articleTextDir, "gamma.txt"),
      ])
    })
  })
})

describe("the revision archive", () => {
  let dir: string
  let manifestPath: string
  let articleTextDir: string

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "fiona-archive-test-"))
    manifestPath = join(dir, "posts.asc")
    articleTextDir = join(dir, "posts")
    await writeFile(join(dir, "alpha.html"), page(alphaText), {
      encoding: "utf8",
    })
    await mkdir(join(articleTextDir, "alpha"), { recursive: true })
    await writeFile(join(articleTextDir, "alpha.txt"), alphaText, {
      encoding: "utf8",
    })
    await writeFile(
      manifestPath,
      await signedManifest([{ slug: "alpha", sha256: alphaHash }]),
      { encoding: "utf8" }
    )
  })

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true })
  })

  const evaluate = async () =>
    evaluateManifestGate({
      manifestPath,
      publicKeyArmor: signerPublicKey,
      expectedFingerprint: fingerprint,
      buildOutputDir: dir,
      articleTextDir,
      publishedSlugs: ["alpha"],
      hiddenPosts: [],
    })

  it("reports ok once the current digest is archived under its own name", async () => {
    await writeFile(
      join(articleTextDir, "alpha", `${alphaHash}.txt`),
      alphaText,
      {
        encoding: "utf8",
      }
    )

    const state = await evaluate()

    expect(state.kind).toBe("verified")
    if (state.kind !== "verified") return
    expect(state.drift[0]?.archive).toBe("ok")
    expect(state.corruptArchiveFiles).toEqual([])
  })

  it("reports missing when no file carries the current digest, so a citation would resolve to nothing", async () => {
    const state = await evaluate()

    expect(state.kind).toBe("verified")
    if (state.kind !== "verified") return
    expect(state.drift[0]?.archive).toBe("missing")
  })

  it("names an archived file whose content no longer hashes to its own name", async () => {
    const path = join(articleTextDir, "alpha", `${alphaHash}.txt`)
    await writeFile(path, `${alphaText} tampered`, { encoding: "utf8" })

    const state = await evaluate()

    expect(state.kind).toBe("verified")
    if (state.kind !== "verified") return
    expect(state.corruptArchiveFiles).toEqual([path])
  })

  it("keeps a superseded revision beside the current one, both addressed by their own digests", async () => {
    const superseded = "an earlier revision"
    await writeFile(
      join(articleTextDir, "alpha", `${alphaHash}.txt`),
      alphaText,
      {
        encoding: "utf8",
      }
    )
    await writeFile(
      join(articleTextDir, "alpha", `${hashArticleText(superseded)}.txt`),
      superseded,
      { encoding: "utf8" }
    )

    const state = await evaluate()

    expect(state.kind).toBe("verified")
    if (state.kind !== "verified") return
    expect(state.drift[0]?.archive).toBe("ok")
    expect(state.corruptArchiveFiles).toEqual([])
  })

  it("hash-checks the archive of a slug that is no longer published", async () => {
    const gammaText = "gamma content"
    const intact = join(
      articleTextDir,
      "gamma",
      `${hashArticleText(gammaText)}.txt`
    )
    const tampered = join(articleTextDir, "gamma", `${"0".repeat(64)}.txt`)
    await mkdir(join(articleTextDir, "gamma"), { recursive: true })
    await writeFile(intact, gammaText, { encoding: "utf8" })
    await writeFile(tampered, gammaText, { encoding: "utf8" })

    const state = await evaluate()

    expect(state.kind).toBe("verified")
    if (state.kind !== "verified") return
    expect(state.corruptArchiveFiles).toEqual([tampered])
    expect(state.strayArticleTextEntries).toEqual([])
  })

  it("names every archive entry that is not a regular file named by a lowercase sha-256", async () => {
    const archived = join(articleTextDir, "alpha", `${alphaHash}.txt`)
    await writeFile(archived, alphaText, { encoding: "utf8" })
    const notes = join(articleTextDir, "alpha", "notes.md")
    const undigested = join(articleTextDir, "alpha", "draft.txt")
    const uppercase = join(
      articleTextDir,
      "alpha",
      `${hashArticleText("y").toUpperCase()}.txt`
    )
    const nested = join(articleTextDir, "alpha", `${betaHash}.txt`)
    const linked = join(articleTextDir, "alpha", `${hashArticleText("x")}.txt`)
    await writeFile(notes, alphaText, { encoding: "utf8" })
    await writeFile(undigested, alphaText, { encoding: "utf8" })
    await writeFile(uppercase, "y", { encoding: "utf8" })
    await mkdir(nested)
    await symlink(archived, linked)

    const state = await evaluate()

    expect(state.kind).toBe("verified")
    if (state.kind !== "verified") return
    expect(state.drift[0]?.archive).toBe("ok")
    expect(state.corruptArchiveFiles).toEqual([])
    expect(state.strayArticleTextEntries).toEqual(
      [notes, undigested, uppercase, nested, linked].sort()
    )
  })

  it("names every top-level entry that is neither a regular .txt file nor an archive directory, even a link standing in for a published post's text", async () => {
    const finderMetadata = join(articleTextDir, ".DS_Store")
    const html = join(articleTextDir, "alpha.html")
    const linkedText = join(articleTextDir, "alpha.txt")
    const linkTarget = join(dir, "alpha-elsewhere.txt")
    await writeFile(finderMetadata, "", { encoding: "utf8" })
    await writeFile(html, alphaText, { encoding: "utf8" })
    await writeFile(linkTarget, alphaText, { encoding: "utf8" })
    await rm(linkedText)
    await symlink(linkTarget, linkedText)

    const state = await evaluate()

    expect(state.kind).toBe("verified")
    if (state.kind !== "verified") return
    expect(state.strayArticleTextEntries).toEqual(
      [finderMetadata, html, linkedText].sort()
    )
  })
})
