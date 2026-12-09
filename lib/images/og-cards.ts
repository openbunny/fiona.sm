import { type PostSlug, type PublishedPost, posts } from "@/lib/blog/posts"
import { canary } from "@/lib/canary/canary"
import { formatLongDate } from "@/lib/iso-date"
import { ogArtFiles, publicFile } from "@/lib/images/og-art"
import { ogCard, ogContentType, ogSize } from "@/lib/images/og-card"
import { contentHash } from "@/lib/images/content-name"
import { absoluteUrl, site } from "@/lib/site/site"

type OgCardSpec = {
  readonly artwork: string
  readonly title: string
  readonly note?: string
  readonly alt: string
}

const canaryNote = `signed ${formatLongDate(canary.signedOn)} · renew by ${formatLongDate(canary.renewBy)}`

const pageCards = {
  home: {
    artwork: ogArtFiles.home,
    title: site.homeTitle,
    alt: 'a white rabbit with its ears flopped over its eyes, captioned "fiona\'s website".',
  },
  blog: {
    artwork: ogArtFiles.blog,
    title: "blog",
    alt: 'a white cat dozing under a pink heart, captioned "blog".',
  },
  cv: {
    artwork: ogArtFiles.home,
    title: "principal software engineer cv",
    alt: 'a white rabbit with its ears flopped over its eyes, captioned "principal software engineer cv".',
  },
  privacy: {
    artwork: ogArtFiles.privacy,
    title: "privacy",
    alt: 'a white rabbit lying flat with its eyes closed, captioned "privacy".',
  },
  "verify-posts": {
    artwork: ogArtFiles.verifyPosts,
    title: "verify blog posts",
    alt: 'a line-drawn rabbit with small wings, laughing with its eyes shut, captioned "verify blog posts".',
  },
  canary: {
    artwork: ogArtFiles.canary,
    title: "key canary",
    note: canaryNote,
    alt: `a white cat stretched out asleep, captioned "key canary", above the line "${canaryNote}".`,
  },
} as const satisfies Record<string, OgCardSpec>

const postPictures: Readonly<Record<PostSlug, string>> = {
  "worms-wmd": "a red and white pixel-art rocket with a blue exhaust flame",
  "openbunny-bulk-release": "a puppy swimming happily",
  "homebrew-tap": "a pixel-art cat",
  "tickerbox-cli": "a brown lop-eared rabbit lying flat",
  "post-quantum-migration":
    "a pixel-art teal handheld game console with a smiling face on its screen, waving",
  "what-a-key-transition-preserves":
    "a black and white halftone close-up of an eye",
  "beyond-post-quantum-signatures":
    "a pixel-art house on stilts over still water at dusk, a huge orange sun setting behind it",
  "post-quantum-ssh": "a pixel-art detective in a hat and tie shining a torch",
}

function postCard(post: PublishedPost): OgCardSpec {
  return {
    artwork:
      post.artwork === undefined
        ? ogArtFiles.blog
        : publicFile(post.artwork.staticSrc),
    title: post.title,
    alt: `${postPictures[post.slug]}, captioned "${post.title}".`,
  }
}

export const ogCards: typeof pageCards & Readonly<Record<string, OgCardSpec>> =
  {
    ...pageCards,
    ...Object.fromEntries(posts.map((post) => [post.slug, postCard(post)])),
  }

export type OgCardKey = keyof typeof pageCards | PostSlug

export function isOgCardKey(key: string): key is OgCardKey {
  return Object.hasOwn(ogCards, key)
}

function cardSpec(key: OgCardKey): OgCardSpec {
  const spec = ogCards[key]
  if (spec === undefined) {
    throw new Error(
      `lib/images/og-cards.ts declares no "${key}" card. Name a page card or a published post's slug.`
    )
  }
  return spec
}

const rendered = new Map<OgCardKey, Promise<Uint8Array>>()

export function renderOgCard(key: OgCardKey): Promise<Uint8Array> {
  const cached = rendered.get(key)
  if (cached !== undefined) return cached
  const bytes = ogCard(cardSpec(key)).then(
    async (response) => new Uint8Array(await response.arrayBuffer())
  )
  rendered.set(key, bytes)
  return bytes
}

export async function ogCardImageMetadata(key: OgCardKey): Promise<
  {
    readonly id: string
    readonly alt: string
    readonly size: typeof ogSize
    readonly contentType: typeof ogContentType
  }[]
> {
  const bytes = await renderOgCard(key)
  return [
    {
      id: contentHash(bytes),
      alt: cardSpec(key).alt,
      size: ogSize,
      contentType: ogContentType,
    },
  ]
}

export function ogCardRoute(key: OgCardKey): {
  readonly generateImageMetadata: () => ReturnType<typeof ogCardImageMetadata>
  readonly image: () => Promise<Response>
} {
  return {
    generateImageMetadata: () => ogCardImageMetadata(key),
    image: () => ogCardResponse(key),
  }
}

export async function ogCardResponse(key: OgCardKey): Promise<Response> {
  const bytes = await renderOgCard(key)
  return new Response(bytes.slice().buffer, {
    headers: { "Content-Type": ogContentType },
  })
}

export async function ogCardImage(
  key: OgCardKey,
  routePath: string
): Promise<{
  readonly url: string
  readonly alt: string
  readonly width: number
  readonly height: number
  readonly type: typeof ogContentType
}> {
  const [card] = await ogCardImageMetadata(key)
  if (card === undefined) {
    throw new Error(`lib/images/og-cards.ts rendered no "${key}" card.`)
  }
  const prefix = routePath === "/" ? "" : routePath
  return {
    url: absoluteUrl(`${prefix}/opengraph-image/${card.id}`),
    alt: card.alt,
    width: card.size.width,
    height: card.size.height,
    type: card.contentType,
  }
}
