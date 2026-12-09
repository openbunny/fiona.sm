import { randomUUID } from "node:crypto"
import { open, rename, rm } from "node:fs/promises"
import { dirname } from "node:path"

export async function syncParentDirectory(path: string): Promise<void> {
  const directory = await open(dirname(path), "r")
  try {
    await directory.sync()
  } finally {
    await directory.close()
  }
}

export async function writeFileAtomically(
  path: string,
  data: string | Uint8Array
): Promise<void> {
  const staged = `${path}.${randomUUID()}.tmp`
  const handle = await open(staged, "wx", 0o600)
  try {
    try {
      await handle.writeFile(data)
      await handle.sync()
    } finally {
      await handle.close()
    }
    await rename(staged, path)
    await syncParentDirectory(path)
  } finally {
    await rm(staged, { force: true })
  }
}
