import { globSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { JSDOM } from "jsdom"

import { type BlogPost, posts } from "@/lib/blog/posts"
import {
  manifestEntryForSlug,
  readManifestLookup,
} from "@/lib/manifest/manifest-lookup"
import { isRelativeAssetPath, site } from "@/lib/site/site"

const manifestPattern =
  /^(self\.__SSG_MANIFEST=new Set\()(\[.*\])(\);self\.__SSG_MANIFEST_CB&&self\.__SSG_MANIFEST_CB\(\))\s*$/u

export function excludeHiddenSsgRoutes(
  dir: string,
  source: readonly BlogPost[] = posts
): void {
  const hidden = source.filter((post) => post.hidden)
  if (hidden.length === 0) return

  for (const path of globSync("_next/static/*/_ssgManifest.js", { cwd: dir })) {
    const file = join(dir, path)
    const [, start, serialized, end] =
      manifestPattern.exec(readFileSync(file, "utf8")) ?? []
    const entries: unknown =
      serialized === undefined ? null : JSON.parse(serialized)
    if (
      start === undefined ||
      end === undefined ||
      !Array.isArray(entries) ||
      !entries.every((route): route is string => typeof route === "string")
    ) {
      throw new Error(`${path}: unexpected Next.js static generation manifest`)
    }
    const publishedRoutes = entries.filter(
      (route) =>
        !hidden.some(
          ({ href }) => route === href || route.startsWith(`${href}/`)
        )
    )
    writeFileSync(file, `${start}${JSON.stringify(publishedRoutes)}${end}`)
  }
}

export function hiddenArticleNoindexPaths(
  dir: string,
  source: readonly BlogPost[] = posts
): readonly string[] {
  const paths = new Set<string>()
  for (const { href, hidden, slug } of source) {
    if (!hidden) continue
    for (const path of [
      href,
      `${href}/*`,
      `${href}.txt`,
      `/posts/${slug}.txt`,
      `/posts/${slug}/*`,
    ]) {
      paths.add(path)
    }

    const url = new URL(href, site.url)
    const dom = new JSDOM(readFileSync(join(dir, `${href}.html`), "utf8"))
    try {
      for (const element of dom.window.document.querySelectorAll(
        "article [src], article [poster], article a[href]"
      )) {
        const target =
          element.getAttribute("src") ??
          element.getAttribute("poster") ??
          element.getAttribute("href")
        if (target === null) continue
        const asset = URL.parse(target, url)
        if (
          asset?.origin === url.origin &&
          isRelativeAssetPath(asset.pathname) &&
          /\.(?:avif|gif|jpe?g|md|odt|pdf|png|svg|webp)$/iu.test(asset.pathname)
        ) {
          paths.add(asset.pathname)
        }
      }
    } finally {
      dom.window.close()
    }
  }
  return [...paths]
}

export function assertHiddenArticlesAbsentFromManifest(
  dir: string,
  source: readonly BlogPost[] = posts
): void {
  const hidden = source.filter((post) => post.hidden)
  if (hidden.length === 0) return

  const path = join(dir, "posts.asc")
  const lookup = readManifestLookup(path)
  const disclosed = hidden.filter(
    ({ slug }) => manifestEntryForSlug(slug, lookup) !== undefined
  )
  if (disclosed.length > 0) {
    throw new Error(
      `${path} discloses hidden articles: ${disclosed.map(({ slug }) => slug).join(", ")}. Regenerate and re-sign the listed article manifest.`
    )
  }
}
