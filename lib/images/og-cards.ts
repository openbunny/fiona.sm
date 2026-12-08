import { requirePostBySlug } from "@/lib/blog/posts"
import { canary } from "@/lib/canary/canary"
import { formatLongDate } from "@/lib/iso-date"
import { ogArtFiles } from "@/lib/images/og-art"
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

const postTitle = (slug: string): string => requirePostBySlug(slug).title

export const ogCards = {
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
  "worms-wmd": {
    artwork: ogArtFiles.wormsWmd,
    title: postTitle("worms-wmd"),
    alt: `a red and white pixel-art rocket with a blue exhaust flame, captioned "${postTitle("worms-wmd")}".`,
  },
  "openbunny-bulk-release": {
    artwork: ogArtFiles.openbunnyBulkRelease,
    title: postTitle("openbunny-bulk-release"),
    alt: `a puppy swimming happily, captioned "${postTitle("openbunny-bulk-release")}".`,
  },
  "homebrew-tap": {
    artwork: ogArtFiles.homebrewTap,
    title: postTitle("homebrew-tap"),
    alt: `a pixel-art cat, captioned "${postTitle("homebrew-tap")}".`,
  },
  "tickerbox-cli": {
    artwork: ogArtFiles.tickerboxCli,
    title: postTitle("tickerbox-cli"),
    alt: `a brown lop-eared rabbit lying flat, captioned "${postTitle("tickerbox-cli")}".`,
  },
  "post-quantum-migration": {
    artwork: ogArtFiles.postQuantumMigration,
    title: postTitle("post-quantum-migration"),
    alt: `a pixel-art teal handheld game console with a smiling face on its screen, waving, captioned "${postTitle("post-quantum-migration")}".`,
  },
  "what-a-key-transition-preserves": {
    artwork: ogArtFiles.transition,
    title: postTitle("what-a-key-transition-preserves"),
    alt: `a black and white halftone close-up of an eye, captioned "${postTitle("what-a-key-transition-preserves")}".`,
  },
  "beyond-post-quantum-signatures": {
    artwork: ogArtFiles.beyondPostQuantumSignatures,
    title: postTitle("beyond-post-quantum-signatures"),
    alt: `a pixel-art house on stilts over still water at dusk, a huge orange sun setting behind it, captioned "${postTitle("beyond-post-quantum-signatures")}".`,
  },
  "post-quantum-ssh": {
    artwork: ogArtFiles.postQuantumSsh,
    title: postTitle("post-quantum-ssh"),
    alt: `a pixel-art detective in a hat and tie shining a torch, captioned "${postTitle("post-quantum-ssh")}".`,
  },
} as const satisfies Record<string, OgCardSpec>

export type OgCardKey = keyof typeof ogCards

export function isOgCardKey(key: string): key is OgCardKey {
  return Object.hasOwn(ogCards, key)
}

const rendered = new Map<OgCardKey, Promise<Uint8Array>>()

export function renderOgCard(key: OgCardKey): Promise<Uint8Array> {
  const cached = rendered.get(key)
  if (cached !== undefined) return cached
  const bytes = ogCard(ogCards[key]).then(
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
      alt: ogCards[key].alt,
      size: ogSize,
      contentType: ogContentType,
    },
  ]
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
