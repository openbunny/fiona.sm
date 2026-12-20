import {
  cacheEdgeMinute,
  cacheFiveMinutes,
  cacheImmutable,
  cacheRevalidate,
  feedPath,
  htmlContentType,
  siteOrigin,
} from "./site-constants"

import { cspDirectives, cspValue, securityHeaders } from "./security-headers"

const cacheControl = (
  value: string
): { readonly key: string; readonly value: string } => ({
  key: "Cache-Control",
  value,
})
const crossOriginRead = [
  { key: "Access-Control-Allow-Origin", value: "*" },
  { key: "Cross-Origin-Resource-Policy", value: "cross-origin" },
]
const htmlType = { key: "Content-Type", value: htmlContentType }
const plainTextType = {
  key: "Content-Type",
  value: "text/plain; charset=utf-8",
}
const postCanonical = {
  key: "Link",
  value: `<${siteOrigin}/blog/:slug>; rel="canonical"`,
}

export type RouteHeaderRule = {
  readonly source: string
  readonly headers: ReadonlyArray<{
    readonly key: string
    readonly value: string
  }>
  readonly unset?: readonly string[]
}

export const htmlDocumentRoutes: readonly string[] = [
  "/",
  "/privacy",
  "/canary",
  "/cv",
  "/blog",
  "/blog/page/:page",
  "/blog/:slug",
]

