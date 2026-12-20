import { spawnSync } from "node:child_process"
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises"
import { type Server, createServer } from "node:http"
import type { AddressInfo } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { afterAll, beforeAll, describe, expect, it } from "vitest"

import {
  localSite,
  maxArtifactBytes,
  readRequiredFile,
  remoteSite,
} from "@/lib/pqc/site"

let root: string
let outside: string
let server: Server
let origin: string

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "pqc-site-"))
  await mkdir(join(root, "crypto"))
  await writeFile(join(root, "canary.asc"), "signed")
  await writeFile(join(root, "big.bin"), new Uint8Array(maxArtifactBytes + 1))
  await symlink(join(root, "canary.asc"), join(root, "link.asc"))
  outside = await mkdtemp(join(tmpdir(), "pqc-outside-"))
  await writeFile(join(outside, "secret.asc"), "outside")
  await symlink(outside, join(root, "linked-dir"))
  await mkdir(join(root, "nested", "deeper"), { recursive: true })
  await writeFile(join(root, "nested", "deeper", "ok.asc"), "nested")
  server = createServer((request, response) => {
    if (request.url === "/canary.asc") response.end("remote")
    else if (request.url === "/redirect") {
      response.writeHead(302, { location: "/canary.asc" }).end()
    } else if (request.url === "/error") response.writeHead(500).end()
    else if (request.url === "/declared-large") {
      response.writeHead(200, { "content-length": maxArtifactBytes + 1 })
      response.flushHeaders()
      response.end()
    } else if (request.url === "/huge") {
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
  await rm(outside, { recursive: true, force: true })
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
    await expect(site.read("/link.asc")).rejects.toThrow(/symbolic link/u)
    await expect(site.read("/crypto")).rejects.toThrow(/regular file/u)
    await expect(site.read("/big.bin")).rejects.toThrow(/exceeds/u)
  })

  it("refuses a FIFO at an artifact path without waiting for a writer", async () => {
    expect(spawnSync("/usr/bin/mkfifo", [join(root, "fifo.asc")]).status).toBe(
      0
    )
    await expect(localSite(root).read("/fifo.asc")).rejects.toThrow(
      /not a regular file/u
    )
  })

  it("refuses a linked directory below the root, which would lead outside it", async () => {
    await expect(
      localSite(root).read("/linked-dir/secret.asc")
    ).rejects.toThrow(/is not a directory inside/u)
  })

  it("reads nested regular files and reports a missing directory as absent", async () => {
    const site = localSite(root)
    expect(
      new TextDecoder().decode(await site.read("/nested/deeper/ok.asc"))
    ).toBe("nested")
    expect(await site.read("/nested/absent/ok.asc")).toBeUndefined()
    await expect(site.read("/canary.asc/below")).rejects.toThrow(
      /is not a directory inside/u
    )
  })

  it("accepts a root reached through an alias above it", async () => {
    const alias = await mkdtemp(join(tmpdir(), "pqc-alias-"))
    try {
      await symlink(root, join(alias, "site"))
      expect(
        new TextDecoder().decode(
          await localSite(join(alias, "site")).read("/canary.asc")
        )
      ).toBe("signed")
    } finally {
      await rm(alias, { recursive: true, force: true })
    }
  })
})

describe("readRequiredFile", () => {
  it("returns a present file's bytes and names an absent path", async () => {
    expect(
      new TextDecoder().decode(
        await readRequiredFile(join(root, "canary.asc"), maxArtifactBytes)
      )
    ).toBe("signed")
    const absent = join(root, "absent.asc")
    await expect(readRequiredFile(absent, maxArtifactBytes)).rejects.toThrow(
      `${absent} is missing`
    )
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

  it("requires a canonical transport origin and literal asset path", async () => {
    for (const value of [
      "https://user@site.test",
      "https://site.test/a",
      "https://site.test?x",
      "https://site.test/#a",
    ]) {
      expect(() => remoteSite(value)).toThrow("canonical origin")
    }
    for (const value of ["/%2e%2e/file", "/a?b", "/a#b", "/./file", "/a//b"]) {
      await expect(remoteSite(origin).read(value)).rejects.toThrow("site path")
    }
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
    await expect(site.read("/declared-large")).rejects.toThrow(/exceeds/u)
  })
})
