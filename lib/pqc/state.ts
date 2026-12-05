import { randomUUID } from "node:crypto"
import { dirname } from "node:path"
import { link, lstat, open, rename, rm } from "node:fs/promises"
import { setTimeout as sleep } from "node:timers/promises"

import { z } from "zod"

import type { VerifierState } from "@/lib/pqc/evaluate"
import { readRegularFile } from "@/lib/pqc/site"
import { identityRoles } from "@/lib/pqc/policy"

const hex64 = z.string().regex(/^[0-9a-f]{64}$/u)

const legacyState = z.strictObject({
  version: z.literal(1),
  epoch: z.number().int().min(0),
  policySha256: hex64,
  artifacts: z.record(
    z.string(),
    z.strictObject({
      sha256: hex64,
      signedAt: z.partialRecord(
        z.enum(identityRoles),
        z.iso.datetime({ precision: 0 })
      ),
    })
  ),
})

const stateSchema = z.discriminatedUnion("version", [
  legacyState,
  legacyState.extend({
    version: z.literal(2),
    origin: z
      .url({ protocol: /^https$/u })
      .refine((value) => new URL(value).origin === value),
    observedAt: z.iso.datetime({ precision: 3 }),
  }),
])

export type StateLock = {
  readonly state: VerifierState | undefined
  commit(next: VerifierState): Promise<void>
  release(): Promise<void>
}

export type LockRetry = { readonly attempts: number; readonly delayMs: number }

const stateByteLimit = 128 * 1024

async function readText(path: string): Promise<string | undefined> {
  const bytes = await readRegularFile(path, stateByteLimit)
  return bytes && new TextDecoder("utf-8", { fatal: true }).decode(bytes)
}

async function acquire(lockPath: string, retry: LockRetry): Promise<void> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const handle = await open(lockPath, "wx", 0o600)
      try {
        await handle.writeFile(`${process.pid}\n`)
      } catch (error) {
        await handle.close().catch(() => undefined)
        await rm(lockPath, { force: true })
        throw error
      }
      await handle.close()
      return
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error
      if (attempt >= retry.attempts) {
        throw new Error(
          `${lockPath} is held by another verification; remove it only if none is running`
        )
      }
      await sleep(retry.delayMs)
    }
  }
}

function regression(
  next: VerifierState,
  persisted: VerifierState
): string | undefined {
  if (next.epoch < persisted.epoch) {
    return `epoch ${next.epoch} is behind the remembered epoch ${persisted.epoch}`
  }
  if (
    next.epoch === persisted.epoch &&
    next.policySha256 !== persisted.policySha256
  ) {
    return `epoch ${next.epoch} names a different policy than the remembered one`
  }
  for (const [path, record] of Object.entries(persisted.artifacts)) {
    for (const role of identityRoles) {
      const remembered = record.signedAt[role]
      const verified = next.artifacts[path]?.signedAt[role]
      if (remembered && verified && verified < remembered) {
        return `${path} ${role} signature time ${verified} is behind the remembered ${remembered}`
      }
    }
  }
  return undefined
}

async function writeState(path: string, next: VerifierState) {
  const temporary = `${path}.${randomUUID()}.tmp`
  const handle = await open(temporary, "wx", 0o600)
  try {
    try {
      await handle.writeFile(`${JSON.stringify(next, null, 2)}\n`)
      await handle.sync()
    } finally {
      await handle.close()
    }
    await rename(temporary, path)
  } finally {
    await rm(temporary, { force: true })
  }
}

async function syncDirectory(path: string) {
  const directory = await open(dirname(path), "r")
  try {
    await directory.sync()
  } finally {
    await directory.close()
  }
}

export async function replaceState(
  path: string,
  importPath?: string
): Promise<string | undefined> {
  const lockPath = `${path}.lock`
  await acquire(lockPath, { attempts: 1, delayMs: 0 })
  try {
    let replacement
    if (importPath !== undefined) {
      const incoming = await readText(importPath)
      if (!incoming) throw new Error("monitoring state to import is missing")
      replacement = stateSchema.parse(JSON.parse(incoming))
      if (replacement.version !== 2)
        throw new Error("import requires origin-bound version 2 state")
    }
    const before = await lstat(path, { bigint: true }).catch(
      (error: NodeJS.ErrnoException) => {
        if (error.code === "ENOENT") return undefined
        throw error
      }
    )
    let archive: string | undefined
    if (before !== undefined) {
      if (!before.isFile())
        throw new Error("refusing to archive non-regular state")
      archive = `${path}.prior-${randomUUID()}`
      await link(path, archive)
      await syncDirectory(path)
      const current = await lstat(path, { bigint: true })
      if (
        current.dev !== before.dev ||
        current.ino !== before.ino ||
        current.mtimeNs !== before.mtimeNs ||
        current.size !== before.size
      )
        throw new Error("state changed while retaining prior evidence")
    }
    if (replacement) await writeState(path, replacement)
    else if (before !== undefined) await rm(path)
    else throw new Error("no monitoring state to reset")
    await syncDirectory(path)
    return archive
  } finally {
    await rm(lockPath)
  }
}

export async function lockState(
  path: string,
  retry: LockRetry = { attempts: 50, delayMs: 100 }
): Promise<StateLock> {
  const lockPath = `${path}.lock`
  await acquire(lockPath, retry)
  const release = () => rm(lockPath, { force: true })
  try {
    const text = await readText(path)
    const state =
      text === undefined ? undefined : stateSchema.parse(JSON.parse(text))
    return {
      state,
      release,
      async commit(next) {
        stateSchema.parse(next)
        if ((await readText(path)) !== text) {
          throw new Error(
            `${path} changed during verification; this result was not saved`
          )
        }
        const behind = state && regression(next, state)
        if (behind) {
          throw new Error(`refusing to save state: ${behind}`)
        }
        if (state?.version === 1 && next.version === 2) {
          await link(path, `${path}.v1-${randomUUID()}`)
          await syncDirectory(path)
        }
        await writeState(path, next)
        await syncDirectory(path)
      },
    }
  } catch (error) {
    await release()
    throw error
  }
}
