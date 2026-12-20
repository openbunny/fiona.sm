import { type PostSlug, posts } from "@/lib/blog/posts"
import { canary } from "@/lib/canary/canary"
import { cv } from "@/lib/cv/cv-content"
import { formatShortDate } from "@/lib/iso-date"
import { ogCard, ogContentType, ogSize } from "@/lib/images/og-card"
import { contentHash } from "@/lib/images/content-name"
import { absoluteUrl, site } from "@/lib/site/site"

type OgCardSpec = {
  readonly title: string
  readonly note?: string
  readonly alt: string
}

const canaryNote = `Signed ${formatShortDate(canary.signedOn)} · renew by ${formatShortDate(canary.renewBy)}`

const cvTitle = `${cv.headline} CV`

const mark = `${site.possessive} mark, a line-drawn sun over waves`

function titled(title: string): OgCardSpec {
  return { title, alt: `${mark}, above the title "${title}".` }
}

const pageCards = {
  home: titled(site.homeTitle),
  blog: titled("Blog"),
  cv: titled(cvTitle),
  privacy: titled("Privacy"),
  "verify-posts": titled("Verify blog posts"),
  canary: {
    title: "Key canary",
    note: canaryNote,
    alt: `${mark}, above the title "Key canary" and the line "${canaryNote}".`,
  },
} as const satisfies Record<string, OgCardSpec>

export const ogCards: typeof pageCards & Readonly<Record<string, OgCardSpec>> =
  {
    ...pageCards,
    ...Object.fromEntries(posts.map((post) => [post.slug, titled(post.title)])),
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
  const id = contentHash(await renderOgCard(key))
  const prefix = routePath === "/" ? "" : routePath
  return {
    url: absoluteUrl(`${prefix}/opengraph-image/${id}`),
    alt: cardSpec(key).alt,
    ...ogSize,
    type: ogContentType,
  }
}
