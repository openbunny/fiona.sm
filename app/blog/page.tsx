import type { Metadata } from "next"
import type { ReactElement } from "react"

import { BlogIndex } from "@/components/blog/blog-index"
import { JsonLd } from "@/components/json-ld"
import {
  blogDescription,
  blogPageCount,
  blogPostsForPage,
  postsLatestFirst,
} from "@/lib/blog/posts"
import { routeMetadata } from "@/lib/site/metadata"
import { site } from "@/lib/site/site"
import { blogJsonLd } from "@/lib/site/structured-data"

export const metadata: Metadata = routeMetadata({
  title: "blog",
  absoluteTitle: `${site.possessive} blog`,
  description: blogDescription,
  path: "/blog",
})

const PAGE = 1

export default function BlogPage(): ReactElement {
  const pageCount = blogPageCount()
  const posts = blogPostsForPage(PAGE) ?? []

  return (
    <>
      <JsonLd
        data={blogJsonLd({
          description: blogDescription,
          posts: postsLatestFirst(),
        })}
      />
      <BlogIndex page={PAGE} pageCount={pageCount} posts={posts} />
    </>
  )
}
