import { blogPageCount, blogPageHref, posts } from "../blog/posts"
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
const postCanonical = {
  key: "Link",
  value: `<${siteOrigin}/blog/:slug>; rel="canonical"`,
}

export const htmlDocumentRoutes: readonly string[] = [
  "/",
  "/privacy",
  "/canary",
  "/blog",
  "/blog/verify-posts",
  ...Array.from({ length: blogPageCount() - 1 }, (_, index) =>
    blogPageHref(index + 2)
  ),
  ...posts.map((post) => post.href),
]

export const routeHeaders = [
  {
    source: "{/*path}",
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
    headers: [
      { key: "Content-Security-Policy", value: cvCsp },
      {
        key: "Cache-Control",
        value: "public, max-age=0, s-maxage=60, must-revalidate",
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
  ...posts.map((post) => ({
    source: post.href,
    headers: [
      {
        key: "Link",
        value: `</posts/${post.slug}.txt>; rel="alternate"; type="text/plain"`,
      },
    ],
  })),
  ...htmlDocumentRoutes.map((source) => ({
    source,
    headers: [
      {
        key: "Cache-Control",
        value: "public, max-age=0, s-maxage=60, must-revalidate",
      },
    ],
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
      {
        key: "Content-Type",
        value: "text/plain; charset=utf-8",
      },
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
      {
        key: "Content-Type",
        value: "text/plain; charset=utf-8",
      },
      {
        key: "Cache-Control",
        value: "public, max-age=300, must-revalidate",
      },
    ],
  },
  {
    source: "/posts/:slug/:digest.txt",
    headers: [
      {
        key: "Content-Type",
        value: "text/plain; charset=utf-8",
      },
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
      {
        key: "Content-Type",
        value: "text/plain; charset=utf-8",
      },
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
      {
        key: "Content-Type",
        value: "text/plain; charset=utf-8",
      },
      ...crossOriginRead,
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
      {
        key: "Content-Type",
        value: "text/plain; charset=utf-8",
      },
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
  {
    source: "{/*route}/opengraph-image/:digest",
    headers: crossOriginRead,
  },
  {
    source: "/.well-known/security.txt",
    headers: crossOriginRead,
  },
  {
    source: "/crypto{/*path}",
    headers: crossOriginRead,
  },
]
