import assert from "node:assert/strict"
import {
  mkdir,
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

import type { VerifierState } from "@/lib/pqc/verifier-types"
import { lockState, replaceState } from "@/lib/pqc/state"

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
    expect(JSON.parse(await readFile(path, "utf8"))).toMatchObject({ epoch: 3 })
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

  it("retains prior bytes through migration, import and deliberate reset", async () => {
    const dir = await scratch()
    const path = join(dir, "current")
    await save(path, state)
    const previous = await readFile(path)
    const bound = {
      ...state,
      version: 2 as const,
      origin: "https://fiona.sm",
      observedAt: "2026-12-05T05:00:00.000Z",
    }
    await save(path, bound)
    const backup = (await readdir(dir)).find((name) =>
      name.startsWith("current.v1-")
    )
    assert(backup, "expected a retained state file")
    expect(await readFile(join(dir, backup))).toEqual(previous)
    const prior = await replaceState(path)
    assert(prior, "expected a retained state file")
    expect(JSON.parse(await readFile(prior, "utf8"))).toEqual(bound)
    expect(await replaceState(path, prior)).toBeUndefined()
    expect(JSON.parse(await readFile(path, "utf8"))).toEqual(bound)
  })

  it("rejects oversized state and invalid calendar dates", async () => {
    const path = join(await scratch(), "state")
    await writeFile(path, Buffer.alloc(128 * 1024 + 1))
    await expect(lockState(path)).rejects.toThrow("exceeds")
    await writeFile(
      path,
      JSON.stringify({
        ...state,
        artifacts: {
          "/posts.asc": {
            sha256: "a".repeat(64),
            signedAt: { classical: "2026-02-31T12:00:00Z" },
          },
        },
      })
    )
    await expect(lockState(path)).rejects.toThrow()
  })

  it("retains corrupt state bytes on explicit reset without decoding them", async () => {
    const path = join(await scratch(), "bad")
    const corrupt = Buffer.from([255, 254, 0])
    await writeFile(path, corrupt)
    await expect(lockState(path)).rejects.toThrow()
    const archive = await replaceState(path)
    assert(archive, "expected a retained state file")
    expect(await readFile(archive)).toEqual(corrupt)
  })

  it("preserves the destination when an imported observation is missing or unbound", async () => {
    const dir = await scratch()
    const current = join(dir, "current")
    const incoming = join(dir, "import")
    await save(current, state)
    const original = await readFile(current)
    await expect(replaceState(current, incoming)).rejects.toThrow("missing")
    await save(incoming, state)
    await expect(replaceState(current, incoming)).rejects.toThrow(
      "origin-bound"
    )
    expect(await readFile(current)).toEqual(original)
    expect((await readdir(dir)).sort()).toEqual(["current", "import"])
  })

  it("refuses to reset absent or non-regular state and releases its lock", async () => {
    const dir = await scratch()
    const path = join(dir, "state")
    await expect(replaceState(path)).rejects.toThrow("no monitoring state")
    await mkdir(path)
    await expect(replaceState(path)).rejects.toThrow("non-regular")
    expect(await readdir(dir)).toEqual(["state"])
    expect((await stat(path)).isDirectory()).toBe(true)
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

  // nosemgrep: ts-comment-not-kept -- trust-policy audit D4: evaluate's checkFreshness rejects all three shapes below, regression() only the first; accepting the rest is safe
  // because commit only receives a nextState a fully successful evaluate produced. Pinned, with checkFreshness's side in tests/unit/pqc-scenarios.test.ts, so the two checks cannot drift apart silently.
  it.each([
    [
      "refuses",
      "a signature time behind the remembered one",
      {
        sha256: "d".repeat(64),
        signedAt: { classical: "2026-12-03T10:00:00Z" },
      },
    ],
    [
      "saves",
      "a record without the remembered role time",
      { sha256: "b".repeat(64), signedAt: {} },
    ],
    [
      "saves",
      "different bytes at the remembered signature time",
      {
        sha256: "d".repeat(64),
        signedAt: { classical: "2026-12-04T10:00:00Z" },
      },
    ],
  ] as const)(
    "%s %s, which evaluate's checkFreshness rejects",
    async (verdict, _label, artifact) => {
      const path = join(await scratch(), "state.json")
      await save(path, state)
      const next = { ...state, artifacts: { "/canary.asc": artifact } }
      if (verdict === "saves") {
        await save(path, next)
        expect(JSON.parse(await readFile(path, "utf8"))).toEqual(next)
      } else {
        await expect(save(path, next)).rejects.toThrow(/is behind/u)
      }
    }
  )
})
