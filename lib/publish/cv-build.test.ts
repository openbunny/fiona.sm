import { execFileSync } from "node:child_process"
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"

import { afterEach, describe, expect, it } from "vitest"

import { buildCv, cvStamp } from "@/lib/publish/cv-build"

const timeout = 60_000
const roots: string[] = []
const document = [
  '#set document(title: "fixture")',
  '#set text(lang: "en")',
  '#sys.inputs.at("commit")',
  "",
].join("\n")

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true })
  }
})

function git(cwd: string, args: string[], time = 0): string {
  const date = `@${String(time)} +0000`
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    env: {
      ...process.env,
      GIT_CONFIG_GLOBAL: "/dev/null",
      GIT_CONFIG_NOSYSTEM: "1",
      GIT_AUTHOR_NAME: "fixture",
      GIT_AUTHOR_EMAIL: "fixture@example.invalid",
      GIT_AUTHOR_DATE: date,
      GIT_COMMITTER_NAME: "fixture",
      GIT_COMMITTER_EMAIL: "fixture@example.invalid",
      GIT_COMMITTER_DATE: date,
    },
  }).trim()
}

function write(root: string, files: Record<string, string>): void {
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), content)
  }
}

function commit(
  root: string,
  files: Record<string, string>,
  time: number
): string {
  write(root, files)
  git(root, ["add", "-A"])
  git(root, ["commit", "-q", "-m", "fixture"], time)
  return git(root, ["rev-parse", "HEAD"])
}

function repository(): string {
  const root = mkdtempSync(join(tmpdir(), "cv-build-"))
  roots.push(root)
  git(root, ["init", "-q", "-b", "main"])
  mkdirSync(join(root, "public"))
  return root
}

describe("cvStamp", () => {
  it("names the last commit that changed cv/ and its committer time", async () => {
    const root = repository()
    const changed = commit(root, { "cv/cv.typ": document }, 1_000)
    commit(root, { "README.md": "later\n" }, 2_000)

    expect(await cvStamp(root)).toEqual({
      commit: changed,
      committedAt: 1_000,
      dirty: false,
    })
  })

  it.each([
    ["a modified tracked file under cv/", { "cv/cv.typ": "changed\n" }, true],
    ["an untracked file under cv/", { "cv/new.typ": "new\n" }, true],
    ["a change outside cv/", { "README.md": "changed\n" }, false],
  ])("reports whether %s makes cv/ dirty", async (_, files, dirty) => {
    const root = repository()
    commit(root, { "cv/cv.typ": document, "README.md": "readme\n" }, 1_000)
    write(root, files)

    expect((await cvStamp(root)).dirty).toBe(dirty)
  })

  it("refuses a shallow clone, whose boundary commit appears to change cv/", async () => {
    const root = repository()
    commit(root, { "cv/cv.typ": document }, 1_000)
    commit(root, { "README.md": "later\n" }, 2_000)
    const clone = mkdtempSync(join(tmpdir(), "cv-build-shallow-"))
    roots.push(clone)
    git(clone, ["clone", "-q", "--depth", "1", `file://${root}`, "."])

    await expect(cvStamp(clone)).rejects.toThrow(/shallow clone/u)
  })

  it("refuses a history in which no commit changes cv/", async () => {
    const root = repository()
    commit(root, { "README.md": "readme\n" }, 1_000)

    await expect(cvStamp(root)).rejects.toThrow(/No commit changes cv\//u)
  })
})

describe("buildCv", () => {
  it(
    "writes public/cv.pdf with bytes that only cv/ and its commit determine",
    async () => {
      const root = repository()
      commit(root, { "cv/cv.typ": document }, 1_000)
      const first = await buildCv(root)
      commit(root, { "README.md": "later\n" }, 2_000)
      const second = await buildCv(root)

      expect(Buffer.from(second.pdf)).toEqual(Buffer.from(first.pdf))
      expect(readFileSync(join(root, "public/cv.pdf"))).toEqual(
        Buffer.from(first.pdf)
      )
    },
    timeout
  )

  it.each([
    [
      "a compiler warning",
      `#set text(font: "Missing Family")\n${document}`,
      /unknown font family/u,
    ],
    [
      "a link annotation",
      `${document}#link("https://example.invalid")[link]\n`,
      /link annotations on page 1/u,
    ],
  ])(
    "refuses %s and writes no PDF",
    async (_, source, message) => {
      const root = repository()
      commit(root, { "cv/cv.typ": source }, 1_000)

      await expect(buildCv(root)).rejects.toThrow(message)
      expect(existsSync(join(root, "public/cv.pdf"))).toBe(false)
    },
    timeout
  )
})
