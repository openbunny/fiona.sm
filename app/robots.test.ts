import { resolveRobots } from "next/dist/build/webpack/loaders/metadata/resolve-route-data"
import { describe, expect, it } from "vitest"

import robots from "@/app/robots"
import { site } from "@/lib/site/site"

const result = robots()
const rules = Array.isArray(result.rules) ? result.rules : [result.rules]

describe("robots", () => {
  it("grants every crawler the whole site in a single group", () => {
    expect(rules).toEqual([
      {
        userAgent: "*",
        allow: "/",
        other: { "Content-Signal": "search=yes, ai-input=yes, ai-train=yes" },
      },
    ])
  })

  it("renders no Disallow line and no named user agent", () => {
    expect(resolveRobots(result)).toBe(
      [
        "User-Agent: *",
        "Allow: /",
        "Content-Signal: search=yes, ai-input=yes, ai-train=yes",
        "",
        `Sitemap: ${site.url}/sitemap.xml`,
        "",
      ].join("\n")
    )
  })

  it("advertises the sitemap", () => {
    expect(result.sitemap).toBe(`${site.url}/sitemap.xml`)
  })

  it("omits the Host line, which only names a mirror preference", () => {
    expect(result.host).toBeUndefined()
  })
})
