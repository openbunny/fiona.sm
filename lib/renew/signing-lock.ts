import { open, rm } from "node:fs/promises"
import { join } from "node:path"

export const signingLockName = ".signing.lock"

export async function withSigningLock<T>(
  root: string,
  work: () => T | Promise<T>
): Promise<T> {
  const lockPath = join(root, signingLockName)
  let handle
  try {
    handle = await open(lockPath, "wx", 0o600)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error
    throw new Error(
      [
        `${lockPath} exists: a canary renewal, manifest generation or signing, CV signing, or post-quantum signing or finalize is running, or one was interrupted.`,
        "  The card was not asked to sign anything.",
        "  Remove the file only if none of them is running, then re-run.",
      ].join("\n"),
      { cause: error }
    )
  }
  try {
    await handle.writeFile(`${String(process.pid)}\n`)
  } catch (error) {
    await handle.close().catch(() => undefined)
    await rm(lockPath, { force: true })
    throw error
  }
  await handle.close()
  try {
    return await work()
  } finally {
    await rm(lockPath, { force: true })
  }
}
