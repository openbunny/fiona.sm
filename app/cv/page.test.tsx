/** @vitest-environment jsdom */

import { afterEach, describe, expect, it } from "vitest"

import CvPage from "@/app/cv/page"
import { personId, personSameAs } from "@/lib/site/structured-data"
import { renderHtml } from "@/tests/support/render-html"

afterEach(() => {
  document.body.innerHTML = ""
})

async function renderPage(): Promise<void> {
  document.body.innerHTML = await renderHtml(<CvPage />)
}

describe("CvPage structured data", () => {
  it("renders one ProfilePage whose main entity is the site's person", async () => {
    await renderPage()

    const blocks = [
      ...document.querySelectorAll('script[type="application/ld+json"]'),
    ].map((block) => JSON.parse(block.textContent) as Record<string, unknown>)
    expect(blocks).toHaveLength(2)
    expect(blocks.map((block) => block["@type"])).toEqual(
      expect.arrayContaining(["BreadcrumbList", "ProfilePage"])
    )
    expect(
      blocks.find((block) => block["@type"] === "ProfilePage")
    ).toMatchObject({
      "@type": "ProfilePage",
      url: "https://fiona.sm/cv",
      mainEntity: {
        "@type": "Person",
        "@id": personId,
        name: "fiona",
        jobTitle: "principal software engineer",
        sameAs: personSameAs,
      },
    })
  })

  it("claims in sameAs only profiles the page itself links", async () => {
    await renderPage()

    for (const profile of personSameAs) {
      expect(document.querySelector(`a[href="${profile}"]`)).not.toBeNull()
    }
  })
})

describe("CvPage signature", () => {
  it("links the detached signature and the key, and verifies the files the command fetches", async () => {
    await renderPage()

    expect(document.querySelector('a[href="/cv.pdf.asc"]')?.textContent).toBe(
      "cv.pdf.asc"
    )
    expect(document.querySelector('a[href="/fiona.asc"]')?.textContent).toBe(
      "fiona.asc"
    )
    const command = [...document.querySelectorAll("code")]
      .map((code) => code.textContent)
      .find((text) => text.includes("gpg --verify"))
    expect(command).toContain(
      "-O https://fiona.sm/cv.pdf -O https://fiona.sm/cv.pdf.asc && gpg --verify cv.pdf.asc cv.pdf"
    )
  })
})