export const routeHeaders: readonly RouteHeaderRule[] = [
  {
    source: "/*",
    headers: [...securityHeaders],
  },
  {
    source: "/cv.pdf",
    headers: [
      { key: "Content-Type", value: "application/pdf" },
      {
        key: "Content-Disposition",
        value: 'inline; filename="fiona-cv.pdf"',
      },
      { key: "Link", value: `<${siteOrigin}/cv>; rel="canonical"` },
      cacheControl(cacheRevalidate),
    ],
  },
  {
    source: "/cv.pdf.asc",
    headers: [
      { key: "Content-Type", value: "application/pgp-signature" },
      cacheControl(cacheRevalidate),
    ],
  },
  {
    source: "/cv",
    headers: [
      {
        key: "Content-Security-Policy",
        value: cspValue({ ...cspDirectives, "worker-src": ["'self'"] }),
      },
    ],
  },
  {
    source: "/",
    headers: [
      {
        key: "Link",
        value: [
          '</llms.txt>; rel="describedby"; type="text/plain"',
          `<${feedPath}>; rel="alternate"; type="application/atom+xml"`,
          '</privacy>; rel="privacy-policy"',
        ].join(", "),
      },
    ],
  },
  {
    source: "/blog/:slug",
    headers: [
      {
        key: "Link",
        value: '</posts/:slug.txt>; rel="alternate"; type="text/plain"',
      },
    ],
  },
  { source: "/blog/verify-posts", headers: [], unset: ["Link"] },
  {
    source: "/blog/:slug.txt",
    headers: [plainTextType, cacheControl(cacheRevalidate)],
    unset: ["Link"],
  },
  { source: "/blog/page/:page.txt", headers: [plainTextType] },
  ...htmlDocumentRoutes.map((source) => ({
    source,
    headers: [htmlType, cacheControl(cacheEdgeMinute)],
  })),
  ...["/404", "/_not-found"].map((source) => ({
    source,
    headers: [htmlType],
  })),
  {
    source: "/fiona.asc",
    headers: [
      ...crossOriginRead,
      {
        key: "Content-Type",
        value: "application/pgp-keys; charset=utf-8",
      },
      cacheControl(cacheFiveMinutes),
    ],
  },
  {
    source: "/canary.asc",
    headers: [
      ...crossOriginRead,
      plainTextType,
      cacheControl(cacheFiveMinutes),
    ],
  },
  {
    source: "/posts.asc",
    headers: [
      ...crossOriginRead,
      plainTextType,
      cacheControl(cacheFiveMinutes),
    ],
  },
  {
    source: "/posts/:slug/:digest.txt",
    headers: [
      plainTextType,
      ...crossOriginRead,
      postCanonical,
      cacheControl(cacheImmutable),
    ],
  },
  {
    source: "/posts/:slug.txt",
    headers: [
      plainTextType,
      ...crossOriginRead,
      postCanonical,
      cacheControl(cacheFiveMinutes),
    ],
  },
  {
    source: "/favicon.ico",
    headers: [
      cacheControl("public, max-age=86400, stale-while-revalidate=2592000"),
    ],
  },
  {
    source: "/nojs.css",
    headers: [
      { key: "Content-Type", value: "text/css; charset=utf-8" },
      cacheControl(cacheFiveMinutes),
    ],
  },
  {
    source: "/img/:name",
    headers: [...crossOriginRead, cacheControl(cacheImmutable)],
  },
  {
    source: "/.well-known/openpgpkey/hu/:hash",
    headers: [
      {
        key: "Content-Type",
        value: "application/octet-stream",
      },
      ...crossOriginRead,
      cacheControl(cacheFiveMinutes),
    ],
  },
  {
    source: "/.well-known/openpgpkey/policy",
    headers: [
      plainTextType,
      ...crossOriginRead,
      cacheControl(cacheFiveMinutes),
    ],
  },
  {
    source: "/canary/status.json",
    headers: [
      ...crossOriginRead,
      {
        key: "Content-Type",
        value: "application/json; charset=utf-8",
      },
      cacheControl(cacheFiveMinutes),
    ],
  },
  {
    source: "/canary/:date.asc",
    headers: [...crossOriginRead, plainTextType, cacheControl(cacheRevalidate)],
  },
  {
    source: "/feed.xml",
    headers: [
      {
        key: "Content-Type",
        value: "application/atom+xml; charset=utf-8",
      },
      ...crossOriginRead,
      cacheControl(cacheEdgeMinute),
    ],
  },
  ...[
    ["/llms.txt", plainTextType] as const,
    ["/llms-full.txt", plainTextType] as const,
    ["/robots.txt", plainTextType] as const,
    [
      "/sitemap.xml",
      { key: "Content-Type", value: "application/xml; charset=utf-8" },
    ] as const,
    ["/humans.txt", plainTextType] as const,
    ["/security-policy.txt", plainTextType] as const,
  ].map(([source, contentType]) => ({
    source,
    headers: [contentType, ...crossOriginRead],
  })),
  {
    source: "/manifest.webmanifest",
    headers: [
      {
        key: "Content-Type",
        value: "application/manifest+json; charset=utf-8",
      },
      cacheControl("public, max-age=86400, stale-while-revalidate=2592000"),
    ],
  },
  {
    source: "/vendor/*",
    headers: [
      { key: "Content-Type", value: "text/javascript; charset=utf-8" },
      cacheControl(cacheRevalidate),
    ],
  },
  ...[
    "/opengraph-image/:digest",
    "/:route/opengraph-image/:digest",
    "/:section/:route/opengraph-image/:digest",
  ].map((source) => ({
    source,
    headers: [
      { key: "Content-Type", value: "image/png" },
      ...crossOriginRead,
      cacheControl(cacheImmutable),
    ],
  })),
  {
    source: "/.well-known/security.txt",
    headers: crossOriginRead,
  },
  {
    source: "/crypto/*",
    headers: crossOriginRead,
  },
  {
    source: "/crypto/keys/:fingerprint/:digest.asc",
    headers: [
      { key: "Content-Type", value: "application/pgp-keys" },
      cacheControl(cacheImmutable),
    ],
  },
  {
    source: "/crypto/policy/:epoch.json",
    headers: [
      { key: "Content-Type", value: "application/json" },
      cacheControl(cacheRevalidate),
    ],
  },
  {
    source: "/crypto/policy/:name.sig",
    headers: [
      { key: "Content-Type", value: "application/pgp-signature" },
      cacheControl(cacheRevalidate),
    ],
  },
  {
    source: "/crypto/signatures/*",
    headers: [
      { key: "Content-Type", value: "application/pgp-signature" },
      cacheControl(cacheRevalidate),
    ],
  },
]
