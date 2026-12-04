import { lstat, open } from "node:fs/promises"
import { isAbsolute, join, relative, resolve } from "node:path"

import type { SiteReader } from "@/lib/pqc/evaluate"

export const maxArtifactBytes = 4 * 1024 * 1024

function checkedPath(path: string): string {
  if (
    !path.startsWith("/") ||
    path.startsWith("//") ||
    path.includes("\\") ||
    path.includes("\0") ||
    path.split("/").includes("..")
  ) {
    throw new Error(`refusing site path ${JSON.stringify(path)}`)
  }
  return path
}

export function localSite(root: string): SiteReader {
  const base = resolve(root)
  return {
    async read(path) {
      const target = resolve(join(base, checkedPath(path)))
      const inside = relative(base, target)
      if (inside.startsWith("..") || isAbsolute(inside)) {
        throw new Error(`${path} resolves outside ${base}`)
      }
      let info
      try {
        info = await lstat(target)
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined
        throw error
      }
      if (!info.isFile()) throw new Error(`${path} is not a regular file`)
      if (info.size > maxArtifactBytes) {
        throw new Error(`${path} exceeds ${maxArtifactBytes} bytes`)
      }
      const handle = await open(target, "r")
      try {
        return new Uint8Array(await handle.readFile())
      } finally {
        await handle.close()
      }
    },
  }
}

export function remoteSite(origin: string, timeoutMs = 15_000): SiteReader {
  const url = new URL(origin)
  const loopback = url.protocol === "http:" && url.hostname === "127.0.0.1"
  if (url.protocol !== "https:" && !loopback) {
    throw new Error("remote verification requires an https origin")
  }
  return {
    async read(path) {
      const response = await fetch(new URL(checkedPath(path), url), {
        redirect: "error",
        signal: AbortSignal.timeout(timeoutMs),
        headers: { accept: "*/*" },
      })
      if (response.status === 404) return undefined
      if (response.status !== 200) {
        throw new Error(`${path}: HTTP ${response.status}`)
      }
      const declared = Number(response.headers.get("content-length") ?? 0)
      if (declared > maxArtifactBytes) {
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
      const bytes = new Uint8Array(total)
      let offset = 0
      for (const chunk of chunks) {
        bytes.set(chunk, offset)
        offset += chunk.byteLength
      }
      return bytes
    },
  }
}
