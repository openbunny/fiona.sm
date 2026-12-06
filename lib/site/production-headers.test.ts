import { describe, expect, it } from "vitest"

import { cloudflareHeaders } from "@/lib/site/cloudflare-headers"
import {
  declaredHeaderNames,
  undeclaredHeaders,
} from "@/lib/site/production-headers"

const valueOf = (key: string): string => `value of ${key}`

const observedInProductionOn20261206 = [
  "alt-svc",
  "cache-control",
  "cf-cache-status",
  "cf-ray",
  "content-disposition",
  "content-encoding",
  "content-length",
  "content-security-policy",
  "content-type",
  "cross-origin-embedder-policy",
  "cross-origin-opener-policy",
  "cross-origin-resource-policy",
  "date",
  "etag",
  "link",
  "location",
  "nel",
  "origin-agent-cluster",
  "permissions-policy",
  "referrer-policy",
  "report-to",
  "server",
  "speculation-rules",
  "strict-transport-security",
  "x-content-type-options",
  "x-dns-prefetch-control",
  "x-frame-options",
  "x-permitted-cross-domain-policies",
]

describe("declaredHeaderNames", () => {
  it("reads set and detached names, not paths or values", () => {
    const file = [
      "/",
      "  X-Frame-Options: DENY",
      "/img/:name",
      "  ! Link",
      "  Cache-Control: public, max-age=31536000, immutable",
    ].join("\n")
    expect([...declaredHeaderNames(file)].sort()).toEqual([
      "cache-control",
      "link",
      "x-frame-options",
    ])
  })
})

describe("undeclaredHeaders", () => {
  const declared = declaredHeaderNames(cloudflareHeaders())

  it("reports the zone's network error logging and speculation headers", () => {
    const response = new Headers(
      Object.fromEntries(
        observedInProductionOn20261206.map((key) => [key, valueOf(key)])
      )
    )
    expect(undeclaredHeaders(response, declared)).toEqual([
      "nel",
      "report-to",
      "speculation-rules",
    ])
  })

  it("passes every header _headers sets", () => {
    const response = new Headers(
      Object.fromEntries([...declared].map((key) => [key, valueOf(key)]))
    )
    expect(undeclaredHeaders(response, declared)).toEqual([])
  })

  it("reports a cookie", () => {
    expect(
      undeclaredHeaders(new Headers({ "set-cookie": "a=b" }), declared)
    ).toEqual(["set-cookie"])
  })
})
