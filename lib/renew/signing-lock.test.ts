import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import type * as FsPromises from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { afterEach, describe, expect, it, vi } from "vitest"

import { signingLockName, withSigningLock } from "@/lib/renew/signing-lock"

const roots: string[] = []

function scratch(): string {
  const root = mkdtempSync(join(tmpdir(), "signing-lock-"))
  roots.push(root)
  return root
}

afterEach(() => {
  vi.doUnmock("node:fs/promises")
  vi.resetModules()
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true })
  }
})

describe("withSigningLock", () => {
  it("holds the lock while the work runs and releases it afterwards", async () => {
    const root = scratch()
    const held = await withSigningLock(root, () =>
      existsSync(join(root, signingLockName))
    )
    expect(held).toBe(true)
    expect(existsSync(join(root, signingLockName))).toBe(false)
  })

  it("releases the lock when the work fails", async () => {
    const root = scratch()
    await expect(
      withSigningLock(root, () => {
        throw new Error("work failed")
      })
    ).rejects.toThrow("work failed")
    expect(existsSync(join(root, signingLockName))).toBe(false)
  })

  it("refuses while another holder has the lock, and leaves its lock alone", async () => {
    const root = scratch()
    writeFileSync(join(root, signingLockName), "1\n")
    const work = vi.fn(() => "ran")
    await expect(withSigningLock(root, work)).rejects.toThrow(
      /is running, or one was interrupted/u
    )
    expect(work).not.toHaveBeenCalled()
    expect(existsSync(join(root, signingLockName))).toBe(true)
  })

  it("removes the lock it created when recording its pid fails", async () => {
    const root = scratch()
    vi.resetModules()
    vi.doMock("node:fs/promises", async (original) => {
      const actual = await original<typeof FsPromises>()
      return {
        ...actual,
        async open(...args: Parameters<typeof actual.open>) {
          const handle = await actual.open(...args)
          return Object.assign(handle, {
            writeFile: () =>
              Promise.reject(
                Object.assign(new Error("no space left on device"), {
                  code: "ENOSPC",
                })
              ),
          })
        },
      }
    })
    const isolated = await import("@/lib/renew/signing-lock")
    const work = vi.fn(() => "ran")
    await expect(isolated.withSigningLock(root, work)).rejects.toThrow(
      /no space left/u
    )
    expect(work).not.toHaveBeenCalled()
    expect(existsSync(join(root, signingLockName))).toBe(false)
  })
})
