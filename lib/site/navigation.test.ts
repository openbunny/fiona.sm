import { describe, expect, it } from "vitest"

import { barSpecFor, sectionFor, siteSections } from "@/lib/site/navigation"

describe("siteSections", () => {
  it("names the CV, the blog and the canary, in that order", () => {
    expect(siteSections).toEqual([
      { href: "/cv", label: "CV" },
      { href: "/blog", label: "Blog" },
      { href: "/canary", label: "Canary" },
    ])
  })
})

describe("sectionFor", () => {
  it("places a route under the section whose path it starts with", () => {
    expect(sectionFor("/blog")).toBe("/blog")
    expect(sectionFor("/blog/tickerbox-cli")).toBe("/blog")
    expect(sectionFor("/blog/page/2")).toBe("/blog")
    expect(sectionFor("/canary")).toBe("/canary")
  })

  it("places the home page and the privacy notice in no section", () => {
    expect(sectionFor("/")).toBeNull()
    expect(sectionFor("/privacy")).toBeNull()
  })

  it("does not take a shared prefix for a section", () => {
    expect(sectionFor("/blogroll")).toBeNull()
  })
})

describe("barSpecFor", () => {
  it("gives / no entries", () => {
    expect(barSpecFor("/")).toEqual({ entries: [] })
  })

  it("lists canary's four published files", () => {
    expect(barSpecFor("/canary")).toEqual({
      entries: [
        { name: "canary.asc", href: "/canary.asc" },
        { name: "fiona.asc", href: "/fiona.asc" },
        { name: "security.txt", href: "/.well-known/security.txt" },
        { name: "llms.txt", href: "/llms.txt" },
      ],
    })
  })

  it("gives the blog the verify-posts page, not its posts", () => {
    expect(barSpecFor("/blog")).toEqual({
      entries: [{ name: "verify-posts", href: "/blog/verify-posts" }],
    })
  })

  it("lists no entries on a paginated or individual post route", () => {
    for (const route of ["/blog/page/2", "/blog/tickerbox-cli", "/privacy"]) {
      expect(barSpecFor(route).entries).toEqual([])
    }
  })

  it("carries no path segments, so the bar never states where a page sits", () => {
    for (const route of ["/", "/cv", "/blog/page/2", "/blog/tickerbox-cli"]) {
      expect(barSpecFor(route)).not.toHaveProperty("segments")
    }
  })
})
