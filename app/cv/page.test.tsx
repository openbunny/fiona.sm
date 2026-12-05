/** @vitest-environment jsdom */

import { renderToReadableStream } from "react-dom/server"
import { afterEach, describe, expect, it } from "vitest"

import CvPage from "@/app/cv/page"
import { personId, personSameAs } from "@/lib/site/structured-data"

afterEach(() => {
  document.body.innerHTML = ""
})

async function renderPage(): Promise<void> {
  const stream = await renderToReadableStream(<CvPage />)
  await stream.allReady
  document.body.innerHTML = await new Response(stream).text()
}

describe("CvPage structured data", () => {
  it("renders one ProfilePage whose main entity is the site's person", async () => {
    await renderPage()

    const blocks = [
      ...document.querySelectorAll('script[type="application/ld+json"]'),
    ].map((block) => JSON.parse(block.textContent) as Record<string, unknown>)
    expect(blocks.map((block) => block["@type"]).sort()).toEqual([
      "BreadcrumbList",
      "ProfilePage",
    ])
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
