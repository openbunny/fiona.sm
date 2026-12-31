export const articleRelationRoles = ["follows", "supersedes", "cites"] as const

export type ArticleRelationRole = (typeof articleRelationRoles)[number]

export type ArticleRelation = {
  readonly role: ArticleRelationRole
  readonly slug: string
  readonly sha256: string
}

export type BlogPost = {
  readonly slug: string
  readonly title: string
  readonly description: string
  readonly date: string
  readonly updated?: string
  readonly hidden?: boolean
  readonly href: string
  readonly relations?: readonly ArticleRelation[]
}

const published = [
  {
    slug: "fund-2",
    title: "FUND 2 and the return on margin",
    description:
      "How FUND 2 plans a split across venues, manages each margin account and measures the return on capital in pair simulations.",
    date: "2026-12-30",
    href: "/blog/fund-2",
    hidden: true,
  },
  {
    slug: "coding-agent-harness",
    title: "A distributed harness for coding agents on n machines",
    description:
      "How gates, cached verdicts, scheduling, model routing and forecasts orchestrate coding agents as a distributed system, with measurements.",
    date: "2026-12-28",
    updated: "2026-12-30",
    href: "/blog/coding-agent-harness",
  },
  {
    slug: "beyond-post-quantum-signatures",
    title: "Beyond post-quantum signatures",
    description:
      "What the December 2026 cryptography statements do and do not establish, a first measurement of this site's TLS key exchange, what dual verification covers, and why a valid signature is not a current one.",
    date: "2026-12-08",
    href: "/blog/beyond-post-quantum-signatures",
    relations: [
      {
        role: "follows",
        slug: "post-quantum-ssh",
        sha256:
          "531984fa9bb7972a8197926b5e8e7e6fe4e8c60d502018a82f1118d55638ef67",
      },
      {
        role: "cites",
        slug: "post-quantum-migration",
        sha256:
          "ce4839cb66961da1c0f4756340b40500ea2d27e9d04359fc06557923d4535cda",
      },
      {
        role: "cites",
        slug: "what-a-key-transition-preserves",
        sha256:
          "adf6f53b31dca26212827625096c6f461fe6ee46a6a2136210c2a4796294d707",
      },
    ],
  },
  {
    slug: "post-quantum-ssh",
    title: "Post-quantum SSH, and three corrections",
    description:
      "Which SSH controls OpenSSH 10.6 makes post-quantum, what GitHub's key exchange leaves classical, why this site's OpenPGP signing policy stays as it is, and three corrections to the migration post.",
    date: "2026-12-06",
    href: "/blog/post-quantum-ssh",
    relations: [
      {
        role: "follows",
        slug: "what-a-key-transition-preserves",
        sha256:
          "adf6f53b31dca26212827625096c6f461fe6ee46a6a2136210c2a4796294d707",
      },
      {
        role: "cites",
        slug: "post-quantum-migration",
        sha256:
          "ce4839cb66961da1c0f4756340b40500ea2d27e9d04359fc06557923d4535cda",
      },
    ],
  },
  {
    slug: "what-a-key-transition-preserves",
    title: "What a key transition preserves",
    description:
      "Which bytes a successor key must authenticate, what a spare can recover, and why the mail key and the browser certificate need separate decisions.",
    date: "2026-12-05",
    href: "/blog/what-a-key-transition-preserves",
    relations: [
      {
        role: "follows",
        slug: "post-quantum-migration",
        sha256:
          "ce4839cb66961da1c0f4756340b40500ea2d27e9d04359fc06557923d4535cda",
      },
    ],
  },
  {
    slug: "post-quantum-migration",
    title: "Moving fiona.sm toward post-quantum security",
    description:
      "How fiona.sm's canary, post manifest and security.txt gained ML-DSA-87+Ed448 and SLH-DSA-SHAKE-256s signatures under an RFC 9980 trust policy, checked by two independent OpenPGP implementations.",
    date: "2026-12-05",
    href: "/blog/post-quantum-migration",
  },
  {
    slug: "worms-wmd",
    title: "Playing Worms on my MacBook",
    description:
      "Getting Worms W.M.D past a black screen on macOS 26 and later with a CLI tool.",
    date: "2026-10-06",
    href: "/blog/worms-wmd",
  },
  {
    slug: "openbunny-bulk-release",
    title: "Safari extensions, component libraries and this site's source",
    description:
      "Seven repositories published under the openbunny organization.",
    date: "2026-10-02",
    href: "/blog/openbunny-bulk-release",
  },
  {
    slug: "homebrew-tap",
    title: "Custom Homebrew tap",
    description: "A curated Homebrew tap for tools the default taps omit.",
    date: "2026-10-02",
    href: "/blog/homebrew-tap",
  },
  {
    slug: "tickerbox-cli",
    title: "tickerbox-cli",
    description:
      "A Go CLI for Linux and macOS that drives a tickerbox display from the terminal, installed with Homebrew.",
    date: "2026-10-01",
    href: "/blog/tickerbox-cli",
  },
] as const satisfies readonly BlogPost[]

