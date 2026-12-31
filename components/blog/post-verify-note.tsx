import { StepList } from "@/components/step-list"
import { type BlogPost, postTextHref } from "@/lib/blog/posts"
import { canary } from "@/lib/canary/canary"
import { articleProofHref } from "@/lib/manifest/article-proof"
import { articleProofVerifySteps } from "@/lib/manifest/verify-commands"
import { loadAnchor } from "@/lib/pqc/anchor"
import { localSite } from "@/lib/pqc/site"

import Link from "next/link"
import type { ReactElement } from "react"

import {
  manifestEntryForSlug,
  readManifestLookup,
} from "@/lib/manifest/manifest-lookup"

export function PostVerifyNote({
  slug,
}: {
  readonly slug: string
}): ReactElement {
  const entry = manifestEntryForSlug(slug, readManifestLookup())

  return (
    <aside className="flex flex-col gap-2 border border-line px-5 py-4 font-mono text-[0.9375rem] leading-[1.6] text-ink-mid">
      {entry === undefined ? (
        <p>
          Not in the manifest.{" "}
          <Link href="/blog/verify-posts" className="link">
            /blog/verify-posts
          </Link>
        </p>
      ) : (
        <>
          <p className="label">SHA-256</p>
          <p className="text-ink-deep">{entry.sha256}</p>
          <p>
            <Link href="/blog/verify-posts" className="link">
              /blog/verify-posts
            </Link>{" "}
            ·{" "}
            <Link href="/posts.asc" className="link">
              /posts.asc
            </Link>
          </p>
        </>
      )}
    </aside>
  )
}

export async function ArticleProofNote({
  post,
}: {
  readonly post: BlogPost
}): Promise<ReactElement | null> {
  const href = articleProofHref(post)
  if ((await localSite("public").read(href)) === undefined) return null
  const { policy } = loadAnchor()
  return (
    <aside className="flex flex-col gap-2 border border-line px-5 py-4 text-[0.9375rem] leading-[1.6] text-ink-mid">
      <p>
        <Link href={href} className="link">
          Signed article proof
        </Link>
        {" · "}
        <Link href={postTextHref(post)} className="link">
          Plain text
        </Link>
      </p>
      <details className="flex flex-col gap-2">
        <summary className="label cursor-pointer">Verify this article</summary>
        <StepList
          prefix="Proof"
          start={1}
          steps={articleProofVerifySteps(post, policy, canary.fingerprint)}
        />
      </details>
    </aside>
  )
}
