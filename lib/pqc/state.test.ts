import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { afterEach, describe, expect, it } from "vitest"

import { readState, writeState } from "@/lib/pqc/state"

const dirs: string[] = []
afterEach(async () => {
  for (const dir of dirs.splice(0))
    await rm(dir, { recursive: true, force: true })
})

async function scratch() {
  const dir = await mkdtemp(join(tmpdir(), "pqc-state-"))
  dirs.push(dir)
  return dir
}

const state = {
  version: 1 as const,
  epoch: 2,
  policySha256: "a".repeat(64),
  artifacts: {
    "/canary.asc": {
      sha256: "b".repeat(64),
      signedAt: { classical: "2026-12-04T10:00:00Z" },
    },
  },
}

describe("verifier state", () => {
  it("round-trips and writes owner-only files", async () => {
    const path = join(await scratch(), "state.json")
    await writeState(path, state)
    expect(await readState(path)).toEqual(state)
    expect((await stat(path)).mode & 0o777).toBe(0o600)
    await writeState(path, { ...state, epoch: 3 })
    expect((await readState(path))?.epoch).toBe(3)
  })

  it("treats a missing file as no state and rejects a malformed one", async () => {
    const dir = await scratch()
    expect(await readState(join(dir, "absent.json"))).toBeUndefined()
    const bad = join(dir, "bad.json")
    await writeFile(bad, JSON.stringify({ ...state, epoch: -1 }))
    await expect(readState(bad)).rejects.toThrow()
    expect(await readFile(bad, "utf8")).toContain("-1")
  })
})
