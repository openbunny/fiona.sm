import { JSDOM } from "jsdom"
import { describe, expect, it } from "vitest"

import { posts } from "@/lib/blog/posts"
import { readBuildOutput } from "@/tests/support/build-output"

const OUT = "out"

function exportedPost(slug: string): Document {
  return new JSDOM(readBuildOutput(`${OUT}/blog/${slug}.html`)).window.document
}

function isConcealed(element: Element): boolean {
  return element.closest("[hidden], template") !== null
}

type Mark = { readonly anchor: HTMLAnchorElement; readonly id: string }

function citationMarks(document: Document): readonly Mark[] {
  return [
    ...document.querySelectorAll<HTMLAnchorElement>('a[id^="cite-"]'),
  ].map((anchor) => {
    const target = anchor.getAttribute("href") ?? ""
    const id = target.replace(/^#ref-/u, "")
    expect(target, `${anchor.id} links to ${target}`).toBe(`#ref-${id}`)
    return { anchor, id }
  })
}

describe("exported citation graph", () => {
  it.each(posts)(
    "$slug resolves every citation and every back-link in its initial HTML",
    ({ slug }) => {
      const document = exportedPost(slug)
      const article = document.querySelector("article")
      const bibliography = document.querySelector("section#references ol")
      if (article === null || bibliography === null) {
        throw new Error(`${slug} has no article or no reference list`)
      }
      const marks = citationMarks(document)
      const entries = [...bibliography.querySelectorAll(":scope > li")]
      const entryIds = entries.map((entry) => entry.id.replace(/^ref-/u, ""))

      expect(marks.length, `${slug} cites nothing`).toBeGreaterThan(0)
      expect(new Set(entryIds).size, "duplicate reference ids").toBe(
        entryIds.length
      )
      expect(new Set(marks.map(({ id }) => id))).toEqual(new Set(entryIds))
      expect(isConcealed(bibliography)).toBe(false)
      entries.forEach((entry, index) => {
        expect(entry.textContent, `${entry.id} shows its number`).toMatch(
          new RegExp(`^\\[${String(index + 1)}\\] `, "u")
        )
      })

      for (const { anchor, id } of marks) {
        expect(article.contains(anchor), `${anchor.id} outside article`).toBe(
          true
        )
        expect(isConcealed(anchor), `${anchor.id} concealed`).toBe(false)
        const number = Number(anchor.textContent?.replaceAll(/\D/gu, ""))
        expect(
          entryIds[number - 1],
          `${anchor.id} reads [${String(number)}]`
        ).toBe(id)
      }

      for (const entry of entries) {
        const id = entry.id.replace(/^ref-/u, "")
        const occurrences = marks.filter((mark) => mark.id === id)
        const backLinks = [
          ...entry.querySelectorAll<HTMLAnchorElement>('a[href^="#cite-"]'),
        ]
        expect(
          backLinks.map((link) => link.getAttribute("href")),
          `${entry.id} back-links`
        ).toEqual(occurrences.map(({ anchor }) => `#${anchor.id}`))
        backLinks.forEach((link, index) => {
          const label = link.querySelector(".sr-only")?.textContent ?? ""
          expect(label).toBe(
            backLinks.length > 1
              ? `Back to citation ${String(entryIds.indexOf(id) + 1)}, occurrence ${String(index + 1)} of ${String(backLinks.length)}`
              : `Back to citation ${String(entryIds.indexOf(id) + 1)}`
          )
        })
      }
    }
  )
})
