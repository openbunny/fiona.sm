import { posts } from "@/lib/blog/posts"
import { canary } from "@/lib/canary/canary"
import { listCanaryArchives } from "@/lib/canary/canary-history"
import { buildLlmsTxt } from "@/lib/publish/llms-txt"

export const dynamic = "force-static"

export function GET(): Response {
  return new Response(
    buildLlmsTxt({
      name: canary.displayName,
      email: canary.email,
      fingerprint: canary.fingerprint,
      algorithm: canary.algorithm,
      siteOrigin: canary.siteOrigin,
      publicKeyHref: canary.publicKeyHref,
      statementHref: canary.statementHref,
      archiveHrefs: listCanaryArchives().map((archive) => archive.href),
      posts,
    }),
    { headers: { "Content-Type": "text/plain; charset=utf-8" } }
  )
}
