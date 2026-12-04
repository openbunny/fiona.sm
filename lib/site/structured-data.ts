import { type BlogPost, postModifiedOn, postTextHref } from "@/lib/blog/posts"
import { canary } from "@/lib/canary/canary"
import { isoDateMidnightUtc } from "@/lib/iso-date"
import { absoluteUrl, site } from "@/lib/site/site"

export type JsonLdNode = Readonly<Record<string, unknown>>

const context = "https://schema.org"

export const personId = `${absoluteUrl("/")}#person`
const websiteId = `${absoluteUrl("/")}#website`
const blogId = `${absoluteUrl("/blog")}#blog`

export const personSameAs: readonly string[] = [
  "https://www.linkedin.com/in/fionapesch/",
]

const person = {
  "@type": "Person",
  "@id": personId,
  name: site.name,
  url: absoluteUrl("/"),
  email: `mailto:${canary.email}`,
  sameAs: personSameAs,
} as const

const author = {
  "@type": "Person",
  "@id": personId,
  name: site.name,
  url: absoluteUrl("/cv"),
} as const

const blogReference = {
  "@type": "Blog",
  "@id": blogId,
  url: absoluteUrl("/blog"),
} as const

export function serializeJsonLd(data: JsonLdNode): string {
  return JSON.stringify(data).replaceAll("<", "\\u003c")
}

export function homeJsonLd(): JsonLdNode {
  return {
    "@context": context,
    "@graph": [
      {
        "@type": "WebSite",
        "@id": websiteId,
        url: absoluteUrl("/"),
        name: site.homeTitle,
        description: site.description,
        inLanguage: site.language,
        publisher: { "@id": personId },
      },
      person,
    ],
  }
}

export function profilePageJsonLd({
  name,
  description,
  jobTitle,
  knowsAbout,
}: {
  readonly name: string
  readonly description: string
  readonly jobTitle: string
  readonly knowsAbout: readonly string[]
}): JsonLdNode {
  return {
    "@context": context,
    "@type": "ProfilePage",
    "@id": absoluteUrl("/cv"),
    url: absoluteUrl("/cv"),
    name,
    description,
    inLanguage: site.language,
    isPartOf: { "@id": websiteId },
    mainEntity: { ...person, jobTitle, knowsAbout },
  }
}

export function blogJsonLd({
  description,
  posts,
}: {
  readonly description: string
  readonly posts: readonly BlogPost[]
}): JsonLdNode {
  return {
    "@context": context,
    ...blogReference,
    name: `${site.possessive} blog`,
    description,
    inLanguage: site.language,
    author,
    blogPost: posts.map((post) => ({
      "@type": "BlogPosting",
      headline: post.title,
      url: absoluteUrl(post.href),
      datePublished: isoDateMidnightUtc(post.date),
    })),
  }
}

export function blogPostingJsonLd({
  post,
  imageUrl,
}: {
  readonly post: BlogPost
  readonly imageUrl?: string | undefined
}): JsonLdNode {
  const url = absoluteUrl(post.href)

  return {
    "@context": context,
    "@type": "BlogPosting",
    headline: post.title,
    description: post.description,
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    datePublished: isoDateMidnightUtc(post.date),
    dateModified: isoDateMidnightUtc(postModifiedOn(post)),
    author,
    ...(imageUrl === undefined ? {} : { image: imageUrl }),
    inLanguage: site.language,
    isPartOf: blogReference,
    encoding: {
      "@type": "MediaObject",
      encodingFormat: "text/plain",
      contentUrl: absoluteUrl(postTextHref(post)),
    },
  }
}
