import type { MetadataRoute } from "next"

import {
  blogPageCount,
  blogPageHref,
  postModifiedOn,
  posts,
  postsLatestFirst,
} from "@/lib/blog/posts"
import { canary } from "@/lib/canary/canary"
import { absoluteUrl } from "@/lib/site/site"

export const dynamic = "force-static"

export default function sitemap(): MetadataRoute.Sitemap {
  const latest = postsLatestFirst(posts)[0]
  const laterBlogPages = Array.from(
    { length: blogPageCount(posts) - 1 },
    (_, index) => ({ url: absoluteUrl(blogPageHref(index + 2)) })
  )

  return [
    { url: absoluteUrl("/") },
    { url: absoluteUrl("/cv") },
    {
      url: absoluteUrl("/blog"),
      ...(latest === undefined ? {} : { lastModified: latest.date }),
    },
    ...laterBlogPages,
    ...postsLatestFirst(posts).map((post) => ({
      url: absoluteUrl(post.href),
      lastModified: postModifiedOn(post),
    })),
    { url: absoluteUrl("/blog/verify-posts") },
    { url: absoluteUrl("/canary"), lastModified: canary.signedAt },
    { url: absoluteUrl("/privacy") },
  ]
}
