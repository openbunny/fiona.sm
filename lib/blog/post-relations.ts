import { existsSync, readFileSync } from "node:fs"

import { errorMessage } from "@/lib/error-message"
import { hashArticleText } from "@/lib/manifest/article-hash"
import {
  archivedArticleTextPath,
  defaultArticleTextDir,
} from "@/lib/manifest/manifest-paths"

import {
  articleRelationRoles,
  postBySlug,
  posts,
  type ArticleRelation,
  type ArticleRelationRole,
  type BlogPost,
} from "./posts"

const slugPattern = /^[a-z0-9-]+$/
const sha256Pattern = /^[0-9a-f]{64}$/

export type InboundRelation = {
  readonly from: BlogPost
  readonly role: ArticleRelationRole
  readonly sha256: string
}

function isRole(role: string): role is ArticleRelationRole {
  return (articleRelationRoles as readonly string[]).includes(role)
}

export function archivedArticleMatches(
  slug: string,
  sha256: string,
  articleTextDir: string = defaultArticleTextDir()
): void {
  if (!slugPattern.test(slug)) {
    throw new Error(
      `relation slug "${slug}" is not a published-post slug. Expected lowercase letters, digits and hyphens.`
    )
  }
  if (!sha256Pattern.test(sha256)) {
    throw new Error(
      `sha-256 "${sha256}" is not 64 lowercase hex digits. A relation names an archived revision by that digest.`
    )
  }

  const path = archivedArticleTextPath(articleTextDir, slug, sha256)
  if (!existsSync(path)) {
    throw new Error(
      `${path} is missing. A relation can name only a revision that \`bun run manifest generate\` has archived.`
    )
  }

  const actual = hashArticleText(readFileSync(path, "utf8"))
  if (actual !== sha256) {
    throw new Error(
      `${path} hashes to ${actual}, not ${sha256}. The file name is the digest of the archived article text.`
    )
  }
}

function cyclePath(
  source: readonly BlogPost[],
  role: ArticleRelationRole
): string | undefined {
  const visiting = new Set<string>()
  const visited = new Set<string>()

  const walk = (slug: string, stack: readonly string[]): string | undefined => {
    if (visiting.has(slug)) {
      const at = stack.indexOf(slug)
      return [...stack.slice(at), slug].join(" -> ")
    }
    if (visited.has(slug)) return undefined

    visiting.add(slug)
    const next = [...stack, slug]
    for (const relation of postBySlug(slug, source)?.relations ?? []) {
      if (relation.role !== role) continue
      const found = walk(relation.slug, next)
      if (found !== undefined) return found
    }
    visiting.delete(slug)
    visited.add(slug)
    return undefined
  }

  for (const post of source) {
    const found = walk(post.slug, [])
    if (found !== undefined) return found
  }
  return undefined
}

function relationProblems(
  source: readonly BlogPost[],
  articleTextDir: string
): readonly string[] {
  const problems: string[] = []

  for (const post of source) {
    const seen = new Set<string>()
    for (const relation of post.relations ?? []) {
      if (!isRole(relation.role)) {
        problems.push(
          `post "${post.slug}" has relation role "${String(relation.role)}", which is not follows, supersedes, or cites.`
        )
      }
      if (relation.slug === post.slug) {
        problems.push(
          `post "${post.slug}" relates to itself. A relation names a different published post.`
        )
      }
      if (seen.has(relation.slug)) {
        problems.push(
          `post "${post.slug}" declares more than one relation to "${relation.slug}". One post names another at most once.`
        )
      }
      seen.add(relation.slug)

      const target = postBySlug(relation.slug, source)
      if (relation.slug !== post.slug && target === undefined) {
        problems.push(
          `post "${post.slug}" ${relation.role} "${relation.slug}", which lib/blog/posts.ts does not publish.`
        )
        continue
      }
      if (target === undefined) continue

      try {
        archivedArticleMatches(target.slug, relation.sha256, articleTextDir)
      } catch (error) {
        problems.push(errorMessage(error))
      }
    }
  }

  for (const role of ["follows", "supersedes"] as const) {
    const path = cyclePath(source, role)
    if (path !== undefined) {
      problems.push(`the ${role} relations cycle: ${path}.`)
    }
  }

  return problems
}

export function assertArticleRelations(
  source: readonly BlogPost[] = posts,
  articleTextDir: string = defaultArticleTextDir()
): void {
  const problems = relationProblems(source, articleTextDir)
  if (problems.length > 0) {
    throw new Error(problems.join("\n"))
  }
}

export function inboundRelations(
  slug: string,
  source: readonly BlogPost[] = posts
): readonly InboundRelation[] {
  return source
    .flatMap((post) =>
      (post.relations ?? [])
        .filter((relation) => relation.slug === slug)
        .map((relation) => ({
          from: post,
          role: relation.role,
          sha256: relation.sha256,
        }))
    )
    .sort(
      (left, right) =>
        right.from.date.localeCompare(left.from.date) ||
        left.from.slug.localeCompare(right.from.slug) ||
        left.role.localeCompare(right.role)
    )
}

export function archiveHref(
  relation: Pick<ArticleRelation, "slug" | "sha256">
): string {
  return `/posts/${relation.slug}/${relation.sha256}.txt`
}
