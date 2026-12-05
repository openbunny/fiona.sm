import { mkdtemp, readdir, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { afterEach, beforeEach, describe, expect, it } from "vitest"

import { hashArticleText } from "@/lib/manifest/article-hash"
import { writeArticleTexts } from "@/lib/manifest/article-archive"

let dir: string

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "article-archive-"))
})

afterEach(async () => {
  await rm(dir, { recursive: true, force: true })
})

async function archived(slug: string) {
  return (await readdir(join(dir, slug))).sort()
}

describe("writeArticleTexts", () => {
  it("keeps every earlier revision across three updates", async () => {
    const revisions = ["first text", "second text", "third text"]
    for (const text of revisions) {
      writeArticleTexts(dir, [{ slug: "post", text }])
    }
    expect(await archived("post")).toEqual(
      revisions.map((text) => `${hashArticleText(text)}.txt`).sort()
    )
  })

  it("keeps the archive on a repeated or interrupted run", async () => {
    writeArticleTexts(dir, [{ slug: "post", text: "first text" }])
    writeArticleTexts(dir, [{ slug: "post", text: "second text" }])
    const again = writeArticleTexts(dir, [
      { slug: "post", text: "second text" },
    ])
    expect(again[0]?.newlyArchived).toBe(false)
    expect(await archived("post")).toHaveLength(2)
  })
})
