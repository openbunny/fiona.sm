import type { Reference } from "@/lib/content-types"

import { defaultArticleTextDir } from "@/lib/manifest/manifest-paths"
import { absoluteUrl, site } from "@/lib/site/site"

import { archivedArticleMatches } from "./post-relations"
import { postBySlug, posts, type BlogPost } from "./posts"

export function selfCiteId(slug: string): string {
  return `self-${slug}`
}

export function selfCiteReferences(
  post: BlogPost,
  source: readonly BlogPost[] = posts,
  articleTextDir: string = defaultArticleTextDir()
): readonly Reference[] {
  return (post.relations ?? []).map((relation) => {
    const target = postBySlug(relation.slug, source)
    if (target === undefined) {
      throw new Error(
        `post "${post.slug}" ${relation.role} "${relation.slug}", which lib/blog/posts.ts does not publish.`
      )
    }

    archivedArticleMatches(target.slug, relation.sha256, articleTextDir)
    const year = Number(target.date.slice(0, 4))
    if (!Number.isInteger(year)) {
      throw new Error(
        `post "${target.slug}" has publication date "${target.date}", which has no year.`
      )
    }

    return {
      id: selfCiteId(target.slug),
      authors: site.name,
      year,
      title: target.title,
      venue: new URL(site.url).host,
      url: absoluteUrl(`/posts/${target.slug}/${relation.sha256}.txt`),
    }
  })
}

export function missingSelfCiteIds(
  post: BlogPost,
  citedIds: readonly string[]
): readonly string[] {
  const cited = new Set(citedIds)
  return (post.relations ?? [])
    .map((relation) => selfCiteId(relation.slug))
    .filter((id) => !cited.has(id))
}

export function assertCitedRelations(
  post: BlogPost,
  citedIds: readonly string[]
): void {
  const missing = missingSelfCiteIds(post, citedIds)
  if (missing.length === 0) return

  throw new Error(
    `post "${post.slug}" declares ${missing.join(", ")} but the article body never cites them. Add a Cite with that id inside the article.`
  )
}

export function assertDistinctReferenceIds(
  post: BlogPost,
  selfCites: readonly Reference[],
  references: readonly Reference[]
): void {
  const ids = new Set(selfCites.map((cite) => cite.id))
  const clashes = references
    .filter((item) => ids.has(item.id))
    .map((item) => item.id)
  if (clashes.length === 0) return

  throw new Error(
    `post "${post.slug}" uses reference id ${clashes.join(", ")} both for a relation and for a hand-written reference. Rename the hand-written one.`
  )
}
