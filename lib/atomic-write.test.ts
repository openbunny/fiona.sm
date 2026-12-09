import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  stat,
  writeFile,
} from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { afterEach, describe, expect, it } from "vitest"

import { writeFileAtomically } from "@/lib/atomic-write"

const dirs: string[] = []

afterEach(async () => {
  await Promise.all(
    dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true }))
  )
})

async function scratch(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "atomic-write-"))
  dirs.push(dir)
  return dir
}

describe("writeFileAtomically", () => {
  it("replaces the file whole, owner-only, leaving no staged file", async () => {
    const dir = await scratch()
    const path = join(dir, "out.txt")
    await writeFile(path, "old\n", { mode: 0o644 })

    await writeFileAtomically(path, "new ü\n")

    expect(await readFile(path, "utf8")).toBe("new ü\n")
    expect((await stat(path)).mode & 0o777).toBe(0o600)
    expect(await readdir(dir)).toEqual(["out.txt"])
  })

  it("removes the staged file and keeps the target when the rename fails", async () => {
    const dir = await scratch()
    const path = join(dir, "out")
    await mkdir(join(path, "occupied"), { recursive: true })

    await expect(writeFileAtomically(path, "data")).rejects.toThrow()

    expect(await readdir(dir)).toEqual(["out"])
    expect(await readdir(path)).toEqual(["occupied"])
  })

  it("rejects when the directory does not exist", async () => {
    const dir = await scratch()

    await expect(
      writeFileAtomically(join(dir, "missing", "out"), "data")
    ).rejects.toMatchObject({ code: "ENOENT" })
    expect(await readdir(dir)).toEqual([])
  })
})
