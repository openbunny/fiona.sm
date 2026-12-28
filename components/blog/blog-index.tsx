import { PostTitle } from "@/components/blog/post-title"
import { ChevronIcon } from "@/components/chevron-icon"
import type { ReactElement } from "react"

import Link from "next/link"

import { PageHead } from "@/components/page-head"
import { columnClass, proseClass } from "@/components/prose"
import { SiteFrame } from "@/components/site-frame"
import { formatShortDate } from "@/lib/iso-date"
import { blogPageHref, type BlogPost } from "@/lib/blog/posts"

export function BlogIndex({
  page,
  pageCount,
  posts,
}: {
  readonly page: number
  readonly pageCount: number
  readonly posts: readonly BlogPost[]
}): ReactElement {
  const hasPager = pageCount > 1
  const hasPrevious = page > 1
  const hasNext = page < pageCount

  return (
    <SiteFrame route={blogPageHref(page)}>
      <PageHead
        eyebrow={
          hasPager ? `Page ${String(page)} of ${String(pageCount)}` : "Posts"
        }
        title="Blog"
      />
      <div
        className={`${columnClass} flex flex-col gap-10 px-6 pb-[8vh] sm:px-8`}
      >
        {posts.length === 0 ? (
          <p className={proseClass}>Nothing published yet.</p>
        ) : (
          <ul className="divide-y divide-line border-y border-line">
            {posts.map((post) => (
              <li key={post.slug} className="flex flex-col gap-2 py-6">
                <time dateTime={post.date} className="label">
                  {formatShortDate(post.date)}
                </time>
                <Link
                  href={post.href}
                  className="link text-[1.1875rem] leading-[1.5] sm:text-[1.3125rem]"
                >
                  <PostTitle title={post.title} />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {hasPager ? (
          <nav
            aria-label="Blog pagination"
            className="flex justify-between gap-6"
          >
            {hasPrevious ? (
              <Link
                href={blogPageHref(page - 1)}
                aria-label={`Previous page, ${String(page - 1)}`}
                className="action inline-flex items-center gap-2"
              >
                <ChevronIcon direction="left" />
                Newer
              </Link>
            ) : (
              <span />
            )}
            {hasNext ? (
              <Link
                href={blogPageHref(page + 1)}
                aria-label={`Next page, ${String(page + 1)}`}
                className="action inline-flex items-center gap-2"
              >
                Older
                <ChevronIcon direction="right" />
              </Link>
            ) : null}
          </nav>
        ) : null}
      </div>
    </SiteFrame>
  )
}
