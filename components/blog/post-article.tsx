import type { ReactElement, ReactNode } from "react"

import { CiteBlock } from "@/components/blog/cite-block"
import { PostPlate } from "@/components/blog/post-plate"
import { PostRelations } from "@/components/blog/post-relations"
import { PostVerifyNote } from "@/components/blog/post-verify-note"
import {
  PageShell,
  References,
  createCitationRegistry,
  type BackLinkLabel,
  type CitationRegistry,
  type Reference,
} from "@openbunny/react"
import { JsonLd } from "@/components/json-ld"
import { SiteBar } from "@/components/site-bar"
import { SiteFooter } from "@/components/site-footer"
import { assertArticleRelations } from "@/lib/blog/post-relations"
import { requirePostBySlug, type BlogPost } from "@/lib/blog/posts"
import {
  assertCitedRelations,
  assertDistinctReferenceIds,
  selfCiteReferences,
} from "@/lib/blog/self-cite"
import { formatLongDate } from "@/lib/iso-date"
import { isOgCardKey, ogCardImage } from "@/lib/images/og-cards"
import {
  manifestEntryForSlug,
  readManifestLookup,
} from "@/lib/manifest/manifest-lookup"
import { manifestSignedAt } from "@/lib/manifest/manifest-signed-at"
import { blogPostingJsonLd } from "@/lib/site/structured-data"

function CitedRelationCheck({
  post,
  registry,
}: {
  readonly post: BlogPost
  readonly registry: CitationRegistry
}): null {
  assertCitedRelations(post, registry.citedIds())
  return null
}

const backLinkLabel: BackLinkLabel = (number, occurrence, occurrences) =>
  occurrences > 1
    ? `back to citation ${String(number)}, occurrence ${String(occurrence)} of ${String(occurrences)}`
    : `back to citation ${String(number)}`

export function Paragraph({
  children,
}: {
  readonly children: ReactNode
}): ReactElement {
  return (
    <p className="font-display text-[0.92rem] leading-[1.7] text-pretty">
      {children}
    </p>
  )
}

export type ArticleHeading = {
  readonly id: string
  readonly title: string
}

export function ArticleSection({
  heading,
  children,
}: {
  readonly heading: ArticleHeading
  readonly children: ReactNode
}): ReactElement {
  return (
    <section aria-labelledby={heading.id} className="flex flex-col gap-5">
      <h2
        id={heading.id}
        className="mt-6 scroll-mt-6 font-display text-[1.05rem] leading-snug text-ink-deep"
      >
        {heading.title}
      </h2>
      {children}
    </section>
  )
}

export function Derivation({
  question,
  children,
}: {
  readonly question: string
  readonly children: ReactNode
}): ReactElement {
  return (
    <details className="border-l border-line pl-4">
      <summary className="cursor-pointer py-1 font-display text-[0.85rem] leading-[1.6] text-ink-deep">
        derivation: {question}
      </summary>
      <div className="mt-3 flex flex-col gap-5">{children}</div>
    </details>
  )
}

function ReadingGuide({
  headings,
}: {
  readonly headings: readonly ArticleHeading[]
}): ReactElement {
  return (
    <nav aria-label="contents" className="mt-8">
      <p className="font-sc text-[0.75rem] text-muted">contents</p>
      <ol className="mt-2 flex flex-col font-display text-[0.85rem] leading-[1.6]">
        {headings.map((heading) => (
          <li key={heading.id}>
            <a href={`#${heading.id}`} className="link inline-block py-0.5">
              {heading.title}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  )
}

export async function PostArticle({
  slug,
  references,
  contents,
  body,
}: {
  readonly slug: string
  readonly references: readonly Reference[]
  readonly contents?: readonly ArticleHeading[]
  readonly body: (citations: CitationRegistry) => ReactNode
}): Promise<ReactElement> {
  const post = requirePostBySlug(slug)
  assertArticleRelations()
  const citations = createCitationRegistry()
  const article = body(citations)
  const selfCites = selfCiteReferences(post)
  assertDistinctReferenceIds(post, selfCites, references)
  const imageUrl = isOgCardKey(slug)
    ? (await ogCardImage(slug, post.href)).url
    : undefined
  const sha256 = manifestEntryForSlug(slug, readManifestLookup())?.sha256

  return (
    <PageShell>
      <JsonLd data={blogPostingJsonLd({ post, imageUrl, sha256 })} />
      <SiteBar route={post.href} />
      <main id="main" className="mt-8">
        <div>
          <h1 className="font-display text-[1.4rem] leading-none">
            {post.title}
          </h1>
          <time
            dateTime={post.date}
            className="mt-3 block font-mono text-[0.75rem] text-muted"
          >
            {formatLongDate(post.date)}
          </time>
        </div>
        {post.artwork === undefined ? null : <PostPlate slug={slug} />}
        {contents === undefined ? null : <ReadingGuide headings={contents} />}
        <article className="mt-8 flex flex-col gap-5">{article}</article>
        <CitedRelationCheck post={post} registry={citations} />
        <PostRelations post={post} />
        <PostVerifyNote slug={slug} />
        <h2
          id="references"
          className="mt-14 border-t border-line pt-6 font-display text-[1.05rem] leading-none"
        >
          references
        </h2>
        <References
          items={[...selfCites, ...references]}
          registry={citations}
          sourceLabel="source"
          backLinkLabel={backLinkLabel}
        />
        <CiteBlock
          id="cite"
          citation={{
            post,
            sha256,
            manifestSignedOn: (await manifestSignedAt()).slice(0, 10),
          }}
        />
      </main>
      <SiteFooter />
    </PageShell>
  )
}
