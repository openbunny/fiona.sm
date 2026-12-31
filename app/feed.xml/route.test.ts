import { describe, expect, it } from "vitest"

import { dynamic, GET } from "@/app/feed.xml/route"
import { postModifiedOn, postTextHref, posts } from "@/lib/blog/posts"
import { isoDateMidnightUtc } from "@/lib/iso-date"
import { absoluteUrl, site } from "@/lib/site/site"

const listed = posts
  .filter((post) => !post.hidden)
  .toSorted((a, b) => b.date.localeCompare(a.date))

async function feed(): Promise<string> {
  const response = GET()
  return response.text()
}

describe("/feed.xml", () => {
  it("is rendered once, at build time", () => {
    expect(dynamic).toBe("force-static")
  })

  it("carries one entry per listed post, newest first", async () => {
    const body = await feed()
    const ids = [...body.matchAll(/<id>([^<]+)<\/id>/gu)]
      .map((match) => match[1])
      .slice(1)

    expect(ids).toEqual(listed.map((post) => absoluteUrl(post.href)))
  })

  it("dates each entry from the post's date and last modification", async () => {
    const body = await feed()
    const published = [...body.matchAll(/<published>([^<]+)<\/published>/gu)]
    const updated = [...body.matchAll(/<updated>([^<]+)<\/updated>/gu)]

    expect(published.map((match) => match[1])).toEqual(
      listed.map((post) => isoDateMidnightUtc(post.date))
    )
    expect(updated.slice(1).map((match) => match[1])).toEqual(
      listed.map((post) => isoDateMidnightUtc(postModifiedOn(post)))
    )
  })

  it("links each entry's published text archive", async () => {
    const body = await feed()
    for (const post of posts) {
      const text = absoluteUrl(postTextHref(post))
      if (post.hidden) {
        expect(body).not.toContain(text)
        expect(body).not.toContain(absoluteUrl(post.href))
      } else expect(body).toContain(`href="${text}"`)
    }
  })

  it("names the site as the feed's own and its author", async () => {
    const body = await feed()
    expect(body).toContain(`<title>${site.name}</title>`)
    expect(body).toContain("mail@fiona.sm")
  })
})
