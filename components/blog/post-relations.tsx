import Link from "next/link"
import type { ReactElement } from "react"

import {
  archiveHref,
  inboundRelations,
  type InboundRelation,
} from "@/lib/blog/post-relations"
import {
  postBySlug,
  posts,
  type ArticleRelation,
  type BlogPost,
} from "@/lib/blog/posts"

function RelationLine({
  verb,
  title,
  href,
  sha256,
  archive,
  inbound,
}: {
  readonly verb: ArticleRelation["role"]
  readonly title: string
  readonly href: string
  readonly sha256: string
  readonly archive: string
  readonly inbound: boolean
}): ReactElement {
  const subject = (
    <Link href={href} className="link">
      {title}
    </Link>
  )
  const digest = (
    <Link href={archive} className="link">
      <code>{sha256}</code>
    </Link>
  )

  return (
    <p>
      {inbound ? (
        <>
          {subject} {verb} this post at SHA-256 {digest}.
        </>
      ) : (
        <>
          {capitalized(verb)} {subject} at SHA-256 {digest}.
        </>
      )}
    </p>
  )
}

function capitalized(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function targetOf(
  post: BlogPost,
  relation: ArticleRelation,
  source: readonly BlogPost[]
): BlogPost {
  const target = postBySlug(relation.slug, source)
  if (target === undefined) {
    throw new Error(
      `post "${post.slug}" ${relation.role} "${relation.slug}", which lib/blog/posts.ts does not publish.`
    )
  }
  return target
}

export function PostRelations({
  post,
  source = posts,
}: {
  readonly post: BlogPost
  readonly source?: readonly BlogPost[]
}): ReactElement | null {
  const outbound = post.relations ?? []
  const inbound = inboundRelations(post.slug, source)
  if (outbound.length === 0 && inbound.length === 0) return null

  return (
    <nav
      aria-label="Related posts"
      className="text-[1rem] leading-[1.7] text-ink-mid"
    >
      <div className="flex flex-col">
        {outbound.map((relation) => {
          const target = targetOf(post, relation, source)
          return (
            <RelationLine
              key={`out-${relation.slug}`}
              verb={relation.role}
              title={target.title}
              href={target.href}
              sha256={relation.sha256}
              archive={archiveHref(relation)}
              inbound={false}
            />
          )
        })}
        {inbound.map((relation: InboundRelation) => (
          <RelationLine
            key={`in-${relation.from.slug}`}
            verb={relation.role}
            title={relation.from.title}
            href={relation.from.href}
            sha256={relation.sha256}
            archive={archiveHref({
              slug: post.slug,
              sha256: relation.sha256,
            })}
            inbound
          />
        ))}
      </div>
    </nav>
  )
}
