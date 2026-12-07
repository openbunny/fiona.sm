import type { Metadata } from "next"
import type { ReactElement } from "react"

import { BlogIndex } from "@/components/blog/blog-index"
import { JsonLd } from "@/components/json-ld"
import {
  blogPageCount,
  blogPostsForPage,
  postsLatestFirst,
} from "@/lib/blog/posts"
import { routeSocialMetadata } from "@/lib/site/metadata"
import { site } from "@/lib/site/site"
import { blogJsonLd } from "@/lib/site/structured-data"

const title = "blog"
const description =
  "fiona's notes on platform engineering, openpgp, post-quantum signatures and macos tooling, latest first."

export const metadata: Metadata = {
  title: { absolute: `${site.possessive} ${title}` },
  description,
  alternates: { canonical: "/blog" },
  ...routeSocialMetadata({
    title,
    description,
    path: "/blog",
    type: "website",
    twitterCard: "summary_large_image",
  }),
}

const PAGE = 1

export default function BlogPage(): ReactElement {
  const pageCount = blogPageCount()
  const posts = blogPostsForPage(PAGE) ?? []

  return (
    <>
      <JsonLd data={blogJsonLd({ description, posts: postsLatestFirst() })} />
      <BlogIndex page={PAGE} pageCount={pageCount} posts={posts} />
    </>
  )
}
