import { randomUUID } from "node:crypto"
import { open, readFile, rename, rm, writeFile } from "node:fs/promises"
import { setTimeout as sleep } from "node:timers/promises"

import { z } from "zod"

import type { VerifierState } from "@/lib/pqc/evaluate"
import { identityRoles } from "@/lib/pqc/policy"

const hex64 = z.string().regex(/^[0-9a-f]{64}$/u)

const stateSchema = z.strictObject({
  version: z.literal(1),
  epoch: z.number().int().min(0),
  policySha256: hex64,
  artifacts: z.record(
    z.string(),
    z.strictObject({
      sha256: hex64,
      signedAt: z.partialRecord(
        z.enum(identityRoles),
        z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/u)
      ),
    })
  ),
})

export type StateLock = {
  readonly state: VerifierState | undefined
  commit(next: VerifierState): Promise<void>
  release(): Promise<void>
}

export type LockRetry = { readonly attempts: number; readonly delayMs: number }

async function readText(path: string): Promise<string | undefined> {
  try {
    return await readFile(path, "utf8")
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined
    throw error
  }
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
        if ((await readText(path)) !== text) {
          throw new Error(
            `${path} changed during verification; this result was not saved`
          )
        }
        const behind = state && regression(next, state)
        if (behind) {
          throw new Error(`refusing to save state: ${behind}`)
        }
        const temporary = `${path}.${randomUUID()}.tmp`
        try {
          await writeFile(temporary, `${JSON.stringify(next, null, 2)}\n`, {
            mode: 0o600,
            flag: "wx",
          })
          await rename(temporary, path)
        } catch (error) {
          await rm(temporary, { force: true })
          throw error
        }
      },
    }
  } catch (error) {
    await release()
    throw error
  }
}
