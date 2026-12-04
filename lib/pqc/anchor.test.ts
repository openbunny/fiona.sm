import { copyFile, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { anchorDir, loadAnchor, loadRoot, readPin } from "@/lib/pqc/anchor"

describe("pinned trust anchor", () => {
  it("roots the chain in the legacy epoch 0 policy for the classical key", () => {
    const root = loadRoot()
    expect(root.policy.epoch).toBe(0)
    expect(root.policy.phase).toBe("legacy")
    expect(root.policy.identities.map((i) => i.fingerprint)).toEqual([
      "4820fa938ba2573de08e4fad45b4b5460d72a034",
    ])
  })

  it("loads the pinned epoch, whose bytes match the pin", () => {
    const anchor = loadAnchor()
    const pin = readPin()
    expect(anchor.policy.epoch).toBe(pin.epoch)
    expect(anchor.sha256).toBe(pin.sha256)
  })

  it("refuses an anchor whose bytes differ from the pin", async () => {
    const dir = await mkdtemp(join(tmpdir(), "pqc-anchor-"))
    try {
      await copyFile(join(anchorDir, "0.json"), join(dir, "0.json"))
      await writeFile(
        join(dir, "pin.json"),
        JSON.stringify({ epoch: 0, sha256: "0".repeat(64) })
      )
      expect(() => loadAnchor(dir)).toThrow(/does not match pin.json/u)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})
