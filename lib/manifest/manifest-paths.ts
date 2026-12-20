import { join } from "node:path"

export const defaultBuildOutputDir = (root?: string): string =>
  join(root ?? "", ".next/server/app/blog")

export const defaultManifestPath = (root?: string): string =>
  join(root ?? "", "public/posts.asc")

export const defaultPublicKeyPath = (root?: string): string =>
  join(root ?? "", "public/fiona.asc")

export const defaultArticleTextDir = (root?: string): string =>
  join(root ?? "", "public/posts")

export const articleTextPath = (articleTextDir: string, slug: string): string =>
  join(articleTextDir, `${slug}.txt`)

export const articleTextArchiveDir = (
  articleTextDir: string,
  slug: string
): string => join(articleTextDir, slug)

export const archivedArticleTextPath = (
  articleTextDir: string,
  slug: string,
  sha256: string
): string => join(articleTextArchiveDir(articleTextDir, slug), `${sha256}.txt`)
