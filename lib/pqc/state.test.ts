import {
  mkdtemp,
  readFile,
  readdir,
  rm,
  stat,
  writeFile,
} from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { afterEach, describe, expect, it } from "vitest"

import type { VerifierState } from "@/lib/pqc/evaluate"
import { lockState } from "@/lib/pqc/state"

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

const state: VerifierState = {
  version: 1,
  epoch: 2,
  policySha256: "a".repeat(64),
  artifacts: {
    "/canary.asc": {
      sha256: "b".repeat(64),
      signedAt: { classical: "2026-12-04T10:00:00Z" },
    },
  },
}

const once = { attempts: 1, delayMs: 0 }

async function save(path: string, next: VerifierState) {
  const lock = await lockState(path)
  try {
    await lock.commit(next)
  } finally {
    await lock.release()
  }
}

describe("verifier state", () => {
  it("round-trips, writes owner-only files and leaves no lock or temporary file", async () => {
    const dir = await scratch()
    const path = join(dir, "state.json")
    await save(path, state)
    const lock = await lockState(path)
    expect(lock.state).toEqual(state)
    await lock.release()
    expect((await stat(path)).mode & 0o777).toBe(0o600)
    await save(path, { ...state, epoch: 3 })
    expect(JSON.parse(await readFile(path, "utf8")).epoch).toBe(3)
    expect(await readdir(dir)).toEqual(["state.json"])
  })

  it("treats a missing file as no state and rejects a malformed one intact", async () => {
    const dir = await scratch()
    const absent = await lockState(join(dir, "absent.json"))
    expect(absent.state).toBeUndefined()
    await absent.release()
    const bad = join(dir, "bad.json")
    await writeFile(bad, JSON.stringify({ ...state, epoch: -1 }))
    await expect(lockState(bad)).rejects.toThrow()
    expect(await readFile(bad, "utf8")).toContain("-1")
    expect(await readdir(dir)).toEqual(["bad.json"])
  })

  it("fails before reading when the state directory does not exist", async () => {
    const dir = await scratch()
    await expect(
      lockState(join(dir, "missing", "state.json"))
    ).rejects.toMatchObject({ code: "ENOENT" })
  })

  it("lets one verification hold a state file at a time", async () => {
    const path = join(await scratch(), "state.json")
    const first = await lockState(path)
    await expect(lockState(path, once)).rejects.toThrow(
      /held by another verification/u
    )
    const waiting = lockState(path, { attempts: 1000, delayMs: 1 })
    await first.commit(state)
    await first.release()
    const second = await waiting
    expect(second.state).toEqual(state)
    await second.release()
  })

  it("saves an authorized transition that retires a signer the remembered state recorded", async () => {
    const path = join(await scratch(), "state.json")
    const dual: VerifierState = {
      ...state,
      artifacts: {
        "/canary.asc": {
          sha256: "b".repeat(64),
          signedAt: {
            classical: "2026-12-04T10:00:00Z",
            composite: "2026-12-04T10:00:00Z",
            "hash-based": "2026-12-04T10:00:00Z",
          },
        },
      },
    }
    const first = await lockState(path)
    await first.commit(dual)
    await first.release()

    const pq: VerifierState = {
      ...dual,
      epoch: dual.epoch + 1,
      policySha256: "c".repeat(64),
      artifacts: {
        "/canary.asc": {
          sha256: "d".repeat(64),
          signedAt: {
            composite: "2026-12-05T10:00:00Z",
            "hash-based": "2026-12-05T10:00:00Z",
          },
        },
      },
    }
    const second = await lockState(path)
    expect(second.state).toEqual(dual)
    await second.commit(pq)
    await second.release()
    expect(JSON.parse(await readFile(path, "utf8"))).toEqual(pq)
  })

  it("refuses to overwrite state another writer changed after it was read", async () => {
    const path = join(await scratch(), "state.json")
    await save(path, state)
    const lock = await lockState(path)
    const foreign = JSON.stringify({ ...state, epoch: 5 })
    await writeFile(path, foreign)
    await expect(lock.commit({ ...state, epoch: 3 })).rejects.toThrow(
      /changed during verification/u
    )
    await lock.release()
    expect(await readFile(path, "utf8")).toBe(foreign)
  })

  it.each([
    ["an older epoch", { ...state, epoch: 1 }, /behind the remembered epoch/u],
    [
      "another policy at the same epoch",
      { ...state, policySha256: "c".repeat(64) },
      /different policy/u,
    ],
    [
      "an older signature time",
      {
        ...state,
        artifacts: {
          "/canary.asc": {
            sha256: "d".repeat(64),
            signedAt: { classical: "2026-12-03T10:00:00Z" },
          },
        },
      },
      /classical signature time .* is behind/u,
    ],
  ])(
    "refuses to save %s and keeps the remembered state",
    async (_label, next, reason) => {
      const path = join(await scratch(), "state.json")
      await save(path, state)
      const before = await readFile(path, "utf8")
      await expect(save(path, next)).rejects.toThrow(reason)
      expect(await readFile(path, "utf8")).toBe(before)
    }
  )
})
