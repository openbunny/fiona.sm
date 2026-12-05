import { createHash } from "node:crypto"
import { mkdirSync, writeFileSync } from "node:fs"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { afterEach, describe, expect, it } from "vitest"

import {
  archivedArticleMatches,
  assertArticleRelations,
  inboundRelations,
} from "@/lib/blog/post-relations"
import {
  posts,
  requirePostBySlug,
  type ArticleRelation,
  type BlogPost,
} from "@/lib/blog/posts"

const directories: string[] = []

afterEach(async () => {
  await Promise.all(
    directories
      .splice(0)
      .map((dir) => rm(dir, { recursive: true, force: true }))
  )
})

function fixture(
  slug: string,
  relations?: readonly ArticleRelation[],
  date = "2026-01-01"
): BlogPost {
  return {
    slug,
    title: slug,
    description: "a fixture post.",
    date,
    href: `/blog/${slug}`,
    ...(relations === undefined ? {} : { relations }),
  }
}

async function archiveDir(): Promise<{
  readonly dir: string
  readonly pin: (slug: string, text: string) => string
}> {
  const dir = await mkdtemp(join(tmpdir(), "fiona-relations-"))
  directories.push(dir)
  return {
    dir,
    pin(slug: string, text: string): string {
      const sha256 = createHash("sha256").update(text, "utf8").digest("hex")
      mkdirSync(join(dir, slug), { recursive: true })
      writeFileSync(join(dir, slug, `${sha256}.txt`), text)
      return sha256
    },
  }
}

describe("archived article revisions", () => {
  it("rejects a slug that could leave the archive directory", () => {
    expect(() => archivedArticleMatches("../secret", "a".repeat(64))).toThrow(
      /not a published-post slug/
    )
  })

  it("rejects a digest that is not 64 lowercase hex digits", () => {
    expect(() =>
      archivedArticleMatches("tickerbox-cli", "A".repeat(64))
    ).toThrow(/not 64 lowercase hex digits/)
  })

  it("rejects a named revision whose bytes hash to something else", async () => {
    const { dir } = await archiveDir()
    const claimed = "ab".repeat(32)
    mkdirSync(join(dir, "alpha"), { recursive: true })
    writeFileSync(join(dir, "alpha", `${claimed}.txt`), "not that digest")

    expect(() => archivedArticleMatches("alpha", claimed, dir)).toThrow(
      new RegExp(`hashes to .+ not ${claimed}`)
    )
  })
})

describe("article relations", () => {
  it("accepts the published relations against the committed archives", () => {
    expect(() => assertArticleRelations(posts)).not.toThrow()
  })

  it("resolves the follow-up to the archived migration revision", async () => {
    const followUp = requirePostBySlug("what-a-key-transition-preserves")
    const [relation] = followUp.relations ?? []
    expect(relation?.role).toBe("follows")
    expect(relation?.slug).toBe("post-quantum-migration")
    if (!relation) throw new Error("missing migration revision")
    const bytes = await readFile(
      join("public/posts", relation.slug, `${relation.sha256}.txt`)
    )
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(
      relation.sha256
    )
    expect(inboundRelations(relation.slug)).toContainEqual({
      from: followUp,
      role: relation.role,
      sha256: relation.sha256,
    })
  })

  it("rejects a role outside follows, supersedes, and cites", async () => {
    const { dir, pin } = await archiveDir()
    const sha256 = pin("earlier", "text")
    const source = [
      fixture("earlier"),
      fixture("later", [
        {
          role: "mentions" as ArticleRelation["role"],
          slug: "earlier",
          sha256,
        },
      ]),
    ]

    expect(() => assertArticleRelations(source, dir)).toThrow(
      /not follows, supersedes, or cites/
    )
  })

  it("rejects a revision that was never archived", async () => {
    const { dir } = await archiveDir()
    const source = [
      fixture("earlier"),
      fixture("later", [
        { role: "cites", slug: "earlier", sha256: "ab".repeat(32) },
      ]),
    ]

    expect(() => assertArticleRelations(source, dir)).toThrow(/is missing/)
  })

  it("rejects a relation to a post the registry does not publish", async () => {
    const { dir, pin } = await archiveDir()
    const sha256 = pin("missing", "text")
    const source = [
      fixture("later", [{ role: "cites", slug: "missing", sha256 }]),
    ]

    expect(() => assertArticleRelations(source, dir)).toThrow(
      /does not publish/
    )
  })

  it("rejects a post that relates to itself", async () => {
    const { dir, pin } = await archiveDir()
    const sha256 = pin("later", "text")
    const source = [
      fixture("later", [{ role: "cites", slug: "later", sha256 }]),
    ]

    expect(() => assertArticleRelations(source, dir)).toThrow(
      /relates to itself/
    )
  })

  it("rejects two relations from one post to the same post", async () => {
    const { dir, pin } = await archiveDir()
    const sha256 = pin("earlier", "text")
    const source = [
      fixture("earlier"),
      fixture("later", [
        { role: "follows", slug: "earlier", sha256 },
        { role: "cites", slug: "earlier", sha256 },
      ]),
    ]

    expect(() => assertArticleRelations(source, dir)).toThrow(
      /more than one relation/
    )
  })

  it("rejects a follows cycle and a supersedes cycle", async () => {
    const { dir, pin } = await archiveDir()
    const left = pin("left", "left text")
    const right = pin("right", "right text")
    const follows = [
      fixture("left", [{ role: "follows", slug: "right", sha256: right }]),
      fixture("right", [{ role: "follows", slug: "left", sha256: left }]),
    ]
    const supersedes = [
      fixture("left", [{ role: "supersedes", slug: "right", sha256: right }]),
      fixture("right", [{ role: "supersedes", slug: "left", sha256: left }]),
    ]

    expect(() => assertArticleRelations(follows, dir)).toThrow(
      /follows relations cycle: left -> right -> left/
    )
    expect(() => assertArticleRelations(supersedes, dir)).toThrow(
      /supersedes relations cycle: left -> right -> left/
    )
  })

  it("allows two posts to cite each other", async () => {
    const { dir, pin } = await archiveDir()
    const left = pin("left", "left text")
    const right = pin("right", "right text")
    const source = [
      fixture("left", [{ role: "cites", slug: "right", sha256: right }]),
      fixture("right", [{ role: "cites", slug: "left", sha256: left }]),
    ]

    expect(() => assertArticleRelations(source, dir)).not.toThrow()
  })

  it("sorts inbound relations newest first, then by slug", async () => {
    const sha256 = "ab".repeat(32)
    const older = fixture(
      "older",
      [{ role: "cites", slug: "subject", sha256 }],
      "2026-01-01"
    )
    const newer = fixture(
      "newer",
      [{ role: "follows", slug: "subject", sha256 }],
      "2026-06-01"
    )
    const tied = fixture(
      "aaa",
      [{ role: "cites", slug: "subject", sha256 }],
      "2026-06-01"
    )
    const subject = fixture("subject")

    expect(
      inboundRelations("subject", [subject, older, newer, tied]).map(
        (relation) => relation.from.slug
      )
    ).toEqual(["aaa", "newer", "older"])
  })
})
