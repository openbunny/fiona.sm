import { existsSync } from "node:fs"

import type { Metadata } from "next"

import { describe, expect, expectTypeOf, it } from "vitest"

import { posts } from "@/lib/blog/posts"
import { canary } from "@/lib/canary/canary"
import { formatLongDate } from "@/lib/iso-date"
import { contentHash } from "@/lib/images/content-name"
import {
  isOgCardKey,
  type OgCardKey,
  ogCardImageMetadata,
  ogCardResponse,
  ogCardImage,
  ogCardRoute,
  ogCards,
  renderOgCard,
} from "@/lib/images/og-cards"
import { site } from "@/lib/site/site"

const keys = Object.keys(ogCards).filter(isOgCardKey)

const pictures: Readonly<Record<string, RegExp>> = {
  home: /rabbit/,
  blog: /cat/,
  canary: /cat/,
  cv: /rabbit/,
  privacy: /rabbit/,
  "verify-posts": /rabbit with small wings/,
  "worms-wmd": /rocket/,
  "openbunny-bulk-release": /puppy swimming happily/,
  "homebrew-tap": /cat/,
  "tickerbox-cli": /rabbit/,
  "post-quantum-migration": /handheld game console/,
  "what-a-key-transition-preserves": /halftone close-up of an eye/,
  "post-quantum-ssh": /detective in a hat and tie shining a torch/,
  "beyond-post-quantum-signatures": /house on stilts over still water/,
}

describe("share cards", () => {
  it("declares a card for every page and every post", () => {
    expect(keys).toEqual(
      expect.arrayContaining([
        "home",
        "blog",
        "canary",
        "cv",
        "privacy",
        "verify-posts",
        ...posts.map((post) => post.slug),
      ])
    )
  })

  it.each(keys)("draws %s from artwork the site publishes", (key) => {
    expect(existsSync(ogCards[key]?.artwork ?? "")).toBe(true)
  })

  it.each(posts)(
    "captions $slug's card with the post's own title, drawn from its own plate",
    (post) => {
      expect(ogCards[post.slug]?.title).toBe(post.title)
      expect(ogCards[post.slug]?.artwork).toMatch(
        post.artwork === undefined
          ? ogCards.blog.artwork
          : post.artwork.staticSrc.slice(1)
      )
    }
  )

  it("draws every post that declares artwork from a picture no other card uses", () => {
    const postArt = posts
      .filter((post) => post.artwork !== undefined)
      .map((post) => ogCards[post.slug]?.artwork)
    const pageArt = new Set(
      ["home", "blog", "canary", "cv", "privacy", "verify-posts"].map(
        (key) => ogCards[key]?.artwork
      )
    )

    expect(new Set(postArt).size).toBe(postArt.length)
    expect(postArt.filter((art) => pageArt.has(art))).toEqual([])
  })

  it("refuses a key that names neither a page nor a published post", () => {
    expect(isOgCardKey("no-such-post")).toBe(false)
    expectTypeOf<"no-such-post">().not.toExtend<OgCardKey>()
  })

  it("routes a card's metadata and image to the same rendered png", async () => {
    const route = ogCardRoute("privacy")
    const [metadata] = await route.generateImageMetadata()
    const bytes = new Uint8Array(await (await route.image()).arrayBuffer())

    expect(metadata?.id).toBe(contentHash(bytes))
  })

  it.each(keys)(
    "names in the %s alt the caption the card draws, beside the picture",
    (key) => {
      const { alt, title } = ogCards[key] ?? { alt: "", title: "" }
      expect(alt).toContain(`"${title}"`)
      expect(pictures).toHaveProperty([key])
      expect(alt).toMatch(pictures[key] ?? /^$/u)
      expect(alt).toBe(alt.toLowerCase())
    }
  )

  it("describes the home picture rather than restating the page description", () => {
    expect(ogCards.home.alt).toContain(site.homeTitle)
    expect(ogCards.home.alt).not.toContain(site.description)
  })

  it.each([
    ["cv", "@/app/cv/page"],
    ["privacy", "@/app/privacy/page"],
    ["verify-posts", "@/app/blog/verify-posts/page"],
  ] as const)(
    "captions the %s card with the title its page shares",
    async (key, page) => {
      const { metadata } = (await import(page)) as {
        readonly metadata: Metadata
      }

      expect(metadata.openGraph?.title).toBe(ogCards[key].title)
    }
  )

  it("addresses a card under its route and the sha-512 Next names it by", async () => {
    const [card] = await ogCardImageMetadata("cv")

    expect(await ogCardImage("cv", "/cv")).toEqual({
      url: `${site.url}/cv/opengraph-image/${card?.id ?? ""}`,
      alt: ogCards.cv.alt,
      width: 1200,
      height: 630,
      type: "image/png",
    })
    expect((await ogCardImage("home", "/")).url).toMatch(
      /^https:\/\/fiona\.sm\/opengraph-image\/[0-9a-f]{128}$/u
    )
  })

  it("states in the canary alt both dates the card draws, so a stale unfurl is visible", () => {
    expect(ogCards.canary.alt).toContain(formatLongDate(canary.signedOn))
    expect(ogCards.canary.alt).toContain(formatLongDate(canary.renewBy))
    expect(ogCards.canary.alt).not.toContain(canary.fingerprint)
  })

  it.each(keys)(
    "serves the %s card under the sha-512 of the png it responds with",
    async (key) => {
      const [metadata] = await ogCardImageMetadata(key)
      const response = await ogCardResponse(key)
      const bytes = new Uint8Array(await response.arrayBuffer())

      expect(response.headers.get("content-type")).toBe("image/png")
      expect([...bytes.subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47])
      expect(metadata).toEqual({
        id: contentHash(bytes),
        alt: ogCards[key]?.alt,
        size: { width: 1200, height: 630 },
        contentType: "image/png",
      })
    }
  )

  it("renders the same bytes on every call, so the hashed name stays valid", async () => {
    const first = await renderOgCard("home")
    const { ogCard } = await import("@/lib/images/og-card")
    const again = new Uint8Array(
      await (await ogCard(ogCards.home)).arrayBuffer()
    )
    expect(contentHash(again)).toBe(contentHash(first))
  })
})
