import {
  postModifiedOn,
  postTextHref,
  posts,
  postsLatestFirst,
} from "@/lib/blog/posts"
import { readPostText } from "@/lib/blog/post-text"
import { canary } from "@/lib/canary/canary"
import { buildAtomFeed } from "@/lib/feed/atom"
import { isoDateMidnightUtc, nowIsoUtc } from "@/lib/iso-date"
import { absoluteUrl, site } from "@/lib/site/site"

export const dynamic = "force-static"

export function GET(): Response {
  const author = { name: site.name, uri: absoluteUrl("/cv") }
  const entries = postsLatestFirst(posts).map((post) => ({
    id: absoluteUrl(post.href),
    title: post.title,
    summary: post.description,
    content: readPostText(post),
    href: absoluteUrl(post.href),
    textHref: absoluteUrl(postTextHref(post)),
    published: isoDateMidnightUtc(post.date),
    updated: isoDateMidnightUtc(postModifiedOn(post)),
    author,
  }))
  const latest = entries
    .map((entry) => entry.updated)
    .sort()
    .at(-1)

  const feed = buildAtomFeed({
    id: absoluteUrl("/"),
    title: site.name,
    href: absoluteUrl("/"),
    selfHref: absoluteUrl(site.feedPath),
    updated: latest ?? nowIsoUtc(),
    authorName: site.name,
    authorEmail: canary.email,
    entries,
  })

  return new Response(feed)
}
