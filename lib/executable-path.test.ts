import { chmod, mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { delimiter, join, relative } from "node:path"

import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest"

import { executablePath } from "@/lib/executable-path"

let root: string
let serial = 0

async function executable(dir: string, name: string): Promise<string> {
  await mkdir(dir, { recursive: true })
  const path = join(dir, name)
  await writeFile(path, "#!/bin/sh\n")
  await chmod(path, 0o755)
  return path
}

function uniqueName(): string {
  serial += 1
  return `fiona-tool-${serial}`
}

function searchPath(...dirs: string[]): void {
  vi.stubEnv("PATH", dirs.join(delimiter))
}

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "executable-path-"))
})

afterAll(async () => {
  await rm(root, { recursive: true, force: true })
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("executablePath", () => {
  it("skips a PATH directory inside node_modules", async () => {
    const name = uniqueName()
    const shadow = join(root, "project/node_modules/.bin")
    const real = join(root, "store/bin")
    await executable(shadow, name)
    const expected = await executable(real, name)
    searchPath(shadow, real)

    expect(executablePath(name)).toBe(expected)
  })

  it("refuses a match whose real path lies under node_modules", async () => {
    const name = uniqueName()
    const target = await executable(
      join(root, "project/node_modules/pkg/bin"),
      name
    )
    const linked = join(root, "linked")
    await mkdir(linked, { recursive: true })
    await symlink(target, join(linked, name))
    searchPath(linked)

    expect(() => executablePath(name)).toThrow(/node_modules/u)
  })

  it("returns the PATH entry of a symlink into a store outside node_modules", async () => {
    const name = uniqueName()
    const target = await executable(join(root, "nix/store/gnupg/bin"), name)
    const profile = join(root, "etc/profiles/per-user/owner/bin")
    await mkdir(profile, { recursive: true })
    await symlink(target, join(profile, name))
    searchPath(profile)

    expect(executablePath(name)).toBe(join(profile, name))
  })

  it("skips relative PATH entries, non-executable files and directories", async () => {
    const name = uniqueName()
    const relativeDir = join(root, "relative")
    await executable(relativeDir, name)
    const plain = join(root, "plain")
    await mkdir(plain, { recursive: true })
    await writeFile(join(plain, name), "#!/bin/sh\n", { mode: 0o644 })
    const nested = join(root, "nested")
    await mkdir(join(nested, name), { recursive: true })
    const real = join(root, "real/bin")
    const expected = await executable(real, name)
    searchPath(relative(process.cwd(), relativeDir), "", plain, nested, real)

    expect(executablePath(name)).toBe(expected)
  })

  it("reports a missing tool as ENOENT", () => {
    const name = uniqueName()
    searchPath(join(root, "empty"))

    expect(() => executablePath(name)).toThrow(
      expect.objectContaining({ code: "ENOENT" })
    )
  })

  it("resolves each tool once", async () => {
    const name = uniqueName()
    const first = await executable(join(root, "first"), name)
    await executable(join(root, "second"), name)
    searchPath(join(root, "first"))
    expect(executablePath(name)).toBe(first)

    searchPath(join(root, "second"))
    expect(executablePath(name)).toBe(first)
  })

  it("accepts an absolute path outside node_modules as given", async () => {
    const path = await executable(join(root, "absolute"), uniqueName())

    expect(executablePath(path)).toBe(path)
  })

  it("refuses an absolute path inside node_modules", async () => {
    const path = await executable(
      join(root, "absolute/node_modules/.bin"),
      uniqueName()
    )

    expect(() => executablePath(path)).toThrow(/node_modules/u)
  })

  it("reports a missing absolute path as ENOENT", () => {
    expect(() => executablePath(join(root, "absent", uniqueName()))).toThrow(
      expect.objectContaining({ code: "ENOENT" })
    )
  })

  it("refuses a relative path", () => {
    expect(() => executablePath(join("bin", uniqueName()))).toThrow(
      /absolute path or a bare name/u
    )
  })
})
