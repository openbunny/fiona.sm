import type { Metadata } from "next"
import Link from "next/link"
import type { ReactElement } from "react"

import { BandSection } from "@/components/band-section"
import { PostQuantumSection } from "@/app/blog/verify-posts/post-quantum-section"
import { CommandBlock } from "@/components/command-block"
import { PageTitle } from "@/components/page-title"
import { proseClass } from "@/components/prose"
import { SiteFrame } from "@/components/site-frame"
import { postsLatestFirst } from "@/lib/blog/posts"
import { canary } from "@/lib/canary/canary"
import { signedTextName } from "@/lib/canary/verify-commands"
import { formatLongDate } from "@/lib/iso-date"
import { readManifestLookup } from "@/lib/manifest/manifest-lookup"
import { manifestSignedAt } from "@/lib/manifest/manifest-signed-at"
import { manifestStatusText } from "@/lib/manifest/manifest-status-text"
import {
  articleTextVerifySteps,
  manifestVerifyNote,
  manifestVerifySteps,
} from "@/lib/manifest/verify-commands"
import { loadAnchor } from "@/lib/pqc/anchor"
import { postQuantumSigners } from "@/lib/pqc/artifact-signatures"
import { siteLastChangedAt } from "@/lib/site/commit-date"
import { routeMetadata } from "@/lib/site/metadata"

export const metadata: Metadata = routeMetadata({
  title: "Verify blog posts",
  description: "How to check a post against the signed manifest.",
  path: "/blog/verify-posts",
  alternateTypes: { "text/plain": "/posts.asc" },
})

const sections = [
  "attests",
  "verify-manifest",
  "verify-post-quantum",
  "verify-post",
] as const

function number(id: (typeof sections)[number]): string {
  return String(sections.indexOf(id) + 1)
}

export default async function VerifyPage(): Promise<ReactElement> {
  const lookup = readManifestLookup()
  const signedAt = await manifestSignedAt()
  const lastChangedAt = siteLastChangedAt()
  const examplePost = postsLatestFirst()[0]
  const { policy } = loadAnchor()
  const postQuantumNames = postQuantumSigners(policy, "/posts.asc").map(
    (signer) => signer.algorithm
  )
  if (examplePost === undefined) {
    throw new Error(
      "lib/blog/posts.ts publishes no posts, so /blog/verify-posts has no post to demonstrate the per-post check with."
    )
  }

  return (
    <SiteFrame route="/blog/verify-posts">
      <PageTitle title="Verify blog posts" lastChangedAt={lastChangedAt} />
      <BandSection
        id="attests"
        number={number("attests")}
        heading="What the manifest attests"
      >
        <p className={proseClass}>
          <Link href="/posts.asc" className="link">
            /posts.asc
          </Link>{" "}
          pairs the SHA-256 of each published post&apos;s normalised article
          text with its slug. Normalisation works on the markup, not on what a
          browser renders: scripts, styles, and screen-reader-only content are
          dropped, whitespace collapses to single spaces, and each block element
          — paragraph, heading, list item, and similar — ends its own line.
          Signed, it carries an OpenPGP clearsign wrapper made with the
          classical key{" "}
          <Link href="/canary" className="link">
            canary
          </Link>{" "}
          verifies
          {postQuantumNames.length > 0 ? (
            <>
              , and the trust policy adds detached{" "}
              {postQuantumNames.join(" and ")} signatures over the same bytes,
              which section {number("verify-post-quantum")} checks
            </>
          ) : null}
          .
        </p>
        <p className={proseClass}>{manifestStatusText(lookup)}</p>
        <p className={proseClass}>
          {"Manifest signed "}
          <time dateTime={signedAt}>
            {formatLongDate(signedAt.slice(0, 10))}
          </time>
          {"."}
        </p>
        <p className={proseClass}>
          It does not attest to source history — git log and commit signing
          already cover who wrote what.
        </p>
        <p className={proseClass}>
          A manifest signed before a post changed proves only what it said at
          signing, and none of this proves anything to a reader who skips the
          checks below.
        </p>
      </BandSection>
      <CommandBlock
        id="verify-manifest"
        number={number("verify-manifest")}
        title="Verify the manifest is fiona's"
        steps={manifestVerifySteps(canary.siteOrigin, canary.fingerprint)}
        note={manifestVerifyNote}
        copyAll
      />
      <PostQuantumSection
        id="verify-post-quantum"
        number={number("verify-post-quantum")}
        manifestStep={number("verify-manifest")}
        policy={policy}
        origin={canary.siteOrigin}
        classicalFingerprint={canary.fingerprint}
      />
      <CommandBlock
        id="verify-post"
        number={number("verify-post")}
        title="Verify a post's text"
        steps={articleTextVerifySteps(
          canary.siteOrigin,
          canary.fingerprint,
          examplePost.slug
        )}
        copyAll
        lead={
          <>
            <p className={proseClass}>
              Run these commands in the directory where step{" "}
              {number("verify-manifest")} saved{" "}
              <code>{signedTextName("posts.asc")}</code>, which it does only
              when the manifest verifies: the digest they check against comes
              from that signed text, not from <code>/posts.asc</code> as served.{" "}
              <code>/posts/{examplePost.slug}.txt</code> is the exact text the
              manifest hashed. Hashing the live page instead, with{" "}
              <code>curl &lt;post-url&gt; | shasum -a 256</code>, hashes
              different bytes — markup, scripts, styling, and anything outside{" "}
              <code>&lt;article&gt;</code> — so a mismatch there is not evidence
              of tampering.
            </p>
            <p className={proseClass}>
              The <code>.txt</code> file keeps the post&apos;s text as marked
              up, not as a browser renders it: scripts, styles, and
              screen-reader-only content dropped, whitespace collapsed, each
              block element — paragraph, heading, list item, and similar — on
              its own line. Read it against the post to confirm it is a faithful
              rendering of what the page says. A matching digest means the
              published <code>.txt</code> agrees with the signed manifest entry
              for this slug; it proves nothing beyond that, and nothing at all
              to a reader who skips step {number("verify-manifest")}.
            </p>
          </>
        }
      />
    </SiteFrame>
  )
}
