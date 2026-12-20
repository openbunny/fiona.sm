import { describe, expect, it } from "vitest"

import {
  barSpecFor,
  entryLabel,
  linkLabel,
  sectionFor,
  siteSections,
} from "@/lib/site/navigation"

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
  it("gives / a single current segment and no entries", () => {
    const spec = barSpecFor("/")

    expect(spec.segments).toEqual([{ label: "fiona.sm", href: null }])
    expect(spec.entries).toEqual([])
  })

  it("links fiona.sm and marks canary current, with canary's four files", () => {
    const spec = barSpecFor("/canary")

    expect(spec.segments).toEqual([
      { label: "fiona.sm", href: "/" },
      { label: "canary", href: null },
    ])
    expect(spec.entries).toEqual([
      { name: "canary.asc", href: "/canary.asc" },
      { name: "fiona.asc", href: "/fiona.asc" },
      { name: "security.txt", href: "/.well-known/security.txt" },
      { name: "llms.txt", href: "/llms.txt" },
    ])
  })

  it("gives /blog its segment and the verify-posts file, not its posts", () => {
    const spec = barSpecFor("/blog")

    expect(spec.segments).toEqual([
      { label: "fiona.sm", href: "/" },
      { label: "blog", href: null },
    ])
    expect(spec.entries).toEqual([
      { name: "verify-posts", href: "/blog/verify-posts" },
    ])
  })

  it("lists no entries on a paginated or individual post route", () => {
    for (const route of ["/blog/page/2", "/blog/tickerbox-cli", "/privacy"]) {
      expect(barSpecFor(route).entries).toEqual([])
    }
  })

  it("gives a blog post its ancestors", () => {
    expect(barSpecFor("/blog/tickerbox-cli").segments).toEqual([
      { label: "fiona.sm", href: "/" },
      { label: "blog", href: "/blog" },
      { label: "tickerbox-cli", href: null },
    ])
  })

  it("folds a blog pagination route into one 'pN' segment under blog", () => {
    expect(barSpecFor("/blog/page/2").segments).toEqual([
      { label: "fiona.sm", href: "/" },
      { label: "blog", href: "/blog" },
      { label: "p2", href: null },
    ])
  })

  it("treats an unrecognised page segment as an ordinary nested route", () => {
    expect(barSpecFor("/blog/page/not-a-number").segments).toEqual([
      { label: "fiona.sm", href: "/" },
      { label: "blog", href: "/blog" },
      { label: "page", href: "/blog/page" },
      { label: "not-a-number", href: null },
    ])
  })
})

describe("linkLabel", () => {
  it("names a nested route by its path and the root by the domain", () => {
    expect(linkLabel("/blog")).toBe("/blog")
    expect(linkLabel("/")).toBe("fiona.sm")
  })
})

describe("entryLabel", () => {
  it("labels a file entry by its name with a leading slash", () => {
    expect(entryLabel({ name: "canary.asc", href: "/canary.asc" })).toBe(
      "/canary.asc"
    )
    expect(
      entryLabel({ name: "verify-posts", href: "/blog/verify-posts" })
    ).toBe("/verify-posts")
  })

  it("labels security.txt by its real href, since its name alone resolves nowhere", () => {
    expect(
      entryLabel({ name: "security.txt", href: "/.well-known/security.txt" })
    ).toBe("/.well-known/security.txt")
  })
})
