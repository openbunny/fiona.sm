import type { Metadata } from "next"
import type { ReactElement } from "react"

import { notFound } from "next/navigation"

import { BlogIndex } from "@/components/blog/blog-index"
import {
  blogDescription,
  blogPageCount,
  blogPageHref,
  blogPostsForPage,
} from "@/lib/blog/posts"
import { ogCardImage } from "@/lib/images/og-cards"
import { routeMetadata } from "@/lib/site/metadata"
import { site } from "@/lib/site/site"

export const dynamicParams = false

type BlogPageParams = { readonly page: string }

export function generateStaticParams(): BlogPageParams[] {
  return Array.from({ length: blogPageCount() }, (_, index) => ({
    page: String(index + 1),
  }))
}

export async function generateMetadata({
  params,
}: {
  readonly params: Promise<BlogPageParams>
}): Promise<Metadata> {
  const { page } = await params
  const title = `Blog, page ${page}`
  const route = routeMetadata({
    title,
    absoluteTitle: `${site.possessive} blog, page ${page}`,
    description: blogDescription,
    path: blogPageHref(Number(page)),
  })
  const images = [await ogCardImage("blog", "/blog")]

  return {
    ...route,
    openGraph: { ...route.openGraph, images },
    twitter: { ...route.twitter, images },
  }
}

export default async function BlogPageByNumber({
  params,
}: {
  readonly params: Promise<BlogPageParams>
}): Promise<ReactElement> {
  const { page } = await params
  const pageNumber = Number(page)
  const posts = blogPostsForPage(pageNumber)

  if (posts === null) {
    notFound()
  }

  return (
    <BlogIndex page={pageNumber} pageCount={blogPageCount()} posts={posts} />
  )
}