export type PostSlug = (typeof published)[number]["slug"]

export type PublishedPost = BlogPost & { readonly slug: PostSlug }

export const posts: readonly PublishedPost[] = published

export function postsLatestFirst(
  source: readonly BlogPost[] = posts
): readonly BlogPost[] {
  return source
    .filter((post) => !post.hidden)
    .toSorted((a, b) => b.date.localeCompare(a.date))
}

export type BannerPost = {
  readonly label: "Latest post" | "Second latest post"
  readonly post: BlogPost
}

export function bannerPostFor(
  route: string,
  source: readonly BlogPost[] = posts
): BannerPost | undefined {
  const [latest, secondLatest] = postsLatestFirst(source)
  if (latest === undefined) {
    return undefined
  }
  if (latest.href !== route) {
    return { label: "Latest post", post: latest }
  }
  return secondLatest === undefined
    ? undefined
    : { label: "Second latest post", post: secondLatest }
}

export function postModifiedOn(post: BlogPost): string {
  return post.updated ?? post.date
}

export function postTextHref(post: BlogPost): string {
  return `/posts/${post.slug}.txt`
}

export function archiveHref(
  relation: Pick<ArticleRelation, "slug" | "sha256">
): string {
  return `/posts/${relation.slug}/${relation.sha256}.txt`
}

export function requirePostBySlug(slug: string): BlogPost {
  const found = postBySlug(slug)
  if (found === undefined) {
    throw new Error(
      `lib/blog/posts.ts publishes no post with the slug "${slug}", so a route that names it has no date or citation to render. Add it to posts, or delete that route.`
    )
  }

  return found
}

export function postBySlug(
  slug: string,
  source: readonly BlogPost[] = posts
): BlogPost | undefined {
  return source.find((post) => post.slug === slug)
}

export function relationTarget(
  post: BlogPost,
  relation: ArticleRelation,
  source: readonly BlogPost[] = posts
): BlogPost {
  const target = postBySlug(relation.slug, source)
  if (target === undefined) {
    throw new Error(
      `post "${post.slug}" ${relation.role} "${relation.slug}", which lib/blog/posts.ts does not publish.`
    )
  }
  return target
}

export const blogDescription =
  "Fiona's notes on coding agents, security, OpenPGP, post-quantum signatures, platform engineering and macOS tooling, latest first."

export const BLOG_POSTS_PER_PAGE = 15

export function blogPageCount(source: readonly BlogPost[] = posts): number {
  return Math.max(
    1,
    Math.ceil(
      source.filter((post) => !post.hidden).length / BLOG_POSTS_PER_PAGE
    )
  )
}

export function blogPageHref(page: number): string {
  return page === 1 ? "/blog" : `/blog/page/${page}`
}

export function blogPostsForPage(
  page: number,
  source: readonly BlogPost[] = posts
): readonly BlogPost[] | null {
  const pageCount = blogPageCount(source)
  if (!Number.isInteger(page) || page < 1 || page > pageCount) {
    return null
  }

  const start = (page - 1) * BLOG_POSTS_PER_PAGE
  return postsLatestFirst(source).slice(start, start + BLOG_POSTS_PER_PAGE)
}
