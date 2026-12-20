import {
  archiveHref,
  type BlogPost,
  postModifiedOn,
  postTextHref,
} from "@/lib/blog/posts"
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
  url: absoluteUrl("/cv"),
  email: `mailto:${canary.email}`,
  sameAs: personSameAs,
} as const

const author = {
  "@type": person["@type"],
  "@id": person["@id"],
  name: person.name,
  url: person.url,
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
        name: site.name,
        alternateName: [new URL(site.url).host],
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
  sha256,
}: {
  readonly post: BlogPost
  readonly imageUrl?: string | undefined
  readonly sha256?: string | undefined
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
    ...(sha256 === undefined
      ? {}
      : { archivedAt: absoluteUrl(archiveHref({ slug: post.slug, sha256 })) }),
    encoding: {
      "@type": "MediaObject",
      encodingFormat: "text/plain",
      contentUrl: absoluteUrl(postTextHref(post)),
      ...(sha256 === undefined ? {} : { sha256 }),
    },
  }
}

type Crumb = {
  readonly label: string
  readonly href: string | null
}

const ROOT_LABEL = "fiona.sm"

function crumbsFor(route: string): readonly Crumb[] {
  const parts = route.split("/").filter((part) => part.length > 0)
  if (parts.length === 0) {
    return []
  }
  const crumbs: Crumb[] = [{ label: ROOT_LABEL, href: "/" }]
  let builtHref = ""
  for (const [index, part] of parts.entries()) {
    builtHref += `/${part}`
    crumbs.push({
      label: part,
      href: index === parts.length - 1 ? null : builtHref,
    })
  }
  return crumbs
}

export function breadcrumbJsonLd(route: string): JsonLdNode | null {
  const crumbs = crumbsFor(route)
  if (crumbs.length < 2) {
    return null
  }

  return {
    "@context": context,
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.label,
      ...(crumb.href === null ? {} : { item: absoluteUrl(crumb.href) }),
    })),
  }
}
