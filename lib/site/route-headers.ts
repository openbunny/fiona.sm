import {
  cacheEdgeMinute,
  cacheFiveMinutes,
  cacheImmutable,
  cacheRevalidate,
  feedPath,
  htmlContentType,
  siteOrigin,
} from "./site-constants"

import { securityHeaders } from "./security-headers"

type Header = { readonly key: string; readonly value: string }

const cacheControl = (value: string): Header => ({
  key: "Cache-Control",
  value,
})
const contentType = (value: string): Header => ({
  key: "Content-Type",
  value,
})
const cacheDay = cacheControl(
  "public, max-age=86400, stale-while-revalidate=2592000"
)
const crossOriginRead = [
  { key: "Access-Control-Allow-Origin", value: "*" },
  { key: "Cross-Origin-Resource-Policy", value: "cross-origin" },
]
const htmlType = contentType(htmlContentType)
const plainTextType = contentType("text/plain; charset=utf-8")
const pgpSignatureType = contentType("application/pgp-signature")
const postCanonical = {
  key: "Link",
  value: `<${siteOrigin}/blog/:slug>; rel="canonical"`,
}

export type RouteHeaderRule = {
  readonly source: string
  readonly headers: readonly Header[]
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
      contentType("application/pdf"),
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
    headers: [pgpSignatureType, cacheControl(cacheRevalidate)],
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
      contentType("application/pgp-keys; charset=utf-8"),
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
    headers: [cacheDay],
  },
  {
    source: "/nojs.css",
    headers: [
      contentType("text/css; charset=utf-8"),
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
      contentType("application/octet-stream"),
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
      contentType("application/json; charset=utf-8"),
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
      contentType("application/atom+xml; charset=utf-8"),
      ...crossOriginRead,
      cacheControl(cacheEdgeMinute),
    ],
  },
  ...(
    [
      ["/llms.txt", plainTextType],
      ["/llms-full.txt", plainTextType],
      ["/robots.txt", plainTextType],
      ["/sitemap.xml", contentType("application/xml; charset=utf-8")],
      ["/humans.txt", plainTextType],
      ["/security-policy.txt", plainTextType],
    ] as const
  ).map(([source, type]) => ({
    source,
    headers: [type, ...crossOriginRead],
  })),
  {
    source: "/manifest.webmanifest",
    headers: [
      contentType("application/manifest+json; charset=utf-8"),
      cacheDay,
    ],
  },
  ...[
    "/opengraph-image/:digest",
    "/:route/opengraph-image/:digest",
    "/:section/:route/opengraph-image/:digest",
  ].map((source) => ({
    source,
    headers: [
      contentType("image/png"),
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
      contentType("application/pgp-keys"),
      cacheControl(cacheImmutable),
    ],
  },
  {
    source: "/crypto/policy/:epoch.json",
    headers: [contentType("application/json"), cacheControl(cacheRevalidate)],
  },
  {
    source: "/crypto/policy/:name.sig",
    headers: [pgpSignatureType, cacheControl(cacheRevalidate)],
  },
  {
    source: "/crypto/signatures/*",
    headers: [pgpSignatureType, cacheControl(cacheRevalidate)],
  },
]
