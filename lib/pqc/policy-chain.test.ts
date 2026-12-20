import { copyFile, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { anchorDir, loadAnchor } from "@/lib/pqc/anchor"
import { readPolicyChain } from "@/lib/pqc/policy-chain"

describe("readPolicyChain", () => {
  it("reads epoch 0 through the pinned epoch, ending at the pinned digest", () => {
    const pinned = loadAnchor()
    const chain = readPolicyChain(pinned.policy.epoch)

    expect(chain.map((link) => link.policy.epoch)).toEqual(
      Array.from({ length: pinned.policy.epoch + 1 }, (_, epoch) => epoch)
    )
    expect(chain.at(-1)?.sha256).toBe(pinned.sha256)
  })

  it("links each epoch to its predecessor's digest", () => {
    const chain = readPolicyChain(loadAnchor().policy.epoch)

    for (const [index, link] of chain.entries()) {
      const previous = chain[index - 1]
      expect(link.policy.predecessor?.sha256).toBe(previous?.sha256)
    }
  })

  it("refuses an epoch that names the wrong predecessor", async () => {
    const dir = await mkdtemp(join(tmpdir(), "pqc-chain-"))
    try {
      await copyFile(join(anchorDir, "0.json"), join(dir, "0.json"))
      const epoch1 = JSON.parse(
        await readFile(join(anchorDir, "1.json"), "utf8")
      ) as { predecessor: { sha256: string } }
      epoch1.predecessor.sha256 = "0".repeat(64)
      await writeFile(join(dir, "1.json"), `${JSON.stringify(epoch1)}\n`)

      expect(() =>
        readPolicyChain(1, { anchor: dir, published: join(dir, "none") })
      ).toThrow(/does not name epoch 0's sha-256/u)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it("refuses a published copy of the pinned epoch that differs from pin.json", async () => {
    const dir = await mkdtemp(join(tmpdir(), "pqc-chain-"))
    try {
      const pinned = loadAnchor()
      const epoch = pinned.policy.epoch
      await copyFile(join(anchorDir, "0.json"), join(dir, "0.json"))
      await copyFile(join(anchorDir, "pin.json"), join(dir, "pin.json"))
      const published = join(dir, "published")
      const { mkdir } = await import("node:fs/promises")
      await mkdir(published, { recursive: true })
      const original = JSON.parse(
        await readFile(join(anchorDir, `${String(epoch)}.json`), "utf8")
      ) as Record<string, unknown>
      original["expires"] = "2027-03-01T00:00:00Z"
      await writeFile(
        join(published, `${String(epoch)}.json`),
        `${JSON.stringify(original)}\n`
      )

      expect(() => readPolicyChain(epoch, { anchor: dir, published })).toThrow(
        /pin\.json pins/u
      )
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})
