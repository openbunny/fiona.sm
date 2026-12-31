import Link from "next/link"
import type { ReactElement } from "react"

import { PostTitle } from "@/components/blog/post-title"
import {
  inboundRelations,
  type InboundRelation,
} from "@/lib/blog/post-relations"
import {
  archiveHref,
  posts,
  relationTarget,
  type ArticleRelation,
  type BlogPost,
} from "@/lib/blog/posts"
import { capitalized } from "@/lib/capitalized"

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
      <PostTitle title={title} />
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

export function PostRelations({
  post,
  source = posts,
}: {
  readonly post: BlogPost
  readonly source?: readonly BlogPost[]
}): ReactElement | null {
  const outbound = (post.relations ?? [])
    .map((relation) => ({
      relation,
      target: relationTarget(post, relation, source),
    }))
    .filter(({ target }) => !target.hidden)
  const inbound = inboundRelations(post.slug, source).filter(
    ({ from }) => !from.hidden
  )
  if (outbound.length === 0 && inbound.length === 0) return null

  return (
    <nav
      aria-label="Related posts"
      className="text-[1rem] leading-[1.7] text-ink-mid"
    >
      <div className="flex flex-col">
        {outbound.map(({ relation, target }) => (
          <RelationLine
            key={`out-${relation.slug}`}
            verb={relation.role}
            title={target.title}
            href={target.href}
            sha256={relation.sha256}
            archive={archiveHref(relation)}
            inbound={false}
          />
        ))}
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
