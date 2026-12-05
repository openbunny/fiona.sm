import type { CommandStep } from "@openbunny/react"
import {
  httpsOriginBase,
  independentFingerprintNote,
  signedFileSteps,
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
    "print the fingerprint and compare it with the key fingerprint line the manifest itself prints, and with a source that is not this site."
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

  return [
    {
      command: `curl -fsS ${base}/posts/${slug}.txt | shasum -a 256`,
      comment: `fetch "${slug}"'s published article text and hash it; compare the digest with its line in /posts.asc.`,
    },
  ]
}
