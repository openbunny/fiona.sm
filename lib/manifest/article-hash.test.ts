import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { afterEach, beforeEach, describe, expect, it } from "vitest"

import { builtArticleText, hashArticleText } from "@/lib/manifest/article-hash"

function page(articleInner: string): string {
  return `<!DOCTYPE html><html><body><article>${articleInner}</article></body></html>`
}

describe("hashArticleText", () => {
  it("returns the lowercase hex sha256 of the utf8-encoded text", () => {
    expect(hashArticleText("hello")).toBe(
      "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824"
    )
  })
})

describe("builtArticleText", () => {
  let dir: string

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "fiona-manifest-test-"))
  })

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true })
  })

  it("extracts the article text of <slug>.html in the build output", async () => {
    await writeFile(join(dir, "my-post.html"), page("<p>hello world.</p>"), {
      encoding: "utf8",
    })

    expect(builtArticleText(dir, "my-post")).toBe("hello world.")
  })

  it("throws naming the missing path when the build output is absent", () => {
    expect(() => builtArticleText(dir, "missing-post")).toThrow(
      `${join(dir, "missing-post.html")} is missing`
    )
  })
})
