import type { Metadata } from "next"

import {
  postModifiedOn,
  postTextHref,
  requirePostBySlug,
} from "@/lib/blog/posts"
import { isoDateMidnightUtc } from "@/lib/iso-date"
import {
  type ArticleSocialMetadata,
  citationMetadata,
  routeSocialMetadata,
} from "@/lib/site/metadata"
import { absoluteUrl } from "@/lib/site/site"

export function postMetadata(slug: string): Metadata {
  const post = requirePostBySlug(slug)
  const article: ArticleSocialMetadata = {
    publishedTime: isoDateMidnightUtc(post.date),
    modifiedTime: isoDateMidnightUtc(postModifiedOn(post)),
    authors: [absoluteUrl("/cv")],
  }

  return {
    title: post.title,
    ...(post.hidden ? { robots: { index: false } } : {}),
    description: post.description,
    alternates: {
      canonical: post.href,
      types: { "text/plain": postTextHref(post) },
    },
    ...routeSocialMetadata({
      title: post.title,
      description: post.description,
      path: post.href,
      type: "article",
      ...article,
    }),
    other: citationMetadata({
      title: post.title,
      path: post.href,
      publishedOn: post.date,
    }),
  }
}
