import { describe, expect, it } from "vitest"

import { blogPageCount, posts } from "@/lib/blog/posts"
import { ogCardImageMetadata, type OgCardKey } from "@/lib/images/og-cards"
import { readBuildOutput } from "@/tests/support/build-output"

const PRERENDER_MANIFEST = ".next/prerender-manifest.json"
const ROUTES_MANIFEST = ".next/routes-manifest.json"

const ROUTES_INDEPENDENT_OF_POST_COUNT: readonly string[] = [
  "/",
  "/_global-error",
  "/_not-found",
  "/blog",
  "/blog/verify-posts",
  "/canary",
  "/canary/status.json",
  "/cv",
  "/favicon.ico",
  "/feed.xml",
  "/llms-full.txt",
  "/llms.txt",
  "/manifest.webmanifest",
  "/privacy",
  "/robots.txt",
  "/sitemap.xml",
]

const POST_ROUTES: readonly string[] = posts.map((post) => post.href)

const CARD_ROUTES: readonly (readonly [string, OgCardKey])[] = [
  ["", "home"],
  ["/blog", "blog"],
  ["/canary", "canary"],
  ["/cv", "cv"],
  ["/privacy", "privacy"],
  ["/blog/verify-posts", "verify-posts"],
  ...posts.map((post) => [post.href, post.slug] as const),
]

const CARD_TEMPLATES: readonly string[] = CARD_ROUTES.map(
  ([prefix]) => `${prefix}/opengraph-image/[__metadata_id__]`
)

const RENDERED_CARDS: readonly string[] = (
  await Promise.all(
    CARD_ROUTES.map(async ([prefix, key]) => {
      const cards = await ogCardImageMetadata(key)
      return cards.map(({ id }) => `${prefix}/opengraph-image/${id}`)
    })
  )
).flat()

const PAGINATION_ROUTES: readonly string[] = Array.from(
  { length: blogPageCount() },
  (_, index) => `/blog/page/${index + 1}`
)

const EXPECTED_ROUTES: readonly string[] = [
  ...ROUTES_INDEPENDENT_OF_POST_COUNT,
  ...POST_ROUTES,
  ...PAGINATION_ROUTES,
  ...RENDERED_CARDS,
].sort()

const EXPECTED_STATIC_TABLE_ROUTES: readonly string[] = [
  ...ROUTES_INDEPENDENT_OF_POST_COUNT,
  ...POST_ROUTES,
].sort()

const EXPECTED_DYNAMIC_ROUTE_TEMPLATES: readonly string[] = [
  "/blog/page/[page]",
  ...CARD_TEMPLATES,
].sort()

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function readKey(value: unknown, key: string): unknown {
  return isRecord(value) ? value[key] : undefined
}

const readManifest = (path: string): unknown =>
  JSON.parse(readBuildOutput(path))

function prerenderedRoutes(manifest: unknown): readonly string[] {
  const routes = readKey(manifest, "routes")
  if (!isRecord(routes)) {
    throw new Error(`${PRERENDER_MANIFEST} has no \`routes\` mapping.`)
  }
  return Object.keys(routes).sort()
}

function routePages(
  manifest: unknown,
  key: "staticRoutes" | "dynamicRoutes"
): readonly string[] {
  const entries = readKey(manifest, key)
  if (!Array.isArray(entries)) {
    throw new Error(`${ROUTES_MANIFEST} has no \`${key}\` array.`)
  }
  return entries
    .map((entry) => readKey(entry, "page"))
    .filter((page): page is string => typeof page === "string")
    .sort()
}

describe("route inventory", () => {
  it("prerenders exactly the routes this site declares, and no others", () => {
    expect(prerenderedRoutes(readManifest(PRERENDER_MANIFEST))).toStrictEqual([
      ...EXPECTED_ROUTES,
    ])
  })

  it("registers exactly those routes in the router's static table", () => {
    expect(
      routePages(readManifest(ROUTES_MANIFEST), "staticRoutes")
    ).toStrictEqual([...EXPECTED_STATIC_TABLE_ROUTES])
  })

  it("declares only the pagination and share card templates as dynamic routes, fully enumerated at build time", () => {
    const prerender = readManifest(PRERENDER_MANIFEST)
    const routes = readManifest(ROUTES_MANIFEST)

    const prerenderDynamicRoutes = readKey(prerender, "dynamicRoutes")
    expect(Object.keys(prerenderDynamicRoutes ?? {}).sort()).toStrictEqual([
      ...EXPECTED_DYNAMIC_ROUTE_TEMPLATES,
    ])
    for (const template of EXPECTED_DYNAMIC_ROUTE_TEMPLATES) {
      const entry = readKey(prerenderDynamicRoutes, template)
      expect(readKey(entry, "fallback")).toBe(false)
    }

    expect(routePages(routes, "dynamicRoutes")).toStrictEqual([
      ...EXPECTED_DYNAMIC_ROUTE_TEMPLATES,
    ])

    expect(readKey(routes, "dataRoutes")).toStrictEqual([])
  })

  it("computes every route at build time, with no revalidation window", () => {
    const routes = readKey(readManifest(PRERENDER_MANIFEST), "routes")

    const observed = EXPECTED_ROUTES.map((route) => {
      const entry = readKey(routes, route)
      return [
        route,
        readKey(entry, "compute"),
        readKey(entry, "initialRevalidateSeconds"),
      ]
    })

    expect(observed).toStrictEqual(
      EXPECTED_ROUTES.map((route) => [route, "static", false])
    )
  })
})
