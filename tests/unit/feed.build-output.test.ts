import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { JSDOM } from "jsdom"
import { describe, expect, it } from "vitest"

import { postModifiedOn, posts, postsLatestFirst } from "@/lib/blog/posts"

const BUILT_FEED = join(process.cwd(), ".next/server/app/feed.xml.body")

function readBuiltFeed(): string {
  if (!existsSync(BUILT_FEED)) {
    throw new Error(
      `${BUILT_FEED} does not exist. This test asserts against a production build's prerendered output, so it has nothing to check without one: run \`bun run build\` first.`
    )
  }
  return readFileSync(BUILT_FEED, "utf8")
}

function parse(xml: string): Document {
  return new JSDOM(xml, { contentType: "application/xml" }).window.document
}

describe("the built /feed.xml artifact", () => {
  it("is well-formed xml", () => {
    expect(() => parse(readBuiltFeed())).not.toThrow()
  })

  it("carries exactly one entry per registered post, latest first", () => {
    const doc = parse(readBuiltFeed())
    const entryIds = Array.from(doc.getElementsByTagName("entry")).map(
      (entry) => entry.getElementsByTagName("id")[0]?.textContent
    )

    const expectedIds = postsLatestFirst(posts).map(
      (post) => `https://fiona.sm${post.href}`
    )

    expect(entryIds).toEqual(expectedIds)
  })

  it("carries a feed-level id, title, updated, author, and a self link", () => {
    const doc = parse(readBuiltFeed())

    expect(doc.getElementsByTagName("feed").length).toBe(1)
    expect(doc.getElementsByTagName("id")[0]?.textContent).toBe(
      "https://fiona.sm/"
    )
    const feedAuthors = Array.from(doc.documentElement.children).filter(
      (child) => child.localName === "author"
    )
    expect(feedAuthors).toHaveLength(1)
    expect(feedAuthors[0]?.getElementsByTagName("email")[0]?.textContent).toBe(
      "mail@fiona.sm"
    )

    const selfLink = Array.from(doc.getElementsByTagName("link")).find(
      (link) => link.getAttribute("rel") === "self"
    )
    expect(selfLink?.getAttribute("href")).toBe("https://fiona.sm/feed.xml")
  })

  it("gives each entry the post's summary, dates, author and plain-text alternate", () => {
    const doc = parse(readBuiltFeed())
    const entries = Array.from(doc.getElementsByTagName("entry"))

    expect(
      entries.map((entry) => ({
        summary: entry.getElementsByTagName("summary")[0]?.textContent,
        published: entry.getElementsByTagName("published")[0]?.textContent,
        updated: entry.getElementsByTagName("updated")[0]?.textContent,
        author: entry.getElementsByTagName("uri")[0]?.textContent,
        text: Array.from(entry.getElementsByTagName("link"))
          .find((link) => link.getAttribute("type") === "text/plain")
          ?.getAttribute("href"),
      }))
    ).toEqual(
      postsLatestFirst(posts).map((post) => ({
        summary: post.description,
        published: `${post.date}T00:00:00Z`,
        updated: `${postModifiedOn(post)}T00:00:00Z`,
        author: "https://fiona.sm/cv",
        text: `https://fiona.sm/posts/${post.slug}.txt`,
      }))
    )
  })
})
