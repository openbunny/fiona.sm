import {
  BEYOND_POST_QUANTUM_SIGNATURES_PLATE,
  HOMEBREW_TAP_PLATE,
  OPENBUNNY_BULK_RELEASE_PLATE,
  type PlateAsset,
  POST_QUANTUM_MIGRATION_PLATE,
  POST_QUANTUM_SSH_PLATE,
  TICKERBOX_CLI_PLATE,
  TRANSITION_PLATE,
  WORMS_WMD_PLATE,
} from "../images/plates"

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
  readonly href: string
  readonly artwork?: PlateAsset
  readonly relations?: readonly ArticleRelation[]
}

const published = [
  {
    slug: "beyond-post-quantum-signatures",
    title: "beyond post-quantum signatures",
    description:
      "what the december 2026 cryptography statements do and do not establish, a first measurement of this site's tls key exchange, what dual verification covers, and why a valid signature is not a current one.",
    date: "2026-12-08",
    href: "/blog/beyond-post-quantum-signatures",
    artwork: BEYOND_POST_QUANTUM_SIGNATURES_PLATE,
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
    title: "post-quantum ssh, and three corrections",
    description:
      "which ssh controls openssh 10.6 makes post-quantum, what github's key exchange leaves classical, why this site's openpgp signing policy stays as it is, and three corrections to the migration post.",
    date: "2026-12-06",
    href: "/blog/post-quantum-ssh",
    artwork: POST_QUANTUM_SSH_PLATE,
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
    title: "what a key transition preserves",
    description:
      "which bytes a successor key must authenticate, what a spare can recover, and why the mail key and the browser certificate need separate decisions.",
    date: "2026-12-05",
    href: "/blog/what-a-key-transition-preserves",
    artwork: TRANSITION_PLATE,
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
    title: "moving fiona.sm toward post-quantum security",
    description:
      "how fiona.sm's canary, post manifest and security.txt gained ml-dsa-87+ed448 and slh-dsa-shake-256s signatures under an rfc 9980 trust policy, checked by two independent openpgp implementations.",
    date: "2026-12-05",
    href: "/blog/post-quantum-migration",
    artwork: POST_QUANTUM_MIGRATION_PLATE,
  },
  {
    slug: "worms-wmd",
    title: "playing worms on my macbook",
    description:
      "getting worms wmd past a black screen on macos 26 and later with a cli tool.",
    date: "2026-10-06",
    href: "/blog/worms-wmd",
    artwork: WORMS_WMD_PLATE,
  },
  {
    slug: "openbunny-bulk-release",
    title: "safari extensions, component libraries and this site's source",
    description:
      "seven repositories published under the openbunny organisation.",
    date: "2026-10-02",
    href: "/blog/openbunny-bulk-release",
    artwork: OPENBUNNY_BULK_RELEASE_PLATE,
  },
  {
    slug: "homebrew-tap",
    title: "custom homebrew tap",
    description: "a curated homebrew tap for tools the default taps omit.",
    date: "2026-10-02",
    href: "/blog/homebrew-tap",
    artwork: HOMEBREW_TAP_PLATE,
  },
  {
    slug: "tickerbox-cli",
    title: "tickerbox-cli",
    description:
      "a go cli for linux and macos that drives a tickerbox display from the terminal, installed with homebrew.",
    date: "2026-10-01",
    href: "/blog/tickerbox-cli",
    artwork: TICKERBOX_CLI_PLATE,
  },
] as const satisfies readonly BlogPost[]

export type PostSlug = (typeof published)[number]["slug"]

export type PublishedPost = BlogPost & { readonly slug: PostSlug }

export const posts: readonly PublishedPost[] = published

export function postsLatestFirst(
  source: readonly BlogPost[] = posts
): readonly BlogPost[] {
  return [...source].sort((a, b) => b.date.localeCompare(a.date))
}

export type BannerPost = {
  readonly label: "latest post" | "second latest post"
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
    return { label: "latest post", post: latest }
  }
  return secondLatest === undefined
    ? undefined
    : { label: "second latest post", post: secondLatest }
}

export function postModifiedOn(post: BlogPost): string {
  return post.updated ?? post.date
}

export function postTextHref(post: BlogPost): string {
  return `/posts/${post.slug}.txt`
}

export function requirePostBySlug(slug: string): BlogPost {
  const found = postBySlug(slug)
  if (found === undefined) {
    throw new Error(
      `lib/blog/posts.ts publishes no post with the slug "${slug}", so a route that names it has no date, artwork or citation to render. Add it to posts, or delete that route.`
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

export const blogDescription =
  "fiona's notes on platform engineering, openpgp, post-quantum signatures and macos tooling, latest first."

export const BLOG_POSTS_PER_PAGE = 15

export function blogPageCount(source: readonly BlogPost[] = posts): number {
  return Math.max(1, Math.ceil(source.length / BLOG_POSTS_PER_PAGE))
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
