import { type BlogPost, postTextHref } from "@/lib/blog/posts"
import { articleProofHref, articleProofUrl } from "@/lib/manifest/article-proof"
import {
  postQuantumSigners,
  postQuantumVerifySteps,
} from "@/lib/pqc/artifact-signatures"
import type { TrustPolicy } from "@/lib/pqc/policy"
import { hiddenProofArtifact } from "@/lib/manifest/article-proof"

import type { CommandStep } from "@/lib/content-types"
import { httpsOriginBase } from "@/lib/publish/url"
import {
  independentFingerprintNote,
  signedFileSteps,
  signedTextName,
} from "@/lib/canary/verify-commands"

const slugPattern = /^[a-z0-9-]+$/

export const manifestVerifyNote = independentFingerprintNote("manifest")

export function manifestVerifySteps(
  origin: string,
  fingerprint: string
): ReadonlyArray<CommandStep> {
  return signedFileSteps(
    httpsOriginBase(origin, fingerprint),
    fingerprint,
    "posts.asc",
    "post content manifest",
    "Print the fingerprint and compare it with a source that is not this site."
  )
}

export function manifestVerifyCommands(
  origin: string,
  fingerprint: string
): ReadonlyArray<string> {
  return manifestVerifySteps(origin, fingerprint).map((step) => step.command)
}

export function articleTextVerifySteps(
  origin: string,
  fingerprint: string,
  slug: string
): ReadonlyArray<CommandStep> {
  const base = httpsOriginBase(origin, fingerprint)
  if (!slugPattern.test(slug)) {
    throw new Error(`Invalid slug: ${slug}`)
  }

  const manifest = signedTextName("posts.asc")
  return [
    {
      command: `curl -fsS -O ${base}/posts/${slug}.txt`,
      comment: `Fetch "${slug}"'s published article text into the directory that holds ${manifest}.`,
    },
    {
      command: `grep -E '^[0-9a-f]{64}  ${slug}$' ${manifest} | sed 's/$/.txt/' | shasum -a 256 -c`,
      comment: `Check the text against the digest the signed manifest gives "${slug}". The line must end in OK. If ${manifest} is missing because the manifest did not verify, or has no line for "${slug}", shasum finds no checksum lines and fails.`,
    },
  ]
}

export function articleProofVerifySteps(
  post: BlogPost,
  policy: TrustPolicy,
  fingerprint: string
): readonly CommandStep[] {
  const base = httpsOriginBase(policy.origin, fingerprint)
  const path = articleProofHref(post)
  const url = articleProofUrl(post)
  const artifact = hiddenProofArtifact(policy, post)
  const signers = postQuantumSigners({ ...policy, artifacts: [artifact] }, path)
  return [
    ...signedFileSteps(
      base,
      fingerprint,
      "proof.asc",
      "article proof",
      "Compare the fingerprint with an independent source.",
      path.slice(1)
    ),
    ...postQuantumVerifySteps(base, fingerprint, path, signers),
    {
      command: `curl -fsS -O ${base}${postTextHref(post)}`,
      comment: "Fetch the normalized article text.",
    },
    {
      command: `grep -Fx 'article: ${url}' proof.asc.signed.txt && sed -nE 's/^sha256: ([0-9a-f]{64})$/\\1  ${post.slug}.txt/p' proof.asc.signed.txt | shasum -a 256 -c`,
      comment:
        "Check the signed URL and text digest. The checksum must end in OK. Compare the downloaded text with the article you see.",
    },
  ]
}
