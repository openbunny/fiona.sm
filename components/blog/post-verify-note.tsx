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
    <aside className="flex flex-col gap-2 border border-line bg-paper-inset px-5 py-4 font-mono text-[0.9375rem] leading-[1.6] text-ink-mid">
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
