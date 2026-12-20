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
