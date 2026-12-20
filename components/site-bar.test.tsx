/** @vitest-environment jsdom */

import { cleanup, render, screen, within } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { SiteBar } from "@/components/site-bar"
import { postsLatestFirst } from "@/lib/blog/posts"

afterEach(() => {
  cleanup()
})

function siteNav(): HTMLElement {
  return screen.getByRole("navigation", { name: "Site" })
}

function publishedFiles(): HTMLElement {
  return within(
    screen.getByRole("navigation", { name: "Published files" })
  ).getByRole("list")
}

describe("SiteBar's site navigation", () => {
  it("links the name home and lists the CV, the blog and the canary, in that order", () => {
    render(<SiteBar route="/privacy" />)

    const links = within(siteNav()).getAllByRole("link")
    expect(
      links.map((link) => [link.textContent, link.getAttribute("href")])
    ).toEqual([
      ["Fiona", "/"],
      ["CV", "/cv"],
      ["Blog", "/blog"],
      ["Canary", "/canary"],
    ])
  })

  it("marks the name current on the home page and nothing else", () => {
    render(<SiteBar route="/" />)

    const current = within(siteNav())
      .getAllByRole("link")
      .filter((link) => link.getAttribute("aria-current") === "page")
    expect(current.map((link) => link.textContent)).toEqual(["Fiona"])
  })

  it("marks a section current only on its own page", () => {
    render(<SiteBar route="/blog" />)

    expect(
      within(siteNav()).getByRole("link", { name: "Blog" })
    ).toHaveAttribute("aria-current", "page")
  })

  it("underlines the section a nested page belongs to without calling it current", () => {
    render(<SiteBar route="/blog/tickerbox-cli" />)

    const blog = within(siteNav()).getByRole("link", { name: "Blog" })
    expect(blog).not.toHaveAttribute("aria-current")
    expect(blog.className.split(" ")).toContain("underline")
  })

  it("hides the mark beside the name from assistive technology", () => {
    render(<SiteBar route="/" />)

    const mark = within(siteNav())
      .getByRole("link", { name: "Fiona" })
      .querySelector("svg")
    expect(mark).toHaveAttribute("aria-hidden", "true")
  })
})

describe("SiteBar's published files", () => {
  it("names files by their name alone, never by a path", () => {
    render(<SiteBar route="/canary" />)

    expect(
      within(publishedFiles())
        .getAllByRole("link")
        .map((link) => [link.textContent, link.getAttribute("href")])
    ).toEqual([
      ["canary.asc", "/canary.asc"],
      ["fiona.asc", "/fiona.asc"],
      ["security.txt", "/.well-known/security.txt"],
      ["llms.txt", "/llms.txt"],
    ])
  })

  it("carries no trail of where the page sits", () => {
    render(<SiteBar route="/blog/tickerbox-cli" />)

    expect(
      screen.queryByRole("navigation", { name: "Path and directory listing" })
    ).toBeNull()
    expect(screen.queryByText("fiona.sm/blog/tickerbox-cli")).toBeNull()
  })

  it("lists only verify-posts on /blog, never a post", () => {
    render(<SiteBar route="/blog" />)

    expect(
      within(publishedFiles())
        .getAllByRole("link")
        .map((link) => link.getAttribute("href"))
    ).toEqual(["/blog/verify-posts"])
  })

  it("lists no files where a page publishes none", () => {
    render(<SiteBar route="/privacy" />)

    expect(
      screen.queryByRole("navigation", { name: "Published files" })
    ).toBeNull()
  })
})

describe("SiteBar's latest post", () => {
  it("names the newest post with its date on every page but its own", () => {
    render(<SiteBar route="/canary" />)

    const latest = postsLatestFirst()[0]
    if (latest === undefined) throw new Error("no published post")
    expect(screen.getByRole("link", { name: latest.title })).toHaveAttribute(
      "href",
      latest.href
    )
    expect(screen.getByText("Latest post")).toBeInTheDocument()
  })

  it("shows the second-latest post while reading the latest", () => {
    const [latest, second] = postsLatestFirst()
    if (latest === undefined || second === undefined) {
      throw new Error("fewer than two published posts")
    }
    render(<SiteBar route={latest.href} />)

    expect(screen.getByText("Second latest post")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: second.title })).toHaveAttribute(
      "href",
      second.href
    )
  })
})
