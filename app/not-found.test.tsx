/** @vitest-environment jsdom */

import { describe, expect, it } from "vitest"

import NotFound, { metadata } from "@/app/not-found"
import { HOME_PLATE, NOT_FOUND_PLATE } from "@/lib/images/plates"
import { site } from "@/lib/site/site"
import { renderHtml } from "@/tests/support/render-html"

describe("NotFound structured data", () => {
  it("emits no JSON-LD structured data", async () => {
    const html = await renderHtml(<NotFound />)

    expect(html).not.toContain("application/ld+json")
    expect(html).not.toContain("WebPage")
    expect(html).not.toContain("Person")
    expect(html).not.toContain("WebSite")
  })
})

describe("NotFound artwork", () => {
  it("renders the 404 plate, swapping to its still frame under reduced motion", async () => {
    const html = await renderHtml(<NotFound />)

    expect(html).toContain(`src="${NOT_FOUND_PLATE.animatedSrc}"`)
    expect(html).toContain(`srcSet="${NOT_FOUND_PLATE.staticSrc}"`)
    expect(html).not.toContain(`src="${HOME_PLATE.animatedSrc}"`)
  })
})

describe("not found metadata", () => {
  it("titles itself rather than inheriting the site title", () => {
    expect(metadata.title).toBe("not found")
    expect(metadata.title).not.toBe(site.name)
  })

  it("stays out of the index but lets crawlers follow its link home", () => {
    expect(metadata.robots).toEqual({ index: false, follow: true })
  })

  it("claims no canonical, so a missing path is not declared a copy of the canary", () => {
    expect(metadata.alternates).toEqual({ canonical: null })
  })

  it("carries no card image, so a dead link cannot unfurl the canary", () => {
    expect(metadata.openGraph?.images).toEqual([])
    expect(metadata.twitter?.images).toEqual([])
    expect(metadata.twitter).toMatchObject({ card: "summary" })
  })

  it("describes the missing path rather than the site", () => {
    expect(metadata.description).toBe("that path does not exist on this site.")
    expect(metadata.description).not.toBe(site.description)
  })

  it("keeps the site-wide openGraph fields an object override must not drop", () => {
    expect(metadata.openGraph).toMatchObject({
      type: "website",
      siteName: site.name,
      locale: site.locale,
    })
    expect(metadata.openGraph?.url).toBeTruthy()
  })
})
