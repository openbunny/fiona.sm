import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises"
import { type Server, createServer } from "node:http"
import type { AddressInfo } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { localSite, maxArtifactBytes, remoteSite } from "@/lib/pqc/site"

let root: string
let server: Server
let origin: string

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "pqc-site-"))
  await mkdir(join(root, "crypto"))
  await writeFile(join(root, "canary.asc"), "signed")
  await writeFile(join(root, "big.bin"), new Uint8Array(maxArtifactBytes + 1))
  await symlink(join(root, "canary.asc"), join(root, "link.asc"))
  server = createServer((request, response) => {
    if (request.url === "/canary.asc") response.end("remote")
    else if (request.url === "/redirect") {
      response.writeHead(302, { location: "/canary.asc" }).end()
    } else if (request.url === "/error") response.writeHead(500).end()
    else if (request.url === "/huge") {
      response.writeHead(200)
      response.end(Buffer.alloc(maxArtifactBytes + 1))
    } else response.writeHead(404).end()
  })
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve))
  await rm(root, { recursive: true, force: true })
})

describe("localSite", () => {
  it("reads regular files and reports absent ones as undefined", async () => {
    const site = localSite(root)
    expect(new TextDecoder().decode(await site.read("/canary.asc"))).toBe(
      "signed"
    )
    expect(await site.read("/missing.asc")).toBeUndefined()
  })

  it.each([
    "canary.asc",
    "//evil.example/x",
    "/../etc/passwd",
    "/a\\b",
    "/a\0b",
  ])("refuses the path %j", async (path) => {
    await expect(localSite(root).read(path)).rejects.toThrow(/refusing/u)
  })

  it("refuses symlinks, directories and oversized files", async () => {
    const site = localSite(root)
    await expect(site.read("/link.asc")).rejects.toThrow(/regular file/u)
    await expect(site.read("/crypto")).rejects.toThrow(/regular file/u)
    await expect(site.read("/big.bin")).rejects.toThrow(/exceeds/u)
  })
})

describe("remoteSite", () => {
  it("requires https, allowing plain http only on loopback", () => {
    expect(() => remoteSite("http://example.org")).toThrow(/https/u)
    for (const origin of [
      "file://127.0.0.1/",
      "ws://127.0.0.1",
      "ftp://127.0.0.1/",
    ]) {
      expect(() => remoteSite(origin)).toThrow(/https/u)
    }
    expect(() => remoteSite("http://127.0.0.1:9")).not.toThrow()
  })

  it("reads, reports 404 as absent and refuses errors, redirects and oversize", async () => {
    const site = remoteSite(origin)
    expect(new TextDecoder().decode(await site.read("/canary.asc"))).toBe(
      "remote"
    )
    expect(await site.read("/missing")).toBeUndefined()
    await expect(site.read("/error")).rejects.toThrow(/HTTP 500/u)
    await expect(site.read("/redirect")).rejects.toThrow()
    await expect(site.read("/huge")).rejects.toThrow(/exceeds/u)
  })
})
