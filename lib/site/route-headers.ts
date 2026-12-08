import { feedPath, siteOrigin } from "./site-constants"

import { securityHeaders } from "./security-headers"

const globalCsp = securityHeaders.find(
  ({ key }) => key === "Content-Security-Policy"
)?.value
if (!globalCsp?.includes("worker-src 'none'")) {
  throw new Error("Unexpected global worker policy")
}
const cvCsp = globalCsp.replace("worker-src 'none'", "worker-src 'self'")
const crossOriginRead = [
  { key: "Access-Control-Allow-Origin", value: "*" },
  { key: "Cross-Origin-Resource-Policy", value: "cross-origin" },
]
const htmlType = {
  key: "Content-Type",
  value: "text/html; charset=utf-8",
}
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
      { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
    ],
  },
  {
    source: "/cv",
    headers: [{ key: "Content-Security-Policy", value: cvCsp }],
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
    headers: [
      plainTextType,
      { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
    ],
    unset: ["Link"],
  },
  { source: "/blog/page/:page.txt", headers: [plainTextType] },
  ...htmlDocumentRoutes.map((source) => ({
    source,
    headers: [
      htmlType,
      {
        key: "Cache-Control",
        value: "public, max-age=0, s-maxage=60, must-revalidate",
      },
    ],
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
      {
        key: "Cache-Control",
        value: "public, max-age=300, must-revalidate",
      },
    ],
  },
  {
    source: "/canary.asc",
    headers: [
      ...crossOriginRead,
      plainTextType,
      {
        key: "Cache-Control",
        value: "public, max-age=300, must-revalidate",
      },
    ],
  },
  {
    source: "/posts.asc",
    headers: [
      ...crossOriginRead,
      plainTextType,
      {
        key: "Cache-Control",
        value: "public, max-age=300, must-revalidate",
      },
    ],
  },
  {
    source: "/posts/:slug/:digest.txt",
    headers: [
      plainTextType,
      ...crossOriginRead,
      postCanonical,
      {
        key: "Cache-Control",
        value: "public, max-age=31536000, immutable",
      },
    ],
  },
  {
    source: "/posts/:slug.txt",
    headers: [
      plainTextType,
      ...crossOriginRead,
      postCanonical,
      {
        key: "Cache-Control",
        value: "public, max-age=300, must-revalidate",
      },
    ],
  },
  ...["/favicon.ico", "/manifest.webmanifest"].map((source) => ({
    source,
    headers: [
      {
        key: "Cache-Control",
        value: "public, max-age=86400, stale-while-revalidate=2592000",
      },
    ],
  })),
  {
    source: "/img/:name",
    headers: [
      ...crossOriginRead,
      {
        key: "Cache-Control",
        value: "public, max-age=31536000, immutable",
      },
    ],
  },
  {
    source: "/.well-known/openpgpkey/hu/:hash",
    headers: [
      {
        key: "Content-Type",
        value: "application/octet-stream",
      },
      ...crossOriginRead,
      {
        key: "Cache-Control",
        value: "public, max-age=300, must-revalidate",
      },
    ],
  },
  {
    source: "/.well-known/openpgpkey/policy",
    headers: [
      plainTextType,
      ...crossOriginRead,
      {
        key: "Cache-Control",
        value: "public, max-age=300, must-revalidate",
      },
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
      {
        key: "Cache-Control",
        value: "public, max-age=300, must-revalidate",
      },
    ],
  },
  {
    source: "/canary/:date.asc",
    headers: [
      ...crossOriginRead,
      plainTextType,
      {
        key: "Cache-Control",
        value: "public, max-age=0, must-revalidate",
      },
    ],
  },
  {
    source: "/feed.xml",
    headers: [
      {
        key: "Content-Type",
        value: "application/atom+xml; charset=utf-8",
      },
      ...crossOriginRead,
      {
        key: "Cache-Control",
        value: "public, max-age=0, s-maxage=60, must-revalidate",
      },
    ],
  },
  ...[
    "/llms.txt",
    "/llms-full.txt",
    "/robots.txt",
    "/sitemap.xml",
    "/humans.txt",
    "/security-policy.txt",
  ].map((source) => ({
    source,
    headers: crossOriginRead,
  })),
  ...[
    "/opengraph-image/:digest",
    "/:route/opengraph-image/:digest",
    "/:section/:route/opengraph-image/:digest",
  ].map((source) => ({
    source,
    headers: [
      { key: "Content-Type", value: "image/png" },
      ...crossOriginRead,
      { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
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
      { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
    ],
  },
  {
    source: "/crypto/policy/:epoch.json",
    headers: [
      { key: "Content-Type", value: "application/json" },
      { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
    ],
  },
  {
    source: "/crypto/policy/:name.sig",
    headers: [
      { key: "Content-Type", value: "application/pgp-signature" },
      { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
    ],
  },
  {
    source: "/crypto/signatures/*",
    headers: [
      { key: "Content-Type", value: "application/pgp-signature" },
      { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
    ],
  },
]
