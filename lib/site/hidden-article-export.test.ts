import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"

import { afterEach, beforeEach, describe, expect, it } from "vitest"

import type { BlogPost } from "@/lib/blog/posts"
import { assertHiddenArticleSlugsAreScoped } from "@/lib/site/export-privacy"
import {
  assertHiddenArticlesAbsentFromManifest,
  excludeHiddenSsgRoutes,
  hiddenArticleNoindexPaths,
} from "@/lib/site/hidden-article-export"

const hidden = {
  slug: "hidden-post",
  title: "Hidden post",
  description: "A test post.",
  date: "2026-12-01",
  href: "/blog/hidden-post",
  hidden: true,
} satisfies BlogPost
const manifest = "_next/static/test-build/_ssgManifest.js"
let dir: string

function write(path: string, body: string): void {
  mkdirSync(dirname(join(dir, path)), { recursive: true })
  writeFileSync(join(dir, path), body)
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "hidden-articles-"))
})

afterEach(() => {
  rmSync(dir, { recursive: true, force: true })
})

describe("hidden article exports", () => {
  it("refuses an export whose public manifest reveals a hidden slug", () => {
    write("posts.asc", `${"a".repeat(64)}  hidden-post\n`)
    expect(() => assertHiddenArticlesAbsentFromManifest(dir, [hidden])).toThrow(
      /discloses hidden articles/
    )
    expect(() =>
      assertHiddenArticlesAbsentFromManifest(dir, [
        { ...hidden, hidden: false },
      ])
    ).not.toThrow()
    write("posts.asc", `${"a".repeat(64)}  listed-post\n`)
    expect(() =>
      assertHiddenArticlesAbsentFromManifest(dir, [hidden])
    ).not.toThrow()
  })

  it("accepts proof URLs on the owning article and rejects them on a different page", async () => {
    write(
      "blog/hidden-post.html",
      '<a href="/posts/hidden-post/proof.asc">Proof</a>'
    )
    write("blog/hidden-post/__next._tree.txt", "/blog/hidden-post")
    write("_headers", "/blog/hidden-post\n  X-Robots-Tag: noindex\n")
    write("blog.html", '<a href="/blog/listed-post">Another post</a>')
    await expect(
      assertHiddenArticleSlugsAreScoped(dir, [hidden])
    ).resolves.toBeUndefined()
    write(
      "blog/another.html",
      '<a href="/posts/hidden-post/proof.asc">Proof</a>'
    )
    await expect(
      assertHiddenArticleSlugsAreScoped(dir, [hidden])
    ).rejects.toThrow(/blog\/another.html exposes/u)
  })

  it("refuses a bare hidden slug in listed React page data", async () => {
    write("blog/hidden-post.html", "hidden-post")
    write("posts/hidden-post/proof.asc", "hidden-post")
    write(
      "blog/listed/__next.blog.listed.__PAGE__.txt",
      '["li","self-hidden-post",{}]'
    )
    await expect(
      assertHiddenArticleSlugsAreScoped(dir, [hidden])
    ).rejects.toThrow(/__next.blog.listed.__PAGE__.txt exposes.*hidden-post/u)
  })

  it("refuses a hidden slug in a standalone file's name or bytes", async () => {
    write(".well-known/asset", "self-hidden-post")
    await expect(
      assertHiddenArticleSlugsAreScoped(dir, [hidden])
    ).rejects.toThrow(/asset exposes.*hidden-post/u)
    write(".well-known/asset", "listed")
    write("_next/static/hidden-post.bin", "listed")
    await expect(
      assertHiddenArticleSlugsAreScoped(dir, [hidden])
    ).rejects.toThrow(/hidden-post.bin exposes.*hidden-post/u)
  })

  it("removes hidden routes and social images from Next.js client discovery", () => {
    write(
      manifest,
      String.raw`self.__SSG_MANIFEST=new Set(["\u002Fblog\u002Fhidden-post\u002Fopengraph-image\u002F[__metadata_id__]","/blog/hidden-post-2","/blog/hidden-post"]);self.__SSG_MANIFEST_CB&&self.__SSG_MANIFEST_CB()`
    )
    excludeHiddenSsgRoutes(dir, [hidden])
    expect(readFileSync(join(dir, manifest), "utf8")).toBe(
      'self.__SSG_MANIFEST=new Set(["/blog/hidden-post-2"]);self.__SSG_MANIFEST_CB&&self.__SSG_MANIFEST_CB()'
    )
  })

  it("fails a build if Next.js changes its manifest format", () => {
    write(manifest, 'self.__SSG_MANIFEST=["/blog/hidden-post"]')
    expect(() => excludeHiddenSsgRoutes(dir, [hidden])).toThrow(
      /unexpected Next.js/
    )
  })

  it("finds article-owned routes and same-origin assets for noindex", () => {
    write(
      "blog/hidden-post.html",
      `
      <a href="/cv.pdf">Curriculum vitae</a>
      <article>
        <a href="/downloads/article.md">Markdown</a>
        <a href="https://fiona.sm/downloads/article.pdf">PDF</a>
        <a href="https://example.com/source.pdf">External reference</a>
        <img src="/img/figure.svg" alt="A figure">
      </article>
    `
    )
    expect(
      hiddenArticleNoindexPaths(dir, [hidden, { ...hidden, hidden: false }])
    ).toEqual([
      "/blog/hidden-post",
      "/blog/hidden-post/*",
      "/blog/hidden-post.txt",
      "/posts/hidden-post.txt",
      "/posts/hidden-post/*",
      "/downloads/article.md",
      "/downloads/article.pdf",
      "/img/figure.svg",
    ])
  })
})
