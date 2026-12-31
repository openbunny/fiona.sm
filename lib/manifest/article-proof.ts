import { type BlogPost, requirePostBySlug } from "@/lib/blog/posts"
import { asClearsignedBody } from "@/lib/openpgp-armor"
import type { IdentityRole, TrustPolicy } from "@/lib/pqc/policy"
import { siteOrigin } from "@/lib/site/site-constants"

export function requireHiddenPost(slug: string): BlogPost {
  const post = requirePostBySlug(slug)
  if (!post.hidden)
    throw new Error(`Post "${slug}" is listed in the public manifest.`)
  return post
}

export function articleProofHref({ slug }: Pick<BlogPost, "slug">): string {
  if (!/^[a-z0-9-]+$/u.test(slug))
    throw new Error(`Invalid article slug: ${slug}`)
  return `/posts/${slug}/proof.asc`
}

export function articleProofSignatureHref(
  { slug }: Pick<BlogPost, "slug">,
  role: Exclude<IdentityRole, "classical">
): string {
  return `/posts/${slug}/proof.${role}.sig`
}

export function articleProofStatement(url: string, digest: string): string {
  return `fiona.sm article proof v1\narticle: ${url}\nsha256: ${digest}\n`
}

export function articleProofDigest(cleartext: string, url: string): string {
  const digest = /^sha256: ([0-9a-f]{64})$/mu.exec(cleartext)?.[1]
  if (
    digest === undefined ||
    asClearsignedBody(cleartext) !==
      asClearsignedBody(articleProofStatement(url, digest))
  ) {
    throw new Error(
      `The article proof must bind the normalized text to ${url}.`
    )
  }
  return digest
}

export function hiddenProofArtifact(
  policy: TrustPolicy,
  post: BlogPost
): TrustPolicy["artifacts"][number] {
  const manifest = policy.artifacts.find(({ path }) => path === "/posts.asc")
  if (
    manifest === undefined ||
    !manifest.signers.includes("classical") ||
    manifest.signatures.classical !== undefined
  ) {
    throw new Error(
      "The active policy must require a classical clearsignature on the post manifest."
    )
  }
  return {
    path: articleProofHref(post),
    signers: manifest.signers,
    signatures: Object.fromEntries(
      manifest.signers.flatMap((role) =>
        role === "classical"
          ? []
          : [[role, articleProofSignatureHref(post, role)]]
      )
    ),
  }
}

export function articleProofUrl(post: BlogPost): string {
  if (post.href !== `/blog/${post.slug}`)
    throw new Error(`Invalid article location: ${post.href}`)
  return new URL(post.href, siteOrigin).href
}
