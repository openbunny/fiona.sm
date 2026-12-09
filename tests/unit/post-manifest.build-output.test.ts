import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { createCleartextMessage, generateKey, sign } from "openpgp"
import { describe, expect, it } from "vitest"

import { posts } from "@/lib/blog/posts"
import { evaluateManifestGate } from "@/lib/manifest/manifest-gate"
import { generateManifestText } from "@/lib/manifest/manifest-generate"
import { defaultBuildOutputDir } from "@/lib/manifest/manifest-paths"
import { parseManifestEntries } from "@/lib/manifest/manifest-text"
import { requireBuildOutput } from "@/tests/support/build-output"

const buildOutputDir = defaultBuildOutputDir()

describe("the post manifest generated from the real build output", () => {
  it(
    "clearsigns and verifies one digest per published post",
    { timeout: 20_000 },
    async () => {
      requireBuildOutput(buildOutputDir)

      const signer = await generateKey({
        type: "curve25519",
        userIDs: [{ name: "test", email: "test@example.invalid" }],
        format: "object",
      })
      const fingerprint = signer.publicKey.getFingerprint().toUpperCase()

      const text = generateManifestText({ fingerprint })
      const entries = parseManifestEntries(text)
      const slugs = entries.map((entry) => entry.slug)

      expect(slugs).toEqual([...posts.map((post) => post.slug)].sort())
      for (const entry of entries) {
        expect(entry.sha256).toMatch(/^[0-9a-f]{64}$/)
      }

      const signed = await sign({
        message: await createCleartextMessage({ text }),
        signingKeys: signer.privateKey,
      })

      const dir = await mkdtemp(join(tmpdir(), "fiona-manifest-build-test-"))
      const manifestPath = join(dir, "posts.asc")
      try {
        await writeFile(manifestPath, signed, { encoding: "utf8" })
        const state = await evaluateManifestGate({
          manifestPath,
          publicKeyArmor: signer.publicKey.armor(),
          expectedFingerprint: fingerprint,
          buildOutputDir,
        })

        if (state.kind !== "verified") {
          throw new Error(`Expected a verified state, got "${state.kind}"`)
        }

        expect(state.drift).toHaveLength(posts.length)
        expect(state.drift.map((entry) => entry.state)).toEqual(
          posts.map(() => "matching")
        )
      } finally {
        await rm(dir, { recursive: true, force: true })
      }
    }
  )
})
