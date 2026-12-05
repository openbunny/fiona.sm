import { JSDOM } from "jsdom"
import { describe, expect, it } from "vitest"

import { buildAtomFeed } from "@/lib/feed/atom"

const baseInput = {
  id: "https://fiona.sm/",
  title: "fiona",
  href: "https://fiona.sm/",
  selfHref: "https://fiona.sm/feed.xml",
  updated: "2026-09-30T00:00:00Z",
  authorName: "fiona",
  authorEmail: "mail@fiona.sm",
}

const author = { name: "fiona", uri: "https://fiona.sm/cv" }

function entry(slug: string, title: string, updated: string) {
  return {
    id: `https://fiona.sm/blog/${slug}`,
    title,
    summary: `about ${title}.`,
    href: `https://fiona.sm/blog/${slug}`,
    textHref: `https://fiona.sm/posts/${slug}.txt`,
    published: updated,
    updated,
    author,
  }
}

function parse(xml: string): Document {
  return new JSDOM(xml, { contentType: "application/xml" }).window.document
}

describe("buildAtomFeed", () => {
  it("produces well-formed xml with zero entries", () => {
    const xml = buildAtomFeed({ ...baseInput, entries: [] })

    expect(() => parse(xml)).not.toThrow()
    const doc = parse(xml)
    expect(doc.getElementsByTagName("id")[0]?.textContent).toBe(
      "https://fiona.sm/"
    )
    expect(doc.getElementsByTagName("title")[0]?.textContent).toBe("fiona")
    expect(doc.getElementsByTagName("updated")[0]?.textContent).toBe(
      "2026-09-30T00:00:00Z"
    )
    expect(doc.getElementsByTagName("author").length).toBe(1)
    expect(doc.getElementsByTagName("entry").length).toBe(0)
  })

  it("carries exactly one well-formed entry per input post, newest first order preserved", () => {
    const entries = [
      entry("newer", "the newer post", "2026-09-30T00:00:00Z"),
      entry("older", "the older post", "2026-08-01T00:00:00Z"),
    ]
    const xml = buildAtomFeed({ ...baseInput, entries })

    expect(() => parse(xml)).not.toThrow()
    const doc = parse(xml)
    const entryElements = Array.from(doc.getElementsByTagName("entry"))
    expect(entryElements).toHaveLength(2)

    const first = entryElements[0]
    if (first === undefined) {
      throw new Error("expected a first entry")
    }
    expect(first.getElementsByTagName("id")[0]?.textContent).toBe(
      "https://fiona.sm/blog/newer"
    )
    expect(first.getElementsByTagName("title")[0]?.textContent).toBe(
      "the newer post"
    )
    expect(first.getElementsByTagName("link")[0]?.getAttribute("href")).toBe(
      "https://fiona.sm/blog/newer"
    )
    expect(first.getElementsByTagName("updated")[0]?.textContent).toBe(
      "2026-09-30T00:00:00Z"
    )
  })

  it("round-trips a title containing every special xml character through a real parser", () => {
    const original = `a & b <c> "d" 'e' bayes' rule pkg@v1.2.3`
    const xml = buildAtomFeed({
      ...baseInput,
      entries: [entry("escaping", original, "2026-09-30T00:00:00Z")],
    })

    expect(() => parse(xml)).not.toThrow()
    const doc = parse(xml)
    const entryTitle = doc
      .getElementsByTagName("entry")[0]
      ?.getElementsByTagName("title")[0]?.textContent
    expect(entryTitle).toBe(original)
  })

  it("escapes a double quote in a link href attribute", () => {
    const xml = buildAtomFeed({
      ...baseInput,
      entries: [
        {
          ...entry("quoted", "quoted", "2026-09-30T00:00:00Z"),
          href: 'https://fiona.sm/blog/quoted?q="x"',
        },
      ],
    })

    expect(() => parse(xml)).not.toThrow()
    const doc = parse(xml)
    const href = doc
      .getElementsByTagName("entry")[0]
      ?.getElementsByTagName("link")[0]
      ?.getAttribute("href")
    expect(href).toBe('https://fiona.sm/blog/quoted?q="x"')
  })

  it("gives each entry its summary, publication date, author and both representations", () => {
    const xml = buildAtomFeed({
      ...baseInput,
      entries: [
        {
          ...entry("edited", "an edited post", "2026-09-30T00:00:00Z"),
          summary: "what <the> post & its edit cover.",
          published: "2026-08-01T00:00:00Z",
        },
      ],
    })
    const first = parse(xml).getElementsByTagName("entry")[0]
    if (first === undefined) {
      throw new Error("expected an entry")
    }

    expect(first.getElementsByTagName("summary")[0]?.textContent).toBe(
      "what <the> post & its edit cover."
    )
    expect(first.getElementsByTagName("published")[0]?.textContent).toBe(
      "2026-08-01T00:00:00Z"
    )
    expect(first.getElementsByTagName("updated")[0]?.textContent).toBe(
      "2026-09-30T00:00:00Z"
    )
    const entryAuthor = first.getElementsByTagName("author")
    expect(entryAuthor).toHaveLength(1)
    expect(entryAuthor[0]?.getElementsByTagName("name")[0]?.textContent).toBe(
      "fiona"
    )
    expect(entryAuthor[0]?.getElementsByTagName("uri")[0]?.textContent).toBe(
      "https://fiona.sm/cv"
    )
    const alternates = Array.from(first.getElementsByTagName("link")).map(
      (link) => [
        link.getAttribute("rel"),
        link.getAttribute("type"),
        link.getAttribute("href"),
      ]
    )
    expect(alternates).toEqual([
      ["alternate", "text/html", "https://fiona.sm/blog/edited"],
      ["alternate", "text/plain", "https://fiona.sm/posts/edited.txt"],
    ])
  })

  it("carries exactly one of each single-valued rfc 4287 entry element, in the atom namespace", () => {
    const xml = buildAtomFeed({
      ...baseInput,
      entries: [entry("one", "one", "2026-09-30T00:00:00Z")],
    })
    const first = parse(xml).getElementsByTagName("entry")[0]
    const children = Array.from(first?.children ?? []).map(
      (child) => child.localName
    )

    for (const required of ["id", "title", "updated", "published", "summary"]) {
      expect(children.filter((name) => name === required)).toHaveLength(1)
    }
    expect(first?.namespaceURI).toBe("http://www.w3.org/2005/Atom")
  })

  it("carries an entry's full text as escaped text content beside its summary", () => {
    const xml = buildAtomFeed({
      ...baseInput,
      entries: [
        { ...entry("one", "one", "2026-09-30T00:00:00Z"), content: "a < b" },
      ],
    })
    const content = parse(xml).getElementsByTagName("content")[0]

    expect(content?.getAttribute("type")).toBe("text")
    expect(content?.textContent).toBe("a < b")
  })

  it("throws on malformed xml, proving the parse check is live", () => {
    expect(() => parse("<feed><unclosed></feed>")).toThrow()
  })

  it("ends with a single trailing newline", () => {
    const xml = buildAtomFeed({ ...baseInput, entries: [] })

    expect(xml.endsWith("\n")).toBe(true)
    expect(xml.endsWith("\n\n")).toBe(false)
  })
})
