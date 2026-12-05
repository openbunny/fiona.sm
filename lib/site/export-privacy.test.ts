import { spawnSync } from "node:child_process"
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { afterEach, beforeEach, describe, expect, it } from "vitest"

import { wkdHash } from "@/lib/publish/wkd"
import { armorHeader, exportPrivacyProblems } from "@/lib/site/export-privacy"

let root: string

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "export-privacy-"))
  await mkdir(join(root, "blog"), { recursive: true })
  await writeFile(join(root, "index.html"), "<p>public page</p>")
  await writeFile(
    join(root, "fiona.asc"),
    "-----BEGIN PGP PUBLIC KEY BLOCK-----\npublic\n"
  )
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

const planted = "planted text that a finding must not repeat"

describe("exportPrivacyProblems", () => {
  it("passes an export that holds only public files", async () => {
    expect(await exportPrivacyProblems(root)).toEqual([])
  })

  it("passes published keys, policy proofs, WKD, archives and the CV", async () => {
    const published = [
      `crypto/keys/${"a".repeat(64)}/${"b".repeat(64)}.asc`,
      `crypto/policy/1.json.${"c".repeat(64)}.sig`,
      `crypto/signatures/canary.asc.${"c".repeat(64)}.sig`,
      `.well-known/openpgpkey/hu/${wkdHash("mail")}`,
      ".well-known/openpgpkey/policy",
      "canary/2026-12-04.asc",
      `posts/a-post/${"d".repeat(64)}.txt`,
      "cv.pdf",
    ]
    for (const path of published) {
      await mkdir(join(root, path, ".."), { recursive: true })
      await writeFile(join(root, path), "public")
    }
    expect(await exportPrivacyProblems(root)).toEqual([])
  })

  it("refuses a symbolic link without following it", async () => {
    await writeFile(join(root, "private.txt"), planted)
    await symlink(join(root, "private.txt"), join(root, "cv.pdf"))
    const problems = (await exportPrivacyProblems(root)).filter(
      (problem) => problem.path === "cv.pdf"
    )
    expect(problems).toEqual([{ path: "cv.pdf", reason: "a symbolic link" }])
  })

  it.each(["", "/", "/."])(
    "refuses a scanned root that is a symbolic link, spelled link%s, without following it",
    async (suffix) => {
      const link = `${root}-link`
      await symlink(root, link)
      try {
        expect(await exportPrivacyProblems(`${link}${suffix}`)).toEqual([
          { path: ".", reason: "a symbolic link" },
        ])
      } finally {
        await rm(link)
      }
    }
  )

  it("finds a marker deep in a large file and across a read boundary", async () => {
    const marker = armorHeader(["PGP", "PRIVATE", "KEY", "BLOCK"].join(" "))
    const deep = Buffer.alloc(9 * 1024 * 1024, 0x61)
    deep.write(marker, deep.length - marker.length - 1, "latin1")
    await writeFile(join(root, "deep.pdf"), deep)
    const boundary = Buffer.alloc(2 * 1024 * 1024, 0x61)
    boundary.write(marker, 1024 * 1024 - 10, "latin1")
    await writeFile(join(root, "boundary.webp"), boundary)
    expect(await exportPrivacyProblems(root)).toEqual([
      { path: "boundary.webp", reason: "an OpenPGP private key" },
      { path: "deep.pdf", reason: "an OpenPGP private key" },
    ])
  })

  it("refuses a FIFO without waiting for a writer", async () => {
    expect(spawnSync("/usr/bin/mkfifo", [join(root, "feed.xml")]).status).toBe(
      0
    )
    expect(await exportPrivacyProblems(root)).toEqual([
      { path: "feed.xml", reason: "not a regular file" },
    ])
  })

  it.each([
    ["composite.key", "a key, certificate store or database file"],
    ["backup/private.gpg", "a key, certificate store or database file"],
    ["pubring.kbx", "a key, certificate store or database file"],
    ["old/secring.gpg", "a key, certificate store or database file"],
    ["key.sec", "a key, certificate store or database file"],
    [".env.production", "an environment file"],
    ["blog/page.html~", "an editor, backup or temporary file"],
    ["blog/page.html.bak", "an editor, backup or temporary file"],
    ["_next/static/chunks/app.js.map", "a source map"],
    ["drafts/blog/post.html", "a draft"],
    [".DS_Store", "a Finder metadata file"],
    ["canary.asc.prev", "an editor, backup or temporary file"],
    ["crypto/policy/1.json.tmp-4242", "an editor, backup or temporary file"],
    [
      ".pqc-resign-Ab12Cd/inputs/0.asc",
      "a post-quantum ceremony staging, work or run path",
    ],
    [
      "staging-2/crypto/policy/2.json",
      "a post-quantum ceremony staging, work or run path",
    ],
    [
      "staging-2.work/inputs/0.asc",
      "a post-quantum ceremony staging, work or run path",
    ],
    [
      "owner.work/run.Xy12Zq/0.sig",
      "a post-quantum ceremony staging, work or run path",
    ],
    ["sign.commands", "a signing script or lock file"],
    [".signing.lock", "a signing script or lock file"],
  ])("refuses %s by its name", async (path, reason) => {
    await mkdir(join(root, path, ".."), { recursive: true })
    await writeFile(join(root, path), planted)
    expect(await exportPrivacyProblems(root)).toEqual([{ path, reason }])
  })

  it.each([
    [
      armorHeader(["PGP", "PRIVATE", "KEY", "BLOCK"].join(" ")),
      "an OpenPGP private key",
    ],
    [armorHeader(["EC", "PRIVATE", "KEY"].join(" ")), "a PEM private key"],
    [
      armorHeader(["OPENSSH", "PRIVATE", "KEY"].join(" ")),
      "an SSH private key",
    ],
    [
      "see drafts/blog/post-quantum-migration",
      "a reference to an unpublished draft",
    ],
  ])(
    "refuses a file containing %s, reporting only its path",
    async (marker, reason) => {
      await writeFile(
        join(root, "blog", "leak.html"),
        `${marker}\n${planted}\n`
      )
      const problems = await exportPrivacyProblems(root)
      expect(problems).toEqual([{ path: "blog/leak.html", reason }])
      expect(JSON.stringify(problems)).not.toContain(planted)
    }
  )
})
