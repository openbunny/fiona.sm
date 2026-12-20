import { createHash } from "node:crypto"
import { mkdirSync, writeFileSync } from "node:fs"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import type { Reference } from "@/lib/content-types"
import { afterEach, describe, expect, it } from "vitest"

import type { BlogPost } from "@/lib/blog/posts"
import {
  assertCitedRelations,
  assertDistinctReferenceIds,
  missingSelfCiteIds,
  selfCiteId,
  selfCiteReferences,
} from "@/lib/blog/self-cite"
import { site } from "@/lib/site/site"

const directories: string[] = []

afterEach(async () => {
  await Promise.all(
    directories
      .splice(0)
      .map((dir) => rm(dir, { recursive: true, force: true }))
  )
})

function post(slug: string, relations?: BlogPost["relations"]): BlogPost {
  return {
    slug,
    title: `${slug} title`,
    description: "a fixture post.",
    date: "2026-10-06",
    href: `/blog/${slug}`,
    ...(relations === undefined ? {} : { relations }),
  }
}

describe("self-cite references", () => {
  it("builds a reference whose url is the archived revision", async () => {
    const dir = await mkdtemp(join(tmpdir(), "fiona-self-cite-"))
    directories.push(dir)
    const text = "the archived article"
    const sha256 = createHash("sha256").update(text, "utf8").digest("hex")
    mkdirSync(join(dir, "earlier"))
    writeFileSync(join(dir, "earlier", `${sha256}.txt`), text)
    const earlier = post("earlier")
    const later = post("later", [{ role: "follows", slug: "earlier", sha256 }])

    expect(selfCiteReferences(later, [earlier, later], dir)).toEqual([
      {
        id: "self-earlier",
        authors: site.name,
        year: 2026,
        title: "earlier title",
        venue: new URL(site.url).host,
        url: `${site.url}/posts/earlier/${sha256}.txt`,
      },
    ])
    expect(selfCiteId("earlier")).toBe("self-earlier")
  })

  it("names the cite ids the body has to use", () => {
    const later = post("later", [
      { role: "cites", slug: "earlier", sha256: "ab".repeat(32) },
    ])

    expect(missingSelfCiteIds(later, [])).toEqual(["self-earlier"])
    expect(missingSelfCiteIds(later, ["self-earlier"])).toEqual([])
    expect(missingSelfCiteIds(post("plain"), [])).toEqual([])
    expect(() => assertCitedRelations(later, [])).toThrow(/never cites them/)
    expect(() => assertCitedRelations(later, ["self-earlier"])).not.toThrow()
  })

  it("rejects a relation whose target is not published", () => {
    const later = post("later", [
      { role: "cites", slug: "missing", sha256: "ab".repeat(32) },
    ])

    expect(() => selfCiteReferences(later, [later], "/tmp/unused")).toThrow(
      /does not publish/
    )
  })

  it("rejects a publication date with no year", async () => {
    const dir = await mkdtemp(join(tmpdir(), "fiona-self-cite-"))
    directories.push(dir)
    const text = "archived"
    const sha256 = createHash("sha256").update(text, "utf8").digest("hex")
    mkdirSync(join(dir, "earlier"))
    writeFileSync(join(dir, "earlier", `${sha256}.txt`), text)
    const earlier = { ...post("earlier"), date: "not-a-date" }
    const later = post("later", [{ role: "follows", slug: "earlier", sha256 }])

    expect(() => selfCiteReferences(later, [earlier, later], dir)).toThrow(
      /has no year/
    )
  })

  it("rejects a hand-written reference that reuses a self-cite id", () => {
    const later = post("later")
    const selfCites: readonly Reference[] = [
      {
        id: "self-earlier",
        authors: "fiona",
        year: 2026,
        title: "earlier title",
        venue: "fiona.sm",
        url: "https://fiona.sm/posts/earlier/ab.txt",
      },
    ]
    const references: readonly Reference[] = [
      {
        id: "self-earlier",
        authors: "someone",
        year: 2020,
        title: "other",
        venue: "example",
      },
    ]

    expect(() =>
      assertDistinctReferenceIds(later, selfCites, references)
    ).toThrow(/Rename the hand-written one/)
    expect(() => assertDistinctReferenceIds(later, selfCites, [])).not.toThrow()
  })
})
