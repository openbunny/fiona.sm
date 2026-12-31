import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { createCleartextMessage, enums, generateKey, sign } from "openpgp"
import { describe, expect, it } from "vitest"

import { posts } from "@/lib/blog/posts"
import { extractArticleText } from "@/lib/manifest/article-text"
import { writeArticleTexts } from "@/lib/manifest/article-archive"
import { hashArticleText } from "@/lib/manifest/article-hash"
import {
  articleProofHref,
  articleProofStatement,
} from "@/lib/manifest/article-proof"
import { evaluateManifestGate } from "@/lib/manifest/manifest-gate"
import { generateManifest } from "@/lib/manifest/manifest-generate"
import { defaultBuildOutputDir } from "@/lib/manifest/manifest-paths"
import { manifestExitCode } from "@/lib/manifest/manifest-report"
import { runManifestGate } from "@/lib/manifest/manifest-run"
import { parseManifestEntries } from "@/lib/manifest/manifest-text"
import { canonicalArmor } from "@/lib/openpgp-armor"
import { requireBuildOutput } from "@/tests/support/build-output"

const buildOutputDir = defaultBuildOutputDir()

describe("the post manifest generated from the real build output", () => {
  it(
    "verifies a manifest entry for each listed post and an individual proof for each hidden post",
    { timeout: 20_000 },
    async () => {
      requireBuildOutput(buildOutputDir)

      const signer = await generateKey({
        type: "ecc",
        curve: "nistP521",
        userIDs: [{ name: "test", email: "test@example.invalid" }],
        format: "object",
      })
      const fingerprint = signer.publicKey.getFingerprint().toUpperCase()
      const clearsign = async (text: string): Promise<string> =>
        canonicalArmor(
          await sign({
            message: await createCleartextMessage({ text }),
            signingKeys: signer.privateKey,
            config: { preferredHashAlgorithm: enums.hash.sha512 },
          })
        )

      const { manifestText, articleTexts } = generateManifest({ fingerprint })
      const entries = parseManifestEntries(manifestText)
      const listed = posts.filter((post) => !post.hidden)
      const hidden = posts.filter((post) => post.hidden)
      const slugs = (source: typeof posts): string[] =>
        source.map(({ slug }) => slug).sort()

      expect(entries.map(({ slug }) => slug)).toEqual(slugs(listed))
      expect(articleTexts.map(({ slug }) => slug)).toEqual(slugs(posts))
      for (const entry of entries) {
        expect(entry.sha256).toMatch(/^[0-9a-f]{64}$/)
      }

      const dir = await mkdtemp(join(tmpdir(), "fiona-manifest-build-test-"))
      const manifestPath = join(dir, "posts.asc")
      const articleTextDir = join(dir, "posts")
      const input = {
        manifestPath,
        publicKeyArmor: signer.publicKey.armor(),
        expectedFingerprint: fingerprint,
        buildOutputDir,
        articleTextDir,
      }
      try {
        await writeFile(manifestPath, await clearsign(manifestText))
        writeArticleTexts(articleTextDir, articleTexts)
        const state = await evaluateManifestGate(input)

        if (state.kind !== "verified") {
          throw new Error(`Expected a verified state, got "${state.kind}"`)
        }

        expect(state.drift.map(({ slug }) => slug)).toEqual(slugs(listed))
        expect(state.drift.map(({ state }) => state)).toEqual(
          listed.map(() => "matching")
        )
        expect(state.strayArticleTextEntries).toEqual([])
        expect(state.corruptArchiveFiles).toEqual([])

        const unsigned = await runManifestGate({ ...input, enforced: true })
        expect(unsigned.exitCode).toBe(
          hidden.length === 0
            ? manifestExitCode.clean
            : manifestExitCode.hiddenArticleProofInvalid
        )
        expect(unsigned.messages).toHaveLength(hidden.length)
        for (const post of hidden) {
          const proof = articleProofHref(post)
          expect(unsigned.messages).toContainEqual(
            expect.stringContaining(`${proof}: The signed proof is missing.`)
          )
          const text = extractArticleText(
            await readFile(join(buildOutputDir, `${post.slug}.html`), "utf8")
          )
          expect(articleTexts).toContainEqual({ slug: post.slug, text })
          await writeFile(
            join(dir, proof),
            await clearsign(
              articleProofStatement(
                `https://fiona.sm${post.href}`,
                hashArticleText(text)
              )
            )
          )
        }
        expect(
          await runManifestGate({ ...input, enforced: true })
        ).toMatchObject({
          exitCode: manifestExitCode.clean,
          messages: [],
        })
      } finally {
        await rm(dir, { recursive: true, force: true })
      }
    }
  )
})
