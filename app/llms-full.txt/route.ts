import { posts, postsLatestFirst } from "@/lib/blog/posts"
import { readPostText } from "@/lib/blog/post-text"
import { canary } from "@/lib/canary/canary"
import {
  manifestEntryForSlug,
  readManifestLookup,
} from "@/lib/manifest/manifest-lookup"
import { absoluteUrl } from "@/lib/site/site"

export const dynamic = "force-static"

export function GET(): Response {
  const lookup = readManifestLookup()
  const sections = postsLatestFirst(posts).map((post) => {
    const sha256 = manifestEntryForSlug(post.slug, lookup)?.sha256
    return [
      `## ${post.title}`,
      "",
      `- url: ${absoluteUrl(post.href)}`,
      `- published: ${post.date}`,
      ...(sha256 === undefined ? [] : [`- sha-256: ${sha256}`]),
      "",
      readPostText(post).trimEnd(),
    ].join("\n")
  })

  return new Response(
    `${[`# ${canary.displayName}: every post in full`, ...sections].join("\n\n")}\n`,
    { headers: { "Content-Type": "text/plain; charset=utf-8" } }
  )
}
