import { posts } from "@/lib/blog/posts"
import { canary } from "@/lib/canary/canary"
import { listCanaryArchives } from "@/lib/canary/canary-history"
import { readManifestLookup } from "@/lib/manifest/manifest-lookup"
import { loadAnchor } from "@/lib/pqc/anchor"
import { policyPath } from "@/lib/pqc/policy"
import { signingKeys } from "@/lib/pqc/signing-keys"
import { buildLlmsTxt } from "@/lib/publish/llms-txt"

export const dynamic = "force-static"

export function GET(): Response {
  const lookup = readManifestLookup()
  const { policy } = loadAnchor()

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
      digests: new Map(
        lookup.kind === "present"
          ? lookup.entries.map((entry) => [entry.slug, entry.sha256])
          : []
      ),
      correspondence: policy.correspondence,
      policyHref:
        policy.phase === "legacy" ? undefined : policyPath(policy.epoch),
      signingKeys: signingKeys(policy),
    }),
    { headers: { "Content-Type": "text/plain; charset=utf-8" } }
  )
}
