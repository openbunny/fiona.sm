import type { ReactElement, ReactNode } from "react"

import { PostTitle } from "@/components/blog/post-title"
import {
  ArticleSection,
  SectionNumbersProvider,
  type ArticleHeading,
} from "@/components/blog/article-section"

export { ArticleSection, type ArticleHeading }
import { Bibliography } from "@/components/blog/bibliography"
import { CiteMarkLink } from "@/components/blog/cite-mark"
import { CiteBlock } from "@/components/blog/cite-block"
import { PostRelations } from "@/components/blog/post-relations"
import {
  ArticleProofNote,
  PostVerifyNote,
} from "@/components/blog/post-verify-note"
import { JsonLd } from "@/components/json-ld"
import type { Reference } from "@/lib/content-types"
import { BandSection } from "@/components/band-section"
import { PageHead } from "@/components/page-head"
import { SiteFrame } from "@/components/site-frame"
import {
  createCitationCollector,
  type CollectedCitations,
} from "@/lib/blog/citation-collector"
import { assertArticleRelations } from "@/lib/blog/post-relations"
import {
  requirePostBySlug,
  type BlogPost,
  type PostSlug,
} from "@/lib/blog/posts"
import {
  assertCitedRelations,
  assertDistinctReferenceIds,
  selfCiteReferences,
} from "@/lib/blog/self-cite"
import { formatShortDate } from "@/lib/iso-date"
import { ogCardImage } from "@/lib/images/og-cards"
import {
  manifestEntryForSlug,
  readManifestLookup,
} from "@/lib/manifest/manifest-lookup"
import { manifestSignedAt } from "@/lib/manifest/manifest-signed-at"
import { blogPostingJsonLd } from "@/lib/site/structured-data"
import { paddedColumnClass, proseClass } from "@/components/prose"

export type CiteMark = (id: string, ...group: string[]) => ReactElement

function assertCitationGraph(
  post: BlogPost,
  items: readonly Reference[],
  cited: CollectedCitations
): void {
  const listed = items.map(({ id }) => id)
  const repeated = listed.filter((id, index) => listed.indexOf(id) !== index)
  if (repeated.length > 0) {
    throw new Error(
      `post "${post.slug}" lists reference id ${repeated.join(", ")} more than once. Give each reference one id.`
    )
  }
  const unknown = cited.order.filter((id) => !listed.includes(id))
  if (unknown.length > 0) {
    throw new Error(
      `post "${post.slug}" cites ${unknown.join(", ")}, which its references do not list. Add the reference or remove the citation.`
    )
  }
  const neverCited = listed.filter((id) => !cited.order.includes(id))
  if (neverCited.length > 0) {
    throw new Error(
      `post "${post.slug}" lists reference ${neverCited.join(", ")} but the article body never cites it. Cite it or delete it.`
    )
  }
}

export function Paragraph({
  children,
}: {
  readonly children: ReactNode
}): ReactElement {
  return <p className={proseClass}>{children}</p>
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
      <summary className="cursor-pointer py-1 text-[1rem] leading-[1.6] text-ink-deep italic">
        Derivation: {question}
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
    <nav aria-label="Contents" className="border-y border-line py-6">
      <p className="label">Contents</p>
      <ol className="mt-4 flex flex-col text-[1rem] leading-[1.6] md:block md:columns-2 md:gap-12">
        {headings.map((heading, index) => (
          <li key={heading.id} className="flex items-baseline gap-3">
            <span
              aria-hidden="true"
              className="w-5 shrink-0 text-right font-display text-[0.9375rem] text-ink-mid"
            >
              {index + 1}.
            </span>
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
  citationNumbering,
  body,
}: {
  readonly slug: PostSlug
  readonly references: readonly Reference[]
  readonly contents?: readonly ArticleHeading[]
  readonly citationNumbering?: readonly string[]
  readonly body: (cite: CiteMark) => ReactNode
}): Promise<ReactElement> {
  const post = requirePostBySlug(slug)
  assertArticleRelations()
  const selfCites = selfCiteReferences(post)
  const unlisted = new Set(
    selfCites.filter(({ url }) => url === undefined).map(({ id }) => id)
  )
  const anchorId = (id: string, number: number): string =>
    unlisted.has(id) ? `unlisted.${String(number)}` : id
  const collector = createCitationCollector(citationNumbering)
  const article = body((id, ...group) => (
    <CiteMarkLink
      marks={collector.cite([id, ...group]).map((mark) => ({
        ...mark,
        id: anchorId(mark.id, mark.number),
      }))}
    />
  ))
  const cited = collector.close()
  assertCitedRelations(post, cited.order)
  assertDistinctReferenceIds(post, selfCites, references)
  const items = [...selfCites, ...references]
  assertCitationGraph(post, items, cited)
  const imageUrl = (await ogCardImage(slug, post.href)).url
  const sha256 = post.hidden
    ? undefined
    : manifestEntryForSlug(slug, readManifestLookup())?.sha256

  const sectionNumbers = new Map(
    (contents ?? []).map((heading, index) => [heading.id, index + 1])
  )

  return (
    <SiteFrame route={post.href}>
      {post.hidden ? null : (
        <JsonLd data={blogPostingJsonLd({ post, imageUrl, sha256 })} />
      )}
      <PageHead
        eyebrow={<time dateTime={post.date}>{formatShortDate(post.date)}</time>}
        title={<PostTitle title={post.title} />}
        titleSize="article"
      />
      <div className={`${paddedColumnClass} flex flex-col gap-8 pb-[7vh]`}>
        {contents === undefined ? null : <ReadingGuide headings={contents} />}
        <SectionNumbersProvider numbers={sectionNumbers}>
          <article className="flex flex-col gap-5 md:[&_:is(p,li)]:text-[1.3125rem] md:[&_:is(p,li)]:leading-[1.6] md:[&_details_p]:text-[1.125rem]">
            {article}
          </article>
        </SectionNumbersProvider>
        <PostRelations post={post} />
        {post.hidden ? (
          <ArticleProofNote post={post} />
        ) : (
          <PostVerifyNote slug={slug} />
        )}
      </div>
      <BandSection id="references" heading="References">
        <Bibliography items={items} cited={cited} anchorId={anchorId} />
      </BandSection>
      <div className={`${paddedColumnClass} pb-[8vh]`}>
        <CiteBlock
          id="cite"
          citation={{
            post,
            sha256,
            manifestSignedOn: post.hidden
              ? undefined
              : (await manifestSignedAt()).slice(0, 10),
          }}
        />
      </div>
    </SiteFrame>
  )
}
