import { constants } from "node:fs"
import { lstat, open } from "node:fs/promises"
import { join, resolve } from "node:path"

import type { SiteReader } from "@/lib/pqc/verifier-types"

export const maxArtifactBytes = 4 * 1024 * 1024

function checkedPath(path: string): string {
  if (
    !/^\/[\w./-]+$/u.test(path) ||
    path
      .split("/")
      .slice(1)
      .some((part) => !part || part === "." || part === "..")
  ) {
    throw new Error(`refusing site path ${JSON.stringify(path)}`)
  }
  return path
}

function missing(error: unknown): boolean {
  const code = (error as NodeJS.ErrnoException).code
  return code === "ENOENT" || code === "ENOTDIR"
}

export function localSite(root: string): SiteReader {
  const base = resolve(root)
  return {
    async read(path) {
      const segments = checkedPath(path).split("/").filter(Boolean)
      let directory = base
      for (const segment of segments.slice(0, -1)) {
        directory = join(directory, segment)
        let info
        try {
          info = await lstat(directory)
        } catch (error) {
          if (missing(error)) return undefined
          throw error
        }
        if (!info.isDirectory()) {
          throw new Error(
            `${path}: ${directory} is not a directory inside ${base}`
          )
        }
      }
      return readRegularFile(join(base, ...segments), maxArtifactBytes)
    },
  }
}

export async function readRegularFile(
  path: string,
  limit: number
): Promise<Uint8Array | undefined> {
  let handle
  try {
    handle = await open(
      path,
      constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK
    )
  } catch (error) {
    if (missing(error)) return undefined
    if ((error as NodeJS.ErrnoException).code === "ELOOP") {
      throw new Error(`${path} is a symbolic link`)
    }
    throw error
  }
  try {
    const info = await handle.stat()
    if (!info.isFile()) throw new Error(`${path} is not a regular file`)
    if (info.size > limit) {
      throw new Error(`${path} exceeds ${limit} bytes`)
    }
    const buffer = Buffer.alloc(limit + 1)
    let total = 0
    for (;;) {
      const { bytesRead } = await handle.read(
        buffer,
        total,
        buffer.length - total,
        null
      )
      if (bytesRead === 0) break
      total += bytesRead
      if (total > limit) {
        throw new Error(`${path} exceeds ${limit} bytes`)
      }
    }
    return new Uint8Array(buffer.subarray(0, total))
  } finally {
    await handle.close()
  }
}

export function remoteSite(origin: string, timeoutMs = 15_000): SiteReader {
  const url = new URL(origin)
  const loopback = url.protocol === "http:" && url.hostname === "127.0.0.1"
  if (url.protocol !== "https:" && !loopback) {
    throw new Error("remote verification requires an https origin")
  }
  if (origin !== url.origin && origin !== url.origin + "/") {
    throw new Error(
      "remote verification requires a canonical origin without credentials, path, query or fragment"
    )
  }
  return {
    async read(path) {
      const response = await fetch(new URL(checkedPath(path), url), {
        redirect: "error",
        signal: AbortSignal.timeout(timeoutMs),
        headers: { accept: "*/*" },
      })
      if (response.status !== 200) {
        await response.body?.cancel()
        if (response.status === 404) return undefined
        throw new Error(`${path}: HTTP ${response.status}`)
      }
      const declared = Number(response.headers.get("content-length") ?? 0)
      if (declared > maxArtifactBytes) {
        await response.body?.cancel()
        throw new Error(`${path} exceeds ${maxArtifactBytes} bytes`)
      }
      const reader = response.body?.getReader()
      if (!reader) return new Uint8Array()
      const chunks: Uint8Array[] = []
      let total = 0
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        total += value.byteLength
        if (total > maxArtifactBytes) {
          await reader.cancel()
          throw new Error(`${path} exceeds ${maxArtifactBytes} bytes`)
        }
        chunks.push(value)
      }
      return new Uint8Array(Buffer.concat(chunks, total))
    },
  }
}

export function overlay(top: SiteReader, bottom: SiteReader): SiteReader {
  return {
    async read(path) {
      return (await top.read(path)) ?? bottom.read(path)
    },
  }
}

export async function readRequiredFile(
  path: string,
  limit: number
): Promise<Uint8Array> {
  const bytes = await readRegularFile(path, limit)
  if (bytes === undefined) throw new Error(`${path} is missing`)
  return bytes
}
