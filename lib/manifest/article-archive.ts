import { existsSync, mkdirSync, writeFileSync } from "node:fs"

import { hashArticleText } from "@/lib/manifest/article-hash"
import {
  archivedArticleTextPath,
  articleTextArchiveDir,
  articleTextPath,
} from "@/lib/manifest/manifest-paths"

export type ArticleTextWrite = {
  readonly current: string
  readonly archived: string
  readonly newlyArchived: boolean
}

export function writeArticleTexts(
  articleTextDir: string,
  articleTexts: readonly { readonly slug: string; readonly text: string }[]
): readonly ArticleTextWrite[] {
  mkdirSync(articleTextDir, { recursive: true })
  return articleTexts.map(({ slug, text }) => {
    const current = articleTextPath(articleTextDir, slug)
    writeFileSync(current, text, "utf8")
    mkdirSync(articleTextArchiveDir(articleTextDir, slug), { recursive: true })
    const archived = archivedArticleTextPath(
      articleTextDir,
      slug,
      hashArticleText(text)
    )
    const newlyArchived = !existsSync(archived)
    if (newlyArchived)
      writeFileSync(archived, text, { encoding: "utf8", flag: "wx" })
    return { current, archived, newlyArchived }
  })
}
