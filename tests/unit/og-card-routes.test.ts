import { readdirSync, readFileSync } from "node:fs"

import { describe, expect, it } from "vitest"

import { contentHash } from "@/lib/images/content-name"

const routes = readdirSync("app", { recursive: true, encoding: "utf8" })
  .filter((path) => path.endsWith("opengraph-image.tsx"))
  .sort()

declare global {
  interface ImportMeta {
    glob(pattern: string): Record<string, () => Promise<unknown>>
  }
}

const routeModules = import.meta.glob("/app/**/opengraph-image.tsx")

describe("share card routes", () => {
  it("finds a route for every page and the posts", () => {
    expect(routes).toEqual(
      expect.arrayContaining([
        "opengraph-image.tsx",
        "blog/opengraph-image.tsx",
        "blog/verify-posts/opengraph-image.tsx",
        "canary/opengraph-image.tsx",
        "cv/opengraph-image.tsx",
        "privacy/opengraph-image.tsx",
      ])
    )
  })

  it.each(routes)(
    "declares generateImageMetadata in app/%s as its last named export, the one Next's export scan keeps",
    (route) => {
      const named = [
        ...readFileSync(`app/${route}`, "utf8").matchAll(
          /^export (?:const|function|async function) (\w+)/gmu
        ),
      ].map(([, name]) => name)

      expect(named.at(-1)).toBe("generateImageMetadata")
    }
  )

  it.each(routes)(
    "serves app/%s under the sha-512 of the png it responds with",
    async (route) => {
      expect(routeModules).toHaveProperty([`/app/${route}`])
      const cardRoute = (await routeModules[`/app/${route}`]?.()) as {
        readonly dynamicParams: boolean
        readonly generateImageMetadata: () => Promise<
          readonly { readonly id: string }[]
        >
        readonly default: () => Promise<Response>
      }
      const [metadata, ...rest] = await cardRoute.generateImageMetadata()
      const bytes = new Uint8Array(
        await (await cardRoute.default()).arrayBuffer()
      )

      expect(rest).toEqual([])
      expect(metadata?.id).toBe(contentHash(bytes))
      expect(cardRoute.dynamicParams).toBe(false)
    }
  )
})
